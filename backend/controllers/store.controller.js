import Store from "../models/store.model.js";
import User from "../models/user.model.js";

const toSlug = (value) =>
	value
		.trim()
		.normalize("NFKC")
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, "-")
		.replace(/^-|-$/g, "");

export const getMyStore = async (req, res) => {
	try {
		const store = await Store.findOne({ owner: req.user._id }).lean();
		return res.status(200).json(store);
	} catch (error) {
		console.error("Get store error:", error);
		return res.status(500).json({ error: "Could not load store" });
	}
};

export const createStore = async (req, res) => {
	const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
	const description =
		typeof req.body?.description === "string"
			? req.body.description.trim()
			: "";

	if (name.length < 2 || name.length > 80 || description.length > 500) {
		return res.status(400).json({ error: "Invalid store name or description" });
	}

	const slug = toSlug(name);
	if (!slug) {
		return res.status(400).json({ error: "Store name must include letters or numbers" });
	}

	try {
		const existing = await Store.findOne({
			$or: [{ owner: req.user._id }, { slug }],
		}).select("owner slug");

		if (existing) {
			return res.status(409).json({
				error:
					existing.owner.toString() === req.user._id.toString()
						? "You already have a store"
						: "That store name is already in use",
			});
		}

		const store = await Store.create({
			owner: req.user._id,
			name,
			slug,
			description,
		});

		return res.status(201).json(store);
	} catch (error) {
		if (error.code === 11000) {
			return res.status(409).json({ error: "Store name is already in use" });
		}

		console.error("Create store error:", error);
		return res.status(500).json({ error: "Could not create store" });
	}
};

export const getStoreBySlug = async (req, res) => {
	try {
		const store = await Store.findOne({
			slug: req.params.slug.toLowerCase(),
			status: "active",
		})
			.select("name slug description owner createdAt")
			.populate("owner", "username profileImg")
			.lean();

		if (!store) {
			return res.status(404).json({ error: "Store not found" });
		}

		return res.status(200).json(store);
	} catch (error) {
		console.error("Get store by slug error:", error);
		return res.status(500).json({ error: "Could not load store" });
	}
};

export const getStoreForProfile = async (req, res) => {
	const username = req.params.username?.trim();
	if (!username || username.length > 30) {
		return res.status(400).json({ error: "Invalid username" });
	}

	try {
		const owner = await User.findOne({ username }).select("_id");
		if (!owner) return res.status(404).json({ error: "User not found" });

		const store = await Store.findOne({ owner: owner._id, status: "active" })
			.select("name slug description createdAt")
			.lean();
		return res.status(200).json(store);
	} catch (error) {
		console.error("Get profile store error:", error);
		return res.status(500).json({ error: "Could not load profile store" });
	}
};
