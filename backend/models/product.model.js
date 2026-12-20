
import mongoose from "mongoose";
import { PRODUCT_CATEGORIES } from "../lib/utils/productCategories.js";

const productSchema = new mongoose.Schema(
	{
		store: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Store",
			required: true,
		},
		name: {
			type: String,
			required: true,
			trim: true,
			maxLength: 120,
		},
		description: {
			type: String,
			default: "",
			maxLength: 3000,
		},
		category: {
			type: String,
			required: true,
			enum: PRODUCT_CATEGORIES,
			trim: true,
			lowercase: true,
			maxLength: 60,
		},
		presentationType: {
			type: String,
			enum: ["auto", "apparel", "footwear"],
			default: "auto",
		},
		priceMinor: {
			type: Number,
			required: true,
			min: 1,
			max: 100000000000,
		},
		currency: {
			type: String,
			default: "USD",
			match: /^[A-Z]{3}$/,
		},
		stock: {
			type: Number,
			default: 0,
			min: 0,
			max: 1000000000,
		},
		imageUrl: {
			type: String,
			default: "",
			maxLength: 2048,
		},
		embedding: {
			type: [Number],
			default: undefined,
			select: false,
		},
		status: {
			type: String,
			enum: ["active", "archived"],
			default: "active",
		},
	},
	{ timestamps: true }
);

productSchema.index({ status: 1, createdAt: -1, _id: -1 });
productSchema.index({ status: 1, category: 1, createdAt: -1, _id: -1 });
productSchema.index({ store: 1, status: 1, createdAt: -1, _id: -1 });

productSchema.index(
	{ name: "text", description: "text", category: "text" },
	{ weights: { name: 5, category: 3, description: 1 } }
);

const Product = mongoose.model("Product", productSchema);

export default Product;
