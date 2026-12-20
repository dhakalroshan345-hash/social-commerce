import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowUp, Bot, RotateCcw, Sparkles } from "lucide-react";
import toast from "react-hot-toast";

const starterPrompts = [
	"Help me write a thoughtful reply",
	"Make this message clearer and kinder",
	"Summarize this conversation",
];

const AIChatPage = () => {
	const { data: authUser } = useQuery({ queryKey: ["authUser"] });
	const storageKey = authUser?._id ? `minglecart:writing:${authUser._id}` : null;
	const readStoredState = () => {
		if (!storageKey) return { messages: [], draft: "" };
		try {
			const stored = JSON.parse(localStorage.getItem(storageKey) || "{}");
			return {
				messages: Array.isArray(stored.messages) ? stored.messages.slice(-20) : [],
				draft: typeof stored.draft === "string" ? stored.draft : "",
			};
		} catch {
			return { messages: [], draft: "" };
		}
	};
	const initialState = readStoredState();
	const [messages, setMessages] = useState(initialState.messages);
	const [draft, setDraft] = useState(initialState.draft);
	const [sending, setSending] = useState(false);
	const messagesEndRef = useRef(null);

	useEffect(() => {
		if (!storageKey) return;
		try {
			localStorage.setItem(storageKey, JSON.stringify({ messages, draft }));
		} catch {
			// The assistant remains usable when browser storage is unavailable.
		}
	}, [storageKey, messages, draft]);

	const {
		data: aiStatus,
		isLoading: checkingStatus,
		isError: statusFailed,
		error: statusError,
		refetch: retryStatus,
	} = useQuery({
		queryKey: ["aiStatus"],
		queryFn: async () => {
			const response = await fetch("/api/ai/status", { credentials: "include" });
			const data = await response.json();
			if (!response.ok) throw new Error(data.error || "Could not check AI status");
			return data;
		},
		retry: false,
		staleTime: 300000,
	});

	useEffect(() => {
		if (messages.length || sending) {
			messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
		}
	}, [messages, sending]);

	const sendMessage = async (event) => {
		event.preventDefault();
		const content = draft.trim();
		if (!content || sending || !aiStatus?.configured) return;

		const nextMessages = [...messages, { role: "user", content }].slice(-20);
		setMessages(nextMessages);
		setDraft("");
		setSending(true);

		try {
			const response = await fetch("/api/ai/chat", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				credentials: "include",
				body: JSON.stringify({ messages: nextMessages }),
			});
			const data = await response.json();
			if (!response.ok) throw new Error(data.error || "The assistant could not respond");
			setMessages((current) => [...current, { role: "assistant", content: data.reply }].slice(-20));
		} catch (error) {
			toast.error(error.message);
		} finally {
			setSending(false);
		}
	};

	const configured = aiStatus?.configured === true;

	return (
		<main className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden border-x border-white/10 bg-[#080d18]">
			<header className="flex items-center justify-between border-b border-white/10 bg-[#0d1421]/90 px-4 py-4 backdrop-blur-xl sm:px-7">
				<div className="flex items-center gap-3">
					<Link
						to="/messages"
						className="grid h-10 w-10 place-items-center rounded-full text-slate-400 transition hover:bg-white/[0.07] hover:text-white"
						aria-label="Back to messages"
					>
						<ArrowLeft size={19} />
					</Link>
					<div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-cyan-400 text-white shadow-lg shadow-violet-500/20">
						<Sparkles size={19} />
					</div>
					<div>
						<h1 className="font-semibold text-slate-100">AI writing partner</h1>
						<p className="text-xs text-slate-500">
							{configured ? `Powered by ${aiStatus.provider}` : "Private drafting space"}
						</p>
					</div>
				</div>
				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={() => {
							setMessages([]);
							setDraft("");
						}}
						disabled={messages.length === 0 && !draft}
						className="grid h-10 w-10 place-items-center rounded-xl text-slate-400 transition hover:bg-white/[0.07] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
						aria-label="Start a new writing conversation"
						title="New conversation"
					>
						<RotateCcw size={17} />
					</button>
					<span className="hidden items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-slate-300 sm:inline-flex">
						<span className={`h-2 w-2 rounded-full ${configured ? "bg-emerald-500" : "bg-amber-400"}`} />
						{checkingStatus ? "Checking setup" : configured ? "Ready" : "Setup needed"}
					</span>
				</div>
			</header>

			<section className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-7">
				<div className="mx-auto flex min-h-full max-w-3xl flex-col justify-end gap-5">
					{messages.length === 0 && (
						<div className="my-auto py-8">
							<div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-[1.4rem] bg-gradient-to-br from-violet-500 to-cyan-400 text-white shadow-xl shadow-violet-500/20">
								<Bot size={30} />
							</div>
							<h2 className="text-center text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl">
								What would you like help with?
							</h2>
							<p className="mx-auto mt-3 max-w-lg text-center text-sm leading-6 text-slate-500">
								Draft a reply, find the right words, or summarize text you choose to share.
							</p>
							<div className="mt-7 grid gap-3 sm:grid-cols-3">
								{starterPrompts.map((prompt) => (
									<button
										key={prompt}
										type="button"
										onClick={() => setDraft(prompt)}
										disabled={!configured}
										className="rounded-2xl border border-white/10 bg-[#111b2b] p-4 text-left text-sm text-slate-200 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300/50 hover:bg-[#152238] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
									>
										<Sparkles size={15} className="mb-3 text-violet-500" />
										{prompt}
									</button>
								))}
							</div>
						</div>
					)}

					{messages.map((message, index) => {
						const isAssistant = message.role === "assistant";
						return (
							<div
								key={`${index}-${message.role}`}
								className={`flex items-end gap-2.5 ${isAssistant ? "justify-start" : "justify-end"}`}
							>
								{isAssistant && (
									<div className="mb-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-violet-300/10 text-violet-200">
										<Sparkles size={15} />
									</div>
								)}
								<div
									className={`max-w-[85%] whitespace-pre-wrap break-words rounded-3xl px-4 py-3.5 text-sm leading-6 sm:max-w-[75%] ${
										isAssistant
											? "rounded-bl-lg border border-white/10 bg-[#111b2b] text-slate-200 shadow-sm"
											: "rounded-br-lg bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/20"
									}`}
								>
									{message.content}
								</div>
							</div>
						);
					})}

					{sending && (
						<div className="flex items-end gap-2.5">
							<div className="grid h-8 w-8 place-items-center rounded-xl bg-violet-300/10 text-violet-200">
								<Sparkles size={15} />
							</div>
							<div className="rounded-3xl rounded-bl-lg border border-white/10 bg-[#111b2b] px-5 py-4 text-sm text-slate-400 shadow-sm">
								Thinking…
							</div>
						</div>
					)}
					<div ref={messagesEndRef} />
				</div>
			</section>

			{statusFailed ? (
				<div role="alert" className="mx-4 mb-3 flex items-center justify-between gap-3 rounded-2xl border border-rose-300/20 bg-rose-300/[0.06] p-3 text-sm text-rose-200 sm:mx-7">
					<span>{statusError.message}</span>
					<button type="button" onClick={() => retryStatus()} className="shrink-0 font-semibold underline">
						Retry
					</button>
				</div>
			) : checkingStatus ? (
				<div className="mx-4 mb-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-400 sm:mx-7">
					Checking AI setup…
				</div>
			) : !configured ? (
				<div className="mx-4 mb-3 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-3 text-sm text-amber-100 sm:mx-7">
					Set <code className="font-semibold">GROQ_API_KEY</code> for Groq or <code className="font-semibold">OLLAMA_ENDPOINT</code> for local Ollama in the backend environment.
				</div>
			) : null}

			<form onSubmit={sendMessage} className="border-t border-white/10 bg-[#0d1421]/90 px-4 py-4 backdrop-blur-xl sm:px-7">
				<div className="mx-auto flex max-w-3xl items-end gap-3 rounded-[1.5rem] border border-white/10 bg-[#111b2b] p-2 shadow-lg shadow-black/20 focus-within:border-violet-300/50 focus-within:ring-4 focus-within:ring-violet-400/10">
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
						placeholder={configured ? "Write a message for your AI partner…" : checkingStatus ? "Checking AI setup…" : "AI setup is required to start"}
						className="max-h-36 min-h-11 flex-1 resize-y bg-transparent px-3 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 disabled:cursor-not-allowed"
					/>
					<button
						type="submit"
						disabled={!configured || sending || !draft.trim()}
						className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-500 text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-500"
						aria-label="Send to AI"
					>
						<ArrowUp size={19} />
					</button>
				</div>
				<p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-slate-400">
					Only text you submit is sent to the configured AI provider. Private messages are never read automatically; review suggestions before sharing them.
				</p>
			</form>
		</main>
	);
};

export default AIChatPage;
