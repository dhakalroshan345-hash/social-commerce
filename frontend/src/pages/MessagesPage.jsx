import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, LoaderCircle, MessageCircle, RefreshCw, Send } from "lucide-react";
import toast from "react-hot-toast";
import { useSocketContext } from "../context/useSocketContext";

const readResponse = async (response, fallback) => {
	const data = await response.json();
	if (!response.ok) throw new Error(data.error || fallback);
	return data;
};

const mergeMessages = (current, incoming) => {
	const messagesById = new Map(current.map((message) => [String(message._id), message]));
	incoming.forEach((message) => messagesById.set(String(message._id), message));
	return [...messagesById.values()].sort(
		(first, second) => new Date(first.createdAt) - new Date(second.createdAt),
	);
};

const MessagesPage = ({ authUser }) => {
	const { userId } = useParams();
	const { socket, onlineUsers } = useSocketContext();
	const [messages, setMessages] = useState([]);
	const [conversation, setConversation] = useState(null);
	const [text, setText] = useState("");
	const [loading, setLoading] = useState(true);
	const [sending, setSending] = useState(false);
	const [refreshing, setRefreshing] = useState(false);
	const [chatError, setChatError] = useState("");
	const [retryCount, setRetryCount] = useState(0);
	const messagesEndRef = useRef(null);

	const createChat = useCallback(async () => {
		const response = await fetch("/api/messages/conversation", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			credentials: "include",
			body: JSON.stringify({ receiverId: userId }),
		});
		return readResponse(response, "Could not create conversation");
	}, [userId]);

	const fetchMessages = useCallback(async (conversationId) => {
		const response = await fetch(`/api/messages/${conversationId}`, {
			credentials: "include",
		});
		const data = await readResponse(response, "Could not load messages");
		if (!Array.isArray(data)) throw new Error("Invalid messages response");
		return data;
	}, []);

	useEffect(() => {
		let cancelled = false;

		const initializeChat = async () => {
			setLoading(true);
			setChatError("");
			setConversation(null);
			setMessages([]);

			try {
				const chat = await createChat();
				if (cancelled) return;
				setConversation(chat);

				const loadedMessages = await fetchMessages(chat._id);
				if (!cancelled) {
					setMessages((current) => mergeMessages(current, loadedMessages));
				}
			} catch (error) {
				if (!cancelled) {
					setChatError(error.message);
					toast.error(error.message);
				}
			} finally {
				if (!cancelled) setLoading(false);
			}
		};

		if (userId && authUser?._id) initializeChat();
		else setLoading(false);

		return () => {
			cancelled = true;
		};
	}, [authUser?._id, createChat, fetchMessages, retryCount, userId]);

	useEffect(() => {
		if (!conversation?._id) return undefined;
		const conversationId = String(conversation._id);

		const joinRoom = () => {
			socket.emit("joinConversation", conversationId, (response) => {
				if (!response?.success) {
					console.error("Could not join conversation:", response?.error);
				}
			});
		};
		const handleNewMessage = (newMessage) => {
			const messageConversationId =
				typeof newMessage.conversation === "string"
					? newMessage.conversation
					: newMessage.conversation?._id;
			if (String(messageConversationId) !== conversationId) return;
			setMessages((current) => mergeMessages(current, [newMessage]));
		};

		socket.on("newMessage", handleNewMessage);
		socket.on("connect", joinRoom);
		if (socket.connected) joinRoom();

		return () => {
			socket.off("newMessage", handleNewMessage);
			socket.off("connect", joinRoom);
			if (socket.connected) socket.emit("leaveConversation", conversationId);
		};
	}, [conversation?._id, socket]);

	useEffect(() => {
		messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
	}, [messages]);

	const refreshMessages = async () => {
		if (!conversation?._id || refreshing) return;
		setRefreshing(true);
		try {
			const latestMessages = await fetchMessages(conversation._id);
			setMessages((current) => mergeMessages(current, latestMessages));
		} catch (error) {
			toast.error(error.message);
		} finally {
			setRefreshing(false);
		}
	};

	const sendMessage = async (event) => {
		event.preventDefault();
		const messageText = text.trim();
		if (!messageText || !conversation?._id || sending) return;

		setSending(true);
		try {
			const response = await fetch(`/api/messages/${conversation._id}`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				credentials: "include",
				body: JSON.stringify({ text: messageText }),
			});
			const message = await readResponse(response, "Could not send message");
			setMessages((current) => mergeMessages(current, [message]));
			setText("");
		} catch (error) {
			console.error("Send message error:", error);
			toast.error(error.message);
		} finally {
			setSending(false);
		}
	};

	const otherUser = conversation?.participants?.find(
		(participant) => String(participant._id) !== String(authUser?._id),
	);
	const isOnline = otherUser && onlineUsers.includes(String(otherUser._id));

	if (loading) {
		return (
			<main className="flex min-h-screen min-w-0 flex-1 items-center justify-center bg-[#080d18]">
				<LoaderCircle className="animate-spin text-violet-500" size={30} />
			</main>
		);
	}

	if (chatError || !conversation || !authUser || !otherUser) {
		return (
			<main className="flex min-h-screen min-w-0 flex-1 flex-col items-center justify-center gap-4 bg-[#080d18] p-6 text-center">
				<div className="grid h-16 w-16 place-items-center rounded-3xl border border-white/10 bg-white/[0.04] text-violet-300 shadow-lg shadow-black/20">
					<MessageCircle size={28} />
				</div>
				<p role="alert" className="max-w-sm text-sm text-slate-300">
					{chatError || "Could not open this conversation."}
				</p>
				<div className="flex gap-3">
					<button
						type="button"
						onClick={() => setRetryCount((count) => count + 1)}
						className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
					>
						Try again
					</button>
					<Link to="/messages" className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-slate-200">
						Back to messages
					</Link>
				</div>
			</main>
		);
	}

	return (
		<main className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden border-x border-white/10 bg-[#080d18]">
			<header className="flex items-center justify-between border-b border-white/10 bg-[#0d1421]/90 px-4 py-3.5 backdrop-blur-xl sm:px-7">
				<div className="flex min-w-0 items-center gap-3">
					<Link
						to="/messages"
						className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-400 transition hover:bg-white/[0.07] hover:text-white"
						aria-label="Back to messages"
					>
						<ArrowLeft size={19} />
					</Link>
					<Link to={`/profile/${otherUser.username}`} className="flex min-w-0 items-center gap-3">
						<div className="relative shrink-0">
							<img
								src={otherUser.profileImg || "/avatar-placeholder.png"}
								alt=""
								className="h-11 w-11 rounded-2xl object-cover"
							/>
							<span 							className={`absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-[#0d1421] ${isOnline ? "bg-emerald-500" : "bg-slate-600"}`} />
						</div>
						<div className="min-w-0">
							<h1 className="truncate font-semibold text-slate-100">{otherUser.fullName}</h1>
							<p className="truncate text-xs text-slate-500">
								{isOnline ? "Online now" : `@${otherUser.username}`}
							</p>
						</div>
					</Link>
				</div>
				<button
					type="button"
					onClick={refreshMessages}
					disabled={refreshing}
					className="grid h-10 w-10 place-items-center rounded-full text-slate-400 transition hover:bg-white/[0.07] hover:text-white disabled:opacity-50"
					title="Refresh messages"
					aria-label="Refresh messages"
				>
					<RefreshCw size={17} className={refreshing ? "animate-spin" : ""} />
				</button>
			</header>

			<section className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-7">
				<div className="mx-auto flex min-h-full max-w-3xl flex-col justify-end gap-5">
					{messages.length === 0 && (
						<div className="my-auto flex flex-col items-center py-10 text-center">
							<img
								src={otherUser.profileImg || "/avatar-placeholder.png"}
								alt=""
								className="h-20 w-20 rounded-[1.7rem] object-cover shadow-lg shadow-black/30"
							/>
							<h2 className="mt-4 font-semibold text-slate-100">{otherUser.fullName}</h2>
							<p className="mt-1 text-sm text-slate-500">
								This is the beginning of something good.
							</p>
						</div>
					)}

					{messages.map((message) => {
						const senderId = message.sender?._id || message.sender;
						const isMine = String(senderId) === String(authUser._id);
						return (
							<div key={message._id} className={`flex items-end gap-2.5 ${isMine ? "justify-end" : "justify-start"}`}>
								{!isMine && (
									<img
										src={otherUser.profileImg || "/avatar-placeholder.png"}
										alt=""
										className="mb-1 h-8 w-8 shrink-0 rounded-xl object-cover"
									/>
								)}
								<div className={`max-w-[82%] rounded-3xl px-4 py-3 shadow-sm sm:max-w-[72%] ${
									isMine
										? "rounded-br-lg bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-violet-500/15"
										: "rounded-bl-lg border border-white/10 bg-[#111b2b] text-slate-200"
								}`}>
									<p className="whitespace-pre-wrap break-words text-sm leading-6">{message.text}</p>
									<time
										dateTime={message.createdAt}
										className={`mt-1.5 block text-right text-[10px] ${isMine ? "text-violet-100/80" : "text-slate-400"}`}
									>
										{new Date(message.createdAt).toLocaleTimeString([], {
											hour: "2-digit",
											minute: "2-digit",
										})}
									</time>
								</div>
							</div>
						);
					})}
					<div ref={messagesEndRef} />
				</div>
			</section>

			<form onSubmit={sendMessage} className="border-t border-white/10 bg-[#0d1421]/90 px-4 py-4 backdrop-blur-xl sm:px-7">
				<div className="mx-auto flex max-w-3xl items-end gap-3 rounded-[1.5rem] border border-white/10 bg-[#111b2b] p-2 shadow-lg shadow-black/20 focus-within:border-violet-300/50 focus-within:ring-4 focus-within:ring-violet-400/10">
					<textarea
						value={text}
						onChange={(event) => setText(event.target.value)}
						onKeyDown={(event) => {
							if (event.key === "Enter" && !event.shiftKey) {
								event.preventDefault();
								sendMessage(event);
							}
						}}
						placeholder="Write a message…"
						maxLength={5000}
						rows={1}
						className="max-h-36 min-h-11 flex-1 resize-y bg-transparent px-3 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
					/>
					<button
						type="submit"
						disabled={!text.trim() || sending}
						className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-500 text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-500"
						aria-label="Send message"
					>
						{sending ? <LoaderCircle size={18} className="animate-spin" /> : <Send size={17} />}
					</button>
				</div>
			</form>
		</main>
	);
};

export default MessagesPage;
