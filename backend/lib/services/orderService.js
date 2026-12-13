const ORDER_TRANSITIONS = {
	pending: ["accepted"],
	accepted: ["preparing"],
	preparing: ["packed"],
	packed: ["shipped"],
	shipped: ["delivered"],
	delivered: [],
	cancelled: [],
};

const trimString = (value) => (typeof value === "string" ? value.trim() : "");

export class OrderServiceError extends Error {
	constructor(status, message) {
		super(message);
		this.status = status;
	}
}

export const validateDeliveryDetails = (input) => {
	if (!input || typeof input !== "object" || Array.isArray(input)) {
		return { error: "Delivery details are required" };
	}

	const allowedFields = new Set([
		"fullName",
		"phone",
		"address",
		"city",
		"province",
		"notes",
	]);
	if (Object.keys(input).some((key) => !allowedFields.has(key))) {
		return { error: "Delivery details contain unsupported fields" };
	}

	const value = {
		fullName: trimString(input.fullName),
		phone: trimString(input.phone),
		address: trimString(input.address),
		city: trimString(input.city),
		province: trimString(input.province),
		notes: trimString(input.notes),
	};
	const phoneDigits = value.phone.replace(/\D/g, "");

	if (value.fullName.length < 2 || value.fullName.length > 120) {
		return { error: "Enter a full name between 2 and 120 characters" };
	}
	if (
		value.phone.length > 30 ||
		!/^\+?[0-9][0-9()\s.-]*$/.test(value.phone) ||
		phoneDigits.length < 7 ||
		phoneDigits.length > 15
	) {
		return { error: "Enter a valid phone number" };
	}
	if (value.address.length < 5 || value.address.length > 200) {
		return { error: "Enter a delivery address between 5 and 200 characters" };
	}
	if (value.city.length < 2 || value.city.length > 100) {
		return { error: "Enter a city between 2 and 100 characters" };
	}
	if (value.province.length < 2 || value.province.length > 100) {
		return { error: "Enter a province or state between 2 and 100 characters" };
	}
	if (value.notes.length > 500) {
		return { error: "Delivery notes must be 500 characters or fewer" };
	}

	return { value };
};

export const isValidCheckoutRequestId = (value) =>
	typeof value === "string" &&
	value.length >= 12 &&
	value.length <= 80 &&
	/^[A-Za-z0-9_-]+$/.test(value);

export const canTransitionOrderStatus = (current, next, actor) => {
	if (next === "cancelled") {
		return actor === "buyer"
			? current === "pending"
			: actor === "seller" && ["pending", "accepted", "preparing", "packed"].includes(current);
	}
	return actor === "seller" && ORDER_TRANSITIONS[current]?.includes(next) === true;
};

export const formatReceiptNumber = (id) =>
	`ORD-${String(id).slice(-8).toUpperCase()}`;

export const formatOrderMoney = (minor, currency) => {
	try {
		return new Intl.NumberFormat("en", {
			style: "currency",
			currency,
		}).format(minor / 100);
	} catch {
		return `${(minor / 100).toFixed(2)} ${currency}`;
	}
};

export const buildPurchaseSummary = (orders, availableOrders = orders.length) => {
	const heading = availableOrders > orders.length
		? `your ${orders.length} most recent purchases`
		: "your purchases";
	const entries = orders.map((order) => {
		const products = order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ");
		return `${order.receiptNumber}: ${products} from ${order.store.name} — ${formatOrderMoney(order.totalMinor, order.currency)}.`;
	});
	return `Here are ${heading}:\n${entries.join("\n")}`;
};

export const createReceipt = (order) => ({
	receiptNumber: order.receiptNumber,
	createdAt: order.createdAt,
	status: order.status,
	storeName: order.storeName,
	buyerName: order.delivery.fullName,
	items: order.items.map((item) => ({
		name: item.name,
		quantity: item.quantity,
		unitPriceMinor: item.unitPriceMinor,
		lineTotalMinor: item.unitPriceMinor * item.quantity,
		currency: item.currency,
	})),
	subtotalMinor: order.subtotalMinor,
	totalMinor: order.totalMinor,
	currency: order.currency,
	paymentMethod: order.payment.method,
	paymentStatus: order.payment.status,
	delivery: order.delivery,
});

export const buildSellerOrderMessage = (order) => {
	const items = order.items
		.map((item) => `${item.name} × ${item.quantity}`)
		.join(", ");
	return `New order ${order.receiptNumber}: ${items}. Prepare it for shipment.`;
};
