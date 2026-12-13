import test from "node:test";
import assert from "node:assert/strict";
import {
	buildProductKnowledgeText,
	indexProducts,
	searchProductEmbeddings,
	toQdrantPointId,
} from "./productRag.js";

test("product knowledge text combines searchable product facts without exceeding its input bound", () => {
	assert.equal(
		buildProductKnowledgeText({
			name: "Trail Jacket",
			category: "fashion",
			description: "A waterproof jacket for hiking.",
		}),
		"Trail Jacket\nCategory: fashion\nA waterproof jacket for hiking.",
	);
	assert.equal(buildProductKnowledgeText({ name: "x".repeat(5000) }).length, 4000);
});

test("Qdrant point IDs are deterministic UUIDs derived from product IDs", () => {
	const first = toQdrantPointId("507f1f77bcf86cd799439011");
	assert.match(first, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){2}[0-9a-f]{4}-[0-9a-f]{12}$/);
	assert.equal(first, toQdrantPointId("507f1f77bcf86cd799439011"));
	assert.notEqual(first, toQdrantPointId("507f1f77bcf86cd799439012"));
});

test("product indexing creates a dimension-matched collection and upserts current catalog facts", async () => {
	const originalFetch = globalThis.fetch;
	const originalEnvironment = {
		OLLAMA_ENDPOINT: process.env.OLLAMA_ENDPOINT,
		OLLAMA_EMBEDDING_MODEL: process.env.OLLAMA_EMBEDDING_MODEL,
		QDRANT_URL: process.env.QDRANT_URL,
		QDRANT_API_KEY: process.env.QDRANT_API_KEY,
		QDRANT_COLLECTION: process.env.QDRANT_COLLECTION,
	};
	let collectionCreated = false;
	let vectorSize;
	let upsertBody;
	const indexedFields = new Set();
	process.env.OLLAMA_ENDPOINT = "http://ollama.test";
	process.env.OLLAMA_EMBEDDING_MODEL = "nomic-embed-text";
	process.env.QDRANT_URL = "http://qdrant.test";
	process.env.QDRANT_API_KEY = "";
	process.env.QDRANT_COLLECTION = "rag-index-test";

	globalThis.fetch = async (url, options = {}) => {
		const address = String(url);
		const method = options.method || "GET";
		if (address.endsWith("/api/embed")) {
			return new Response(JSON.stringify({ embeddings: [[0.1, 0.2]] }), { status: 200 });
		}
		if (address.endsWith("/collections/rag-index-test") && method === "GET") {
			if (!collectionCreated) {
				return new Response(JSON.stringify({ status: { error: "Not found" } }), { status: 404 });
			}
			return new Response(
				JSON.stringify({
					result: {
						config: { params: { vectors: { size: vectorSize } } },
						payload_schema: Object.fromEntries([...indexedFields].map((field) => [field, {}])),
					},
				}),
				{ status: 200 },
			);
		}
		if (address.endsWith("/collections/rag-index-test") && method === "PUT") {
			collectionCreated = true;
			vectorSize = JSON.parse(options.body).vectors.size;
			return new Response(JSON.stringify({ result: true }), { status: 200 });
		}
		if (address.includes("/collections/rag-index-test/index?wait=true")) {
			indexedFields.add(JSON.parse(options.body).field_name);
			return new Response(JSON.stringify({ result: true }), { status: 200 });
		}
		if (address.includes("/collections/rag-index-test/points?wait=true") && method === "PUT") {
			upsertBody = JSON.parse(options.body);
			return new Response(JSON.stringify({ result: { status: "completed" } }), { status: 200 });
		}
		throw new Error(`Unexpected request: ${method} ${address}`);
	};

	try {
		const indexedCount = await indexProducts([{
			_id: "507f1f77bcf86cd799439011",
			name: "Trail Jacket",
			description: "Waterproof outdoor layer",
			category: "fashion",
			store: "507f191e810c19729de860ea",
			currency: "USD",
			priceMinor: 7900,
			stock: 4,
			status: "active",
		}]);
		assert.equal(indexedCount, 1);
		assert.equal(vectorSize, 2);
		assert.equal(indexedFields.size, 6);
		assert.equal(upsertBody.points[0].payload.productId, "507f1f77bcf86cd799439011");
		assert.equal(upsertBody.points[0].payload.storeId, "507f191e810c19729de860ea");
		assert.equal(upsertBody.points[0].payload.priceMinor, 7900);
	} finally {
		globalThis.fetch = originalFetch;
		for (const [key, value] of Object.entries(originalEnvironment)) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	}
});

test("semantic product search embeds the query and scopes Qdrant retrieval by current filters", async () => {
	const originalFetch = globalThis.fetch;
	const originalEnvironment = {
		OLLAMA_ENDPOINT: process.env.OLLAMA_ENDPOINT,
		OLLAMA_EMBEDDING_MODEL: process.env.OLLAMA_EMBEDDING_MODEL,
		QDRANT_URL: process.env.QDRANT_URL,
		QDRANT_COLLECTION: process.env.QDRANT_COLLECTION,
	};
	let queryBody;
	process.env.OLLAMA_ENDPOINT = "http://ollama.test";
	process.env.OLLAMA_EMBEDDING_MODEL = "nomic-embed-text";
	process.env.QDRANT_URL = "http://qdrant.test";
	process.env.QDRANT_COLLECTION = "rag-test";

	globalThis.fetch = async (url, options = {}) => {
		const address = String(url);
		if (address.endsWith("/api/embed")) {
			assert.deepEqual(JSON.parse(options.body), {
				model: "nomic-embed-text",
				input: ["comfortable hiking jacket"],
			});
			return new Response(JSON.stringify({ embeddings: [[0.1, 0.2, 0.3]] }), { status: 200 });
		}
		if (address.endsWith("/collections/rag-test")) {
			return new Response(
				JSON.stringify({
					result: {
						config: { params: { vectors: { size: 3 } } },
						payload_schema: {},
					},
				}),
				{ status: 200 },
			);
		}
		if (address.endsWith("/collections/rag-test/points/query")) {
			queryBody = JSON.parse(options.body);
			return new Response(
				JSON.stringify({
					result: { points: [{ payload: { productId: "product-1" } }] },
				}),
				{ status: 200 },
			);
		}
		throw new Error(`Unexpected request: ${address}`);
	};

	try {
		const ids = await searchProductEmbeddings("comfortable hiking jacket", {
			category: "fashion",
			currency: "USD",
			storeId: "store-1",
			minPriceMinor: 1000,
			maxPriceMinor: 5000,
		});
		assert.deepEqual(ids, ["product-1"]);
		assert.deepEqual(queryBody.filter.must, [
			{ key: "status", match: { value: "active" } },
			{ key: "stock", range: { gt: 0 } },
			{ key: "category", match: { value: "fashion" } },
			{ key: "currency", match: { value: "USD" } },
			{ key: "storeId", match: { value: "store-1" } },
			{ key: "priceMinor", range: { gte: 1000, lte: 5000 } },
		]);
	} finally {
		globalThis.fetch = originalFetch;
		for (const [key, value] of Object.entries(originalEnvironment)) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	}
});
