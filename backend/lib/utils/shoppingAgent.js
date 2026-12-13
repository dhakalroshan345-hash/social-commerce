import { PRODUCT_CATEGORIES } from "./productCategories.js";

export const SHOPPING_ROOMS = [
	"atrium",
	"electronics",
	"gaming",
	"fashion",
	"home",
	"art",
	"beauty",
	"sports",
	"toys",
	"other",
];

const productProperties = {
	query: { type: "string", description: "Keywords to search for, up to 100 characters" },
	category: { type: "string", enum: PRODUCT_CATEGORIES },
	minPriceMinor: { type: "integer", minimum: 0 },
	maxPriceMinor: { type: "integer", minimum: 1 },
	currency: { type: "string", pattern: "^[A-Z]{3}$" },
};

const productIdProperty = {
	type: "string",
	pattern: "^[a-fA-F0-9]{24}$",
	description: "An ID from the available product results or the user's cart",
};

export const SHOPPING_TOOLS = [
	{
		type: "function",
		function: {
			name: "search_products",
			description: "Search active, in-stock products by keywords, category, price range, or currency.",
			parameters: {
				type: "object",
				properties: productProperties,
				additionalProperties: false,
			},
		},
	},
	{
		type: "function",
		function: {
			name: "recommend_products",
			description:
				"Recommend in-stock products based on the user's liked product posts and purchase categories, or show recent products when there is not enough history.",
			parameters: { type: "object", properties: {}, additionalProperties: false },
		},
	},
	{
		type: "function",
		function: {
			name: "add_to_cart",
			description: "Add an available product to the signed-in user's cart.",
			parameters: {
				type: "object",
				properties: {
					productId: productIdProperty,
					quantity: { type: "integer", minimum: 1, maximum: 99 },
				},
				required: ["productId"],
				additionalProperties: false,
			},
		},
	},
	{
		type: "function",
		function: {
			name: "update_cart_quantity",
			description: "Set the quantity of a product that is already in the user's cart.",
			parameters: {
				type: "object",
				properties: {
					productId: productIdProperty,
					quantity: { type: "integer", minimum: 1, maximum: 99 },
				},
				required: ["productId", "quantity"],
				additionalProperties: false,
			},
		},
	},
	{
		type: "function",
		function: {
			name: "remove_from_cart",
			description: "Remove a product from the signed-in user's cart.",
			parameters: {
				type: "object",
				properties: { productId: productIdProperty },
				required: ["productId"],
				additionalProperties: false,
			},
		},
	},
	{
		type: "function",
		function: {
			name: "get_cart",
			description: "Read the signed-in user's current cart.",
			parameters: { type: "object", properties: {}, additionalProperties: false },
		},
	},
	{
		type: "function",
		function: {
			name: "navigate_to_room",
			description: "Navigate the showroom to a department requested by the user.",
			parameters: {
				type: "object",
				properties: { room: { type: "string", enum: SHOPPING_ROOMS } },
				required: ["room"],
				additionalProperties: false,
			},
		},
	},
];

const isPlainObject = (value) =>
	value !== null && typeof value === "object" && !Array.isArray(value);

const hasOnlyKeys = (value, allowedKeys) =>
	Object.keys(value).every((key) => allowedKeys.includes(key));

export const parseToolArguments = (rawArguments) => {
	if (typeof rawArguments === "string") {
		if (rawArguments.length > 10000) {
			return { error: "Tool arguments are too large" };
		}
		try {
			rawArguments = JSON.parse(rawArguments);
		} catch {
			return { error: "Tool arguments are not valid JSON" };
		}
	}

	if (!isPlainObject(rawArguments)) {
		return { error: "Tool arguments must be a JSON object" };
	}
	return { value: rawArguments };
};

export const validateShoppingToolCall = (toolCall, availableProductIds = new Set()) => {
	const name = toolCall?.function?.name;
	const parsed = parseToolArguments(toolCall?.function?.arguments);
	if (parsed.error) return parsed;

	const args = parsed.value;
	const invalid = (error) => ({ error });

	if (name === "search_products") {
		if (!hasOnlyKeys(args, ["query", "category", "minPriceMinor", "maxPriceMinor", "currency"])) {
			return invalid("Search contains unsupported filters");
		}
		const value = {};
		if (args.query !== undefined) {
			if (typeof args.query !== "string" || args.query.trim().length > 100) {
				return invalid("Search text must be 100 characters or fewer");
			}
			if (args.query.trim()) value.query = args.query.trim();
		}
		if (args.category !== undefined) {
			if (
				typeof args.category !== "string" ||
				!PRODUCT_CATEGORIES.includes(args.category.trim().toLowerCase())
			) {
				return invalid("Choose a supported product category");
			}
			value.category = args.category.trim().toLowerCase();
		}
		for (const field of ["minPriceMinor", "maxPriceMinor"]) {
			const minimum = field === "minPriceMinor" ? 0 : 1;
			if (
				args[field] !== undefined &&
				(!Number.isSafeInteger(args[field]) ||
					args[field] < minimum ||
					args[field] > 100000000000)
			) {
				return invalid(`Invalid ${field}`);
			}
			if (args[field] !== undefined) value[field] = args[field];
		}
		if (
			args.currency !== undefined &&
			(typeof args.currency !== "string" || !/^[A-Z]{3}$/.test(args.currency))
		) {
			return invalid("Currency must be a three-letter uppercase code");
		}
		if (args.currency) value.currency = args.currency;
		if (!value.query && !value.category && value.minPriceMinor === undefined && value.maxPriceMinor === undefined) {
			return invalid("Provide a search term, category, or price limit");
		}
		if (
			value.minPriceMinor !== undefined &&
			value.maxPriceMinor !== undefined &&
			value.minPriceMinor > value.maxPriceMinor
		) {
			return invalid("Minimum price cannot exceed maximum price");
		}
		return { name, args: value };
	}

	if (name === "recommend_products") {
		return Object.keys(args).length === 0
			? { name, args }
			: invalid("Product recommendations do not accept arguments");
	}

	if (name === "add_to_cart" || name === "update_cart_quantity" || name === "remove_from_cart") {
		const allowedKeys = name === "remove_from_cart"
			? ["productId"]
			: ["productId", "quantity"];
		if (!hasOnlyKeys(args, allowedKeys)) return invalid("Cart action contains unsupported fields");
		if (typeof args.productId !== "string" || !/^[a-fA-F0-9]{24}$/.test(args.productId)) {
			return invalid("Choose a valid product");
		}
		const productId = args.productId.toLowerCase();
		if (!availableProductIds.has(productId)) {
			return invalid("Choose a product from the current search results or cart");
		}
		const quantity = name === "add_to_cart" ? args.quantity ?? 1 : args.quantity;
		if (
			name !== "remove_from_cart" &&
			(!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99)
		) {
			return invalid("Quantity must be between 1 and 99");
		}
		return {
			name,
			args: {
				productId,
				...(name !== "remove_from_cart" && {
					quantity,
				}),
			},
		};
	}

	if (name === "get_cart") {
		return Object.keys(args).length === 0
			? { name, args }
			: invalid("Cart lookup does not accept arguments");
	}

	if (name === "navigate_to_room") {
		if (!hasOnlyKeys(args, ["room"]) || !SHOPPING_ROOMS.includes(args.room)) {
			return invalid("Choose a supported showroom department");
		}
		return { name, args: { room: args.room } };
	}

	return invalid("This shopping action is not supported");
};
