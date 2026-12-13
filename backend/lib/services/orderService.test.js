import test from "node:test";
import assert from "node:assert/strict";
import {
	buildPurchaseSummary,
	canTransitionOrderStatus,
	createReceipt,
	formatReceiptNumber,
	isValidCheckoutRequestId,
	validateDeliveryDetails,
} from "./orderService.js";

const validDelivery = {
	fullName: "Roshan Dhakal",
	phone: "+977 9812345678",
	address: "12 Example Road",
	city: "Kathmandu",
	province: "Bagmati",
	notes: "",
};

test("delivery validation requires and normalizes all required fields", () => {
	assert.deepEqual(validateDeliveryDetails(validDelivery).value, validDelivery);
	assert.equal(validateDeliveryDetails({ ...validDelivery, phone: "123" }).error, "Enter a valid phone number");
	assert.equal(validateDeliveryDetails({ ...validDelivery, city: "" }).error, "Enter a city between 2 and 100 characters");
	assert.ok(validateDeliveryDetails({ ...validDelivery, extra: "unexpected" }).error);
});

test("checkout request IDs reject malformed and oversized values", () => {
	assert.equal(isValidCheckoutRequestId("checkout_request_123"), true);
	assert.equal(isValidCheckoutRequestId("short"), false);
	assert.equal(isValidCheckoutRequestId("request id with spaces"), false);
	assert.equal(isValidCheckoutRequestId("x".repeat(81)), false);
});

test("order status transitions enforce seller progression and safe cancellation", () => {
	assert.equal(canTransitionOrderStatus("pending", "accepted", "seller"), true);
	assert.equal(canTransitionOrderStatus("shipped", "delivered", "seller"), true);
	assert.equal(canTransitionOrderStatus("pending", "shipped", "seller"), false);
	assert.equal(canTransitionOrderStatus("pending", "cancelled", "buyer"), true);
	assert.equal(canTransitionOrderStatus("accepted", "cancelled", "buyer"), false);
	assert.equal(canTransitionOrderStatus("shipped", "cancelled", "seller"), false);
});

test("receipt snapshots use persisted order values", () => {
	const order = {
		_id: "507f1f77bcf86cd799439011",
		receiptNumber: formatReceiptNumber("507f1f77bcf86cd799439011"),
		createdAt: new Date("2026-01-01T00:00:00.000Z"),
		status: "pending",
		storeName: "Northline",
		delivery: { fullName: "Roshan Dhakal", phone: "9812345678", address: "12 Example Road", city: "Kathmandu", province: "Bagmati", notes: "" },
		items: [{ name: "Gaming Mouse", quantity: 2, unitPriceMinor: 1250, currency: "NPR" }],
		subtotalMinor: 2500,
		totalMinor: 2500,
		currency: "NPR",
		payment: { method: "cod", status: "due_on_delivery" },
	};
	const receipt = createReceipt(order);
	assert.equal(receipt.receiptNumber, "ORD-99439011");
	assert.equal(receipt.items[0].lineTotalMinor, 2500);
	assert.equal(receipt.paymentStatus, "due_on_delivery");
	assert.equal(receipt.totalMinor, order.totalMinor);
});

test("purchase assistant summary includes every returned order snapshot", () => {
	const orders = [
		{
			receiptNumber: "ORD-11111111",
			items: [{ name: "Gaming Mouse", quantity: 2 }],
			store: { name: "Northline" },
			totalMinor: 2500,
			currency: "NPR",
		},
		{
			receiptNumber: "ORD-22222222",
			items: [{ name: "Keyboard", quantity: 1 }],
			store: { name: "Key House" },
			totalMinor: 4200,
			currency: "NPR",
		},
	];
	const summary = buildPurchaseSummary(orders, 2);

	assert.match(summary, /ORD-11111111: Gaming Mouse × 2 from Northline/);
	assert.match(summary, /ORD-22222222: Keyboard × 1 from Key House/);
});
