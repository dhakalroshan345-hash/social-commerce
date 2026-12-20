import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, ArrowUp, Bot, Sparkles } from "lucide-react";
import OrderCard from "../../components/orders/OrderCard";
import { apiRequest } from "../../utils/api";

const prompts = ["Where is my order?", "Show my latest receipt", "What have I purchased?"];

const OrderAssistantPage = () => {
	const [draft, setDraft] = useState("");
	const [turns, setTurns] = useState([]);
	const ask = useMutation({
		mutationFn: (message) =>
			apiRequest("/api/orders/assistant", {
				method: "POST",
				body: JSON.stringify({ message }),
			}),
		onSuccess: (result, message) => {
			setTurns((current) => [...current, { question: message, ...result }]);
		},
	});

	const submit = (event) => {
		event.preventDefault();
		const message = draft.trim();
		if (!message || ask.isPending) return;
		setDraft("");
		ask.mutate(message);
	};

	return (
		<main className="flex min-h-screen min-w-0 flex-[4_4_0] flex-col border-x border-slate-800 bg-[#080d18] text-white">
			<header className="flex items-center gap-3 border-b border-white/10 px-4 py-4 sm:px-7">
				<Link to="/orders" aria-label="Back to orders" className="grid h-10 w-10 place-items-center rounded-xl text-slate-400 transition hover:bg-white/[0.06] hover:text-white">
					<ArrowLeft size={18} />
				</Link>
				<div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-cyan-300 to-violet-400 text-slate-950">
					<Sparkles size={18} />
				</div>
				<div>
					<h1 className="font-semibold">Order Assistant</h1>
					<p className="text-xs text-slate-400">Answers are grounded in your saved orders</p>
				</div>
			</header>

			<section className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
				{turns.length === 0 && (
					<div className="mx-auto max-w-2xl py-10 text-center">
						<div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cyan-200/10 text-cyan-100">
							<Bot size={25} />
						</div>
						<h2 className="mt-4 text-xl font-semibold">What would you like to know?</h2>
						<p className="mt-2 text-sm leading-6 text-slate-400">
							I look up your account’s order records. If a carrier estimate is not recorded, I’ll say so rather than guess.
						</p>
						<div className="mt-6 flex flex-wrap justify-center gap-2">
							{prompts.map((prompt) => (
								<button key={prompt} type="button" onClick={() => setDraft(prompt)} className="rounded-full border border-white/10 px-3 py-2 text-xs text-slate-300 transition hover:border-cyan-200/30 hover:text-white">
									{prompt}
								</button>
							))}
						</div>
					</div>
				)}

				{turns.map((turn, index) => (
					<div key={`${turn.question}-${index}`} className="mx-auto w-full max-w-3xl space-y-3">
						<div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-slate-700 px-4 py-3 text-sm text-white">
							{turn.question}
						</div>
						<div className="flex items-start gap-3">
							<div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-cyan-200/10 text-cyan-100">
								<Sparkles size={15} />
							</div>
							<p className="rounded-2xl rounded-bl-sm border border-white/10 bg-slate-900 px-4 py-3 text-sm leading-6 text-slate-200">
								{turn.reply}
							</p>
						</div>
						{turn.orders?.map((order) => (
							<OrderCard key={order._id} order={order} showDelivery />
						))}
					</div>
				))}
				{ask.isPending && <p className="text-center text-sm text-slate-500">Checking your order records…</p>}
				{ask.isError && <p role="alert" className="mx-auto max-w-3xl text-sm text-rose-200">{ask.error.message}</p>}
			</section>

			<form onSubmit={submit} className="border-t border-white/10 bg-slate-950/60 p-4 sm:px-7">
				<div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-white/10 bg-slate-900 p-2 focus-within:border-cyan-200/40">
					<textarea
						value={draft}
						onChange={(event) => setDraft(event.target.value)}
						maxLength={1000}
						rows={1}
						placeholder="Ask about an order or receipt…"
						className="max-h-28 min-h-11 flex-1 resize-y bg-transparent px-3 py-3 text-sm text-white outline-none placeholder:text-slate-500"
					/>
					<button type="submit" disabled={!draft.trim() || ask.isPending} aria-label="Ask Order Assistant" className="grid h-11 w-11 place-items-center rounded-xl bg-cyan-200 text-slate-950 transition hover:bg-cyan-100 disabled:opacity-40">
						<ArrowUp size={18} />
					</button>
				</div>
				<p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-slate-500">Order details come from your account only. The assistant does not invent delivery estimates.</p>
			</form>
		</main>
	);
};

export default OrderAssistantPage;
