import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import { socket } from "../utils/socket";
import { SocketContext } from "./SocketContextValue";

const updatePostLikes = (data, postId, likes) => {
	const update = (posts) =>
		posts.map((post) =>
			String(post._id) === String(postId) ? { ...post, likes } : post,
		);

	if (Array.isArray(data)) return update(data);
	if (Array.isArray(data?.posts)) return { ...data, posts: update(data.posts) };
	return data;
};

export const SocketContextProvider = ({ children, authUser }) => {
	const [onlineUsers, setOnlineUsers] = useState([]);
	const queryClient = useQueryClient();

	useEffect(() => {
		if (!authUser?._id) {
			socket.disconnect();
			setOnlineUsers([]);
			return;
		}

		const handleOnlineUsers = (users) => setOnlineUsers(users);
		const handleConnect = () => {
			queryClient.invalidateQueries({ queryKey: ["posts"] });
			queryClient.invalidateQueries({
				queryKey: ["notifications"],
				refetchType: "active",
			});
		};
		const handleConnectError = (error) => {
			console.error("Socket connection error:", error.message);
		};
		const handleDisconnect = (reason) => {
			console.log("Socket disconnected:", reason);
		};
		const handlePostCreated = ({ authorId, username }) => {
			queryClient.invalidateQueries({ queryKey: ["posts"] });

			const currentUser = queryClient.getQueryData(["authUser"]);
			const isFollowedAuthor = currentUser?.following?.some(
				(user) => String(user?._id || user) === String(authorId),
			);
			if (isFollowedAuthor && username) {
				toast(`${username} shared a new post`, { icon: "📝" });
			}
		};
		const handlePostLikesUpdated = ({ postId, likes }) => {
			if (!postId || !Array.isArray(likes)) return;
			queryClient.setQueriesData({ queryKey: ["posts"] }, (data) =>
				updatePostLikes(data, postId, likes),
			);
		};
		const handleNotificationRemoved = ({ notificationId }) => {
			if (!notificationId) return;
			queryClient.setQueryData(["notifications"], (notifications) =>
				Array.isArray(notifications)
					? notifications.filter((item) => item._id !== notificationId)
					: notifications,
			);
		};
		const handleOrderUpdated = ({ orderId }) => {
			if (!orderId) return;
			queryClient.invalidateQueries({ queryKey: ["orders"] });
			queryClient.invalidateQueries({ queryKey: ["sellerOrders"] });
			queryClient.invalidateQueries({ queryKey: ["sellerAssistant"] });
		};
		const handleNewNotification = (notification) => {
			if (!notification?._id) return;

			queryClient.setQueryData(["notifications"], (notifications) =>
				Array.isArray(notifications)
					? [
							notification,
							...notifications.filter((item) => item._id !== notification._id),
						]
					: notifications,
			);

			const username = notification.from?.username || "Someone";
			if (notification.type === "like") {
				toast(`${username} liked your post`, { icon: "❤️" });
			} else if (notification.type === "follow") {
				toast(`${username} followed you`, { icon: "👤" });
			} else if (notification.type === "order") {
				toast(notification.message || "Your order has an update", { icon: "📦" });
				queryClient.invalidateQueries({ queryKey: ["orders"] });
				queryClient.invalidateQueries({ queryKey: ["sellerOrders"] });
			}
		};

		socket.on("getOnlineUsers", handleOnlineUsers);
		socket.on("connect", handleConnect);
		socket.on("connect_error", handleConnectError);
		socket.on("disconnect", handleDisconnect);
		socket.on("postCreated", handlePostCreated);
		socket.on("postLikesUpdated", handlePostLikesUpdated);
		socket.on("newNotification", handleNewNotification);
		socket.on("notificationRemoved", handleNotificationRemoved);
		socket.on("orderUpdated", handleOrderUpdated);
		socket.connect();

		return () => {
			socket.off("getOnlineUsers", handleOnlineUsers);
			socket.off("connect", handleConnect);
			socket.off("connect_error", handleConnectError);
			socket.off("disconnect", handleDisconnect);
			socket.off("postCreated", handlePostCreated);
			socket.off("postLikesUpdated", handlePostLikesUpdated);
			socket.off("newNotification", handleNewNotification);
			socket.off("notificationRemoved", handleNotificationRemoved);
			socket.off("orderUpdated", handleOrderUpdated);
			socket.disconnect();
			setOnlineUsers([]);
		};
	}, [authUser?._id, queryClient]);

	return (
		<SocketContext.Provider value={{ socket, onlineUsers }}>
			{children}
		</SocketContext.Provider>
	);
};
