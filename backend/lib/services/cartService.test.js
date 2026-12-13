import test from "node:test";
import assert from "node:assert/strict";
import {
	addProductToCart,
	CartServiceError,
	isOwnStoreProduct,
	setCartItemQuantity,
} from "./cartService.js";

test("cart writes reject invalid quantities before database access", async () => {
	await assert.rejects(
		addProductToCart("user", "product", 0),
		(error) => error instanceof CartServiceError && error.status === 400,
	);
	await assert.rejects(
		setCartItemQuantity("user", "product", 100),
		(error) => error instanceof CartServiceError && error.status === 400,
	);
});

test("self-purchase checks compare populated and unpopulated store owners", () => {
	assert.equal(isOwnStoreProduct({ owner: "seller-id" }, "seller-id"), true);
	assert.equal(isOwnStoreProduct({ owner: { _id: "seller-id" } }, "seller-id"), true);
	assert.equal(isOwnStoreProduct({ owner: "other-id" }, "buyer-id"), false);
});
