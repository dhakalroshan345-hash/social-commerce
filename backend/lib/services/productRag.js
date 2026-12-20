
import mongoose from "mongoose";
import Product from "../../models/product.model.js";

const getConfig = () => {
	const apiKey = process.env.GEMINI_API_KEY?.trim();
	const model = process.env.GEMINI_EMBEDDING_MODEL?.trim() || "gemini-embedding-001";
	const dimensions = Number(process.env.GEMINI_EMBEDDING_DIMENSIONS || 768);
	const indexName = process.env.MONGODB_VECTOR_INDEX?.trim() || "product_vector_index";

	if (!Number.isInteger(dimensions) || dimensions < 1 || dimensions > 3072) {
		throw new Error("GEMINI_EMBEDDING_DIMENSIONS must be between 1 and 3072");
	}

	if (!/^[A-Za-z0-9_-]{1,64}$/.test(indexName)) {
		throw new Error("MONGODB_VECTOR_INDEX must be a valid index name");
	}

	return { apiKey, model, dimensions, indexName };
};

export const isProductRagConfigured = () => {
	return Boolean(process.env.GEMINI_API_KEY?.trim());
};

export const buildProductKnowledgeText = (product) =>
	[
		product.name?.trim(),
		product.category && `Category: ${product.category}`,
		product.description?.trim(),
	]
		.filter(Boolean)
		.join("\n")
		.slice(0, 4000);

const parseResponse = async (response, operation) => {
	const raw = await response.text();
	let data = {};

	if (raw) {
		try {
			data = JSON.parse(raw);
		} catch {
			data = {};
		}
	}

	if (!response.ok) {
		const message =
			data.error?.message ||
			data.error ||
			`${operation} failed with HTTP ${response.status}`;

		const error = new Error(message);
		error.status = response.status;
		throw error;
	}

	return data;
};

const createEmbeddings = async (texts, taskType) => {
	const config = getConfig();

	if (!config.apiKey) {
		throw new Error("GEMINI_API_KEY is required for product embeddings");
	}

	if (!Array.isArray(texts) || !texts.length || texts.some((text) => !text?.trim())) {
		throw new Error("Product embedding text cannot be empty");
	}

	const embeddings = [];

	for (let start = 0; start < texts.length; start += 100) {
		const batch = texts.slice(start, start + 100);

		const response = await fetch(
			`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:batchEmbedContents`,
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"x-goog-api-key": config.apiKey,
				},
				body: JSON.stringify({
					requests: batch.map((text) => ({
						model: `models/${config.model}`,
						content: {
							parts: [{ text }],
						},
						taskType,
						outputDimensionality: config.dimensions,
					})),
				}),
				signal: AbortSignal.timeout(60000),
			},
		);

		const data = await parseResponse(response, "Gemini embeddings");

		if (
			!Array.isArray(data.embeddings) ||
			data.embeddings.length !== batch.length
		) {
			throw new Error("Gemini returned an invalid embedding response");
		}

		for (const item of data.embeddings) {
			const vector = item.values;

			if (
				!Array.isArray(vector) ||
				vector.length !== config.dimensions ||
				vector.some((value) => !Number.isFinite(value))
			) {
				throw new Error(
					"Gemini returned an embedding with an invalid dimension or value",
				);
			}

			embeddings.push(vector);
		}
	}

	return embeddings;
};

export const indexProducts = async (products) => {
	if (!Array.isArray(products) || !products.length) return 0;

	const validProducts = products.filter(
		(product) =>
			product?._id &&
			product.status === "active" &&
			product.store,
	);

	if (!validProducts.length) return 0;

	const texts = validProducts.map(buildProductKnowledgeText);
	const embeddings = await createEmbeddings(texts, "RETRIEVAL_DOCUMENT");

	const operations = validProducts.map((product, index) => ({
		updateOne: {
			filter: {
				_id: product._id,
				status: "active",
			},
			update: {
				$set: {
					embedding: embeddings[index],
				},
			},
		},
	}));

	const result = await Product.bulkWrite(operations, { ordered: false });

	return result.modifiedCount + result.upsertedCount;
};

export const indexProduct = async (product) => {
	return indexProducts([product]);
};

export const deleteProductEmbedding = async (productId) => {
	if (!productId || !mongoose.isValidObjectId(productId)) return;

	await Product.updateOne(
		{ _id: productId },
		{ $unset: { embedding: 1 } },
	);
};

export const searchProductEmbeddings = async (
	query,
	{
		category,
		currency,
		storeId,
		minPriceMinor,
		maxPriceMinor,
		limit = 64,
	} = {},
) => {
	const config = getConfig();

	if (!config.apiKey) return [];
	if (typeof query !== "string" || !query.trim()) return [];

	if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
		throw new Error("Semantic product search limit must be between 1 and 100");
	}

	const [vector] = await createEmbeddings(
		[query.trim().slice(0, 1000)],
		"RETRIEVAL_QUERY",
	);

	const filter = {
		status: { $eq: "active" },
		stock: { $gt: 0 },
	};

	if (category) {
		filter.category = { $eq: category };
	}

	if (currency) {
		filter.currency = { $eq: currency };
	}

	if (storeId) {
		if (!mongoose.isValidObjectId(storeId)) return [];
		filter.store = { $eq: new mongoose.Types.ObjectId(storeId) };
	}

	if (minPriceMinor !== undefined || maxPriceMinor !== undefined) {
		filter.priceMinor = {};

		if (minPriceMinor !== undefined) {
			filter.priceMinor.$gte = minPriceMinor;
		}

		if (maxPriceMinor !== undefined) {
			filter.priceMinor.$lte = maxPriceMinor;
		}
	}

	const products = await Product.aggregate([
		{
			$vectorSearch: {
				index: config.indexName,
				path: "embedding",
				queryVector: vector,
				numCandidates: Math.max(limit * 15, 100),
				limit,
				filter,
			},
		},
		{
			$project: {
				_id: 1,
			},
		},
	]);

	return products.map((product) => String(product._id));
};
