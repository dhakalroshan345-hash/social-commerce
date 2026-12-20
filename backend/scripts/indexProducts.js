
import dotenv from "dotenv";
import mongoose from "mongoose";
import connectMongoDB from "../db/connectMongoDB.js";
import Product from "../models/product.model.js";
import {
	indexProducts,
	isProductRagConfigured,
} from "../lib/services/productRag.js";

dotenv.config();

const BATCH_SIZE = 16;

const run = async () => {
	if (!isProductRagConfigured()) {
		throw new Error("Set GEMINI_API_KEY in your root .env file before indexing products");
	}

	await connectMongoDB();

	const cursor = Product.find({
		status: "active",
		store: { $exists: true, $ne: null },
	})
		.select("_id name description category store status")
		.sort({ _id: 1 })
		.cursor({ batchSize: BATCH_SIZE });

	let batch = [];
	let processed = 0;

	for await (const product of cursor) {
		batch.push(product);

		if (batch.length === BATCH_SIZE) {
			await indexProducts(batch);
			processed += batch.length;

			console.log(`Processed ${processed} products`);
			batch = [];
		}
	}

	if (batch.length > 0) {
		await indexProducts(batch);
		processed += batch.length;
	}

	console.log(`Product RAG indexing complete: ${processed} products`);
};

run()
	.catch((error) => {
		console.error("Product RAG indexing failed:", error.message);
		process.exitCode = 1;
	})
	.finally(() => mongoose.disconnect());
