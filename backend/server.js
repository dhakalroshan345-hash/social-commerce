
import path from "path";
import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import cors from "cors";
import { v2 as cloudinary } from "cloudinary";
import { createServer } from "http";
import { Server } from "socket.io";

import authRoutes from "./routes/auth.route.js";
import userRoutes from "./routes/user.route.js";
import postRoutes from "./routes/post.route.js";
import notificationRoutes from "./routes/notification.route.js";
import messageRoutes from "./routes/message.route.js";
import storeRoutes from "./routes/store.route.js";
import productRoutes from "./routes/product.route.js";
import cartRoutes from "./routes/cart.route.js";
import aiRoutes from "./routes/ai.route.js";
import orderRoutes from "./routes/order.route.js";

import connectMongoDB from "./db/connectMongoDB.js";
import getUserFromToken from "./lib/utils/getUserFromToken.js";
import Conversation from "./models/conversation.model.js";
import { setSocketIO } from "./socket.js";

dotenv.config();

const app = express();
const server = createServer(app);

const PORT = process.env.PORT || 5000;

const CLIENT_URLS = (
    process.env.CLIENT_URL ||
    "http://localhost:3000,http://127.0.0.1:3000"
)
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);

const __dirname = path.resolve();

// ====================================
// CLOUDINARY
// ====================================

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

// ====================================
// CORS
// ====================================

app.use(
    cors({
        origin: CLIENT_URLS,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    })
);

// ====================================
// MIDDLEWARE
// ====================================

app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ====================================
// SOCKET.IO INITIALIZATION
// ====================================

const io = new Server(server, {
    cors: {
        origin: CLIENT_URLS,
        credentials: true,
        methods: ["GET", "POST"],
    },
});

// Share Socket.IO with controllers
setSocketIO(io);

// ====================================
// ROUTES
// ====================================

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/stores", storeRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/orders", orderRoutes);

// ====================================
// SOCKET AUTHENTICATION
// ====================================

io.use(async (socket, next) => {
    try {
        const cookieHeader =
            socket.handshake.headers.cookie || "";

        // Find JWT cookie
        const jwtCookie = cookieHeader
            .split(";")
            .map((item) => item.trim())
            .find((item) => item.startsWith("jwt="));

        // Extract token
        const token = jwtCookie
            ? decodeURIComponent(jwtCookie.substring(4))
            : null;

        if (!token) {
            return next(
                new Error("Unauthorized: Token missing")
            );
        }

        // Verify user from token
        const user = await getUserFromToken(token);

        if (!user) {
            return next(
                new Error("Unauthorized: Invalid user")
            );
        }

        // Attach authenticated user
        socket.user = user;

        next();

    } catch (error) {
        console.error(
            "Socket authentication failed:",
            error.message
        );

        next(new Error("Unauthorized"));
    }
});

// ====================================
// ONLINE USERS
// ====================================

const onlineUsers = new Map();

io.on("connection", (socket) => {

    const userId = socket.user._id.toString();

    console.log(
        "Authenticated socket connected:",
        userId
    );

    // Join private user room
    socket.join(`user:${userId}`);

    // Track multiple tabs/devices
    const userSockets =
        onlineUsers.get(userId) || new Set();

    userSockets.add(socket.id);

    onlineUsers.set(userId, userSockets);

    // Broadcast online users
    const broadcastOnlineUsers = () => {
        io.emit(
            "getOnlineUsers",
            Array.from(onlineUsers.keys())
        );
    };

    broadcastOnlineUsers();

    // ====================================
    // JOIN CONVERSATION
    // ====================================

    socket.on(
        "joinConversation",
        async (conversationId, callback) => {
            try {
                if (
                    typeof conversationId !== "string" ||
                    !/^[a-fA-F0-9]{24}$/.test(conversationId)
                ) {
                    return callback?.({
                        success: false,
                        error: "Invalid conversation ID",
                    });
                }

                // Verify conversation membership
                const conversation =
                    await Conversation.findOne({
                        _id: conversationId,
                        participants: socket.user._id,
                    }).select("_id");

                if (!conversation) {
                    return callback?.({
                        success: false,
                        error: "You are not a participant",
                    });
                }

                // Join conversation room
                await socket.join(
                    `conversation:${conversationId}`
                );

                callback?.({
                    success: true,
                });

            } catch (error) {
                console.error(
                    "Join conversation error:",
                    error
                );

                callback?.({
                    success: false,
                    error: "Could not join conversation",
                });
            }
        }
    );

    // ====================================
    // LEAVE CONVERSATION
    // ====================================

    socket.on(
        "leaveConversation",
        (conversationId) => {
            if (
                typeof conversationId === "string" &&
                /^[a-fA-F0-9]{24}$/.test(conversationId)
            ) {
                socket.leave(
                    `conversation:${conversationId}`
                );
            }
        }
    );

    // ====================================
    // DISCONNECT
    // ====================================

    socket.on("disconnect", () => {

        const sockets = onlineUsers.get(userId);

        if (sockets) {
            sockets.delete(socket.id);

            if (sockets.size === 0) {
                onlineUsers.delete(userId);
            }
        }

        broadcastOnlineUsers();

        console.log(
            "Socket disconnected:",
            userId
        );
    });

});

// ====================================
// PRODUCTION
// ====================================

if (process.env.NODE_ENV === "production") {

    app.use(
        express.static(
            path.join(__dirname, "frontend", "dist")
        )
    );

    app.get("*", (req, res) => {
        res.sendFile(
            path.resolve(
                __dirname,
                "frontend",
                "dist",
                "index.html"
            )
        );
    });

}

// ====================================
// START SERVER
// ====================================

const startServer = async () => {
    try {
        await connectMongoDB();

        server.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
            console.log("Socket.IO initialized successfully");
        });

    } catch (error) {
        console.error(
            "Failed to start server:",
            error.message
        );

        process.exit(1);
    }
};

startServer();
