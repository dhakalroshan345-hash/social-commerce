import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, MessageCircle, Search, Sparkles } from "lucide-react";
import { useSocketContext } from "../context/useSocketContext";

const MessagesList = ({ authUser }) => {
	const { socket, onlineUsers } = useSocketContext();
	const queryClient = useQueryClient();
	const [search, setSearch] = useState("");

	const {
		data: conversations = [],
		isLoading,
		isError,
		error,
	} = useQuery({
		queryKey: ["conversations"],
		queryFn: async () => {
			const response = await fetch("/api/messages/conversations", {
				credentials: "include",
			});
			const data = await response.json();
			if (!response.ok) throw new Error(data.error || "Could not load conversations");
			return data;
		},
	});

	useEffect(() => {
		const refreshInbox = () => {
			queryClient.invalidateQueries({ queryKey: ["conversations"] });
		};
		socket.on("conversationUpdated", refreshInbox);
		return () => socket.off("conversationUpdated", refreshInbox);
	}, [queryClient, socket]);

	const filteredConversations = useMemo(
		() =>
			conversations.filter((conversation) => {
				const user = conversation.participants?.find(
					(participant) => String(participant._id) !== String(authUser?._id),
				);
				const query = search.trim().toLowerCase();
				return (
					user &&
					(!query ||
						`${user.fullName} ${user.username}`.toLowerCase().includes(query))
				);
			}),
		[authUser?._id, conversations, search],
	);

	return (
		<main className="flex min-h-screen min-w-0 flex-1 flex-col border-x border-white/10 bg-[#080d18]">
			<header className="border-b border-white/10 bg-[#0d1421]/90 px-5 py-5 backdrop-blur-xl sm:px-7">
				<div className="flex flex-wrap items-center justify-between gap-4">
					<div>
						<p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300">Your space</p>
						<h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-100">Messages</h1>
						<p className="mt-1 text-sm text-slate-500">Good conversations start here.</p>
					</div>
					<div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-500 text-white shadow-lg shadow-violet-900/20">
						<MessageCircle size={21} />
					</div>
				</div>
				<label className="mt-5 flex items-center gap-3 rounded-2xl border border-white/10 bg-[#111b2b] px-4 transition focus-within:border-violet-300/50 focus-within:ring-4 focus-within:ring-violet-400/10">
					<Search size={17} className="shrink-0 text-slate-400" />
					<input
						type="search"
						value={search}
						onChange={(event) => setSearch(event.target.value)}
						placeholder="Find a conversation"
						className="h-11 min-w-0 flex-1 bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
					/>
				</label>
			</header>

			<section className="flex-1 space-y-4 p-4 sm:p-6">
				<Link
					to="/messages/assistant"
					className="group flex items-center gap-4 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-[#202443] to-violet-900 p-4 text-white shadow-xl shadow-violet-900/10 transition hover:-translate-y-0.5 sm:p-5"
				>
					<div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10 text-violet-200 ring-1 ring-white/15">
						<Sparkles size={22} />
					</div>
					<div className="min-w-0 flex-1">
						<p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-200">AI writing partner</p>
						<h2 className="mt-1 font-semibold">Draft, rewrite, and find the right words</h2>
						<p className="mt-1 text-xs text-slate-300">A private space for ideas—not connected to your DMs.</p>
					</div>
					<ArrowUpRight size={19} className="shrink-0 text-violet-200 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
				</Link>

				<div className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.025] shadow-xl shadow-black/10">
					<div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
						<div>
							<h2 className="font-semibold text-slate-100">Recent conversations</h2>
							<p className="mt-0.5 text-xs text-slate-500">Messages update live while you’re here</p>
						</div>
						<span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-slate-400">
							{filteredConversations.length}
						</span>
					</div>

					{isLoading ? (
						<div className="space-y-3 p-5" aria-label="Loading conversations">
							{[0, 1, 2].map((item) => (
								<div key={item} className="flex animate-pulse items-center gap-3">
									<div className="h-12 w-12 rounded-2xl bg-white/[0.06]" />
									<div className="flex-1 space-y-2">
										<div className="h-3 w-1/3 rounded bg-white/[0.06]" />
										<div className="h-3 w-2/3 rounded bg-white/[0.06]" />
									</div>
								</div>
							))}
						</div>
					) : isError ? (
						<p role="alert" className="p-6 text-sm text-rose-300">{error.message}</p>
					) : filteredConversations.length === 0 ? (
						<div className="flex flex-col items-center px-6 py-12 text-center">
							<div className="grid h-14 w-14 place-items-center rounded-2xl bg-violet-300/10 text-violet-200">
								<MessageCircle size={24} />
							</div>
							<h3 className="mt-4 font-semibold text-slate-100">
								{search ? "No matches found" : "Your inbox is quiet"}
							</h3>
							<p className="mt-1 max-w-xs text-sm leading-6 text-slate-500">
								{search
									? "Try another name or username."
									: "Visit a profile or choose someone you follow to start a conversation."}
							</p>
						</div>
					) : (
						<div className="divide-y divide-white/[0.07]">
							{filteredConversations.map((conversation) => {
								const otherUser = conversation.participants.find(
									(participant) => String(participant._id) !== String(authUser?._id),
								);
								const lastMessage = conversation.lastMessage;
								const isLastMessageMine =
									String(lastMessage?.sender?._id || lastMessage?.sender) === String(authUser?._id);
								const isOnline = onlineUsers.includes(String(otherUser._id));

								return (
									<Link
										key={conversation._id}
										to={`/messages/${otherUser._id}`}
										className="flex items-center gap-3 px-5 py-4 transition hover:bg-white/[0.04] sm:gap-4"
									>
										<div className="relative shrink-0">
											<img
												src={otherUser.profileImg || "/avatar-placeholder.png"}
												alt=""
												className="h-12 w-12 rounded-2xl object-cover"
											/>
											<span className={`absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-[#101827] ${isOnline ? "bg-emerald-500" : "bg-slate-600"}`} />
										</div>
										<div className="min-w-0 flex-1">
											<div className="flex items-center justify-between gap-3">
												<h3 className="truncate text-sm font-semibold text-slate-100">{otherUser.fullName}</h3>
												{conversation.updatedAt && (
													<time className="shrink-0 text-[11px] text-slate-400">
														{new Date(conversation.updatedAt).toLocaleDateString([], {
															month: "short",
															day: "numeric",
														})}
													</time>
												)}
											</div>
											<p className="mt-0.5 truncate text-xs text-slate-500">@{otherUser.username}</p>
											<p className="mt-1.5 truncate text-sm text-slate-500">
												{lastMessage
													? `${isLastMessageMine ? "You: " : ""}${lastMessage.text}`
													: "Say hello to start chatting"}
											</p>
										</div>
									</Link>
								);
							})}
						</div>
					)}
				</div>
			</section>
		</main>
	);
};

export default MessagesList;
