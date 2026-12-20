import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, ArrowUp, Bot, Sparkles } from "lucide-react";
import OrderCard from "../../components/orders/OrderCard";
import { apiRequest } from "../../utils/api";

const prompts = ["What needs acceptance?", "What needs shipping?", "Summarize my latest orders"];

const SellerAssistantPage = () => {
	const [draft, setDraft] = useState("");
	const [turns, setTurns] = useState([]);
	const ask = useMutation({
		mutationFn: (message) =>
			apiRequest("/api/orders/seller/assistant", {
				method: "POST",
				body: JSON.stringify({ message }),
			}),
		onSuccess: (result, question) => setTurns((current) => [...current, { question, ...result }]),
	});

	const submit = (event) => {
		event.preventDefault();
		const question = draft.trim();
		if (!question || ask.isPending) return;
		setDraft("");
		ask.mutate(question);
	};

	return (
		<main className="flex min-h-screen min-w-0 flex-[4_4_0] flex-col border-x border-slate-800 bg-[#080d18] text-white">
			<header className="flex items-center gap-3 border-b border-white/10 px-4 py-4 sm:px-7">
				<Link to="/seller/orders" aria-label="Back to seller orders" className="grid h-10 w-10 place-items-center rounded-xl text-slate-400 transition hover:bg-white/[0.06] hover:text-white">
					<ArrowLeft size={18} />
				</Link>
				<div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-violet-300 to-cyan-200 text-slate-950">
					<Sparkles size={18} />
				</div>
				<div>
					<h1 className="font-semibold">Seller Order Assistant</h1>
					<p className="text-xs text-slate-400">Verified summaries from your incoming orders</p>
				</div>
			</header>

			<section className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
				{turns.length === 0 && (
					<div className="mx-auto max-w-2xl py-10 text-center">
						<div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-violet-200/10 text-violet-100">
							<Bot size={25} />
						</div>
						<h2 className="mt-4 text-xl font-semibold">Stay ahead of fulfillment</h2>
						<p className="mt-2 text-sm leading-6 text-slate-400">
							Ask about incoming orders, preparation, or shipments. Buyer contact details are visible only to the seller handling the order.
						</p>
						<div className="mt-6 flex flex-wrap justify-center gap-2">
							{prompts.map((prompt) => (
								<button key={prompt} type="button" onClick={() => setDraft(prompt)} className="rounded-full border border-white/10 px-3 py-2 text-xs text-slate-300 transition hover:border-violet-200/30 hover:text-white">
									{prompt}
								</button>
							))}
						</div>
					</div>
				)}

				{turns.map((turn, index) => (
					<div key={`${turn.question}-${index}`} className="mx-auto w-full max-w-3xl space-y-3">
						<div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-slate-700 px-4 py-3 text-sm text-white">{turn.question}</div>
						<div className="flex items-start gap-3">
							<div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-violet-200/10 text-violet-100">
								<Sparkles size={15} />
							</div>
							<p className="rounded-2xl rounded-bl-sm border border-white/10 bg-slate-900 px-4 py-3 text-sm leading-6 text-slate-200">{turn.reply}</p>
						</div>
						{turn.orders?.map((order) => <OrderCard key={order._id} order={order} showDelivery />)}
					</div>
				))}
				{ask.isPending && <p className="text-center text-sm text-slate-500">Checking seller order records…</p>}
				{ask.isError && <p role="alert" className="mx-auto max-w-3xl text-sm text-rose-200">{ask.error.message}</p>}
			</section>

			<form onSubmit={submit} className="border-t border-white/10 bg-slate-950/60 p-4 sm:px-7">
				<div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-white/10 bg-slate-900 p-2 focus-within:border-violet-200/40">
					<textarea
						value={draft}
						onChange={(event) => setDraft(event.target.value)}
						maxLength={1000}
						rows={1}
						placeholder="Ask about orders that need attention…"
						className="max-h-28 min-h-11 flex-1 resize-y bg-transparent px-3 py-3 text-sm text-white outline-none placeholder:text-slate-500"
					/>
					<button type="submit" disabled={!draft.trim() || ask.isPending} aria-label="Ask Seller Assistant" className="grid h-11 w-11 place-items-center rounded-xl bg-violet-200 text-slate-950 transition hover:bg-violet-100 disabled:opacity-40">
						<ArrowUp size={18} />
					</button>
				</div>
				<p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-slate-500">Every order detail shown here is retrieved from your seller account.</p>
			</form>
		</main>
	);
};

export default SellerAssistantPage;
