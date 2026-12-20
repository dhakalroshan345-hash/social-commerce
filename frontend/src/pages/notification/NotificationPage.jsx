import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Heart, PackageCheck, Trash2, UserRound } from "lucide-react";
import { toast } from "react-hot-toast";
import { apiRequest } from "../../utils/api";

const NotificationPage = () => {
	const queryClient = useQueryClient();
	const {
		data: notifications = [],
		isLoading,
		isError,
		error,
		refetch,
	} = useQuery({
		queryKey: ["notifications"],
		queryFn: () => apiRequest("/api/notifications"),
	});

	const deleteAll = useMutation({
		mutationFn: () => apiRequest("/api/notifications", { method: "DELETE" }),
		onSuccess: () => {
			queryClient.setQueryData(["notifications"], []);
			toast.success("Notifications cleared");
		},
		onError: (requestError) => toast.error(requestError.message),
	});

	return (
		<main className="min-h-screen min-w-0 flex-[4_4_0] border-x border-slate-800 bg-[#080d18] text-white">
			<header className="flex items-center justify-between border-b border-white/10 px-5 py-5 sm:px-7">
				<div>
					<p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">Your activity</p>
					<h1 className="mt-1 text-2xl font-semibold tracking-tight">Notifications</h1>
				</div>
				<button
					type="button"
					onClick={() => deleteAll.mutate()}
					disabled={!notifications.length || deleteAll.isPending}
					className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-40"
				>
					<Trash2 size={15} />
					Clear all
				</button>
			</header>

			<section className="p-4 sm:p-6">
				{isLoading ? (
					<div className="space-y-3" aria-label="Loading notifications">
						{[0, 1, 2].map((item) => (
							<div key={item} className="h-20 animate-pulse rounded-2xl bg-white/[0.04]" />
						))}
					</div>
				) : isError ? (
					<div role="alert" className="rounded-2xl border border-rose-300/20 bg-rose-300/[0.06] p-5 text-sm text-rose-100">
						<p>{error.message}</p>
						<button type="button" onClick={() => refetch()} className="mt-3 font-semibold underline">
							Try again
						</button>
					</div>
				) : notifications.length === 0 ? (
					<div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.025] px-6 py-16 text-center">
						<Bell size={26} className="mx-auto text-slate-400" />
						<h2 className="mt-4 font-semibold">You’re all caught up</h2>
						<p className="mt-2 text-sm text-slate-400">Likes, follows, and order updates will appear here.</p>
					</div>
				) : (
					<div className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.025]">
						{notifications.map((notification) => {
							const isOrder = notification.type === "order";
							const Icon = isOrder ? PackageCheck : notification.type === "like" ? Heart : UserRound;
							const destination = isOrder
								? notification.recipientRole === "seller" ? "/seller/orders" : "/orders"
								: `/profile/${notification.from?.username || ""}`;
							const label = isOrder
								? notification.message || `Your order is now ${notification.status}`
								: notification.type === "like"
									? "liked your post"
									: "followed you";

							return (
								<Link
									key={notification._id}
									to={destination}
									className="flex items-start gap-4 border-b border-white/[0.07] p-4 transition last:border-b-0 hover:bg-white/[0.04] sm:p-5"
								>
									<div className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${
										isOrder ? "bg-cyan-300/10 text-cyan-200" : notification.type === "like" ? "bg-rose-300/10 text-rose-200" : "bg-violet-300/10 text-violet-200"
									}`}>
										<Icon size={19} />
									</div>
									<div className="min-w-0 flex-1">
										<p className="text-sm leading-6 text-slate-200">
											{isOrder ? label : (
												<>
													<span className="font-semibold text-white">@{notification.from?.username || "Someone"}</span>{" "}
													{label}
												</>
											)}
										</p>
										<time className="mt-1 block text-xs text-slate-500">
											{new Date(notification.createdAt).toLocaleString()}
										</time>
									</div>
								</Link>
							);
						})}
					</div>
				)}
			</section>
		</main>
	);
};

export default NotificationPage;
