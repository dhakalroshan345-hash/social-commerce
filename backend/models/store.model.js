import mongoose from "mongoose";

const storeSchema = new mongoose.Schema(
	{
		owner: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
			unique: true,
		},
		name: {
			type: String,
			required: true,
			trim: true,
			maxLength: 80,
		},
		slug: {
			type: String,
			required: true,
			unique: true,
			lowercase: true,
			trim: true,
		},
		description: {
			type: String,
			default: "",
			maxLength: 500,
		},
		status: {
			type: String,
			enum: ["active", "suspended"],
			default: "active",
		},
	},
	{ timestamps: true }
);

const Store = mongoose.model("Store", storeSchema);

export default Store;
