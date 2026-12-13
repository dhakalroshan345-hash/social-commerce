
import express from "express";

import {
    createConversation,
    getConversations,
    getMessages,
    sendMessage,
} from "../controllers/message.controller.js";

import { protectRoute } from "../middleware/protectRoute.js";

const router = express.Router();

router.get(
    "/conversations",
    protectRoute,
    getConversations
);

router.post(
    "/conversation",
    protectRoute,
    createConversation
);

router.get(
    "/:conversationId",
    protectRoute,
    getMessages
);

router.post(
    "/:conversationId",
    protectRoute,
    sendMessage
);

export default router;
