import express from "express";
import {
	createStore,
	getMyStore,
	getStoreBySlug,
	getStoreForProfile,
} from "../controllers/store.controller.js";
import { protectRoute } from "../middleware/protectRoute.js";

const router = express.Router();

router.get("/me", protectRoute, getMyStore);
router.post("/", protectRoute, createStore);
router.get("/owner/:username", getStoreForProfile);
router.get("/:slug", getStoreBySlug);

export default router;
