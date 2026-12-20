import { Link, useLocation } from "react-router-dom";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bot, PackageOpen } from "lucide-react";
import { toast } from "react-hot-toast";
import OrderCard from "../../components/orders/OrderCard";
import { apiRequest } from "../../utils/api";

const OrderHistoryPage = () => {
	const location = useLocation();
	const queryClient = useQueryClient();
	const {
		data,
		isLoading,
		isError,
		error,
		refetch,
		fetchNextPage,
		hasNextPage,
		isFetchingNextPage,
	} = useInfiniteQuery({
		queryKey: ["orders", "mine"],
		initialPageParam: null,
		queryFn: ({ pageParam }) =>
			apiRequest(`/api/orders/mine?limit=30${pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : ""}`),
		getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
	});

	const updateStatus = useMutation({
		mutationFn: ({ orderId, status }) =>
			apiRequest(`/api/orders/${orderId}/status`, {
				method: "PATCH",
				body: JSON.stringify({ status }),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["orders"] });
			queryClient.invalidateQueries({ queryKey: ["notifications"] });
			toast.success("Order updated");
		},
		onError: (requestError) => toast.error(requestError.message),
	});
	const orders = data?.pages.flatMap((page) => page.items) || [];
	const placedOrders = location.state?.placedOrders || [];

	return (
		<main className="min-h-screen min-w-0 flex-[4_4_0] border-x border-slate-800 bg-[#080d18] text-white">
			<header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-7">
				<div>
					<p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">Buyer dashboard</p>
					<h1 className="mt-1 text-2xl font-semibold tracking-tight">Your orders</h1>
					<p className="mt-1 text-sm text-slate-400">Live fulfillment status and verified receipts.</p>
				</div>
				<Link
					to="/orders/assistant"
					className="inline-flex items-center gap-2 rounded-xl border border-cyan-200/20 bg-cyan-200/[0.06] px-3 py-2 text-sm font-medium text-cyan-100 transition hover:bg-cyan-200/10"
				>
					<Bot size={16} /> Order Assistant
				</Link>
			</header>

			<section className="space-y-4 p-4 sm:p-6">
				{placedOrders.length > 0 && (
					<div role="status" className="rounded-2xl border border-emerald-200/20 bg-emerald-200/[0.06] p-4">
						<p className="font-semibold text-emerald-100">Order confirmed</p>
						<p className="mt-1 text-sm text-slate-300">
							{placedOrders.length} order{placedOrders.length === 1 ? "" : "s"} placed with cash on delivery. Payment is due at delivery.
						</p>
					</div>
				)}

				{isLoading ? (
					<div className="space-y-4" aria-label="Loading orders">
						{[0, 1].map((item) => <div key={item} className="h-52 animate-pulse rounded-3xl bg-white/[0.04]" />)}
					</div>
				) : isError ? (
					<div role="alert" className="rounded-2xl border border-rose-300/20 bg-rose-300/[0.06] p-5 text-sm text-rose-100">
						<p>{error.message}</p>
						<button type="button" onClick={() => refetch()} className="mt-3 font-semibold underline">Try again</button>
					</div>
				) : orders.length === 0 ? (
					<div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.025] px-6 py-16 text-center">
						<PackageOpen size={28} className="mx-auto text-slate-400" />
						<h2 className="mt-4 font-semibold">No orders yet</h2>
						<p className="mt-2 text-sm text-slate-400">Explore the virtual marketplace and your receipts will be saved here.</p>
						<Link to="/marketplace" className="mt-5 inline-block rounded-xl bg-cyan-200 px-4 py-2.5 text-sm font-semibold text-slate-950">
							Visit marketplace
						</Link>
					</div>
				) : (
					orders.map((order) => (
						<OrderCard
							key={order._id}
							order={order}
							actions={order.status === "pending" ? (
								<button
									type="button"
									disabled={updateStatus.isPending}
									onClick={() => updateStatus.mutate({ orderId: order._id, status: "cancelled" })}
									className="rounded-xl border border-rose-200/20 px-3 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-200/[0.06] disabled:opacity-50"
								>
									Cancel pending order
								</button>
							) : null}
						/>
					))
				)}
				{hasNextPage && (
					<div className="flex justify-center">
						<button
							type="button"
							onClick={() => fetchNextPage()}
							disabled={isFetchingNextPage}
							className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/[0.06] disabled:opacity-50"
						>
							{isFetchingNextPage ? "Loading…" : "Load older orders"}
						</button>
					</div>
				)}
			</section>
		</main>
	);
};

export default OrderHistoryPage;
