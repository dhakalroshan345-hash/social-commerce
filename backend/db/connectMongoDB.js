import mongoose from "mongoose";

const connectMongoDB = async () => {
	const mongoUri = process.env.MONGO_URI || process.env.MONGO_URL;
	if (!mongoUri) {
		throw new Error("MongoDB connection string is required (MONGO_URI).");
	}

	const conn = await mongoose.connect(mongoUri);
	console.log(`MongoDB connected: ${conn.connection.host}`);
};

export default connectMongoDB;
