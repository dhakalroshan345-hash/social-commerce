import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Boxes, Compass, Search, ShoppingBag, Sparkles } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../utils/api";
import ProductCard from "../../components/marketplace/ProductCard";
import ProductInspectionPanel from "../../components/marketplace/ProductInspectionPanel";
import SellerPanel from "./SellerPanel";

const ImmersiveShowroom = lazy(() => import("./ImmersiveShowroom"));

const categories = [
	["all", "Everything"],
	["electronics", "Electronics"],
	["fashion", "Fashion"],
	["home", "Home"],
	["art", "Art"],
	["beauty", "Beauty"],
	["sports", "Outdoors"],
	["toys", "Play"],
	["other", "Other"],
];

const showroomRooms = new Set([
	"atrium",
	"electronics",
	"gaming",
	"fashion",
	"home",
	"art",
	"beauty",
	"sports",
	"toys",
	"other",
]);

const prefersCatalogView = () => {
	if (typeof navigator === "undefined") return false;
	const memoryLimited = navigator.deviceMemory && navigator.deviceMemory <= 4;
	const cpuLimited = navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2;
	const dataSaver = navigator.connection?.saveData;
	const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
	const smallTouchScreen =
		navigator.maxTouchPoints > 0 && window.matchMedia?.("(max-width: 720px)").matches;
	return Boolean(memoryLimited || cpuLimited || dataSaver || reducedMotion || smallTouchScreen);
};

const MarketplacePage = ({ authUser }) => {
	const { slug: storeSlug } = useParams();
	const location = useLocation();
	const navigate = useNavigate();
	const [searchInput, setSearchInput] = useState("");
	const [search, setSearch] = useState("");
	const [category, setCategory] = useState("all");
	const [view, setView] = useState(() => (prefersCatalogView() ? "catalog" : "immersive"));
	const [selectedProduct, setSelectedProduct] = useState(null);
	const [assistantResults, setAssistantResults] = useState(null);
	const [assistantNavigation, setAssistantNavigation] = useState(null);
	const { data: cart } = useQuery({
		queryKey: ["cart"],
		queryFn: () => apiRequest("/api/cart"),
		enabled: Boolean(authUser),
	});
	const cartCount = cart?.items?.reduce((total, item) => total + item.quantity, 0) || 0;

	useEffect(() => {
		const timeout = setTimeout(() => setSearch(searchInput.trim()), 300);
		return () => clearTimeout(timeout);
	}, [searchInput]);

	const query = useMemo(
		() => ({ search, category, storeSlug }),
		[search, category, storeSlug],
	);
	const storeQuery = useQuery({
		queryKey: ["storefront", storeSlug],
		queryFn: () => apiRequest(`/api/stores/${encodeURIComponent(storeSlug)}`),
		enabled: Boolean(storeSlug),
		staleTime: 60000,
	});
	const {
		data,
		error,
		fetchNextPage,
		hasNextPage,
		isError,
		isFetchingNextPage,
		isLoading,
	} = useInfiniteQuery({
		queryKey: ["products", query],
		initialPageParam: null,
		queryFn: ({ pageParam }) => {
			const params = new URLSearchParams({ limit: "16" });
			if (query.search) params.set("q", query.search);
			if (query.category !== "all") params.set("category", query.category);
			if (query.storeSlug) params.set("storeSlug", query.storeSlug);
			if (pageParam) params.set("cursor", pageParam);
			return apiRequest(`/api/products?${params}`);
		},
		getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
	});

	const products = useMemo(() => data?.pages.flatMap((page) => page.items) || [], [data]);
	const catalogProducts = assistantResults === null ? products : assistantResults;

	useEffect(() => {
		if (selectedProduct && !catalogProducts.some((product) => product._id === selectedProduct._id)) {
			setSelectedProduct(null);
		}
	}, [catalogProducts, selectedProduct]);

	useEffect(() => {
		setAssistantResults(null);
		setAssistantNavigation(null);
		setSelectedProduct(null);
	}, [storeSlug]);

	useEffect(() => {
		const handoff = location.state?.shoppingAssistant;
		if (!handoff) return;

		if (Array.isArray(handoff.products)) {
			setAssistantResults(handoff.products);
			setView("immersive");
		}
		if (showroomRooms.has(handoff.room)) {
			setAssistantNavigation((current) => ({
				room: handoff.room,
				request: (current?.request || 0) + 1,
			}));
			setView("immersive");
		}
		navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
	}, [location.key, location.pathname, location.search, location.state, navigate]);

	return (
		<main className="min-h-screen min-w-0 flex-[4_4_0] border-x border-[#d6c5aa]/10 bg-[#15120e] text-[#f3ece1]">
			<div className="storefront-hero relative isolate overflow-hidden border-b border-[#d6c5aa]/10 px-5 py-8 sm:px-8 sm:py-10">
				<div className="storefront-atmosphere pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
					<div className="storefront-aurora" />
					<div className="storefront-orbit storefront-orbit-one" />
					<div className="storefront-orbit storefront-orbit-two" />
					<div className="storefront-starfield" />
				</div>
				<div className="mx-auto max-w-5xl">
					<div className="storefront-badge mb-4 inline-flex items-center gap-2 rounded-full border border-[#d9bd92]/25 bg-[#d9bd92]/[0.07] px-3 py-1.5 text-xs font-medium tracking-wide text-[#e4cda9]">
						<Sparkles size={14} />
						A LIVING MARKETPLACE
					</div>
					<div className="grid gap-8 xl:grid-cols-[1fr_320px] xl:items-end">
						<div>
							<h1 className="storefront-title max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
								{storeSlug ? (
									storeQuery.data?.name || (storeQuery.isLoading ? "Loading creator shop…" : "Creator shop")
								) : (
									<>
										Step inside.
										<span className="block bg-gradient-to-r from-[#e7d4b7] via-[#d4b78d] to-[#b99469] bg-clip-text text-transparent">
											Find your next favorite.
										</span>
									</>
								)}
							</h1>
							<p className="mt-4 max-w-xl text-sm leading-6 text-[#b8ad9d] sm:text-base">
								{storeSlug
									? storeQuery.data?.description || "Explore this creator’s collection in the virtual showroom."
									: "Walk through creator-built spaces, inspect objects up close, and add finds to your cart without leaving the world."}
							</p>
							{storeSlug && storeQuery.data?.owner?.username && (
								<Link
									to={`/profile/${storeQuery.data.owner.username}`}
									className="mt-3 inline-flex items-center gap-2 text-sm text-[#ddc39d] hover:text-[#f1dfbf]"
								>
									{storeQuery.data.owner.profileImg && (
										<img
											src={storeQuery.data.owner.profileImg}
											alt=""
											className="h-6 w-6 rounded-full object-cover"
										/>
									)}
									@{storeQuery.data.owner.username}
								</Link>
							)}
							<label className="mt-7 flex max-w-xl items-center gap-3 rounded-2xl border border-[#d6c5aa]/15 bg-[#100e0b]/75 px-4 py-3.5 shadow-2xl shadow-black/20 transition focus-within:border-[#d9bd92]/55">
								<Search size={19} className="shrink-0 text-[#aa9678]" />
								<input
									value={searchInput}
									onChange={(event) => {
										setAssistantResults(null);
										setSearchInput(event.target.value);
									}}
									placeholder="Search products, ideas, makers..."
									className="w-full bg-transparent text-sm text-[#f3ece1] outline-none placeholder:text-[#817767]"
								/>
							</label>
							{!storeSlug && (
								<button
									type="button"
									onClick={() => setView("immersive")}
									className="storefront-enter-world mt-5 inline-flex items-center gap-2 rounded-full border border-[#e2c99f]/35 bg-[#d9bd92]/10 px-5 py-3 text-sm font-semibold text-[#f1dfc2] transition hover:-translate-y-0.5 hover:border-[#e2c99f]/70 hover:bg-[#d9bd92]/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e2c99f]"
								>
									<Compass size={17} />
									Enter the 3D world
								</button>
							)}
						</div>
						{authUser && !storeSlug ? (
							<SellerPanel />
						) : (
							<aside className="storefront-world-card hidden xl:flex" aria-label="MingleCart virtual showroom">
								<div className="storefront-portal" aria-hidden="true">
									<div className="storefront-portal-ring">
										<div className="storefront-portal-core" />
									</div>
									<span className="storefront-portal-star storefront-portal-star-one" />
									<span className="storefront-portal-star storefront-portal-star-two" />
								</div>
								<div className="relative z-10 mt-2">
									<p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#dfc299]">
										Your next world
									</p>
									<p className="mt-1 text-sm font-medium text-[#f3ece1]">
										10 rooms. Finds worth exploring.
									</p>
								</div>
							</aside>
						)}
					</div>
				</div>
			</div>

			<section className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-8 sm:py-7">
				{storeSlug && storeQuery.isError && (
					<div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300/20 bg-rose-300/[0.06] p-4 text-sm text-rose-100">
						<span>{storeQuery.error.message}</span>
						<Link to="/marketplace" 						className="font-semibold text-[#ddc39d] hover:text-[#f1dfbf]">
							Browse all shops
						</Link>
					</div>
				)}
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<p className="text-xs font-medium uppercase tracking-[0.16em] text-[#938875]">
							Your destination
						</p>
						<p className="mt-1 text-sm text-[#d3c8b7]">
							{view === "immersive" ? "Explore the 3D world" : "Lightweight catalog view"}
						</p>
					</div>
					<div className="flex rounded-full border border-[#d6c5aa]/15 bg-[#100e0b]/75 p-1">
						<button
							type="button"
							onClick={() => setView("immersive")}
							aria-pressed={view === "immersive"}
							className={`rounded-full px-4 py-2 text-sm transition ${
								view === "immersive" ? "bg-[#ddc39d] font-semibold text-[#2b2117]" : "text-[#c9bdab] hover:text-[#f3ece1]"
							}`}
						>
							3D world
						</button>
						<button
							type="button"
							onClick={() => setView("catalog")}
							aria-pressed={view === "catalog"}
							className={`rounded-full px-4 py-2 text-sm transition ${
								view === "catalog" ? "bg-[#ddc39d] font-semibold text-[#2b2117]" : "text-[#c9bdab] hover:text-[#f3ece1]"
							}`}
						>
							Catalog
						</button>
					</div>
					{authUser && (
						<Link
							to="/checkout"
							className="inline-flex items-center gap-2 rounded-full border border-[#d9bd92]/25 bg-[#d9bd92]/[0.07] px-4 py-2.5 text-sm font-medium text-[#e4cda9] transition hover:bg-[#d9bd92]/[0.12]"
						>
							<ShoppingBag size={16} />
							Cart · {cartCount}
						</Link>
					)}
				</div>

				<div className="flex items-center gap-2 overflow-x-auto pb-1" aria-label="Product categories">
					{categories.map(([value, label]) => (
						<button
							key={value}
							type="button"
							onClick={() => {
								setAssistantResults(null);
								setCategory(value);
							}}
							aria-pressed={category === value}
							className={`shrink-0 rounded-full border px-4 py-2 text-sm transition ${
								category === value
									? "border-[#ddc39d] bg-[#ddc39d] font-medium text-[#2b2117]"
									: "border-[#d6c5aa]/15 bg-white/[0.025] text-[#c9bdab] hover:border-[#d6c5aa]/35 hover:bg-white/[0.06]"
							}`}
						>
							{label}
						</button>
					))}
				</div>

				{view === "immersive" ? (
					<Suspense
						fallback={
							<div className="grid min-h-[440px] place-items-center rounded-[2rem] border border-[#d6c5aa]/15 bg-[#100e0b] text-center">
								<div>
									<div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-2 border-[#ddc39d]/20 border-t-[#ddc39d]" />
									<p className="text-sm text-[#d3c8b7]">Preparing your showroom…</p>
								</div>
							</div>
						}
					>
						<ImmersiveShowroom
							authUser={authUser}
							products={products}
							storeName={storeQuery.data?.name}
							selectedProduct={selectedProduct}
							setSelectedProduct={setSelectedProduct}
							assistantNavigation={assistantNavigation}
							assistantResults={assistantResults}
							onAssistantResultsChange={setAssistantResults}
							onFallback={() => setView("catalog")}
						/>
					</Suspense>
				) : (
					<>
						<div className="mb-5 flex items-center justify-between">
							<div className="flex items-center gap-2">
								<Boxes size={17} className="text-[#ddc39d]" />
								<h2 className="font-semibold text-white">Lightweight catalog</h2>
							</div>
							{catalogProducts.length > 0 && (
								<span className="text-xs text-[#938875]">
									{assistantResults === null ? `${catalogProducts.length} shown` : `${catalogProducts.length} AI matches`}
								</span>
							)}
						</div>

						{assistantResults === null && isLoading ? (
							<div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
								{[0, 1, 2, 3, 4, 5].map((item) => (
									<div key={item} className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03]">
										<div className="aspect-[4/3] animate-pulse bg-white/[0.06]" />
										<div className="space-y-3 p-5">
											<div className="h-4 w-2/3 animate-pulse rounded bg-white/[0.07]" />
											<div className="h-3 w-full animate-pulse rounded bg-white/[0.05]" />
										</div>
									</div>
								))}
							</div>
						) : assistantResults === null && isError ? (
							<div role="alert" className="rounded-2xl border border-rose-300/20 bg-rose-300/[0.06] p-6 text-sm text-rose-100">
								{error.message}
							</div>
						) : catalogProducts.length === 0 ? (
							<div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-16 text-center">
								<Compass size={24} className="mx-auto mb-4 text-slate-400" />
								<h3 className="font-semibold text-white">A little quiet in here</h3>
								<p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-400">
									{search || category !== "all"
										? "Try another search or category. New finds are added by the community."
										: "No products yet. Open a store and publish the first community find."}
								</p>
							</div>
						) : (
							<div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
								{catalogProducts.map((product, index) => (
									<ProductCard key={product._id} product={product} index={index} authUser={authUser} />
								))}
							</div>
						)}

						{assistantResults === null && hasNextPage && (
							<div className="mt-8 flex justify-center">
								<button
									type="button"
									onClick={() => fetchNextPage()}
									disabled={isFetchingNextPage}
									className="rounded-full border border-white/15 bg-white/[0.04] px-6 py-3 text-sm font-medium text-white transition hover:border-cyan-200/40 hover:bg-cyan-200/[0.06] disabled:opacity-60"
								>
									{isFetchingNextPage ? "Loading more..." : "Load more"}
								</button>
							</div>
						)}
					</>
				)}
			</section>

			{view === "catalog" && selectedProduct && (
				<ProductInspectionPanel
					product={selectedProduct}
					authUser={authUser}
					onClose={() => setSelectedProduct(null)}
					onRotate={() => {}}
					allowRotate={false}
					contextLabel="Selected for inspection"
				/>
			)}
		</main>
	);
};

export default MarketplacePage;
