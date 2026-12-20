
import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Product from "../../models/product.model.js";
import {
	buildProductKnowledgeText,
	indexProducts,
	searchProductEmbeddings,
} from "./productRag.js";

test("product knowledge text combines searchable product facts", () => {
	assert.equal(
		buildProductKnowledgeText({
			name: "Trail Jacket",
			category: "fashion",
			description: "A waterproof jacket for hiking.",
		}),
		"Trail Jacket\nCategory: fashion\nA waterproof jacket for hiking.",
	);

	assert.equal(
		buildProductKnowledgeText({ name: "x".repeat(5000) }).length,
		4000,
	);
});

test("product indexing generates Gemini embeddings and saves them to MongoDB", async (t) => {
	const originalFetch = globalThis.fetch;
	const originalBulkWrite = Product.bulkWrite;
	const originalEnvironment = {
		GEMINI_API_KEY: process.env.GEMINI_API_KEY,
		GEMINI_EMBEDDING_MODEL: process.env.GEMINI_EMBEDDING_MODEL,
		GEMINI_EMBEDDING_DIMENSIONS: process.env.GEMINI_EMBEDDING_DIMENSIONS,
	};

	t.after(() => {
		globalThis.fetch = originalFetch;
		Product.bulkWrite = originalBulkWrite;

		for (const [key, value] of Object.entries(originalEnvironment)) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	});

	process.env.GEMINI_API_KEY = "test-api-key";
	process.env.GEMINI_EMBEDDING_MODEL = "gemini-embedding-001";
	process.env.GEMINI_EMBEDDING_DIMENSIONS = "3";

	let requestBody;
	let bulkOperations;

	globalThis.fetch = async (url, options) => {
		assert.match(String(url), /batchEmbedContents/);
		assert.equal(options.method, "POST");
		assert.equal(options.headers["x-goog-api-key"], "test-api-key");

		requestBody = JSON.parse(options.body);

		return new Response(
			JSON.stringify({
				embeddings: [{ values: [0.1, 0.2, 0.3] }],
			}),
			{ status: 200 },
		);
	};

	Product.bulkWrite = async (operations) => {
		bulkOperations = operations;
		return { modifiedCount: 1, upsertedCount: 0 };
	};

	const product = {
		_id: new mongoose.Types.ObjectId(),
		name: "Trail Jacket",
		description: "Waterproof outdoor layer",
		category: "fashion",
		store: new mongoose.Types.ObjectId(),
		status: "active",
	};

	const indexedCount = await indexProducts([product]);

	assert.equal(indexedCount, 1);
	assert.equal(requestBody.requests[0].taskType, "RETRIEVAL_DOCUMENT");
	assert.equal(requestBody.requests[0].outputDimensionality, 3);
	assert.equal(bulkOperations.length, 1);
	assert.deepEqual(
		bulkOperations[0].updateOne.update.$set.embedding,
		[0.1, 0.2, 0.3],
	);
	assert.equal(
		String(bulkOperations[0].updateOne.filter._id),
		String(product._id),
	);
});

test("semantic search generates a Gemini query embedding and uses MongoDB Vector Search", async (t) => {
	const originalFetch = globalThis.fetch;
	const originalAggregate = Product.aggregate;
	const originalEnvironment = {
		GEMINI_API_KEY: process.env.GEMINI_API_KEY,
		GEMINI_EMBEDDING_MODEL: process.env.GEMINI_EMBEDDING_MODEL,
		GEMINI_EMBEDDING_DIMENSIONS: process.env.GEMINI_EMBEDDING_DIMENSIONS,
		MONGODB_VECTOR_INDEX: process.env.MONGODB_VECTOR_INDEX,
	};

	t.after(() => {
		globalThis.fetch = originalFetch;
		Product.aggregate = originalAggregate;

		for (const [key, value] of Object.entries(originalEnvironment)) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	});

	process.env.GEMINI_API_KEY = "test-api-key";
	process.env.GEMINI_EMBEDDING_MODEL = "gemini-embedding-001";
	process.env.GEMINI_EMBEDDING_DIMENSIONS = "3";
	process.env.MONGODB_VECTOR_INDEX = "product_vector_index";

	let requestBody;
	let aggregationPipeline;

	globalThis.fetch = async (url, options) => {
		assert.match(String(url), /batchEmbedContents/);

		requestBody = JSON.parse(options.body);

		return new Response(
			JSON.stringify({
				embeddings: [{ values: [0.1, 0.2, 0.3] }],
			}),
			{ status: 200 },
		);
	};

	Product.aggregate = async (pipeline) => {
		aggregationPipeline = pipeline;

		return [
			{ _id: new mongoose.Types.ObjectId("507f1f77bcf86cd799439011") },
		];
	};

	const ids = await searchProductEmbeddings(
		"comfortable hiking jacket",
		{
			category: "fashion",
			currency: "USD",
			storeId: "507f191e810c19729de860ea",
			minPriceMinor: 1000,
			maxPriceMinor: 5000,
		},
	);

	assert.deepEqual(ids, ["507f1f77bcf86cd799439011"]);
	assert.equal(requestBody.requests[0].taskType, "RETRIEVAL_QUERY");

	const vectorSearch = aggregationPipeline[0].$vectorSearch;

	assert.equal(vectorSearch.index, "product_vector_index");
	assert.equal(vectorSearch.path, "embedding");
	assert.deepEqual(vectorSearch.queryVector, [0.1, 0.2, 0.3]);

	assert.deepEqual(vectorSearch.filter, {
		status: { $eq: "active" },
		stock: { $gt: 0 },
		category: { $eq: "fashion" },
		currency: { $eq: "USD" },
		store: {
			$eq: new mongoose.Types.ObjectId("507f191e810c19729de860ea"),
		},
		priceMinor: { $gte: 1000, $lte: 5000 },
	});

	assert.deepEqual(aggregationPipeline[1], {
		$project: { _id: 1 },
	});
});

test("semantic search returns an empty array when Gemini is not configured", async (t) => {
	const originalKey = process.env.GEMINI_API_KEY;

	t.after(() => {
		if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
		else process.env.GEMINI_API_KEY = originalKey;
	});

	delete process.env.GEMINI_API_KEY;

	const result = await searchProductEmbeddings("summer clothes");

	assert.deepEqual(result, []);
});
