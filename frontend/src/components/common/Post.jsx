
import { FaRegComment } from "react-icons/fa";
import { BiRepost } from "react-icons/bi";
import { FaRegHeart } from "react-icons/fa";
import { FaRegBookmark } from "react-icons/fa6";
import { FaTrash } from "react-icons/fa";
import { ShoppingBag } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";

import LoadingSpinner from "./LoadingSpinner";
import { formatPostDate } from "../../utils/date";
import { apiRequest } from "../../utils/api";
import { formatMoney } from "../../utils/money";

const Post = ({ post }) => {
    const [comment, setComment] = useState("");
    const [productDetailsOpen, setProductDetailsOpen] = useState(false);

    const { data: authUser } = useQuery({
        queryKey: ["authUser"],
    });

    const queryClient = useQueryClient();

    const postOwner = post.user;
    const addProductToCart = useMutation({
        mutationFn: () =>
            apiRequest("/api/cart/items", {
                method: "POST",
                body: JSON.stringify({ productId: post.product._id, quantity: 1 }),
            }),
        onSuccess: (updatedCart) => {
            queryClient.setQueryData(["cart"], updatedCart);
            toast.success("Added to your cart");
        },
        onError: (error) => toast.error(error.message),
    });

    // Prevent errors while authUser is loading
    const isLiked = authUser
        ? post.likes.includes(authUser._id)
        : false;

    const isMyPost = authUser?._id === postOwner._id;
    const isOwnProduct =
        Boolean(authUser?._id) &&
        String(post.product?.store?.owner?._id || post.product?.store?.owner) === String(authUser._id);

    const formattedDate = formatPostDate(post.createdAt);

    // DELETE POST
    const { mutate: deletePost, isPending: isDeleting } = useMutation({
        mutationFn: async () => {
            const res = await fetch(`/api/posts/${post._id}`, {
                method: "DELETE",
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "Something went wrong");
            }

            return data;
        },

        onSuccess: () => {
            toast.success("Post deleted successfully");

            queryClient.invalidateQueries({
                queryKey: ["posts"],
            });
        },

        onError: (error) => {
            toast.error(error.message);
        },
    });

    // LIKE POST
    const { mutate: likePost, isPending: isLiking } = useMutation({
        mutationFn: async () => {
            const res = await fetch(`/api/posts/like/${post._id}`, {
                method: "POST",
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "Something went wrong");
            }

            return data;
        },

        onSuccess: async (updatedLikes) => {

            // Update post likes immediately
            queryClient.setQueriesData(
                { queryKey: ["posts"] },
                (oldData) => {
                    if (!oldData) return oldData;

                    // If posts data is an array
                    if (Array.isArray(oldData)) {
                        return oldData.map((p) =>
                            p._id === post._id
                                ? { ...p, likes: updatedLikes }
                                : p
                        );
                    }

                    // If posts data is an object containing posts
                    if (Array.isArray(oldData.posts)) {
                        return {
                            ...oldData,
                            posts: oldData.posts.map((p) =>
                                p._id === post._id
                                    ? { ...p, likes: updatedLikes }
                                    : p
                            ),
                        };
                    }

                    return oldData;
                }
            );

            // Refresh notification data
            await queryClient.invalidateQueries({
                queryKey: ["notifications"],
                refetchType: "all",
            });
        },

        onError: (error) => {
            toast.error(error.message);
        },
    });

    // COMMENT POST
    const { mutate: commentPost, isPending: isCommenting } = useMutation({
        mutationFn: async () => {
            const res = await fetch(`/api/posts/comment/${post._id}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ text: comment }),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "Something went wrong");
            }

            return data;
        },

        onSuccess: () => {
            toast.success("Comment posted successfully");
            setComment("");

            queryClient.invalidateQueries({
                queryKey: ["posts"],
            });
        },

        onError: (error) => {
            toast.error(error.message);
        },
    });

    const handleDeletePost = () => {
        deletePost();
    };

    const handlePostComment = (e) => {
        e.preventDefault();

        if (isCommenting || !comment.trim()) return;

        commentPost();
    };

    const handleLikePost = () => {
        if (isLiking || !authUser) return;

        likePost();
    };

    return (
        <>
            <div className="flex gap-2 items-start p-4 border-b border-gray-700 bg-gray-900 hover:bg-gray-800 transition-colors duration-200 rounded-xl">

                {/* PROFILE IMAGE */}
                <div className="avatar">
                    <Link
                        to={`/profile/${postOwner.username}`}
                        className="w-8 rounded-full overflow-hidden"
                    >
                        <img
                            src={postOwner.profileImg || "/avatar-placeholder.png"}
                            alt="Profile"
                            className="w-10 h-10 object-cover rounded-full"
                        />
                    </Link>
                </div>

                <div className="flex flex-col flex-1">

                    {/* POST HEADER */}
                    <div className="flex gap-2 items-center">
                        <Link
                            to={`/profile/${postOwner.username}`}
                            className="font-bold"
                        >
                            {postOwner.fullName}
                        </Link>

                        <span className="text-gray-700 flex gap-1 text-sm">
                            <Link to={`/profile/${postOwner.username}`}>
                                @{postOwner.username}
                            </Link>

                            <span>·</span>
                            <span>{formattedDate}</span>
                        </span>

                        {isMyPost && (
                            <span className="flex justify-end flex-1">
                                {!isDeleting && (
                                    <FaTrash
                                        className="cursor-pointer hover:text-red-500"
                                        onClick={handleDeletePost}
                                    />
                                )}

                                {isDeleting && (
                                    <LoadingSpinner size="sm" />
                                )}
                            </span>
                        )}
                    </div>

                    {/* POST CONTENT */}
                    <div className="flex flex-col gap-3 overflow-hidden">
                        <span>{post.text}</span>

                        {post.img && (
                            <img
                                src={post.img}
                                className="h-80 object-contain rounded-lg border border-gray-700"
                                alt="Post"
                            />
                        )}
                        {post.product && (
                            <div className="overflow-hidden rounded-2xl border border-cyan-300/20 bg-slate-950/70">
                                <div className="flex flex-wrap items-center gap-3 p-3 sm:p-4">
                                    {post.product.imageUrl ? (
                                        <img
                                            src={post.product.imageUrl}
                                            alt=""
                                            referrerPolicy="no-referrer"
                                            className="h-16 w-16 rounded-xl object-cover"
                                        />
                                    ) : (
                                        <div className="grid h-16 w-16 place-items-center rounded-xl bg-cyan-300/10 text-cyan-200">
                                            <ShoppingBag size={21} />
                                        </div>
                                    )}
                                    <div className="min-w-[140px] flex-1">
                                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-300">
                                            {post.product.store?.name || "Featured product"}
                                        </p>
                                        <p className="mt-1 font-semibold text-white">{post.product.name}</p>
                                        <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                                            {post.product.description || post.product.category}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="text-right">
                                            <p className="font-semibold text-white">
                                                {formatMoney(post.product.priceMinor, post.product.currency || "USD")}
                                            </p>
                                            <p className="text-xs text-slate-400">
                                                {post.product.stock > 0 ? "In stock" : "Sold out"}
                                            </p>
                                        </div>
                                        {isOwnProduct ? (
                                            <Link
                                                to="/marketplace#seller-inventory"
                                                className="rounded-xl border border-white/15 px-3 py-2.5 text-xs font-semibold text-slate-200 sm:px-4 sm:text-sm"
                                            >
                                                Manage your listing
                                            </Link>
                                        ) : authUser ? (
                                            <button
                                                type="button"
                                                disabled={!post.product.stock || addProductToCart.isPending}
                                                onClick={() => addProductToCart.mutate()}
                                                className="inline-flex items-center gap-2 rounded-xl bg-cyan-200 px-3 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:text-sm"
                                            >
                                                <ShoppingBag size={15} />
                                                {addProductToCart.isPending ? "Adding..." : "Add to cart"}
                                            </button>
                                        ) : (
                                            <Link
                                                to="/login"
                                                className="rounded-xl bg-cyan-200 px-3 py-2.5 text-xs font-semibold text-slate-950 sm:px-4 sm:text-sm"
                                            >
                                                Sign in to shop
                                            </Link>
                                        )}
                                    </div>
                                </div>
                                {productDetailsOpen && (
                                    <div className="border-t border-white/5 px-4 py-3 text-sm text-slate-300">
                                        <p className="whitespace-pre-wrap">
                                            {post.product.description || "No additional product description."}
                                        </p>
                                        <p className="mt-2 text-xs text-slate-500">
                                            Category: {post.product.category} · Seller: {post.product.store?.name || "Community seller"}
                                        </p>
                                    </div>
                                )}
                                <div className="flex items-center justify-between gap-3 border-t border-white/5 px-4 py-2">
                                    <button
                                        type="button"
                                        onClick={() => setProductDetailsOpen((open) => !open)}
                                        className="text-xs font-medium text-cyan-200 hover:text-cyan-100"
                                        aria-expanded={productDetailsOpen}
                                    >
                                        {productDetailsOpen ? "Hide product details" : "View product details"}
                                    </button>
                                    <Link to="/marketplace" className="text-xs font-medium text-cyan-200 hover:text-cyan-100">
                                        Explore the virtual showroom
                                    </Link>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* POST ACTIONS */}
                    <div className="flex justify-between mt-3">

                        <div className="flex gap-4 items-center w-2/3 justify-between">

                            {/* COMMENTS */}
                            <div
                                className="flex gap-1 items-center cursor-pointer group"
                                onClick={() =>
                                    document
                                        .getElementById("comments_modal" + post._id)
                                        .showModal()
                                }
                            >
                                <FaRegComment className="w-4 h-4 text-slate-500 group-hover:text-sky-400" />

                                <span className="text-sm text-slate-500 group-hover:text-sky-400">
                                    {post.comments.length}
                                </span>
                            </div>

                            {/* COMMENTS MODAL */}
                            <dialog
                                id={`comments_modal${post._id}`}
                                className="modal border-none outline-none"
                            >
                                <div className="modal-box rounded border border-gray-600">

                                    <h3 className="font-bold text-lg mb-4">
                                        COMMENTS
                                    </h3>

                                    <div className="flex flex-col gap-3 max-h-60 overflow-auto">

                                        {post.comments.length === 0 && (
                                            <p className="text-sm text-slate-500">
                                                No comments yet 🤔 Be the first one 😉
                                            </p>
                                        )}

                                        {post.comments.map((comment) => (
                                            <div
                                                key={comment._id}
                                                className="flex gap-2 items-start"
                                            >
                                                <div className="avatar">
                                                    <div className="w-8 rounded-full">
                                                        <img
                                                            src={
                                                                comment.user.profileImg ||
                                                                "/avatar-placeholder.png"
                                                            }
                                                            alt="Profile"
                                                        />
                                                    </div>
                                                </div>

                                                <div className="flex flex-col">
                                                    <div className="flex items-center gap-1">
                                                        <span className="font-bold">
                                                            {comment.user.fullName}
                                                        </span>

                                                        <span className="text-gray-700 text-sm">
                                                            @{comment.user.username}
                                                        </span>
                                                    </div>

                                                    <div className="text-sm">
                                                        {comment.text}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* COMMENT FORM */}
                                    <form
                                        className="flex gap-2 items-center mt-4 border-t border-gray-600 pt-2"
                                        onSubmit={handlePostComment}
                                    >
                                        <textarea
                                            className="textarea w-full p-1 rounded text-md resize-none border focus:outline-none border-gray-800"
                                            placeholder="Add a comment..."
                                            value={comment}
                                            onChange={(e) =>
                                                setComment(e.target.value)
                                            }
                                        />

                                        <button
                                            type="submit"
                                            disabled={isCommenting || !comment.trim()}
                                            className="btn btn-primary rounded-full btn-sm text-black px-4"
                                        >
                                            {isCommenting ? (
                                                <LoadingSpinner size="md" />
                                            ) : (
                                                "Post"
                                            )}
                                        </button>
                                    </form>
                                </div>

                                <form method="dialog" className="modal-backdrop">
                                    <button>close</button>
                                </form>
                            </dialog>

                            {/* REPOST */}
                            <div className="flex gap-1 items-center group cursor-pointer">
                                <BiRepost className="w-6 h-6 text-slate-500 group-hover:text-green-500" />

                                <span className="text-sm text-slate-500 group-hover:text-green-500">
                                    0
                                </span>
                            </div>

                            {/* LIKE */}
                            <div
                                className="flex gap-1 items-center group cursor-pointer"
                                onClick={handleLikePost}
                            >
                                {isLiking && (
                                    <LoadingSpinner size="sm" />
                                )}

                                {!isLiked && !isLiking && (
                                    <FaRegHeart className="w-4 h-4 text-slate-500 group-hover:text-pink-500" />
                                )}

                                {isLiked && !isLiking && (
                                    <FaRegHeart className="w-4 h-4 text-pink-500" />
                                )}

                                <span
                                    className={`text-sm group-hover:text-pink-500 ${
                                        isLiked
                                            ? "text-pink-500"
                                            : "text-slate-500"
                                    }`}
                                >
                                    {post.likes.length}
                                </span>
                            </div>
                        </div>

                        {/* BOOKMARK */}
                        <div className="flex w-1/3 justify-end gap-2 items-center">
                            <FaRegBookmark className="w-4 h-4 text-slate-500 cursor-pointer" />
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Post;
