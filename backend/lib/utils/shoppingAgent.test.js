import test from "node:test";
import assert from "node:assert/strict";
import { parseToolArguments, validateShoppingToolCall } from "./shoppingAgent.js";

const productId = "0123456789abcdef01234567";

const toolCall = (name, args) => ({
	function: { name, arguments: JSON.stringify(args) },
});

test("validates bounded search filters and rejects inverted price ranges", () => {
	assert.deepEqual(
		validateShoppingToolCall(
			toolCall("search_products", {
				query: "gaming mouse",
				maxPriceMinor: 3000,
				currency: "USD",
			}),
		),
		{
			name: "search_products",
			args: { query: "gaming mouse", maxPriceMinor: 3000, currency: "USD" },
		},
	);
	assert.match(
		validateShoppingToolCall(
			toolCall("search_products", { minPriceMinor: 5000, maxPriceMinor: 1000 }),
		).error,
		/exceed/,
	);
});

test("cart actions require a product in the validated search or cart context", () => {
	const availableProducts = new Set([productId]);
	assert.equal(
		validateShoppingToolCall(
			toolCall("add_to_cart", { productId, quantity: 2 }),
			availableProducts,
		).args.quantity,
		2,
	);
	assert.match(
		validateShoppingToolCall(
			toolCall("remove_from_cart", { productId: "abcdefabcdefabcdefabcdef" }),
			availableProducts,
		).error,
		/current search results or cart/,
	);
});

test("accepts recommendations without arguments and rejects injected filters", () => {
	assert.deepEqual(
		validateShoppingToolCall(toolCall("recommend_products", {})),
		{ name: "recommend_products", args: {} },
	);
	assert.match(
		validateShoppingToolCall(toolCall("recommend_products", { userId: "another-user" })).error,
		/do not accept arguments/,
	);
});

test("rejects malformed, oversized, and unsupported tool arguments", () => {
	assert.match(parseToolArguments("{").error, /valid JSON/);
	assert.match(parseToolArguments("x".repeat(10001)).error, /too large/);
	assert.match(
		validateShoppingToolCall(toolCall("navigate_to_room", { room: "unknown" })).error,
		/supported showroom department/,
	);
	assert.match(
		validateShoppingToolCall(toolCall("get_cart", { userId: "someone-else" })).error,
		/does not accept/,
	);
});
