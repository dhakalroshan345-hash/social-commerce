
import Post from "./Post";
import PostSkeleton from "../skeletons/PostSkeleton";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";

const Posts = ({ feedType, username, userId }) => {

    // Get API endpoint
    const getPostEndpoint = () => {
        switch (feedType) {
            case "forYou":
                return "/api/posts/all";

            case "following":
                return "/api/posts/following";

            case "posts":
                return `/api/posts/user/${username}`;

            case "likes":
                return `/api/posts/likes/${userId}`;

            default:
                return "/api/posts/all";
        }
    };

    const POST_ENDPOINT = getPostEndpoint();

    // Fetch posts
    const {
        data,
        isLoading,
        isError,
        error,
        isFetching,
    } = useQuery({
        queryKey: ["posts", feedType, username, userId],

        queryFn: async () => {
            const res = await fetch(POST_ENDPOINT);

            const result = await res.json();

            if (!res.ok) {
                throw new Error(
                    result.error || "Something went wrong"
                );
            }

            return result;
        },
    });

    // Handle different API response structures
    const posts =
        feedType === "following"
            ? data?.posts || []
            : data || [];

    const followingUsers =
        feedType === "following"
            ? data?.followingUsers || []
            : [];

    // Loading skeleton
    if (isLoading || isFetching) {
        return (
            <div className="flex flex-col justify-center">
                <PostSkeleton />
                <PostSkeleton />
                <PostSkeleton />
            </div>
        );
    }

    // Error handling
    if (isError) {
        return (
            <p className="text-center text-red-500 my-4">
                {error.message || "Failed to load posts"}
            </p>
        );
    }

    return (
        <>

            {/* FOLLOWING USERS SECTION */}
            {feedType === "following" && (

                <div className="mb-6">

                    <h2 className="font-bold text-lg mb-4">
                        People You Follow
                    </h2>

                    {followingUsers.length === 0 ? (

                        <p className="text-center my-4 text-gray-500">
                            You are not following anyone yet.
                        </p>

                    ) : (

                        <div className="flex flex-col gap-4">

                            {followingUsers.map((user) => {

                                // Get posts belonging to this user
                                const userPosts = posts.filter(
                                    (post) =>
                                        post.user?._id?.toString() ===
                                        user._id?.toString()
                                );

                                return (

                                    <div
                                        key={user._id}
                                        className="border border-gray-300 rounded-xl p-4"
                                    >

                                        {/* PROFILE AND MESSENGER */}
                                        <div className="flex items-center justify-between mb-3">

                                            {/* PROFILE LINK */}
                                            <Link
                                                to={`/profile/${user.username}`}
                                                className="flex items-center gap-3 hover:opacity-80"
                                            >

                                                <img
                                                    src={
                                                        user.profileImg ||
                                                        "/avatar-placeholder.png"
                                                    }
                                                    alt={user.username}
                                                    className="w-12 h-12 rounded-full object-cover"
                                                />

                                                <div>

                                                    <p className="font-bold">
                                                        {user.fullName}
                                                    </p>

                                                    <p className="text-gray-500 text-sm">
                                                        @{user.username}
                                                    </p>

                                                </div>

                                            </Link>

                                            {/* MESSENGER BUTTON */}
                                            <Link
                                                to={`/messages/${user._id}`}
                                                className="p-3 rounded-full hover:bg-gray-200 transition-colors"
                                                title={`Message ${user.username}`}
                                            >
                                                <MessageCircle
                                                    size={22}
                                                    className="text-blue-500"
                                                />
                                            </Link>

                                        </div>

                                        {/* USER POSTS */}
                                        {userPosts.length > 0 ? (

                                            <div>

                                                <p className="text-sm text-gray-500 mb-2">
                                                    {userPosts.length} posts
                                                </p>

                                                {userPosts.map((post) => (

                                                    <Post
                                                        key={post._id}
                                                        post={post}
                                                    />

                                                ))}

                                            </div>

                                        ) : (

                                            <p className="text-sm text-gray-500 py-3">
                                                No posts yet.
                                            </p>

                                        )}

                                    </div>

                                );

                            })}

                        </div>

                    )}

                </div>

            )}


            {/* OTHER FEEDS */}
            {feedType !== "following" && (

                <>

                    {posts.length === 0 && (

                        <p className="text-center my-4 text-gray-500">
                            No posts in this tab. Switch 👻
                        </p>

                    )}

                    {posts.length > 0 && (

                        <p className="text-center my-4 text-gray-500">
                            {posts.length} posts
                        </p>

                    )}

                    {posts.map((post) => (

                        <Post
                            key={post._id}
                            post={post}
                        />

                    ))}

                </>

            )}

        </>
    );
};

export default Posts;
