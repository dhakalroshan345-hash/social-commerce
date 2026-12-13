import CartItem from "../../models/cartItem.model.js";
import Product from "../../models/product.model.js";

const MAX_CART_ITEMS = 100;
const MAX_QUANTITY = 99;

export class CartServiceError extends Error {
	constructor(status, message) {
		super(message);
		this.status = status;
	}
}

export const isOwnStoreProduct = (store, userId) =>
	String(store?.owner?._id || store?.owner) === String(userId);

const validateQuantity = (quantity) =>
	Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY;

export const addProductToCart = async (userId, productId, quantity = 1) => {
	if (!validateQuantity(quantity)) {
		throw new CartServiceError(400, "Valid product and quantity are required");
	}

	const product = await Product.findOne({
		_id: productId,
		status: "active",
	})
		.select("stock store")
		.populate("store", "owner");
	if (!product) throw new CartServiceError(404, "Product not found");
	if (isOwnStoreProduct(product.store, userId)) {
		throw new CartServiceError(403, "You cannot purchase a product from your own store");
	}
	if (product.stock < 1) throw new CartServiceError(409, "Product is out of stock");

	const maxQuantity = Math.min(product.stock, MAX_QUANTITY);
	const existing = await CartItem.findOne({ user: userId, product: productId });

	if (existing) {
		const updated = await CartItem.findOneAndUpdate(
			{
				_id: existing._id,
				quantity: { $lte: maxQuantity - quantity },
			},
			{ $inc: { quantity } },
			{ new: true },
		);
		if (!updated) {
			throw new CartServiceError(409, "Requested quantity exceeds available stock");
		}
		return;
	}

	if (quantity > maxQuantity) {
		throw new CartServiceError(409, "Requested quantity exceeds available stock");
	}
	if ((await CartItem.countDocuments({ user: userId })) >= MAX_CART_ITEMS) {
		throw new CartServiceError(409, "Cart item limit reached");
	}

	try {
		await CartItem.create({ user: userId, product: productId, quantity });
	} catch (error) {
		if (error.code === 11000) {
			throw new CartServiceError(409, "Cart changed. Please try again.");
		}
		throw error;
	}
};

export const setCartItemQuantity = async (userId, productId, quantity) => {
	if (!validateQuantity(quantity)) {
		throw new CartServiceError(400, "Valid product and quantity are required");
	}

	const product = await Product.findOne({
		_id: productId,
		status: "active",
	})
		.select("stock store")
		.populate("store", "owner");
	if (!product) throw new CartServiceError(404, "Product not found");
	if (isOwnStoreProduct(product.store, userId)) {
		throw new CartServiceError(403, "You cannot purchase a product from your own store");
	}
	if (quantity > Math.min(product.stock, MAX_QUANTITY)) {
		throw new CartServiceError(409, "Requested quantity exceeds available stock");
	}

	const item = await CartItem.findOneAndUpdate(
		{ user: userId, product: productId },
		{ $set: { quantity } },
		{ new: true, runValidators: true },
	);
	if (!item) throw new CartServiceError(404, "Cart item not found");
};

export const removeProductFromCart = async (userId, productId) =>
	CartItem.deleteOne({ user: userId, product: productId });
