import express from "express";
import { chatWithAI, getAIStatus } from "../controllers/ai.controller.js";
import { shopWithAI } from "../controllers/aiShopping.controller.js";
import { protectRoute } from "../middleware/protectRoute.js";

const router = express.Router();

router.get("/status", protectRoute, getAIStatus);
router.post("/chat", protectRoute, chatWithAI);
router.post("/shop", protectRoute, shopWithAI);

export default router;
