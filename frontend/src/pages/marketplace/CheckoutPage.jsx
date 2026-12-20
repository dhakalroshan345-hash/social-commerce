import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MapPin, ShieldCheck } from "lucide-react";
import { toast } from "react-hot-toast";
import { apiRequest } from "../../utils/api";
import { formatMoney } from "../../utils/money";

const makeRequestId = () =>
	window.crypto?.randomUUID?.() || `checkout_${Date.now()}_${Math.random().toString(36).slice(2)}`;

const CheckoutPage = () => {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { data: authUser } = useQuery({ queryKey: ["authUser"] });
	const [requestId] = useState(makeRequestId);
	const [delivery, setDelivery] = useState({
		fullName: "",
		phone: "",
		address: "",
		city: "",
		province: "",
		notes: "",
	});
	const { data: cart, isLoading, isError, error, refetch } = useQuery({
		queryKey: ["cart"],
		queryFn: () => apiRequest("/api/cart"),
	});
	const items = useMemo(() => cart?.items || [], [cart?.items]);
	const hasOwnProducts = items.some(
		(item) =>
			String(item.product?.store?.owner?._id || item.product?.store?.owner) ===
			String(authUser?._id),
	);
	const totals = useMemo(() => {
		const byCurrency = new Map();
		items.forEach((item) => {
			if (!item.product || item.product.status !== "active") return;
			const currency = item.product.currency;
			byCurrency.set(currency, (byCurrency.get(currency) || 0) + item.product.priceMinor * item.quantity);
		});
		return [...byCurrency.entries()];
	}, [items]);

	const checkout = useMutation({
		mutationFn: () =>
			apiRequest("/api/orders/checkout", {
				method: "POST",
				body: JSON.stringify({ requestId, delivery }),
			}),
		onSuccess: (result) => {
			queryClient.setQueryData(["cart"], { items: [] });
			queryClient.invalidateQueries({ queryKey: ["orders"] });
			queryClient.invalidateQueries({ queryKey: ["sellerOrders"] });
			queryClient.invalidateQueries({ queryKey: ["notifications"] });
			toast.success("Your COD order has been placed");
			navigate("/orders", { state: { placedOrders: result.orders } });
		},
		onError: (requestError) => toast.error(requestError.message),
	});

	const updateField = (event) =>
		setDelivery((current) => ({ ...current, [event.target.name]: event.target.value }));
	const blocked = !items.length || hasOwnProducts || items.some((item) => item.product?.status !== "active");

	return (
		<main className="min-h-screen min-w-0 flex-[4_4_0] border-x border-slate-800 bg-[#080d18] text-white">
			<header className="border-b border-white/10 px-5 py-5 sm:px-7">
				<Link to="/marketplace" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white">
					<ArrowLeft size={16} /> Back to marketplace
				</Link>
				<h1 className="mt-4 text-2xl font-semibold tracking-tight">Delivery & checkout</h1>
				<p className="mt-1 text-sm text-slate-400">Your order is paid in cash when it arrives.</p>
			</header>

			<div className="grid gap-5 p-4 sm:p-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
				<form
					onSubmit={(event) => {
						event.preventDefault();
						checkout.mutate();
					}}
					className="rounded-3xl border border-white/10 bg-slate-900/70 p-5 sm:p-6"
				>
					<div className="mb-5 flex items-center gap-3">
						<div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-200/10 text-cyan-100">
							<MapPin size={19} />
						</div>
						<div>
							<h2 className="font-semibold">Delivery information</h2>
							<p className="text-xs text-slate-400">Required to fulfill your order</p>
						</div>
					</div>
					<div className="grid gap-4 sm:grid-cols-2">
						{[
							["fullName", "Full name", "text", 120],
							["phone", "Phone number", "tel", 30],
							["address", "Delivery address", "text", 200],
							["city", "City", "text", 100],
							["province", "Province / state", "text", 100],
						].map(([name, label, type, maxLength]) => (
							<label key={name} className={name === "address" ? "sm:col-span-2" : ""}>
								<span className="mb-1.5 block text-xs font-medium text-slate-300">{label}</span>
								<input
									required
									type={type}
									name={name}
									maxLength={maxLength}
									value={delivery[name]}
									onChange={updateField}
									autoComplete={name === "fullName" ? "name" : name === "phone" ? "tel" : "off"}
									className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3.5 py-3 text-sm text-white outline-none transition focus:border-cyan-200/50"
								/>
							</label>
						))}
						<label className="sm:col-span-2">
							<span className="mb-1.5 block text-xs font-medium text-slate-300">Optional delivery notes</span>
							<textarea
								name="notes"
								maxLength={500}
								rows={3}
								value={delivery.notes}
								onChange={updateField}
								className="w-full resize-y rounded-xl border border-white/10 bg-slate-950/70 px-3.5 py-3 text-sm text-white outline-none transition focus:border-cyan-200/50"
							/>
						</label>
					</div>
					<div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-200/15 bg-emerald-200/[0.05] p-4">
						<ShieldCheck size={18} className="mt-0.5 shrink-0 text-emerald-200" />
						<p className="text-xs leading-5 text-slate-300">
							Your delivery details are shared only with the seller fulfilling this order. Cash is due when the order is delivered.
						</p>
					</div>
					<button
						type="submit"
						disabled={blocked || checkout.isPending}
						className="mt-5 w-full rounded-xl bg-cyan-200 px-4 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50"
					>
						{checkout.isPending ? "Placing order…" : "Place cash-on-delivery order"}
					</button>
					{checkout.isError && <p role="alert" className="mt-3 text-sm text-rose-200">{checkout.error.message}</p>}
				</form>

				<aside className="h-fit rounded-3xl border border-white/10 bg-slate-900/70 p-5 sm:p-6">
					<h2 className="font-semibold">Order summary</h2>
					{isLoading ? (
						<div className="mt-5 h-24 animate-pulse rounded-2xl bg-white/[0.04]" />
					) : isError ? (
						<div role="alert" className="mt-4 text-sm text-rose-200">
							<p>{error.message}</p>
							<button type="button" onClick={() => refetch()} className="mt-2 underline">Retry</button>
						</div>
					) : !items.length ? (
						<div className="mt-5 rounded-2xl border border-dashed border-white/15 p-5 text-center">
							<p className="text-sm text-slate-400">Your cart is empty.</p>
							<Link to="/marketplace" className="mt-3 inline-block text-sm font-medium text-cyan-200">Explore the showroom</Link>
						</div>
					) : (
						<>
							<div className="mt-4 space-y-3">
								{items.map((item) => (
									<div key={item._id} className="flex items-center gap-3">
										<div className="min-w-0 flex-1">
											<p className="truncate text-sm text-slate-200">{item.product?.name || "Unavailable product"}</p>
											<p className="mt-1 text-xs text-slate-500">
												{item.quantity} × {formatMoney(item.product?.priceMinor || 0, item.product?.currency || "USD")}
											</p>
										</div>
										{item.product && (
											<p className="shrink-0 text-sm text-white">
												{formatMoney(item.product.priceMinor * item.quantity, item.product.currency)}
											</p>
										)}
									</div>
								))}
							</div>
							<div className="mt-5 space-y-2 border-t border-white/10 pt-4">
								{totals.map(([currency, total]) => (
									<div key={currency} className="flex justify-between text-sm">
										<span className="text-slate-400">Subtotal · {currency}</span>
										<span className="font-semibold text-white">{formatMoney(total, currency)}</span>
									</div>
								))}
								<p className="pt-2 text-xs leading-5 text-slate-500">
									Orders are grouped by seller and currency. Stock is verified and reserved when you place the order.
								</p>
							</div>
							{hasOwnProducts && (
								<p role="alert" className="mt-4 rounded-xl border border-amber-200/20 bg-amber-200/[0.05] p-3 text-xs text-amber-100">
									Remove your own store’s products before checkout. Sellers cannot buy their own listings.
								</p>
							)}
						</>
					)}
				</aside>
			</div>
		</main>
	);
};

export default CheckoutPage;
