import express from "express";
import {
	cancelOrUpdateOrder,
	checkoutWithCashOnDelivery,
	getBuyerOrders,
	getOrder,
	getOrderAssistantReply,
	getSellerAssistantReply,
	getSellerOrders,
} from "../controllers/order.controller.js";
import { protectRoute } from "../middleware/protectRoute.js";

const router = express.Router();

router.use(protectRoute);
router.post("/checkout", checkoutWithCashOnDelivery);
router.get("/mine", getBuyerOrders);
router.get("/seller", getSellerOrders);
router.post("/assistant", getOrderAssistantReply);
router.post("/seller/assistant", getSellerAssistantReply);
router.get("/:orderId", getOrder);
router.patch("/:orderId/status", cancelOrUpdateOrder);

export default router;
