import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import Product from "../models/product.model.js";
import Store from "../models/store.model.js";
import { PRODUCT_CATEGORIES } from "../lib/utils/productCategories.js";
import {
	deleteProductEmbedding,
	indexProduct,
	isProductRagConfigured,
} from "../lib/services/productRag.js";

const PRODUCT_FIELDS = new Set([
	"name",
	"description",
	"category",
	"presentationType",
	"priceMinor",
	"currency",
	"stock",
	"imageUrl",
	"imageData",
]);

const productIndexTasks = new Map();

const queueProductIndexTask = (productId, operation, label) => {
	const id = String(productId);
	const previous = productIndexTasks.get(id) || Promise.resolve();
	const current = previous.catch(() => {}).then(operation);
	productIndexTasks.set(id, current);
	void current
		.catch((error) => console.error(`${label} ${id}:`, error.message))
		.finally(() => {
			if (productIndexTasks.get(id) === current) productIndexTasks.delete(id);
		});
};

const queueProductIndexing = (product) => {
	try {
		if (!isProductRagConfigured()) return;
		queueProductIndexTask(
			product._id,
			() => indexProduct(product),
			"Could not index product for semantic search",
		);
	} catch (error) {
		console.error(`Could not queue product ${product._id} for semantic search:`, error.message);
	}
};

const queueProductRemoval = (productId) => {
	queueProductIndexTask(
		productId,
		() => deleteProductEmbedding(productId),
		"Could not remove product from semantic search",
	);
};

const validateProductInput = (body, partial = false) => {
	if (!body || typeof body !== "object" || Array.isArray(body)) {
		return { error: "Product details are required" };
	}

	const keys = Object.keys(body);
	if (keys.some((key) => !PRODUCT_FIELDS.has(key)) || (partial && keys.length === 0)) {
		return { error: "Product details contain unsupported fields" };
	}

	const result = {};
	for (const key of keys) {
		const value = body[key];

		if (key === "name" || key === "category" || key === "description") {
			if (typeof value !== "string") {
				return { error: `Invalid ${key}` };
			}
			const normalized = value.trim();
			const valid =
				key === "name"
					? normalized.length >= 2 && normalized.length <= 120
					: key === "category"
						? PRODUCT_CATEGORIES.includes(normalized.toLowerCase())
						: normalized.length <= 3000;
			if (!valid) {
				return {
					error:
						key === "category"
							? "Choose a supported product category"
							: `Invalid ${key}`,
				};
			}
			result[key] = key === "category" ? normalized.toLowerCase() : normalized;
			continue;
		}

		if (key === "presentationType") {
			if (!["auto", "apparel", "footwear"].includes(value)) {
				return { error: "Presentation must be auto, apparel, or footwear" };
			}
			result.presentationType = value;
			continue;
		}

		if (key === "priceMinor" || key === "stock") {
			const maximum = key === "priceMinor" ? 100000000000 : 1000000000;
			const minimum = key === "priceMinor" ? 1 : 0;
			if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
				return { error: `Invalid ${key}` };
			}
			result[key] = value;
			continue;
		}

		if (key === "currency") {
			if (typeof value !== "string" || !/^[A-Z]{3}$/.test(value)) {
				return { error: "Currency must be a three-letter uppercase code" };
			}
			result.currency = value;
			continue;
		}

		if (key === "imageUrl") {
			if (typeof value !== "string" || value.length > 2048) {
				return { error: "Invalid image URL" };
			}
			if (value) {
				try {
					if (new URL(value).protocol !== "https:") {
						return { error: "Product images must use HTTPS" };
					}
				} catch {
					return { error: "Invalid image URL" };
				}
			}
			result.imageUrl = value;
			continue;
		}

		if (key === "imageData") {
			if (
				typeof value !== "string" ||
				value.length > 4200000 ||
				!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
			) {
				return { error: "Upload a valid JPEG, PNG, or WebP product image up to 3 MB" };
			}
			result.imageData = value;
		}
	}

	if (result.imageData && result.imageUrl) {
		return { error: "Provide either a product image upload or image URL, not both" };
	}

	if (!partial && (!result.name || !result.category || !result.priceMinor)) {
		return { error: "Name, category, and price are required" };
	}

	return { value: result };
};

const parseCursor = (cursor) => {
	if (!cursor) return null;
	if (typeof cursor !== "string" || cursor.length > 256) return undefined;

	try {
		const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
		if (
			!value ||
			typeof value.createdAt !== "string" ||
			!Number.isFinite(Date.parse(value.createdAt)) ||
			!mongoose.isValidObjectId(value.id)
		) {
			return undefined;
		}
		return { createdAt: new Date(value.createdAt), id: value.id };
	} catch {
		return undefined;
	}
};

export const listProducts = async (req, res) => {
	const limit = Number(req.query.limit ?? 20);
	const { q, category, cursor, storeSlug } = req.query;
	const parsedCursor = parseCursor(cursor);

	if (!Number.isInteger(limit) || limit < 1 || limit > 40) {
		return res.status(400).json({ error: "Limit must be between 1 and 40" });
	}
	if (cursor && !parsedCursor) {
		return res.status(400).json({ error: "Invalid pagination cursor" });
	}
	if (
		storeSlug !== undefined &&
		(typeof storeSlug !== "string" || !storeSlug.trim() || storeSlug.length > 100)
	) {
		return res.status(400).json({ error: "Invalid store slug" });
	}
	if (q !== undefined && (typeof q !== "string" || q.trim().length > 100)) {
		return res.status(400).json({ error: "Search text must be 100 characters or fewer" });
	}
	if (
		category !== undefined &&
		(typeof category !== "string" ||
			!PRODUCT_CATEGORIES.includes(category.trim().toLowerCase()))
	) {
		return res.status(400).json({ error: "Invalid category" });
	}

	try {
		const filter = { status: "active" };
		if (q?.trim()) filter.$text = { $search: q.trim() };
		if (category?.trim()) filter.category = category.trim().toLowerCase();
		if (parsedCursor) {
			filter.$or = [
				{ createdAt: { $lt: parsedCursor.createdAt } },
				{ createdAt: parsedCursor.createdAt, _id: { $lt: parsedCursor.id } },
			];
		}
		if (storeSlug) {
			const store = await Store.findOne({
				slug: storeSlug.trim().toLowerCase(),
				status: "active",
			}).select("_id");
			if (!store) return res.status(404).json({ error: "Store not found" });
			filter.store = store._id;
		}

		const products = await Product.find(filter)
			.sort({ createdAt: -1, _id: -1 })
			.limit(limit + 1)
			.select("store name description category presentationType priceMinor currency stock imageUrl createdAt")
			.populate("store", "name slug owner")
			.lean();

		const hasMore = products.length > limit;
		const items = hasMore ? products.slice(0, limit) : products;
		const last = items[items.length - 1];
		const nextCursor =
			hasMore && last
				? Buffer.from(
						JSON.stringify({ createdAt: last.createdAt.toISOString(), id: last._id }),
					).toString("base64url")
				: null;

		return res.status(200).json({ items, nextCursor });
	} catch (error) {
		console.error("List products error:", error);
		return res.status(500).json({ error: "Could not load products" });
	}
};

export const listMyProducts = async (req, res) => {
	const limit = Number(req.query.limit ?? 20);
	const parsedCursor = parseCursor(req.query.cursor);

	if (!Number.isInteger(limit) || limit < 1 || limit > 40) {
		return res.status(400).json({ error: "Limit must be between 1 and 40" });
	}
	if (req.query.cursor && !parsedCursor) {
		return res.status(400).json({ error: "Invalid pagination cursor" });
	}

	try {
		const store = await Store.findOne({ owner: req.user._id }).select("_id");
		if (!store) return res.status(200).json({ items: [], nextCursor: null });

		const filter = { store: store._id, status: "active" };
		if (parsedCursor) {
			filter.$or = [
				{ createdAt: { $lt: parsedCursor.createdAt } },
				{ createdAt: parsedCursor.createdAt, _id: { $lt: parsedCursor.id } },
			];
		}

		const products = await Product.find(filter)
			.sort({ createdAt: -1, _id: -1 })
			.limit(limit + 1)
			.select("name description category presentationType priceMinor currency stock imageUrl createdAt")
			.lean();
		const hasMore = products.length > limit;
		const items = hasMore ? products.slice(0, limit) : products;
		const last = items[items.length - 1];
		const nextCursor =
			hasMore && last
				? Buffer.from(
						JSON.stringify({ createdAt: last.createdAt.toISOString(), id: last._id }),
					).toString("base64url")
				: null;

		return res.status(200).json({ items, nextCursor });
	} catch (error) {
		console.error("List seller products error:", error);
		return res.status(500).json({ error: "Could not load products" });
	}
};

export const getProduct = async (req, res) => {
	if (!mongoose.isValidObjectId(req.params.productId)) {
		return res.status(400).json({ error: "Invalid product ID" });
	}

	try {
		const product = await Product.findOne({
			_id: req.params.productId,
			status: "active",
		})
			.populate("store", "name slug owner")
			.lean();

		if (!product) return res.status(404).json({ error: "Product not found" });
		return res.status(200).json(product);
	} catch (error) {
		console.error("Get product error:", error);
		return res.status(500).json({ error: "Could not load product" });
	}
};

export const createProduct = async (req, res) => {
	const { value, error } = validateProductInput(req.body);
	if (error) return res.status(400).json({ error });

	try {
		const store = await Store.findOne({ owner: req.user._id, status: "active" }).select("_id");
		if (!store) {
			return res.status(409).json({ error: "Create an active store before listing products" });
		}

		const { imageData, ...productData } = value;
		if (imageData) {
			const uploaded = await cloudinary.uploader.upload(imageData, {
				folder: "twitter-clone/products",
				resource_type: "image",
			});
			productData.imageUrl = uploaded.secure_url;
		}
		const product = await Product.create({ ...productData, store: store._id });
		queueProductIndexing(product);
		return res.status(201).json(product);
	} catch (error) {
		console.error("Create product error:", error);
		return res.status(500).json({ error: "Could not create product" });
	}
};

export const updateProduct = async (req, res) => {
	if (!mongoose.isValidObjectId(req.params.productId)) {
		return res.status(400).json({ error: "Invalid product ID" });
	}

	const { value, error } = validateProductInput(req.body, true);
	if (error) return res.status(400).json({ error });

	try {
		const store = await Store.findOne({ owner: req.user._id }).select("_id");
		if (!store) return res.status(404).json({ error: "Product not found" });

		const { imageData, ...productData } = value;
		if (imageData) {
			const uploaded = await cloudinary.uploader.upload(imageData, {
				folder: "twitter-clone/products",
				resource_type: "image",
			});
			productData.imageUrl = uploaded.secure_url;
		}
		const product = await Product.findOneAndUpdate(
			{ _id: req.params.productId, store: store._id, status: "active" },
			{ $set: productData },
			{ new: true, runValidators: true },
		);
		if (!product) return res.status(404).json({ error: "Product not found" });
		queueProductIndexing(product);
		return res.status(200).json(product);
	} catch (error) {
		console.error("Update product error:", error);
		return res.status(500).json({ error: "Could not update product" });
	}
};

export const archiveProduct = async (req, res) => {
	if (!mongoose.isValidObjectId(req.params.productId)) {
		return res.status(400).json({ error: "Invalid product ID" });
	}

	try {
		const store = await Store.findOne({ owner: req.user._id }).select("_id");
		if (!store) return res.status(404).json({ error: "Product not found" });

		const product = await Product.findOneAndUpdate(
			{ _id: req.params.productId, store: store._id, status: "active" },
			{ $set: { status: "archived" } },
			{ new: true },
		);
		if (!product) return res.status(404).json({ error: "Product not found" });
		queueProductRemoval(product._id);
		return res.status(200).json({ message: "Product archived" });
	} catch (error) {
		console.error("Archive product error:", error);
		return res.status(500).json({ error: "Could not archive product" });
	}
};
