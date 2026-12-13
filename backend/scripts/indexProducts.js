import dotenv from "dotenv";
import mongoose from "mongoose";
import connectMongoDB from "../db/connectMongoDB.js";
import Product from "../models/product.model.js";
import { indexProducts, isProductRagConfigured } from "../lib/services/productRag.js";

dotenv.config();

const BATCH_SIZE = 16;

const run = async () => {
	if (!isProductRagConfigured()) {
		throw new Error("Set OLLAMA_ENDPOINT and QDRANT_URL before indexing products");
	}
	await connectMongoDB();

	const cursor = Product.find({ status: "active" })
		.select("_id name description category store currency priceMinor stock status")
		.sort({ _id: 1 })
		.cursor({ batchSize: BATCH_SIZE });
	let batch = [];
	let indexed = 0;

	for await (const product of cursor) {
		batch.push(product);
		if (batch.length === BATCH_SIZE) {
			indexed += await indexProducts(batch);
			batch = [];
			console.log(`Indexed ${indexed} products`);
		}
	}
	if (batch.length) indexed += await indexProducts(batch);
	console.log(`Product RAG indexing complete: ${indexed} products`);
};

run()
	.catch((error) => {
		console.error("Product RAG indexing failed:", error.message);
		process.exitCode = 1;
	})
	.finally(() => mongoose.disconnect());
