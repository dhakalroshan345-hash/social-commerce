import Order from "../../models/order.model.js";
import Post from "../../models/post.model.js";
import Product from "../../models/product.model.js";
import Store from "../../models/store.model.js";

const PRODUCT_FIELDS =
	"name description category priceMinor currency stock imageUrl status store createdAt";
const MAX_CANDIDATES = 100;
const DEFAULT_LIMIT = 8;

export const rankRecommendedProducts = (products, categoryWeights, limit = DEFAULT_LIMIT) =>
	products
		.map((product, index) => ({
			product,
			index,
			score: categoryWeights.get(product.category) || 0,
			createdAt: Date.parse(product.createdAt || "") || 0,
		}))
		.sort(
			(a, b) =>
				b.score - a.score ||
				b.createdAt - a.createdAt ||
				a.index - b.index,
		)
		.slice(0, limit)
		.map(({ product }) => product);

const addCategoryWeight = (weights, category, amount) => {
	if (!category) return;
	weights.set(category, (weights.get(category) || 0) + amount);
};

export const getProductRecommendations = async (user, { storeId, limit = DEFAULT_LIMIT } = {}) => {
	const likedPostIds = (user.likedPosts || []).slice(0, 200);
	const [likedPosts, orders, ownStoreIds] = await Promise.all([
		likedPostIds.length
			? Post.find({ _id: { $in: likedPostIds }, product: { $ne: null } })
					.select("product")
					.populate({
						path: "product",
						match: { status: "active" },
						select: "category",
					})
					.lean()
			: [],
		Order.find({ buyer: user._id })
			.sort({ createdAt: -1, _id: -1 })
			.limit(20)
			.select("items.product items.category")
			.lean(),
		Store.find({ owner: user._id }).distinct("_id"),
	]);

	const categoryWeights = new Map();
	const purchasedProductIds = new Set();
	for (const post of likedPosts) {
		addCategoryWeight(categoryWeights, post.product?.category, 2);
	}
	for (const order of orders) {
		for (const item of order.items) {
			addCategoryWeight(categoryWeights, item.category, 1);
			if (item.product) purchasedProductIds.add(String(item.product));
		}
	}
	const categories = [...categoryWeights.entries()]
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
		.slice(0, 3)
		.map(([category]) => category);

	const filter = { status: "active", stock: { $gt: 0 } };
	const ownStore = ownStoreIds.some((id) => String(id) === String(storeId));
	if (storeId && ownStore) {
		return {
			products: [],
			recommendationInfo: { personalized: categoryWeights.size > 0, categories },
		};
	}
	if (storeId) filter.store = storeId;
	else if (ownStoreIds.length) filter.store = { $nin: ownStoreIds };
	if (purchasedProductIds.size) filter._id = { $nin: [...purchasedProductIds] };

	const candidates = await Product.find(filter)
		.select(PRODUCT_FIELDS)
		.populate({
			path: "store",
			match: { status: "active" },
			select: "name slug owner status",
		})
		.sort({ createdAt: -1, _id: -1 })
		.limit(MAX_CANDIDATES)
		.lean();

	const eligibleProducts = candidates.filter(
		(product) =>
			product.store &&
			String(product.store.owner?._id || product.store.owner) !== String(user._id),
	);

	return {
		products: rankRecommendedProducts(eligibleProducts, categoryWeights, limit),
		recommendationInfo: {
			personalized: categories.length > 0,
			categories,
		},
	};
};
