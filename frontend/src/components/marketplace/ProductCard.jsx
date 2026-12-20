import { PackageCheck, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { apiRequest } from "../../utils/api";
import { formatMoney } from "../../utils/money";

const categoryLabels = {
	art: "Art & Collectibles",
	beauty: "Beauty",
	electronics: "Electronics",
	fashion: "Fashion",
	home: "Home & Living",
	sports: "Sports & Outdoors",
	toys: "Toys & Games",
	other: "Other",
};

const ProductCard = ({ product, index = 0, authUser }) => {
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
		<article
			className="storefront-product-card group overflow-hidden rounded-3xl border border-[#d6c5aa]/10 bg-[#211b14]/95 shadow-xl shadow-black/10 transition duration-300 hover:-translate-y-1 hover:border-[#d9bd92]/35 hover:shadow-[#8a6332]/15"
			style={{ animationDelay: `${Math.min(index, 8) * 65}ms` }}
		>
			<div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-[#382d20] via-[#201b15] to-[#17130f]">
				{product.imageUrl ? (
					<img
						src={product.imageUrl}
						alt={product.name}
						loading="lazy"
						referrerPolicy="no-referrer"
						className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
					/>
				) : (
					<div className="flex h-full items-center justify-center">
						<span className="text-6xl font-semibold tracking-tighter text-[#e4cda9]/20">
							{product.name.slice(0, 1).toUpperCase()}
						</span>
					</div>
				)}
				<span className="absolute left-4 top-4 rounded-full border border-white/15 bg-slate-950/60 px-3 py-1 text-xs font-medium capitalize text-slate-100 backdrop-blur">
					{categoryLabels[product.category] || product.category}
				</span>
			</div>
			<div className="p-5">
				<div className="mb-3 flex items-start justify-between gap-3">
					<div className="min-w-0">
						<h2 className="truncate text-lg font-semibold text-white">{product.name}</h2>
						<p className="mt-1 truncate text-sm text-slate-400">
							{product.store?.name || "Independent creator"}
						</p>
					</div>
					<span className="shrink-0 text-lg font-semibold text-[#e4cda9]">
						{formatMoney(product.priceMinor, product.currency)}
					</span>
				</div>
				<p className="line-clamp-2 min-h-10 text-sm leading-5 text-slate-400">
					{product.description || "A thoughtfully selected find from the community."}
				</p>
				<div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
					<span className="flex items-center gap-2 text-xs text-slate-400">
						<PackageCheck size={15} className={product.stock ? "text-emerald-300" : "text-slate-500"} />
						{product.stock ? `${product.stock} available` : "Out of stock"}
					</span>
					{isOwnStore ? (
						<Link
							to="/marketplace#seller-inventory"
							className="rounded-xl border border-white/15 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10"
						>
							Manage your listing
						</Link>
					) : authUser ? (
						<button
							type="button"
							disabled={!product.stock || addItem.isPending}
							onClick={() => addItem.mutate()}
							className="inline-flex items-center gap-2 rounded-xl bg-[#ddc39d] px-3 py-2 text-xs font-semibold text-[#2b2117] transition hover:bg-[#f1dfbf] disabled:cursor-not-allowed disabled:opacity-50"
						>
							<ShoppingBag size={14} />
							{addItem.isPending ? "Adding..." : "Add to cart"}
						</button>
					) : (
						<Link to="/login" className="rounded-xl bg-[#ddc39d] px-3 py-2 text-xs font-semibold text-[#2b2117]">
							Sign in to shop
						</Link>
					)}
				</div>
			</div>
		</article>
	);
};

export default ProductCard;
