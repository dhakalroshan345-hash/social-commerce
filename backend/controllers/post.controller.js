import mongoose from "mongoose";
import Notification from "../models/notification.model.js";
import Post from "../models/post.model.js";
import Product from "../models/product.model.js";
import Store from "../models/store.model.js";
import User from "../models/user.model.js";
import { v2 as cloudinary } from "cloudinary";
import { getSocketIO } from "../socket.js";

const populatePostProduct = (query) =>
	query.populate({
		path: "product",
		match: { status: "active" },
		select: "name description category priceMinor currency stock imageUrl store",
		populate: { path: "store", select: "name slug owner" },
	});

export const createPost = async (req, res) => {
	try {
		const { text, productId: rawProductId } = req.body || {};
		let { img } = req.body || {};
		const userId = req.user._id.toString();
		const normalizedText = typeof text === "string" ? text.trim() : "";
		const productId =
			rawProductId === undefined || rawProductId === null || rawProductId === ""
				? null
				: rawProductId;

		const user = await User.findById(userId);
		if (!user) return res.status(404).json({ message: "User not found" });

		if (
			(text !== undefined && typeof text !== "string") ||
			(img !== undefined && img !== null && typeof img !== "string") ||
			(productId !== null && !mongoose.isObjectIdOrHexString(productId))
		) {
			return res.status(400).json({ error: "Invalid post content" });
		}

		if (!normalizedText && !img && !productId) {
			return res.status(400).json({ error: "Post must have text, an image, or a product" });
		}

		if (productId) {
			const store = await Store.findOne({ owner: userId, status: "active" }).select("_id");
			const product = store
				? await Product.findOne({
						_id: productId,
						store: store._id,
						status: "active",
					}).select("_id")
				: null;

			if (!product) {
				return res.status(404).json({ error: "Active product not found in your store" });
			}
		}

		if (img) {
			const uploadedResponse = await cloudinary.uploader.upload(img);
			img = uploadedResponse.secure_url;
		}

		const newPost = new Post({
			user: userId,
			text: normalizedText,
			img,
			product: productId,
		});

		await newPost.save();
		await populatePostProduct(newPost);
		getSocketIO().emit("postCreated", {
			postId: newPost._id.toString(),
			authorId: userId,
			username: user.username,
		});
		res.status(201).json(newPost);
	} catch (error) {
		res.status(500).json({ error: "Internal server error" });
		console.log("Error in createPost controller: ", error);
	}
};

export const deletePost = async (req, res) => {
	try {
		const post = await Post.findById(req.params.id);
		if (!post) {
			return res.status(404).json({ error: "Post not found" });
		}

		if (post.user.toString() !== req.user._id.toString()) {
			return res.status(401).json({ error: "You are not authorized to delete this post" });
		}

		if (post.img) {
			const imgId = post.img.split("/").pop().split(".")[0];
			await cloudinary.uploader.destroy(imgId);
		}

		await Post.findByIdAndDelete(req.params.id);

		res.status(200).json({ message: "Post deleted successfully" });
	} catch (error) {
		console.log("Error in deletePost controller: ", error);
		res.status(500).json({ error: "Internal server error" });
	}
};

export const commentOnPost = async (req, res) => {
	try {
		const { text } = req.body;
		const postId = req.params.id;
		const userId = req.user._id;

		if (!text) {
			return res.status(400).json({ error: "Text field is required" });
		}
		const post = await Post.findById(postId);

		if (!post) {
			return res.status(404).json({ error: "Post not found" });
		}

		const comment = { user: userId, text };

		post.comments.push(comment);
		await post.save();

		res.status(200).json(post);
	} catch (error) {
		console.log("Error in commentOnPost controller: ", error);
		res.status(500).json({ error: "Internal server error" });
	}
};


export const likeUnlikePost = async (req, res) => {
    try {
        const userId = req.user._id;
        const { id: postId } = req.params;

        const post = await Post.findById(postId);

        if (!post) {
            return res.status(404).json({
                error: "Post not found",
            });
        }

        const userLikedPost = post.likes.some(
            (id) => id.toString() === userId.toString()
        );
        const io = getSocketIO();

        if (userLikedPost) {
            const updatedPost = await Post.findByIdAndUpdate(
                postId,
                { $pull: { likes: userId } },
                { new: true, projection: { likes: 1 } }
            );
            if (!updatedPost) {
                return res.status(404).json({ error: "Post not found" });
            }

            await User.updateOne(
                { _id: userId },
                { $pull: { likedPosts: postId } }
            );

            const updatedLikes = updatedPost.likes.map((id) => id.toString());
            io.emit("postLikesUpdated", { postId, likes: updatedLikes });

            if (post.user.toString() !== userId.toString()) {
                const notificationQuery = {
                    from: userId,
                    to: post.user,
                    type: "like",
                };
                let notification = await Notification.findOneAndDelete({
                    ...notificationQuery,
                    post: postId,
                });
                if (!notification) {
                    notification = await Notification.findOneAndDelete({
                        ...notificationQuery,
                        post: { $exists: false },
                    });
                }
                if (notification) {
                    io.to(`user:${post.user}`).emit("notificationRemoved", {
                        notificationId: notification._id.toString(),
                    });
                }
            }

            return res.status(200).json(updatedLikes);
        } else {
            const updatedPost = await Post.findByIdAndUpdate(
                postId,
                { $addToSet: { likes: userId } },
                { new: true, projection: { likes: 1 } }
            );
            if (!updatedPost) {
                return res.status(404).json({ error: "Post not found" });
            }

            await User.updateOne(
                { _id: userId },
                { $addToSet: { likedPosts: postId } }
            );

            const updatedLikes = updatedPost.likes.map((id) => id.toString());
            io.emit("postLikesUpdated", { postId, likes: updatedLikes });

            if (post.user.toString() !== userId.toString()) {
                const notification = new Notification({
                    from: userId,
                    to: post.user,
                    type: "like",
                    post: postId,
                });
                await notification.save();
                await notification.populate("from", "username profileImg");
                io.to(`user:${post.user}`).emit("newNotification", notification.toObject());
            }

            return res.status(200).json(updatedLikes);
        }

    } catch (error) {
        console.log("Error in likeUnlikePost controller:", error);

        res.status(500).json({
            error: "Internal server error",
        });
    }
};




export const getAllPosts = async (req, res) => {
	try {
		const posts = await populatePostProduct(Post.find())
			.sort({ createdAt: -1 })
			.populate({
				path: "user",
				select: "-password",
			})
			.populate({
				path: "comments.user",
				select: "-password",
			});

		if (posts.length === 0) {
			return res.status(200).json([]);
		}

		res.status(200).json(posts);
	} catch (error) {
		console.log("Error in getAllPosts controller: ", error);
		res.status(500).json({ error: "Internal server error" });
	}
};

export const getLikedPosts = async (req, res) => {
	const userId = req.params.id;

	try {
		const user = await User.findById(userId);
		if (!user) return res.status(404).json({ error: "User not found" });

		const likedPosts = await populatePostProduct(
			Post.find({ _id: { $in: user.likedPosts } }),
		)
			.populate({
				path: "user",
				select: "-password",
			})
			.populate({
				path: "comments.user",
				select: "-password",
			});

		res.status(200).json(likedPosts);
	} catch (error) {
		console.log("Error in getLikedPosts controller: ", error);
		res.status(500).json({ error: "Internal server error" });
	}
};


export const getFollowingPosts = async (req, res) => {
	try {
		const userId = req.user._id;

		const user = await User.findById(userId);

		if (!user) {
			return res.status(404).json({ error: "User not found" });
		}

		// Get all users that the logged-in user follows
		const followingUsers = await User.find({
			_id: { $in: user.following },
		}).select("-password");

		// Get posts from those following users
		const posts = await populatePostProduct(
			Post.find({ user: { $in: user.following } }),
		)
			.sort({ createdAt: -1 })
			.populate({
				path: "user",
				select: "-password",
			})
			.populate({
				path: "comments.user",
				select: "-password",
			});

		// Return both following users and posts
		res.status(200).json({
			followingUsers,
			posts,
		});

	} catch (error) {
		console.log("Error in getFollowingPosts controller:", error);
		res.status(500).json({ error: "Internal server error" });
	}
};


export const getUserPosts = async (req, res) => {
	try {
		const { username } = req.params;

		const user = await User.findOne({ username });
		if (!user) return res.status(404).json({ error: "User not found" });

		const posts = await populatePostProduct(Post.find({ user: user._id }))
			.sort({ createdAt: -1 })
			.populate({
				path: "user",
				select: "-password",
			})
			.populate({
				path: "comments.user",
				select: "-password",
			});

		res.status(200).json(posts);
	} catch (error) {
		console.log("Error in getUserPosts controller: ", error);
		res.status(500).json({ error: "Internal server error" });
	}
};
