import { useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import {
	Box,
	Compass,
	Gamepad2,
	Home,
	Minus,
	Plus,
	ShoppingBag,
	Shirt,
	Sparkles,
	X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import ShowroomScene from "../../components/marketplace/ShowroomScene";
import ProductInspectionPanel from "../../components/marketplace/ProductInspectionPanel";
import { apiRequest } from "../../utils/api";
import { formatMoney } from "../../utils/money";

const rooms = [
	{ id: "atrium", label: "Grand atrium", icon: Compass },
	{ id: "electronics", label: "Electronics", icon: Box },
	{ id: "gaming", label: "Gaming", icon: Gamepad2 },
	{ id: "fashion", label: "Fashion", icon: Shirt },
	{ id: "home", label: "Living", icon: Home },
	{ id: "art", label: "Art", icon: Sparkles },
	{ id: "beauty", label: "Beauty", icon: Sparkles },
	{ id: "sports", label: "Outdoors", icon: Compass },
	{ id: "toys", label: "Play", icon: Gamepad2 },
	{ id: "other", label: "Objects", icon: Box },
];

const gamingPattern = /gaming|game|mouse|keyboard|controller|headset|console/i;

const productsForRoom = (products, room) => {
	if (room === "atrium") return products.slice(0, 8);
	if (room === "gaming") {
		return products
			.filter((item) => item.category === "electronics" && gamingPattern.test(`${item.name} ${item.description}`))
			.slice(0, 8);
	}
	return products.filter((item) => item.category === room).slice(0, 8);
};

const CanvasFallback = ({ onFallback }) => (
	<div className="grid h-full place-items-center bg-slate-950 p-8 text-center">
		<div>
			<p className="text-lg font-semibold text-white">This device can’t start the 3D showroom.</p>
			<p className="mt-2 text-sm text-slate-400">Open the lightweight product view instead.</p>
			<button
				type="button"
				onClick={onFallback}
				className="mt-5 rounded-full bg-cyan-200 px-5 py-2.5 text-sm font-semibold text-slate-950"
			>
				Open lightweight view
			</button>
		</div>
	</div>
);

const ImmersiveShowroom = ({
	authUser,
	products,
	storeName,
	onFallback,
	selectedProduct,
	setSelectedProduct,
	assistantNavigation,
	assistantResults,
	onAssistantResultsChange,
}) => {
	const [room, setRoom] = useState("fashion");
	const [rotation, setRotation] = useState(0);
	const [cartOpen, setCartOpen] = useState(false);
	const queryClient = useQueryClient();
	const roomProducts = useMemo(
		() => (assistantResults === null ? productsForRoom(products, room) : assistantResults.slice(0, 8)),
		[assistantResults, products, room],
	);

	useEffect(() => {
		if (!assistantNavigation) return;
		setRoom(assistantNavigation.room);
		setSelectedProduct(null);
	}, [assistantNavigation, setSelectedProduct]);

	const {
		data: cart,
		error: cartError,
		isError: cartFailed,
		isLoading: cartLoading,
	} = useQuery({
		queryKey: ["cart"],
		queryFn: () => apiRequest("/api/cart"),
		enabled: Boolean(authUser),
	});

	const changeQuantity = useMutation({
		mutationFn: ({ productId, quantity }) =>
			apiRequest(`/api/cart/items/${productId}`, {
				method: "PATCH",
				body: JSON.stringify({ quantity }),
			}),
		onSuccess: (updatedCart) => queryClient.setQueryData(["cart"], updatedCart),
		onError: (error) => toast.error(error.message),
	});

	const removeItem = useMutation({
		mutationFn: (productId) =>
			apiRequest(`/api/cart/items/${productId}`, { method: "DELETE" }),
		onSuccess: (updatedCart) => queryClient.setQueryData(["cart"], updatedCart),
		onError: (error) => toast.error(error.message),
	});

	const cartItems = cart?.items || [];
	const cartCount = cartItems.reduce((total, item) => total + item.quantity, 0);
	const hasUnpurchasableItems = cartItems.some(
		(item) =>
			!item.product ||
			item.product.status !== "active" ||
			String(item.product.store?.owner?._id || item.product.store?.owner) === String(authUser?._id),
	);

	return (
		<section className="overflow-hidden rounded-[1.65rem] border border-[#c9ad84]/25 bg-[#211b14] shadow-2xl shadow-black/35">
			<div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ddc7a6]/15 px-4 py-4 sm:px-6">
				<div>
					<p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#dfc299]">
						<Sparkles size={14} />
						THE VIRTUAL BOUTIQUE
					</p>
					<h2 className="mt-1 text-xl font-semibold tracking-tight text-[#f7f0e5]">{storeName || "The Social House"}</h2>
				</div>
				<div className="flex items-center gap-2">
					{authUser ? (
						<button
							type="button"
							onClick={() => setCartOpen((open) => !open)}
							className="relative inline-flex items-center gap-2 rounded-full border border-[#dbc39f]/25 bg-[#f1e7d6]/[0.06] px-4 py-2.5 text-sm font-medium text-[#f4ead8] transition hover:border-[#e1c49a]/60 hover:bg-[#f1e7d6]/10"
							aria-expanded={cartOpen}
						>
							<ShoppingBag size={17} />
							Cart
							<span className="rounded-full bg-[#dec39a] px-2 py-0.5 text-xs font-bold text-[#2b2117]">
								{cartCount}
							</span>
						</button>
					) : (
						<Link
							to="/login"
							className="rounded-full border border-[#dbc39f]/25 bg-[#f1e7d6]/[0.06] px-4 py-2.5 text-sm font-medium text-[#f4ead8] hover:border-[#e1c49a]/60"
						>
							Sign in to shop
						</Link>
					)}
					<button
						type="button"
						onClick={onFallback}
						className="rounded-full border border-[#dbc39f]/20 px-4 py-2.5 text-sm text-[#d2c4ae] transition hover:bg-[#f1e7d6]/[0.08]"
					>
						2D view
					</button>
				</div>
			</div>

			<div className="flex gap-2 overflow-x-auto border-b border-[#ddc7a6]/15 px-4 py-3 sm:px-6">
				{rooms.map(({ id, label, icon: Icon }) => (
					<button
						key={id}
						type="button"
						onClick={() => {
							setRoom(id);
							onAssistantResultsChange(null);
							setSelectedProduct(null);
						}}
						aria-pressed={room === id}
						className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm transition ${
							room === id
								? "bg-[#ddc39d] font-medium text-[#2b2117]"
								: "border border-[#ddc7a6]/20 text-[#d6cbb9] hover:bg-[#f1e7d6]/[0.08]"
						}`}
					>
						<Icon size={15} />
						{label}
					</button>
				))}
			</div>

			<div className="relative h-[62vh] min-h-[440px] max-h-[760px] bg-[#d7c8b1]">
				<Canvas
					className="showroom-canvas"
					shadows="percentage"
					dpr={[1, 1.25]}
					frameloop="demand"
					camera={{ position: [0, 1.65, 2.1], fov: 38, near: 0.1, far: 48 }}
					gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
					onCreated={({ camera }) => camera.lookAt(0, 1.45, -4.6)}
					fallback={<CanvasFallback onFallback={onFallback} />}
				>
					<ShowroomScene
						products={roomProducts}
						room={room}
						selectedProduct={selectedProduct}
						rotation={rotation}
						onSelect={setSelectedProduct}
					/>
				</Canvas>

				<div className="pointer-events-none absolute left-4 top-4 rounded-2xl border border-[#7f6241]/15 bg-[#f6efe3]/90 px-4 py-3 shadow-lg shadow-[#4a3925]/10 backdrop-blur-md sm:left-6 sm:top-6">
					<p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#765b3c]">{rooms.find((item) => item.id === room)?.label}</p>
					<p className="mt-1 text-sm text-[#514332]">Drag to look · WASD to walk · select a piece to inspect</p>
				</div>

				{roomProducts.length === 0 && (
					<div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center">
						<p className="text-lg font-semibold text-[#30271e]">
							{assistantResults !== null ? "No products matched that request." : "This room is ready for its first maker."}
						</p>
						<p className="mt-1 text-sm text-[#655744]">
							{assistantResults !== null ? "Ask the shopping companion to try another search." : "Explore another room or publish a matching product."}
						</p>
					</div>
				)}

				{assistantResults !== null && (
					<button
						type="button"
						onClick={() => onAssistantResultsChange(null)}
						className="absolute right-4 top-4 z-10 rounded-full border border-[#e4d2b7]/25 bg-[#35291d]/90 px-3 py-2 text-xs font-medium text-[#f1dfc2] backdrop-blur transition hover:bg-[#493723]"
					>
						Clear AI results
					</button>
				)}

				{selectedProduct && (
					<ProductInspectionPanel
						product={selectedProduct}
						authUser={authUser}
						onClose={() => setSelectedProduct(null)}
						onRotate={() => setRotation((value) => value + Math.PI / 3)}
					/>
				)}

				{cartOpen && authUser && (
					<aside className="absolute right-3 top-3 z-10 flex max-h-[calc(100%-24px)] w-[min(360px,calc(100%-24px))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-950/95 shadow-2xl backdrop-blur-xl sm:right-6 sm:top-6">
						<div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
							<div>
								<h3 className="font-semibold text-white">Your cart</h3>
								<p className="text-xs text-slate-400">{cartCount} items · quantities are not reserved</p>
							</div>
							<button
								type="button"
								onClick={() => setCartOpen(false)}
								className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
								aria-label="Close cart"
							>
								<X size={18} />
							</button>
						</div>
						<div className="overflow-y-auto p-3">
							{cartLoading ? (
								<div className="h-20 animate-pulse rounded-xl bg-white/5" />
							) : cartFailed ? (
								<p role="alert" className="p-3 text-sm text-rose-200">{cartError.message}</p>
							) : cartItems.length === 0 ? (
								<p className="p-5 text-center text-sm text-slate-400">Your cart is waiting for a good find.</p>
							) : (
								<div className="space-y-2">
									{cartItems.map((item) => (
										<div key={item._id} className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3">
											{item.product?.imageUrl ? (
												<img
													src={item.product.imageUrl}
													alt=""
													referrerPolicy="no-referrer"
													className="h-12 w-12 rounded-lg object-cover"
												/>
											) : (
												<div className="grid h-12 w-12 place-items-center rounded-lg bg-white/[0.06] text-cyan-100">
													<Box size={18} />
												</div>
											)}
											<div className="min-w-0 flex-1">
												<p className="truncate text-sm font-medium text-white">
													{item.product?.status === "active"
														? item.product.name
														: "Unavailable product"}
												</p>
												<p className="mt-1 text-xs text-slate-400">
													{item.product?.status !== "active"
														? "Remove this item"
														: String(item.product.store?.owner?._id || item.product.store?.owner) === String(authUser?._id)
															? "Your own listing · not purchasable"
															: formatMoney(item.product.priceMinor, item.product.currency)}
												</p>
											</div>
											<div className="flex items-center gap-1">
												<button
													type="button"
													disabled={item.product?.status !== "active" || String(item.product.store?.owner?._id || item.product.store?.owner) === String(authUser?._id) || item.quantity <= 1 || changeQuantity.isPending}
													onClick={() =>
														changeQuantity.mutate({
															productId: item.product._id,
															quantity: item.quantity - 1,
														})
													}
													className="grid h-7 w-7 place-items-center rounded-md bg-white/10 text-white disabled:opacity-40"
													aria-label={`Decrease ${item.product?.name || "item"} quantity`}
												>
													<Minus size={13} />
												</button>
												<span className="min-w-5 text-center text-xs text-white">{item.quantity}</span>
												<button
													type="button"
													disabled={item.product?.status !== "active" || String(item.product.store?.owner?._id || item.product.store?.owner) === String(authUser?._id) || item.quantity >= item.product.stock || changeQuantity.isPending}
													onClick={() =>
														changeQuantity.mutate({
															productId: item.product._id,
															quantity: item.quantity + 1,
														})
													}
													className="grid h-7 w-7 place-items-center rounded-md bg-white/10 text-white disabled:opacity-40"
													aria-label={`Increase ${item.product?.name || "item"} quantity`}
												>
													<Plus size={13} />
												</button>
												<button
													type="button"
													onClick={() => removeItem.mutate(item.product?._id)}
													disabled={!item.product || removeItem.isPending}
													className="ml-1 grid h-7 w-7 place-items-center rounded-md text-slate-400 hover:bg-rose-300/10 hover:text-rose-200 disabled:opacity-40"
													aria-label={`Remove ${item.product?.name || "item"}`}
												>
													<X size={14} />
												</button>
											</div>
										</div>
									))}
								</div>
							)}
						</div>
						<div className="border-t border-white/10 p-3">
							<p className="text-xs leading-5 text-slate-400">
								Cash on delivery · stock is verified when you place the order.
							</p>
							{hasUnpurchasableItems ? (
								<p className="mt-2 text-xs text-amber-200">Remove unavailable or self-owned listings before checkout.</p>
							) : cartItems.length > 0 ? (
								<Link
									to="/checkout"
									onClick={() => setCartOpen(false)}
									className="mt-3 block rounded-xl bg-cyan-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-950 transition hover:bg-cyan-100"
								>
									Continue to checkout
								</Link>
							) : null}
						</div>
					</aside>
				)}
			</div>

			<div className="flex items-center justify-between gap-3 border-t border-[#ddc7a6]/15 px-4 py-3 text-xs text-[#b8a88f] sm:px-6">
				<p>Select a garment or shoe to see its photo, price, stock, and details</p>
				<p className="shrink-0">
					{roomProducts.length} of {assistantResults === null ? products.length : assistantResults.length} displays
				</p>
			</div>
		</section>
	);
};

export default ImmersiveShowroom;
