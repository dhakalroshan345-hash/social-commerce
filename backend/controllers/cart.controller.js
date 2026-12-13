import mongoose from "mongoose";
import CartItem from "../models/cartItem.model.js";
import {
	addProductToCart,
	CartServiceError,
	removeProductFromCart,
	setCartItemQuantity,
} from "../lib/services/cartService.js";

const MAX_CART_ITEMS = 100;

const loadCart = async (userId) => {
	const items = await CartItem.find({ user: userId })
		.sort({ updatedAt: -1 })
		.limit(MAX_CART_ITEMS)
		.populate({
			path: "product",
			select: "name description category priceMinor currency stock imageUrl status store",
			populate: { path: "store", select: "name slug owner" },
		})
		.lean();

	return {
		items: items.map(({ product, quantity, updatedAt, _id }) => ({
			_id,
			product,
			quantity,
			updatedAt,
		})),
	};
};

export const getCart = async (req, res) => {
	try {
		return res.status(200).json(await loadCart(req.user._id));
	} catch (error) {
		console.error("Get cart error:", error);
		return res.status(500).json({ error: "Could not load cart" });
	}
};

export const addCartItem = async (req, res) => {
	const { productId, quantity = 1 } = req.body || {};
	if (!mongoose.isValidObjectId(productId)) {
		return res.status(400).json({ error: "Valid product and quantity are required" });
	}

	try {
		await addProductToCart(req.user._id, productId, quantity);
		return res.status(200).json(await loadCart(req.user._id));
	} catch (error) {
		if (error instanceof CartServiceError) {
			return res.status(error.status).json({ error: error.message });
		}
		console.error("Add cart item error:", error);
		return res.status(500).json({ error: "Could not add product to cart" });
	}
};

export const updateCartItem = async (req, res) => {
	const { productId } = req.params;
	const { quantity } = req.body || {};
	if (!mongoose.isValidObjectId(productId)) {
		return res.status(400).json({ error: "Valid product and quantity are required" });
	}

	try {
		await setCartItemQuantity(req.user._id, productId, quantity);
		return res.status(200).json(await loadCart(req.user._id));
	} catch (error) {
		if (error instanceof CartServiceError) {
			return res.status(error.status).json({ error: error.message });
		}
		console.error("Update cart item error:", error);
		return res.status(500).json({ error: "Could not update cart item" });
	}
};

export const removeCartItem = async (req, res) => {
	if (!mongoose.isValidObjectId(req.params.productId)) {
		return res.status(400).json({ error: "Invalid product ID" });
	}

	try {
		await removeProductFromCart(req.user._id, req.params.productId);
		return res.status(200).json(await loadCart(req.user._id));
	} catch (error) {
		console.error("Remove cart item error:", error);
		return res.status(500).json({ error: "Could not remove cart item" });
	}
};
