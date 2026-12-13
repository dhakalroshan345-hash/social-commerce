import test from "node:test";
import assert from "node:assert/strict";
import { rankRecommendedProducts } from "./productRecommendations.js";

test("ranks products in liked or purchased categories before newer unrelated products", () => {
	const products = [
		{ _id: "new", category: "home", createdAt: "2026-01-03T00:00:00.000Z" },
		{ _id: "match-old", category: "fashion", createdAt: "2026-01-01T00:00:00.000Z" },
		{ _id: "match-new", category: "fashion", createdAt: "2026-01-02T00:00:00.000Z" },
	];
	const weights = new Map([["fashion", 2]]);

	assert.deepEqual(
		rankRecommendedProducts(products, weights).map((product) => product._id),
		["match-new", "match-old", "new"],
	);
});

test("uses newest available candidates when there is no preference history and respects the limit", () => {
	const products = Array.from({ length: 10 }, (_, index) => ({
		_id: `product-${index}`,
		category: "other",
		createdAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
	}));

	assert.deepEqual(
		rankRecommendedProducts(products, new Map(), 3).map((product) => product._id),
		["product-9", "product-8", "product-7"],
	);
});
