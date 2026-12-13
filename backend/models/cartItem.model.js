import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema(
	{
		user: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
		product: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Product",
			required: true,
		},
		quantity: {
			type: Number,
			required: true,
			min: 1,
			max: 99,
		},
	},
	{ timestamps: true }
);

cartItemSchema.index({ user: 1, product: 1 }, { unique: true });
cartItemSchema.index({ user: 1, updatedAt: -1 });

const CartItem = mongoose.model("CartItem", cartItemSchema);

export default CartItem;
