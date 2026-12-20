import { useEffect, useRef, useState } from "react";
import { Bot, RotateCcw, Send, ShoppingBag, Sparkles, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../utils/api";
import { formatMoney } from "../../utils/money";

const starterPrompts = [
	"Find gaming gear under $50",
	"Recommend products based on my interests",
	"Take me to the fashion room",
	"Show my cart",
];

const ShoppingAssistantPanel = ({
	onCartUpdated,
	onNavigateToRoom,
	onProductSelect,
	onProducts,
	storeSlug,
	authUser,
}) => {
	const storageKey = authUser?._id
		? `minglecart:shopping:${authUser._id}:${storeSlug || "global"}`
		: null;
	const readStoredState = () => {
		if (!storageKey) return { open: false, draft: "", messages: [] };
		try {
			const stored = JSON.parse(localStorage.getItem(storageKey) || "{}");
			return {
				open: stored.open === true,
				draft: typeof stored.draft === "string" ? stored.draft : "",
				messages: Array.isArray(stored.messages) ? stored.messages.slice(-12) : [],
			};
		} catch {
			return { open: false, draft: "", messages: [] };
		}
	};
	const initialState = readStoredState();
	const [open, setOpen] = useState(initialState.open);
	const [draft, setDraft] = useState(initialState.draft);
	const [messages, setMessages] = useState(initialState.messages);
	const [sending, setSending] = useState(false);
	const messageEndRef = useRef(null);

	useEffect(() => {
		if (!storageKey) return;
		try {
			localStorage.setItem(storageKey, JSON.stringify({ open, draft, messages }));
		} catch {
			// The assistant remains usable when browser storage is unavailable.
		}
	}, [storageKey, open, draft, messages]);

	const {
		data: aiStatus,
		isError: statusFailed,
		isLoading: checkingStatus,
		error: statusError,
		refetch: retryStatus,
	} = useQuery({
		queryKey: ["aiStatus"],
		queryFn: () => apiRequest("/api/ai/status"),
		enabled: open,
		staleTime: 300000,
		retry: false,
	});

	useEffect(() => {
		if (open) messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
	}, [messages, open, sending]);

	const sendMessage = async (event, prompt = draft) => {
		event?.preventDefault();
		const content = prompt.trim();
		if (!content || sending || !aiStatus?.configured) return;

		const nextMessages = [...messages, { role: "user", content }].slice(-12);
		const previousProductContext = [...messages]
			.reverse()
			.find((message) => message.role === "assistant")
			?.productContext || [];
		setMessages(nextMessages);
		setDraft("");
		setSending(true);

		try {
			const data = await apiRequest("/api/ai/shop", {
				method: "POST",
				body: JSON.stringify({
					messages: nextMessages.map(({ role, content: messageContent }) => ({
						role,
						content: messageContent,
					})),
					productContext: previousProductContext,
					storeSlug,
				}),
			});
			setMessages((current) =>
				[
					...current,
					{
						role: "assistant",
						content: data.reply,
						products: data.searchPerformed ? data.products : undefined,
						cartItems: data.cartItems || undefined,
						recommendationInfo: data.recommendationInfo || undefined,
						productContext: data.searchPerformed
							? data.products.map((product) => product._id)
							: data.cartItems
								? data.cartItems.map((item) => item.productId)
								: previousProductContext,
						actions: data.actions || undefined,
					},
				].slice(-12),
			);
			if (data.searchPerformed) onProducts(data.products);
			data.actions?.forEach((action) => {
				if (action.type === "navigate") onNavigateToRoom(action.room);
			});
			if (data.cartUpdated) onCartUpdated();
		} catch (error) {
			setMessages((current) =>
				[
					...current,
					{
						role: "assistant",
						content: error.message,
						productContext: previousProductContext,
					},
				].slice(-12),
			);
		} finally {
			setSending(false);
		}
	};

	const configured = aiStatus?.configured === true;

	return (
		<div className="fixed bottom-4 right-4 z-[70] sm:bottom-6 sm:right-6">
			{open ? (
				<section className="flex h-[min(540px,calc(100dvh-96px))] w-[min(360px,calc(100vw-48px))] flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0b1321]/[0.98] shadow-2xl shadow-black/50 backdrop-blur-xl">
					<header className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
						<div className="flex items-center gap-3">
							<div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-cyan-200 to-violet-300 text-slate-950">
								<Bot size={19} />
							</div>
							<div>
								<h3 className="text-sm font-semibold text-white">Shopping companion</h3>
								<p className="text-xs text-slate-400">
									{checkingStatus
										? "Checking AI setup…"
										: configured
											? `${aiStatus.provider} · ${aiStatus.productRagConfigured ? "RAG configured" : "keyword fallback"}`
											: "Search, compare, and shop"}
								</p>
							</div>
						</div>
						<div className="flex items-center gap-1">
							<button
								type="button"
								onClick={() => {
									setMessages([]);
									setDraft("");
								}}
								disabled={messages.length === 0 && !draft}
								className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
								aria-label="Start a new shopping conversation"
								title="New conversation"
							>
								<RotateCcw size={16} />
							</button>
							<button
								type="button"
								onClick={() => setOpen(false)}
								className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-white"
								aria-label="Close shopping assistant"
							>
								<X size={18} />
							</button>
						</div>
					</header>

					<div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
						{messages.length === 0 && (
							<div className="space-y-3 pt-1">
								<div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
									<div className="mb-2 flex items-center gap-2 text-cyan-100">
										<Sparkles size={15} />
										<span className="text-sm font-medium">Shop by conversation</span>
									</div>
									<p className="text-xs leading-5 text-slate-400">
										Find products, compare listed items, navigate departments, and manage your cart.
									</p>
								</div>
								{starterPrompts.map((prompt) => (
									<button
										key={prompt}
										type="button"
										disabled={!configured || sending}
										onClick={() => sendMessage(null, prompt)}
										className="block w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left text-xs text-slate-200 transition hover:border-cyan-200/30 hover:bg-cyan-200/[0.05] disabled:cursor-not-allowed disabled:opacity-50"
									>
										{prompt}
									</button>
								))}
							</div>
						)}

						{messages.map((message, index) => {
							const isAssistant = message.role === "assistant";
							return (
								<div
									key={`${index}-${message.role}`}
									className={`space-y-2 ${isAssistant ? "text-left" : "text-right"}`}
								>
									<p
										className={`inline-block max-w-[92%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-xs leading-5 ${
											isAssistant
												? "rounded-bl-md border border-white/10 bg-white/[0.06] text-slate-200"
												: "rounded-br-md bg-cyan-200 text-slate-950"
										}`}
									>
										{message.content}
									</p>

									{message.actions?.map((action, actionIndex) => (
										<p
											key={`${action.room}-${actionIndex}`}
											className="text-left text-[11px] text-cyan-100"
										>
											Opened the {action.room} department.
										</p>
									))}

									{message.recommendationInfo && (
										<p className="text-left text-[11px] text-slate-400">
											{message.recommendationInfo.personalized
												? `Based on liked products and order categories${message.recommendationInfo.categories.length ? `: ${message.recommendationInfo.categories.join(", ")}` : ""}.`
												: "These are recent in-stock products; there is not enough shopping history to personalize yet."}
										</p>
									)}

									{message.products?.length > 0 && (
										<div className="space-y-2 text-left">
											{message.products.slice(0, 4).map((product) => (
												<button
													key={product._id}
													type="button"
													onClick={() => {
														setOpen(false);
														onProductSelect(product);
													}}
													className="flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-slate-950/70 p-2 text-left transition hover:border-cyan-200/30"
												>
													{product.imageUrl ? (
														<img
															src={product.imageUrl}
															alt=""
															className="h-11 w-11 shrink-0 rounded-lg bg-white/5 object-cover"
														/>
													) : (
														<div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-white/5 text-cyan-100">
															<ShoppingBag size={16} />
														</div>
													)}
													<span className="min-w-0 flex-1">
														<span className="block truncate text-xs font-medium text-white">
															{product.name}
														</span>
														<span className="mt-1 block text-[11px] text-slate-400">
															{formatMoney(product.priceMinor, product.currency)} · {product.stock} in stock
														</span>
													</span>
												</button>
											))}
										</div>
									)}

									{message.cartItems && (
										<div className="space-y-1.5 text-left">
											{message.cartItems.length === 0 ? (
												<p className="rounded-xl bg-white/[0.04] p-3 text-xs text-slate-400">
													Your cart is empty.
												</p>
											) : (
												message.cartItems.slice(0, 5).map((item) => (
													<div
														key={item.productId}
														className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-3 py-2"
													>
														<span className="truncate text-xs text-slate-200">
															{item.product?.name || "Unavailable product"}
														</span>
														<span className="shrink-0 text-[11px] text-cyan-100">
															×{item.quantity}
														</span>
													</div>
												))
											)}
										</div>
									)}
								</div>
							);
						})}

						{sending && (
							<p className="inline-block rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.06] px-3.5 py-2.5 text-xs text-slate-400">
								Checking the marketplace…
							</p>
						)}
						<div ref={messageEndRef} />
					</div>

					{statusFailed ? (
						<div role="alert" className="flex items-center justify-between gap-2 border-t border-rose-300/20 bg-rose-300/[0.06] px-3 py-2 text-xs text-rose-100">
							<span>{statusError.message}</span>
							<button type="button" onClick={() => retryStatus()} className="font-semibold underline">
								Retry
							</button>
						</div>
					) : !checkingStatus && !configured ? (
						<p className="border-t border-amber-200/15 bg-amber-200/[0.05] px-3 py-2 text-xs leading-5 text-amber-100">
							Configure <code>GROQ_API_KEY</code> or <code>OLLAMA_ENDPOINT</code> on the backend to use AI.
						</p>
					) : null}

					<form
						onSubmit={(event) => sendMessage(event)}
						className="flex items-end gap-2 border-t border-white/10 p-3"
					>
						<textarea
							value={draft}
							onChange={(event) => setDraft(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === "Enter" && !event.shiftKey) {
									event.preventDefault();
									sendMessage(event);
								}
							}}
							disabled={!configured || sending}
							maxLength={4000}
							rows={1}
							placeholder={configured ? "Ask about products or your cart…" : "AI setup is required"}
							className="max-h-24 min-h-10 flex-1 resize-y rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2.5 text-xs text-white outline-none placeholder:text-slate-500 focus:border-cyan-200/40 disabled:cursor-not-allowed"
						/>
						<button
							type="submit"
							disabled={!configured || sending || !draft.trim()}
							className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-200 text-slate-950 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-500"
							aria-label="Send shopping request"
						>
							<Send size={16} />
						</button>
					</form>
					<p className="px-3 pb-2 text-center text-[10px] leading-4 text-slate-500">
						Only this chat and matched product details are sent to the configured AI. Private DMs are never read.
					</p>
				</section>
			) : (
				<button
					type="button"
					onClick={() => setOpen(true)}
					className="inline-flex items-center gap-2 rounded-full border border-cyan-100/20 bg-slate-950/90 px-4 py-3 text-sm font-semibold text-white shadow-xl shadow-black/30 backdrop-blur transition hover:border-cyan-100/50 hover:bg-slate-900"
					aria-expanded={open}
				>
					<Sparkles size={17} className="text-cyan-100" />
					AI shopping
				</button>
			)}
		</div>
	);
};

export default ShoppingAssistantPanel;
