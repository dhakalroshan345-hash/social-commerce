import mongoose from "mongoose";
import CartItem from "../models/cartItem.model.js";
import Notification from "../models/notification.model.js";
import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import { getAIProvider, requestAICompletion } from "../lib/services/aiProvider.js";
import {
	buildSellerOrderMessage,
	buildPurchaseSummary,
	canTransitionOrderStatus,
	createReceipt,
	formatOrderMoney,
	formatReceiptNumber,
	isValidCheckoutRequestId,
	OrderServiceError,
	validateDeliveryDetails,
} from "../lib/services/orderService.js";
import { isOwnStoreProduct } from "../lib/services/cartService.js";
import { getSocketIO } from "../socket.js";

const ORDER_LIMIT = 50;
const allowedStatuses = new Set([
	"pending",
	"accepted",
	"preparing",
	"packed",
	"shipped",
	"delivered",
	"cancelled",
]);

const serializeUser = (user) => {
	if (!user) return null;
	return {
		_id: String(user._id || user),
		...(user.username && { username: user.username }),
		...(user.fullName && { fullName: user.fullName }),
		...(user.profileImg && { profileImg: user.profileImg }),
	};
};

const serializeOrder = (order) => {
	const value = typeof order.toObject === "function" ? order.toObject() : order;
	const safeOrder = {
		_id: String(value._id),
		receiptNumber: value.receiptNumber,
		buyer: serializeUser(value.buyer),
		seller: serializeUser(value.seller),
		store: { _id: String(value.store?._id || value.store), name: value.storeName },
		items: value.items.map((item) => ({
			_id: item.product ? String(item.product) : undefined,
			name: item.name,
			description: item.description,
			category: item.category,
			imageUrl: item.imageUrl,
			quantity: item.quantity,
			unitPriceMinor: item.unitPriceMinor,
			currency: item.currency,
		})),
		currency: value.currency,
		subtotalMinor: value.subtotalMinor,
		totalMinor: value.totalMinor,
		delivery: value.delivery,
		payment: {
			method: value.payment.method,
			status: value.payment.status,
			paidAt: value.payment.paidAt,
		},
		status: value.status,
		statusHistory: (value.statusHistory || []).map((entry) => ({
			status: entry.status,
			actor: serializeUser(entry.actor),
			note: entry.note,
			at: entry.at,
		})),
		createdAt: value.createdAt,
		updatedAt: value.updatedAt,
	};

	return { ...safeOrder, receipt: createReceipt(safeOrder) };
};

const populateOrder = (query) =>
	query
		.populate("buyer", "username fullName profileImg")
		.populate("seller", "username fullName profileImg")
		.populate("store", "name slug")
		.populate("statusHistory.actor", "username fullName");

const makeCursorFilter = (cursor) => {
	if (!cursor) return null;
	if (typeof cursor !== "string" || cursor.length > 256) {
		throw new OrderServiceError(400, "Invalid pagination cursor");
	}

	try {
		const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
		if (
			typeof value?.createdAt !== "string" ||
			!Number.isFinite(Date.parse(value.createdAt)) ||
			!mongoose.isValidObjectId(value.id)
		) {
			throw new Error("Invalid cursor");
		}
		return {
			$or: [
				{ createdAt: { $lt: new Date(value.createdAt) } },
				{ createdAt: new Date(value.createdAt), _id: { $lt: value.id } },
			],
		};
	} catch {
		throw new OrderServiceError(400, "Invalid pagination cursor");
	}
};

const pageOrders = async (filter, query) => {
	const limit = Number(query.limit ?? 20);
	if (!Number.isInteger(limit) || limit < 1 || limit > ORDER_LIMIT) {
		throw new OrderServiceError(400, `Limit must be between 1 and ${ORDER_LIMIT}`);
	}
	const cursorFilter = makeCursorFilter(query.cursor);
	const finalFilter = cursorFilter ? { $and: [filter, cursorFilter] } : filter;
	const orders = await populateOrder(
		Order.find(finalFilter).sort({ createdAt: -1, _id: -1 }).limit(limit + 1),
	).lean();
	const hasMore = orders.length > limit;
	const items = hasMore ? orders.slice(0, limit) : orders;
	const last = items[items.length - 1];
	const nextCursor =
		hasMore && last
			? Buffer.from(
					JSON.stringify({ createdAt: last.createdAt.toISOString(), id: last._id }),
				).toString("base64url")
			: null;

	return { items: items.map(serializeOrder), nextCursor };
};

const buildOrderNotification = async (notificationId, recipientId) => {
	const notification = await Notification.findOne({
		_id: notificationId,
		to: recipientId,
	})
		.populate("from", "username profileImg")
		.lean();
	return notification;
};

const publishOrderUpdate = async ({
	order,
	notificationId,
	notificationRecipientId,
}) => {
	try {
		const io = getSocketIO();
		const notification = notificationId
			? await buildOrderNotification(notificationId, notificationRecipientId)
			: null;
		if (notification) {
			io.to(`user:${notificationRecipientId}`).emit("newNotification", notification);
		}
		const event = {
			orderId: String(order._id),
			receiptNumber: order.receiptNumber,
			status: order.status,
		};
		io.to(`user:${order.buyer}`).emit("orderUpdated", event);
		io.to(`user:${order.seller}`).emit("orderUpdated", event);
	} catch (error) {
		console.error("Could not publish committed order update:", error.message);
	}
};

const orderRequestFailure = (error, res) => {
	if (error instanceof OrderServiceError) {
		return res.status(error.status).json({ error: error.message });
	}
	if (error?.code === 20 || error?.codeName === "IllegalOperation") {
		return res.status(503).json({
			error: "Order checkout requires MongoDB transactions. Configure MongoDB as a replica set.",
		});
	}
	console.error("Order workflow error:", error);
	return res.status(500).json({ error: "Could not complete the order request" });
};

export const checkoutWithCashOnDelivery = async (req, res) => {
	const deliveryResult = validateDeliveryDetails(req.body?.delivery);
	const requestId = req.body?.requestId;
	if (deliveryResult.error) {
		return res.status(400).json({ error: deliveryResult.error });
	}
	if (!isValidCheckoutRequestId(requestId)) {
		return res.status(400).json({ error: "A valid checkout request ID is required" });
	}

	let session;
	try {
		const existing = await Order.find({
			buyer: req.user._id,
			checkoutRequestId: requestId,
		});
		if (existing.length) {
			const populated = await populateOrder(
				Order.find({ _id: { $in: existing.map((order) => order._id) } }).sort({
					createdAt: 1,
				}),
			).lean();
			return res.status(200).json({ orders: populated.map(serializeOrder), replayed: true });
		}

		session = await mongoose.startSession();
		const createdOrders = [];
		const createdNotifications = [];

		await session.withTransaction(async () => {
			createdOrders.length = 0;
			createdNotifications.length = 0;
			const cartItems = await CartItem.find({ user: req.user._id })
				.session(session)
				.populate({
					path: "product",
					select: "name description category priceMinor currency stock imageUrl status store",
					populate: { path: "store", select: "name owner status" },
				})
				.lean();

			if (!cartItems.length) {
				throw new OrderServiceError(409, "Your cart is empty");
			}

			const groups = new Map();
			for (const cartItem of cartItems) {
				const product = cartItem.product;
				const store = product?.store;
				if (!product || product.status !== "active" || !store || store.status !== "active") {
					throw new OrderServiceError(409, "A cart product is no longer available. Review your cart.");
				}
				if (isOwnStoreProduct(store, req.user._id)) {
					throw new OrderServiceError(403, "You cannot purchase a product from your own store");
				}
				const groupKey = `${store._id}:${product.currency}`;
				if (!groups.has(groupKey)) {
					groups.set(groupKey, { store, currency: product.currency, cartItems: [] });
				}
				groups.get(groupKey).cartItems.push(cartItem);
			}

			for (const group of groups.values()) {
				const items = [];
				let totalMinor = 0;
				for (const cartItem of group.cartItems) {
					const product = cartItem.product;
					if (product.currency !== group.currency) {
						throw new OrderServiceError(409, "Products in an order must use the same currency");
					}
					const reserved = await Product.findOneAndUpdate(
						{
							_id: product._id,
							store: group.store._id,
							status: "active",
							priceMinor: product.priceMinor,
							currency: product.currency,
							stock: { $gte: cartItem.quantity },
						},
						{ $inc: { stock: -cartItem.quantity } },
						{ new: true, session },
					).select("_id");
					if (!reserved) {
						throw new OrderServiceError(
							409,
							`${product.name} changed or no longer has enough stock. Review your cart.`,
						);
					}

					items.push({
						product: product._id,
						name: product.name,
						description: product.description,
						category: product.category,
						imageUrl: product.imageUrl,
						quantity: cartItem.quantity,
						unitPriceMinor: product.priceMinor,
						currency: product.currency,
					});
					totalMinor += product.priceMinor * cartItem.quantity;
				}

				const orderId = new mongoose.Types.ObjectId();
				const order = new Order({
					_id: orderId,
					buyer: req.user._id,
					seller: group.store.owner,
					store: group.store._id,
					storeName: group.store.name,
					receiptNumber: formatReceiptNumber(orderId),
					checkoutRequestId: requestId,
					items,
					currency: group.currency,
					subtotalMinor: totalMinor,
					totalMinor,
					delivery: deliveryResult.value,
					payment: {
						method: "cash_on_delivery",
						provider: "cod",
						status: "due_on_delivery",
					},
					status: "pending",
					statusHistory: [
						{
							status: "pending",
							actor: req.user._id,
							note: "Order placed with cash on delivery",
						},
					],
				});
				await order.save({ session });

				const notification = new Notification({
					from: req.user._id,
					to: group.store.owner,
					type: "order",
					order: order._id,
					status: order.status,
					recipientRole: "seller",
					message: buildSellerOrderMessage(order),
				});
				await notification.save({ session });
				createdOrders.push(order);
				createdNotifications.push({
					notificationId: notification._id,
					recipientId: group.store.owner,
				});
			}

			await CartItem.deleteMany({ user: req.user._id }, { session });
		});

		await session.endSession();
		for (let index = 0; index < createdOrders.length; index += 1) {
			await publishOrderUpdate({
				order: createdOrders[index],
				notificationId: createdNotifications[index].notificationId,
				notificationRecipientId: createdNotifications[index].recipientId,
			});
		}

		const populated = await populateOrder(
			Order.find({ _id: { $in: createdOrders.map((order) => order._id) } }).sort({
				createdAt: 1,
			}),
		).lean();
		return res.status(201).json({ orders: populated.map(serializeOrder), replayed: false });
	} catch (error) {
		if (session?.inTransaction()) {
			await session.abortTransaction();
		}
		if (session) await session.endSession();

		if (error?.code === 11000) {
			const replayed = await Order.find({
				buyer: req.user._id,
				checkoutRequestId: requestId,
			});
			if (replayed.length) {
				const populated = await populateOrder(
					Order.find({ _id: { $in: replayed.map((order) => order._id) } }).sort({
						createdAt: 1,
					}),
				).lean();
				return res.status(200).json({ orders: populated.map(serializeOrder), replayed: true });
			}
		}
		return orderRequestFailure(error, res);
	}
};

export const getBuyerOrders = async (req, res) => {
	try {
		return res.status(200).json(await pageOrders({ buyer: req.user._id }, req.query));
	} catch (error) {
		return orderRequestFailure(error, res);
	}
};

export const getSellerOrders = async (req, res) => {
	const status = req.query.status;
	if (status && !allowedStatuses.has(status)) {
		return res.status(400).json({ error: "Invalid order status filter" });
	}
	try {
		const filter = { seller: req.user._id };
		if (status) filter.status = status;
		return res.status(200).json(await pageOrders(filter, req.query));
	} catch (error) {
		return orderRequestFailure(error, res);
	}
};

export const getOrder = async (req, res) => {
	if (!mongoose.isValidObjectId(req.params.orderId)) {
		return res.status(400).json({ error: "Invalid order ID" });
	}
	try {
		const order = await populateOrder(
			Order.findOne({
				_id: req.params.orderId,
				$or: [{ buyer: req.user._id }, { seller: req.user._id }],
			}),
		).lean();
		if (!order) return res.status(404).json({ error: "Order not found" });
		return res.status(200).json(serializeOrder(order));
	} catch (error) {
		return orderRequestFailure(error, res);
	}
};

export const cancelOrUpdateOrder = async (req, res) => {
	if (!mongoose.isValidObjectId(req.params.orderId)) {
		return res.status(400).json({ error: "Invalid order ID" });
	}
	const nextStatus = req.body?.status;
	if (!allowedStatuses.has(nextStatus)) {
		return res.status(400).json({ error: "Invalid order status" });
	}

	let session;
	let updatedOrder;
	let notification;
	let notificationRecipientId;
	try {
		session = await mongoose.startSession();
		await session.withTransaction(async () => {
			const order = await Order.findById(req.params.orderId).session(session);
			if (!order) throw new OrderServiceError(404, "Order not found");

			const isBuyer = String(order.buyer) === String(req.user._id);
			const isSeller = String(order.seller) === String(req.user._id);
			if (!isBuyer && !isSeller) throw new OrderServiceError(404, "Order not found");
			const actor = isBuyer ? "buyer" : "seller";
			if (!canTransitionOrderStatus(order.status, nextStatus, actor)) {
				throw new OrderServiceError(
					actor === "buyer" ? 403 : 409,
					actor === "buyer"
						? "Buyers can cancel only pending orders"
						: "That order status transition is not allowed",
				);
			}

			if (nextStatus === "cancelled") {
				if (order.payment.method !== "cash_on_delivery" || order.payment.status !== "due_on_delivery") {
					throw new OrderServiceError(409, "This order requires payment reconciliation before cancellation");
				}
				for (const item of order.items) {
					const restored = await Product.updateOne(
						{ _id: item.product },
						{ $inc: { stock: item.quantity } },
						{ session },
					);
					if (restored.matchedCount !== 1) {
						throw new OrderServiceError(409, "Could not restore inventory for the cancelled order");
					}
				}
			}

			updatedOrder = await Order.findOneAndUpdate(
				{ _id: order._id, status: order.status },
				{
					$set: { status: nextStatus },
					$push: {
						statusHistory: {
							status: nextStatus,
							actor: req.user._id,
							note: nextStatus === "cancelled" ? "Order cancelled" : "",
						},
					},
				},
				{ new: true, runValidators: true, session },
			);
			if (!updatedOrder) {
				throw new OrderServiceError(409, "The order changed. Refresh and try again.");
			}

			notificationRecipientId = isBuyer ? order.seller : order.buyer;
			notification = new Notification({
				from: req.user._id,
				to: notificationRecipientId,
				type: "order",
				order: order._id,
				status: nextStatus,
				recipientRole: isBuyer ? "seller" : "buyer",
				message: `Order ${order.receiptNumber} is now ${nextStatus}.`,
			});
			await notification.save({ session });
		});
		await session.endSession();
		await publishOrderUpdate({
			order: updatedOrder,
			notificationId: notification._id,
			notificationRecipientId,
		});
		const populated = await populateOrder(Order.findById(updatedOrder._id)).lean();
		return res.status(200).json(serializeOrder(populated));
	} catch (error) {
		if (session?.inTransaction()) {
			await session.abortTransaction();
		}
		if (session) await session.endSession();
		return orderRequestFailure(error, res);
	}
};

const fallbackBuyerIntent = (message) => {
	if (/\b(receipt|invoice|proof of purchase)\b/i.test(message)) return "receipt";
	if (/\b(address|phone|delivery details)\b/i.test(message)) return "delivery";
	if (/\b(track|tracking|status|arriv|where is|shipped)\b/i.test(message)) return "tracking";
	if (/\b(purchased|bought|purchase history|products have i)\b/i.test(message)) return "purchases";
	if (/\b(latest|last|recent)\b/i.test(message)) return "latest";
	return "orders";
};

const fallbackSellerIntent = (message) => {
	if (/\b(ship|shipping|packed|pack|prepar|dispatch)\b/i.test(message)) return "fulfillment";
	if (/\b(pending|accept|new order|action|required)\b/i.test(message)) return "action_required";
	if (/\b(latest|last|recent)\b/i.test(message)) return "latest";
	return "summary";
};

const classifyAssistantRequest = async (message, role) => {
	const allowed = role === "buyer"
		? ["orders", "latest", "receipt", "tracking", "purchases", "delivery"]
		: ["summary", "latest", "action_required", "fulfillment"];
	const fallback = role === "buyer"
		? fallbackBuyerIntent(message)
		: fallbackSellerIntent(message);
	const provider = getAIProvider();
	if (!provider) return fallback;

	try {
		const { content, toolCalls } = await requestAICompletion(
			provider,
			[
				{
					role: "system",
					content: `Classify the user's order-support question. Return only JSON: {"intent":"..."}.
Allowed intents: ${allowed.join(", ")}. Do not answer the question or create facts.`,
				},
				{ role: "user", content: message },
			],
			{ temperature: 0 },
		);
		const result = toolCalls.length ? null : JSON.parse(content);
		return allowed.includes(result?.intent) ? result.intent : fallback;
	} catch (error) {
		console.error("Order assistant intent classification failed; using local intent matching:", error.message);
		return fallback;
	}
};

const orderReferenceFrom = (message, orders) => {
	const reference = message.match(/\b(?:ORD[-\s]?)?([A-F0-9]{8,24})\b/i)?.[1]?.toUpperCase();
	if (!reference) return null;
	return orders.find(
		(order) =>
			order.receiptNumber.replace(/^ORD-/, "") === reference ||
			String(order._id).toUpperCase() === reference,
	) || null;
};

const answerBuyerOrderQuestion = (intent, order) => {
	if (!order) return "I couldn't find a matching order in your order history. I can answer only from orders connected to your account.";

	const products = order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ");
	if (intent === "delivery") {
		const { fullName, phone, address, city, province, notes } = order.delivery;
		return `Delivery for ${order.receiptNumber}: ${fullName}, ${phone}, ${address}, ${city}, ${province}.${notes ? ` Note: ${notes}` : ""}`;
	}
	if (intent === "receipt") {
		return `Receipt ${order.receiptNumber}: ${products}. Total ${formatOrderMoney(order.totalMinor, order.currency)} from ${order.store.name}. Cash on delivery; payment is due on delivery. Status: ${order.status}.`;
	}
	if (intent === "purchases") {
		return `You ordered ${products} from ${order.store.name} for ${formatOrderMoney(order.totalMinor, order.currency)}.`;
	}
	return `Order ${order.receiptNumber} from ${order.store.name} is ${order.status}. Items: ${products}. Total: ${formatOrderMoney(order.totalMinor, order.currency)}. Payment is due on delivery. No carrier delivery estimate is available in the order data.`;
};

export const getOrderAssistantReply = async (req, res) => {
	const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
	if (!message || message.length > 1000) {
		return res.status(400).json({ error: "Ask a question up to 1,000 characters long" });
	}

	try {
		const intent = await classifyAssistantRequest(message, "buyer");
		const orders = await populateOrder(
			Order.find({ buyer: req.user._id }).sort({ createdAt: -1, _id: -1 }).limit(50),
		).lean();
		const reference = orderReferenceFrom(message, orders);
		const hasExplicitReference = /\b(?:ORD[-\s]?)?[A-F0-9]{8,24}\b/i.test(message);
		let selected = [];
		if (intent === "orders" || intent === "purchases") {
			selected = orders.slice(0, 10);
		} else if (reference) {
			selected = [reference];
		} else if (intent === "tracking") {
			selected = [orders.find((order) => !["delivered", "cancelled"].includes(order.status)) || orders[0]].filter(Boolean);
		} else {
			selected = orders.slice(0, 1);
		}

		if (!orders.length) {
			return res.status(200).json({
				reply: "You don't have any orders yet. Your order history and receipts will appear here after you place a cash-on-delivery order.",
				orders: [],
			});
		}
		if (
			["receipt", "tracking", "delivery"].includes(intent) &&
			hasExplicitReference &&
			reference === null
		) {
			return res.status(200).json({
				reply: "I couldn't find that order in your account history.",
				orders: [],
			});
		}

		const first = selected[0];
		const reply = intent === "orders"
			? `Your account has ${orders.length} order${orders.length === 1 ? "" : "s"}. Here are your most recent orders.`
			: intent === "purchases"
				? buildPurchaseSummary(selected, orders.length)
				: answerBuyerOrderQuestion(intent, first ? serializeOrder(first) : null);
		return res.status(200).json({
			reply,
			orders: selected.map(serializeOrder),
			intent,
		});
	} catch (error) {
		return orderRequestFailure(error, res);
	}
};

export const getSellerAssistantReply = async (req, res) => {
	const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
	if (!message || message.length > 1000) {
		return res.status(400).json({ error: "Ask a question up to 1,000 characters long" });
	}

	try {
		const intent = await classifyAssistantRequest(message, "seller");
		const allOrders = await populateOrder(
			Order.find({ seller: req.user._id }).sort({ createdAt: -1, _id: -1 }).limit(50),
		).lean();
		let orders = allOrders;
		let reply;
		if (intent === "action_required") {
			orders = allOrders.filter((order) => ["pending", "accepted", "preparing", "packed"].includes(order.status));
			reply = `${orders.length} order${orders.length === 1 ? "" : "s"} need fulfillment attention. Review the current status for each order.`;
		} else if (intent === "fulfillment") {
			orders = allOrders.filter((order) => ["accepted", "preparing", "packed", "shipped"].includes(order.status));
			reply = `${orders.length} order${orders.length === 1 ? "" : "s"} are in fulfillment or transit. No carrier estimate is stored.`;
		} else if (intent === "latest") {
			orders = allOrders.slice(0, 1);
			reply = orders.length
				? `Your latest order is ${orders[0].receiptNumber}, currently ${orders[0].status}.`
				: "There are no seller orders yet.";
		} else {
			const pending = allOrders.filter((order) => order.status === "pending").length;
			reply = `${allOrders.length} total order${allOrders.length === 1 ? "" : "s"}; ${pending} pending acceptance. Order details below are from your store's records.`;
		}

		return res.status(200).json({ reply, orders: orders.slice(0, 20).map(serializeOrder), intent });
	} catch (error) {
		return orderRequestFailure(error, res);
	}
};
