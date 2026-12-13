import mongoose from "mongoose";

const ORDER_STATUSES = [
	"pending",
	"accepted",
	"preparing",
	"packed",
	"shipped",
	"delivered",
	"cancelled",
];

const orderItemSchema = new mongoose.Schema(
	{
		product: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Product",
			required: true,
		},
		name: { type: String, required: true, trim: true, maxLength: 120 },
		description: { type: String, default: "", maxLength: 3000 },
		category: { type: String, required: true, maxLength: 60 },
		imageUrl: { type: String, default: "", maxLength: 2048 },
		quantity: { type: Number, required: true, min: 1, max: 99 },
		unitPriceMinor: { type: Number, required: true, min: 1 },
		currency: { type: String, required: true, match: /^[A-Z]{3}$/ },
	},
	{ _id: false },
);

const deliverySchema = new mongoose.Schema(
	{
		fullName: { type: String, required: true, trim: true, maxLength: 120 },
		phone: { type: String, required: true, trim: true, maxLength: 30 },
		address: { type: String, required: true, trim: true, maxLength: 200 },
		city: { type: String, required: true, trim: true, maxLength: 100 },
		province: { type: String, required: true, trim: true, maxLength: 100 },
		notes: { type: String, default: "", trim: true, maxLength: 500 },
	},
	{ _id: false },
);

const paymentSchema = new mongoose.Schema(
	{
		method: {
			type: String,
			enum: ["cash_on_delivery", "online"],
			default: "cash_on_delivery",
			required: true,
		},
		provider: {
			type: String,
			enum: ["cod", "esewa", "khalti", "stripe", "paypal"],
			default: "cod",
			required: true,
		},
		status: {
			type: String,
			enum: ["due_on_delivery", "pending", "authorized", "paid", "failed", "refunded"],
			default: "due_on_delivery",
			required: true,
		},
		providerReference: { type: String, default: "", maxLength: 200 },
		paidAt: { type: Date, default: null },
	},
	{ _id: false },
);

const statusHistorySchema = new mongoose.Schema(
	{
		status: { type: String, enum: ORDER_STATUSES, required: true },
		actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
		note: { type: String, default: "", maxLength: 300 },
		at: { type: Date, default: Date.now, required: true },
	},
	{ _id: false },
);

const orderSchema = new mongoose.Schema(
	{
		buyer: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
			index: true,
		},
		seller: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
			index: true,
		},
		store: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Store",
			required: true,
		},
		storeName: { type: String, required: true, trim: true, maxLength: 80 },
		receiptNumber: { type: String, required: true, unique: true },
		checkoutRequestId: { type: String, required: true, maxLength: 80 },
		items: { type: [orderItemSchema], required: true, validate: [(items) => items.length > 0, "An order needs at least one item"] },
		currency: { type: String, required: true, match: /^[A-Z]{3}$/ },
		subtotalMinor: { type: Number, required: true, min: 1 },
		totalMinor: { type: Number, required: true, min: 1 },
		delivery: { type: deliverySchema, required: true },
		payment: { type: paymentSchema, required: true, default: () => ({}) },
		status: { type: String, enum: ORDER_STATUSES, default: "pending", required: true },
		statusHistory: { type: [statusHistorySchema], default: [] },
	},
	{ timestamps: true },
);

orderSchema.index({ buyer: 1, createdAt: -1, _id: -1 });
orderSchema.index({ seller: 1, status: 1, createdAt: -1, _id: -1 });
orderSchema.index(
	{ buyer: 1, checkoutRequestId: 1, store: 1, currency: 1 },
	{ unique: true },
);

const Order = mongoose.model("Order", orderSchema);

export default Order;
