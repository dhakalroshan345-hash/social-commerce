import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
	{
		from: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
		to: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
		post: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Post",
		},
		order: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Order",
		},
		type: {
			type: String,
			required: true,
			enum: ["follow", "like", "order"],
		},
		status: {
			type: String,
			enum: ["pending", "accepted", "preparing", "packed", "shipped", "delivered", "cancelled"],
		},
		recipientRole: {
			type: String,
			enum: ["buyer", "seller"],
		},
		message: {
			type: String,
			maxLength: 300,
		},
		read: {
			type: Boolean,
			default: false,
		},
	},
	{ timestamps: true }
);

notificationSchema.index({ to: 1, createdAt: -1 });

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;
