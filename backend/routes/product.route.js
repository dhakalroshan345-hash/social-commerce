import express from "express";
import {
	archiveProduct,
	createProduct,
	getProduct,
	listMyProducts,
	listProducts,
	updateProduct,
} from "../controllers/product.controller.js";
import { protectRoute } from "../middleware/protectRoute.js";

const router = express.Router();

router.get("/", listProducts);
router.get("/mine", protectRoute, listMyProducts);
router.get("/:productId", getProduct);
router.post("/", protectRoute, createProduct);
router.patch("/:productId", protectRoute, updateProduct);
router.delete("/:productId", protectRoute, archiveProduct);

export default router;
