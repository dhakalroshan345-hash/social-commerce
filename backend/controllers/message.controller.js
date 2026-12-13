
import mongoose from "mongoose";

import Conversation from "../models/conversation.model.js";
import Message from "../models/message.model.js";
import User from "../models/user.model.js";

import { getSocketIO } from "../socket.js";

// CREATE OR GET CONVERSATION
export const createConversation = async (req, res) => {
    try {
        const senderId = req.user._id;
        const { receiverId } = req.body;

        if (!mongoose.isValidObjectId(receiverId)) {
            return res.status(400).json({
                error: "Invalid receiver ID",
            });
        }

        if (senderId.toString() === receiverId.toString()) {
            return res.status(400).json({
                error: "You cannot message yourself",
            });
        }

        const receiver = await User.findById(receiverId);

        if (!receiver) {
            return res.status(404).json({
                error: "User not found",
            });
        }

        let conversation = await Conversation.findOne({
            participants: {
                $all: [senderId, receiverId],
                $size: 2,
            },
        });

        if (!conversation) {
            conversation = await Conversation.create({
                participants: [senderId, receiverId],
            });
        }

        conversation = await Conversation.findById(
            conversation._id
        ).populate(
            "participants",
            "username fullName profileImg"
        );

        return res.status(200).json(conversation);

    } catch (error) {
        console.error("Create conversation error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};


// GET ALL CONVERSATIONS
export const getConversations = async (req, res) => {
    try {
        const conversations = await Conversation.find({
            participants: req.user._id,
        })
            .populate(
                "participants",
                "username fullName profileImg"
            )
            .populate({
                path: "lastMessage",
                populate: {
                    path: "sender",
                    select: "username fullName profileImg",
                },
            })
            .sort({ updatedAt: -1 });

        return res.status(200).json(conversations);

    } catch (error) {
        console.error("Get conversations error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};


// GET ALL MESSAGES IN A CONVERSATION
export const getMessages = async (req, res) => {
    try {
        const { conversationId } = req.params;

        if (!mongoose.isValidObjectId(conversationId)) {
            return res.status(400).json({
                error: "Invalid conversation ID",
            });
        }

        const conversation = await Conversation.findOne({
            _id: conversationId,
            participants: req.user._id,
        });

        if (!conversation) {
            return res.status(404).json({
                error: "Conversation not found",
            });
        }

        const messages = await Message.find({
            conversation: conversationId,
        })
            .populate(
                "sender",
                "username fullName profileImg"
            )
            .populate(
                "receiver",
                "username fullName profileImg"
            )
            .sort({ createdAt: 1 });

        return res.status(200).json(messages);

    } catch (error) {
        console.error("Get messages error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};


// SEND MESSAGE
export const sendMessage = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const { text } = req.body;
        const senderId = req.user._id;

        // Validate conversation ID
        if (!mongoose.isValidObjectId(conversationId)) {
            return res.status(400).json({
                error: "Invalid conversation ID",
            });
        }

        // Validate message text
        if (
            typeof text !== "string" ||
            !text.trim()
        ) {
            return res.status(400).json({
                error: "Message cannot be empty",
            });
        }

        if (text.trim().length > 5000) {
            return res.status(400).json({
                error: "Message is too long",
            });
        }

        // Find conversation and verify sender is a participant
        const conversation = await Conversation.findOne({
            _id: conversationId,
            participants: senderId,
        });

        if (!conversation) {
            return res.status(404).json({
                error: "Conversation not found",
            });
        }

        // FIND RECEIVER
        const receiverId = conversation.participants.find(
            (participantId) =>
                participantId.toString() !== senderId.toString()
        );

        if (!receiverId) {
            return res.status(400).json({
                error: "Receiver not found in conversation",
            });
        }

        // SAVE MESSAGE
        const newMessage = await Message.create({
            conversation: conversationId,
            sender: senderId,
            receiver: receiverId,
            text: text.trim(),
        });

        // UPDATE LAST MESSAGE
        conversation.lastMessage = newMessage._id;

        await conversation.save();

        // POPULATE SENDER AND RECEIVER
        const populatedMessage = await Message.findById(
            newMessage._id
        )
            .populate(
                "sender",
                "username fullName profileImg"
            )
            .populate(
                "receiver",
                "username fullName profileImg"
            );

        // REAL-TIME DELIVERY
        const io = getSocketIO();

        io.to(`conversation:${conversationId}`).emit(
            "newMessage",
            populatedMessage
        );

        // NOTIFY BOTH USERS
        conversation.participants.forEach((participantId) => {
            io.to(`user:${participantId.toString()}`).emit(
                "conversationUpdated",
                {
                    conversationId: conversationId.toString(),
                }
            );
        });

        return res.status(201).json(populatedMessage);

    } catch (error) {
        console.error("Send message error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};
