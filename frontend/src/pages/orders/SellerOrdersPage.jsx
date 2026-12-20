import { useState } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bot, RefreshCw, Store } from "lucide-react";
import { toast } from "react-hot-toast";
import OrderCard from "../../components/orders/OrderCard";
import { apiRequest } from "../../utils/api";

const nextActions = {
	pending: [["accepted", "Accept order"], ["cancelled", "Cancel"]],
	accepted: [["preparing", "Start preparing"], ["cancelled", "Cancel"]],
	preparing: [["packed", "Mark packed"], ["cancelled", "Cancel"]],
	packed: [["shipped", "Mark shipped"], ["cancelled", "Cancel"]],
	shipped: [["delivered", "Mark delivered"]],
};

const SellerOrdersPage = () => {
	const [status, setStatus] = useState("all");
	const queryClient = useQueryClient();
	const query = useInfiniteQuery({
		queryKey: ["sellerOrders", status],
		initialPageParam: null,
		queryFn: ({ pageParam }) => {
			const params = new URLSearchParams({ limit: "30" });
			if (status !== "all") params.set("status", status);
			if (pageParam) params.set("cursor", pageParam);
			return apiRequest(`/api/orders/seller?${params}`);
		},
		getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
	});

	const updateStatus = useMutation({
		mutationFn: ({ orderId, nextStatus }) =>
			apiRequest(`/api/orders/${orderId}/status`, {
				method: "PATCH",
				body: JSON.stringify({ status: nextStatus }),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["sellerOrders"] });
			queryClient.invalidateQueries({ queryKey: ["notifications"] });
			toast.success("Order status updated");
		},
		onError: (error) => toast.error(error.message),
	});
	const orders = query.data?.pages.flatMap((page) => page.items) || [];
	const pendingCount = orders.filter((order) => order.status === "pending").length;

	return (
		<main className="min-h-screen min-w-0 flex-[4_4_0] border-x border-slate-800 bg-[#080d18] text-white">
			<header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-7">
				<div>
					<p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">Seller workspace</p>
					<h1 className="mt-1 text-2xl font-semibold tracking-tight">Orders & fulfillment</h1>
					<p className="mt-1 text-sm text-slate-400">Manage orders for your store. Buyer contact details are available only here.</p>
				</div>
				<div className="flex gap-2">
					<Link to="/seller/assistant" className="inline-flex items-center gap-2 rounded-xl border border-cyan-200/20 bg-cyan-200/[0.06] px-3 py-2 text-sm font-medium text-cyan-100 hover:bg-cyan-200/10">
						<Bot size={16} /> Seller Assistant
					</Link>
					<Link to="/marketplace" aria-label="Manage store products" className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/[0.06]">
						<Store size={17} />
					</Link>
				</div>
			</header>

			<section className="space-y-5 p-4 sm:p-6">
				<div className="grid gap-3 sm:grid-cols-3">
					<div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
						<p className="text-xs text-slate-500">Orders shown</p>
						<p className="mt-1 text-2xl font-semibold">{orders.length}</p>
					</div>
					<div className="rounded-2xl border border-amber-200/15 bg-amber-200/[0.04] p-4">
						<p className="text-xs text-amber-100/70">Pending acceptance</p>
						<p className="mt-1 text-2xl font-semibold text-amber-100">{pendingCount}</p>
					</div>
					<div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
						<p className="text-xs text-slate-500">Payment mode</p>
						<p className="mt-1 text-sm font-semibold">Cash on delivery</p>
						<p className="mt-1 text-xs text-slate-500">Payment due when delivered</p>
					</div>
				</div>

				<div className="flex items-center justify-between gap-3">
					<div className="flex gap-2 overflow-x-auto">
						{["all", "pending", "accepted", "preparing", "packed", "shipped", "delivered", "cancelled"].map((item) => (
							<button
								key={item}
								type="button"
								aria-pressed={status === item}
								onClick={() => setStatus(item)}
								className={`shrink-0 rounded-full border px-3 py-2 text-xs capitalize transition ${
									status === item ? "border-cyan-200 bg-cyan-200 text-slate-950" : "border-white/10 text-slate-300 hover:bg-white/[0.05]"
								}`}
							>
								{item === "all" ? "All orders" : item}
							</button>
						))}
					</div>
					<button type="button" onClick={() => query.refetch()} aria-label="Refresh orders" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/[0.06]">
						<RefreshCw size={15} />
					</button>
				</div>

				{query.isLoading ? (
					<div className="space-y-4" aria-label="Loading seller orders">
						{[0, 1].map((item) => <div key={item} className="h-52 animate-pulse rounded-3xl bg-white/[0.04]" />)}
					</div>
				) : query.isError ? (
					<div role="alert" className="rounded-2xl border border-rose-300/20 bg-rose-300/[0.06] p-5 text-sm text-rose-100">
						<p>{query.error.message}</p>
						<button type="button" onClick={() => query.refetch()} className="mt-3 underline">Try again</button>
					</div>
				) : orders.length === 0 ? (
					<div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.025] px-6 py-14 text-center">
						<Store size={26} className="mx-auto text-slate-400" />
						<h2 className="mt-4 font-semibold">No orders in this view</h2>
						<p className="mt-2 text-sm text-slate-400">New buyer orders will appear here and notify you live.</p>
					</div>
				) : (
					orders.map((order) => (
						<OrderCard
							key={order._id}
							order={order}
							showDelivery
							actions={(
								<div className="flex flex-wrap gap-2">
									{(nextActions[order.status] || []).map(([nextStatus, label]) => (
										<button
											key={nextStatus}
											type="button"
											disabled={updateStatus.isPending}
											onClick={() => updateStatus.mutate({ orderId: order._id, nextStatus })}
											className={`rounded-xl px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
												nextStatus === "cancelled"
													? "border border-rose-200/20 text-rose-200 hover:bg-rose-200/[0.06]"
													: "bg-cyan-200 text-slate-950 hover:bg-cyan-100"
											}`}
										>
											{label}
										</button>
									))}
								</div>
							)}
						/>
					))
				)}
				{query.hasNextPage && (
					<div className="flex justify-center">
						<button
							type="button"
							onClick={() => query.fetchNextPage()}
							disabled={query.isFetchingNextPage}
							className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/[0.06] disabled:opacity-50"
						>
							{query.isFetchingNextPage ? "Loading…" : "Load older orders"}
						</button>
					</div>
				)}
			</section>
		</main>
	);
};

export default SellerOrdersPage;
