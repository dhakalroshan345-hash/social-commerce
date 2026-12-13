import { createHash } from "node:crypto";

const INDEX_FIELDS = [
	["category", "keyword"],
	["storeId", "keyword"],
	["currency", "keyword"],
	["status", "keyword"],
	["priceMinor", "integer"],
	["stock", "integer"],
];
const collectionCache = new Set();

const getConfig = () => {
	const ollamaEndpoint = process.env.OLLAMA_ENDPOINT?.trim().replace(/\/+$/, "");
	const qdrantUrl = process.env.QDRANT_URL?.trim().replace(/\/+$/, "");
	const collection = process.env.QDRANT_COLLECTION?.trim() || "products";

	if (!/^[A-Za-z0-9_-]{1,64}$/.test(collection)) {
		throw new Error("QDRANT_COLLECTION must be 1-64 letters, numbers, underscores, or hyphens");
	}

	return {
		ollamaEndpoint,
		embeddingModel: process.env.OLLAMA_EMBEDDING_MODEL?.trim() || "nomic-embed-text",
		qdrantUrl,
		qdrantKey: process.env.QDRANT_API_KEY?.trim(),
		collection,
	};
};

export const isProductRagConfigured = () => {
	const { ollamaEndpoint, qdrantUrl } = getConfig();
	return Boolean(ollamaEndpoint && qdrantUrl);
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

export const toQdrantPointId = (productId) => {
	const hex = createHash("sha256").update(String(productId)).digest("hex").slice(0, 32);
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
};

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
		const error = new Error(
			data.status?.error || data.error || `${operation} failed with HTTP ${response.status}`,
		);
		error.status = response.status;
		throw error;
	}
	return data;
};

const createEmbeddings = async (texts) => {
	const config = getConfig();
	if (!config.ollamaEndpoint) throw new Error("OLLAMA_ENDPOINT is required for product embeddings");
	if (!texts.length || texts.some((text) => !text)) {
		throw new Error("Product embedding text cannot be empty");
	}

	const response = await fetch(`${config.ollamaEndpoint}/api/embed`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ model: config.embeddingModel, input: texts }),
		signal: AbortSignal.timeout(60000),
	});
	const data = await parseResponse(response, "Ollama embeddings");
	if (
		!Array.isArray(data.embeddings) ||
		data.embeddings.length !== texts.length ||
		data.embeddings.some(
			(vector) =>
				!Array.isArray(vector) ||
				vector.length === 0 ||
				vector.some((value) => !Number.isFinite(value)),
		)
	) {
		throw new Error("Ollama returned an invalid embedding response");
	}
	return data.embeddings;
};

const qdrantRequest = async (config, path, options = {}) => {
	const response = await fetch(`${config.qdrantUrl}${path}`, {
		...options,
		headers: {
			"Content-Type": "application/json",
			...(config.qdrantKey && { "api-key": config.qdrantKey }),
			...options.headers,
		},
		signal: AbortSignal.timeout(15000),
	});
	return parseResponse(response, `Qdrant ${options.method || "GET"} ${path}`);
};

const collectionPath = (config) => `/collections/${encodeURIComponent(config.collection)}`;

const readCollection = async (config) => {
	try {
		const data = await qdrantRequest(config, collectionPath(config));
		return data.result;
	} catch (error) {
		if (error.status === 404) return null;
		throw error;
	}
};

const ensureCollection = async (config, vectorSize) => {
	const cacheKey = `${config.qdrantUrl}/${config.collection}/${vectorSize}`;
	if (collectionCache.has(cacheKey)) return;

	let collection = await readCollection(config);
	if (!collection) {
		try {
			await qdrantRequest(config, collectionPath(config), {
				method: "PUT",
				body: JSON.stringify({
					vectors: { size: vectorSize, distance: "Cosine" },
					on_disk_payload: true,
				}),
			});
		} catch (error) {
			if (error.status !== 409) throw error;
		}
		collection = await readCollection(config);
	}

	const configuredSize = collection?.config?.params?.vectors?.size;
	if (configuredSize !== vectorSize) {
		throw new Error(
			`Qdrant collection "${config.collection}" uses ${configuredSize} dimensions; the configured embedding model returns ${vectorSize}. Recreate the collection and reindex products after changing embedding models.`,
		);
	}

	const schema = collection.payload_schema || {};
	for (const [field, fieldSchema] of INDEX_FIELDS) {
		if (schema[field]) continue;
		await qdrantRequest(config, `${collectionPath(config)}/index?wait=true`, {
			method: "PUT",
			body: JSON.stringify({ field_name: field, field_schema: fieldSchema }),
		});
	}
	collectionCache.add(cacheKey);
};

const productPayload = (product) => ({
	productId: String(product._id),
	category: product.category,
	storeId: String(product.store?._id || product.store),
	currency: product.currency,
	priceMinor: product.priceMinor,
	stock: product.stock,
	status: product.status,
});

export const indexProducts = async (products) => {
	const config = getConfig();
	if (!config.ollamaEndpoint || !config.qdrantUrl) {
		throw new Error("Set OLLAMA_ENDPOINT and QDRANT_URL before indexing products");
	}
	if (!Array.isArray(products) || !products.length) return 0;

	const validProducts = products.filter(
		(product) => product?._id && product.status === "active" && product.store,
	);
	if (!validProducts.length) return 0;

	const texts = validProducts.map(buildProductKnowledgeText);
	const embeddings = await createEmbeddings(texts);
	await ensureCollection(config, embeddings[0].length);

	const points = validProducts.map((product, index) => ({
		id: toQdrantPointId(product._id),
		vector: embeddings[index],
		payload: productPayload(product),
	}));
	await qdrantRequest(config, `${collectionPath(config)}/points?wait=true`, {
		method: "PUT",
		body: JSON.stringify({ points }),
	});
	return points.length;
};

export const indexProduct = async (product) => indexProducts([product]);

export const deleteProductEmbedding = async (productId) => {
	const config = getConfig();
	if (!config.qdrantUrl || !productId) return;
	if (!(await readCollection(config))) return;
	await qdrantRequest(
		config,
		`${collectionPath(config)}/points/delete?wait=true`,
		{
			method: "POST",
			body: JSON.stringify({ points: [toQdrantPointId(productId)] }),
		},
	);
};

export const searchProductEmbeddings = async (query, {
	category,
	currency,
	storeId,
	minPriceMinor,
	maxPriceMinor,
	limit = 64,
} = {}) => {
	const config = getConfig();
	if (!config.ollamaEndpoint || !config.qdrantUrl) return [];
	if (typeof query !== "string" || !query.trim()) return [];
	if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
		throw new Error("Semantic product search limit must be between 1 and 100");
	}

	const collection = await readCollection(config);
	if (!collection) return [];

	const [vector] = await createEmbeddings([query.trim().slice(0, 1000)]);
	const dimension = collection.config?.params?.vectors?.size;
	if (dimension !== vector.length) {
		throw new Error(
			`Qdrant collection "${config.collection}" and the configured embedding model use different dimensions; reindex products after changing embedding models.`,
		);
	}

	const must = [
		{ key: "status", match: { value: "active" } },
		{ key: "stock", range: { gt: 0 } },
	];
	if (category) must.push({ key: "category", match: { value: category } });
	if (currency) must.push({ key: "currency", match: { value: currency } });
	if (storeId) must.push({ key: "storeId", match: { value: String(storeId) } });
	if (minPriceMinor !== undefined || maxPriceMinor !== undefined) {
		const range = {};
		if (minPriceMinor !== undefined) range.gte = minPriceMinor;
		if (maxPriceMinor !== undefined) range.lte = maxPriceMinor;
		must.push({ key: "priceMinor", range });
	}

	const data = await qdrantRequest(
		config,
		`${collectionPath(config)}/points/query`,
		{
			method: "POST",
			body: JSON.stringify({
				query: vector,
				filter: { must },
				limit,
				with_payload: ["productId"],
			}),
		},
	);
	const points = data.result?.points;
	if (!Array.isArray(points)) throw new Error("Qdrant returned an invalid product search response");
	return points
		.map((point) => point.payload?.productId)
		.filter((productId) => typeof productId === "string");
};
