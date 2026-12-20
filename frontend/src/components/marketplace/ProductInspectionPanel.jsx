import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Minus, Plus, Rotate3D, ShoppingBag, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { apiRequest } from "../../utils/api";
import { formatMoney } from "../../utils/money";
import { optimizeProductImageUrl } from "./optimizeProductImageUrl";

const ProductInspectionPanel = ({
	product,
	authUser,
	onClose,
	onRotate,
	allowRotate = true,
	contextLabel = "Selected in the showroom",
}) => {
	const [zoom, setZoom] = useState(1);
	const queryClient = useQueryClient();
	const isOwnStore =
		Boolean(authUser?._id) &&
		String(product.store?.owner?._id || product.store?.owner) === String(authUser._id);
	const addItem = useMutation({
		mutationFn: () =>
			apiRequest("/api/cart/items", {
				method: "POST",
				body: JSON.stringify({ productId: product._id, quantity: 1 }),
			}),
		onSuccess: (updatedCart) => {
			queryClient.setQueryData(["cart"], updatedCart);
			toast.success("Added to your cart");
		},
		onError: (error) => toast.error(error.message),
	});

	return (
		<div className="fixed inset-0 z-[60] grid place-items-center bg-[#17120d]/75 p-3 backdrop-blur-sm sm:p-5">
			<section
				role="dialog"
				aria-modal="true"
				aria-labelledby="inspection-title"
				className="grid h-[calc(100dvh-1.5rem)] max-h-[760px] min-h-0 w-full max-w-5xl grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-[1.65rem] border border-[#d5c4aa] bg-[#f7f2e9] text-[#342a20] shadow-2xl shadow-black/50"
			>
				<header className="flex items-center justify-between border-b border-[#e4dac9] px-4 py-3 sm:px-6">
					<div>
						<p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#896b47]">
							Product inspection
						</p>
						<p className="mt-1 text-xs text-[#786b5b]">{contextLabel}</p>
					</div>
					<button
						type="button"
						onClick={onClose}
						className="grid h-9 w-9 place-items-center rounded-full text-[#665847] transition hover:bg-[#e8dfd2] hover:text-[#2e261d]"
						aria-label="Close product details"
					>
						<X size={18} />
					</button>
				</header>

				<div className="grid min-h-0 grid-rows-[minmax(0,0.72fr)_minmax(0,1fr)] sm:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] sm:grid-rows-1">
					<div className="relative m-2 grid min-h-0 place-items-center overflow-hidden rounded-xl bg-[#e8dfd2] sm:m-4">
						{product.imageUrl ? (
							<img
								src={optimizeProductImageUrl(product.imageUrl)}
								alt={product.name}
								referrerPolicy="no-referrer"
								className="h-full w-full object-contain p-2 transition-transform duration-300 sm:p-4"
								style={{ transform: `scale(${zoom})` }}
							/>
						) : (
							<p className="text-sm text-[#786b5b]">Product image unavailable</p>
						)}
						{product.imageUrl && (
							<div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full border border-[#d8cbb8] bg-[#f8f3eb]/95 p-1 shadow-md">
								<button
									type="button"
									onClick={() => setZoom((value) => Math.max(1, value - 0.2))}
									disabled={zoom <= 1}
									className="grid h-8 w-8 place-items-center rounded-full text-[#473b2d] hover:bg-[#e9dfd0] disabled:opacity-40"
									aria-label="Zoom out"
								>
									<Minus size={15} />
								</button>
								<span className="min-w-10 text-center text-xs text-[#655744]">
									{Math.round(zoom * 100)}%
								</span>
								<button
									type="button"
									onClick={() => setZoom((value) => Math.min(1.8, value + 0.2))}
									disabled={zoom >= 1.8}
									className="grid h-8 w-8 place-items-center rounded-full text-[#473b2d] hover:bg-[#e9dfd0] disabled:opacity-40"
									aria-label="Zoom in"
								>
									<Plus size={15} />
								</button>
							</div>
						)}
					</div>

					<div className="flex min-h-0 flex-col justify-center gap-2 overflow-hidden px-4 pb-3 sm:px-6 sm:py-4">
						<div className="flex items-start justify-between gap-3">
							<div className="min-w-0">
								<p className="text-xs capitalize text-[#896b47]">{product.category}</p>
								<h2 id="inspection-title" className="mt-1 line-clamp-2 text-xl font-semibold tracking-tight sm:text-2xl">
									{product.name}
								</h2>
							</div>
							<p className="shrink-0 text-lg font-semibold text-[#30271e]">
								{formatMoney(product.priceMinor, product.currency || "USD")}
							</p>
						</div>
						<p className="line-clamp-4 whitespace-pre-wrap text-sm leading-5 text-[#675b4b]">
							{product.description || "No description has been added for this product yet."}
						</p>

						<div className="flex items-center justify-between gap-2 rounded-xl border border-[#e1d6c6] bg-white/55 px-3 py-2.5">
							<div>
								<p className="text-xs text-[#786b5b]">Availability</p>
								<p className={`mt-1 text-sm font-medium ${product.stock ? "text-emerald-800" : "text-rose-700"}`}>
									{product.stock ? `${product.stock} in stock` : "Currently unavailable"}
								</p>
							</div>
							{allowRotate && (
								<button
									type="button"
									onClick={onRotate}
									className="inline-flex items-center gap-2 rounded-lg border border-[#d9cbb8] px-3 py-2 text-xs font-medium text-[#514332] transition hover:bg-[#eee5d8]"
								>
									<Rotate3D size={15} />
									Rotate in store
								</button>
							)}
						</div>

						{product.store?.slug && (
							<Link
								to={`/store/${encodeURIComponent(product.store.slug)}`}
								className="flex items-center justify-between rounded-xl border border-[#c7a77b]/30 bg-[#eadcc8]/55 px-3 py-2 transition hover:border-[#ad895b]/60"
							>
								<span className="min-w-0">
									<span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#896b47]">
										Sold by
									</span>
									<span className="mt-0.5 block truncate text-sm font-medium text-[#342a20]">
										{product.store.name}
									</span>
								</span>
								<span className="shrink-0 text-xs text-[#765b3c]">Visit shop ↗</span>
							</Link>
						)}

						{isOwnStore ? (
							<Link
								to="/marketplace#seller-inventory"
								className="block rounded-xl border border-[#d1c1aa] px-4 py-3 text-center text-sm font-semibold text-[#463927] transition hover:bg-[#eee5d8]"
							>
								Manage your listing
							</Link>
						) : authUser ? (
							<button
								type="button"
								disabled={!product.stock || addItem.isPending}
								onClick={() => addItem.mutate()}
								className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#4b3825] px-4 py-3 text-sm font-semibold text-[#fff8ed] transition hover:bg-[#634b32] disabled:cursor-not-allowed disabled:opacity-50"
							>
								<ShoppingBag size={17} />
								{addItem.isPending ? "Adding to cart…" : "Add to cart"}
							</button>
						) : (
							<Link
								to="/login"
								className="block rounded-xl bg-[#4b3825] px-4 py-3 text-center text-sm font-semibold text-[#fff8ed]"
							>
								Sign in to shop
							</Link>
						)}
					</div>
				</div>
			</section>
		</div>
	);
};

export default ProductInspectionPanel;
