import { useState } from "react";
import { ArrowRight, ClipboardList, Store } from "lucide-react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { apiRequest } from "../../utils/api";

const categories = [
	["electronics", "Electronics"],
	["fashion", "Fashion"],
	["home", "Home & Living"],
	["art", "Art & Collectibles"],
	["beauty", "Beauty"],
	["sports", "Sports & Outdoors"],
	["toys", "Toys & Games"],
	["other", "Other"],
];

const toMinorUnits = (value) => {
	if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
	const [whole, fraction = ""] = value.split(".");
	const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
	return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
};

const SellerPanel = () => {
	const queryClient = useQueryClient();
	const [storeName, setStoreName] = useState("");
	const [storeDescription, setStoreDescription] = useState("");
	const [inventory, setInventory] = useState({});
	const [editingProductId, setEditingProductId] = useState(null);
	const [editDraft, setEditDraft] = useState({ name: "", description: "", price: "" });
	const [product, setProduct] = useState({
		name: "",
		description: "",
		category: "electronics",
		presentationType: "auto",
		price: "",
		stock: "1",
		imageUrl: "",
		imageData: "",
	});

	const { data: store, error: storeError, isError: storeFailed, isLoading, refetch } = useQuery({
		queryKey: ["myStore"],
		queryFn: () => apiRequest("/api/stores/me"),
	});

	const {
		data: sellerProducts,
		error: productsError,
		isError: productsFailed,
		isLoading: productsLoading,
		refetch: refetchProducts,
	} = useQuery({
		queryKey: ["myProducts"],
		queryFn: () => apiRequest("/api/products/mine"),
		enabled: Boolean(store),
	});

	const storeMutation = useMutation({
		mutationFn: () =>
			apiRequest("/api/stores", {
				method: "POST",
				body: JSON.stringify({ name: storeName, description: storeDescription }),
			}),
		onSuccess: (createdStore) => {
			queryClient.setQueryData(["myStore"], createdStore);
			toast.success("Your store is ready");
		},
		onError: (error) => toast.error(error.message),
	});

	const productMutation = useMutation({
		mutationFn: (details) =>
			apiRequest("/api/products", {
				method: "POST",
				body: JSON.stringify(details),
			}),
		onSuccess: () => {
			setProduct({
				name: "",
				description: "",
				category: "electronics",
				presentationType: "auto",
				price: "",
				stock: "1",
				imageUrl: "",
				imageData: "",
			});
			queryClient.invalidateQueries({ queryKey: ["products"] });
			queryClient.invalidateQueries({ queryKey: ["myProducts"] });
			toast.success("Product published");
		},
		onError: (error) => toast.error(error.message),
	});

	const inventoryMutation = useMutation({
		mutationFn: ({ productId, stock }) =>
			apiRequest(`/api/products/${productId}`, {
				method: "PATCH",
				body: JSON.stringify({ stock }),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["myProducts"] });
			queryClient.invalidateQueries({ queryKey: ["products"] });
			toast.success("Inventory updated");
		},
		onError: (error) => toast.error(error.message),
	});

	const editMutation = useMutation({
		mutationFn: ({ productId, details }) =>
			apiRequest(`/api/products/${productId}`, {
				method: "PATCH",
				body: JSON.stringify(details),
			}),
		onSuccess: () => {
			setEditingProductId(null);
			queryClient.invalidateQueries({ queryKey: ["myProducts"] });
			queryClient.invalidateQueries({ queryKey: ["products"] });
			toast.success("Product updated");
		},
		onError: (error) => toast.error(error.message),
	});

	const archiveMutation = useMutation({
		mutationFn: (productId) =>
			apiRequest(`/api/products/${productId}`, { method: "DELETE" }),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["myProducts"] });
			queryClient.invalidateQueries({ queryKey: ["products"] });
			toast.success("Product archived");
		},
		onError: (error) => toast.error(error.message),
	});

	const updateProduct = (event) => {
		const { name, value } = event.target;
		setProduct((current) => ({
			...current,
			[name]: value,
			...(name === "imageUrl" ? { imageData: "" } : {}),
		}));
	};

	const selectProductImage = (event) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;
		if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 3 * 1024 * 1024) {
			toast.error("Choose a JPEG, PNG, or WebP image up to 3 MB");
			return;
		}

		const reader = new FileReader();
		reader.onload = () => {
			if (typeof reader.result !== "string") {
				toast.error("Could not read the selected image");
				return;
			}
			setProduct((current) => ({ ...current, imageData: reader.result, imageUrl: "" }));
		};
		reader.onerror = () => toast.error("Could not read the selected image");
		reader.readAsDataURL(file);
	};

	const submitProduct = (event) => {
		event.preventDefault();
		const priceMinor = toMinorUnits(product.price);
		const stock = Number(product.stock);
		if (!priceMinor || !Number.isSafeInteger(stock) || stock < 0) {
			toast.error("Enter a valid price and whole-number inventory");
			return;
		}
		productMutation.mutate({
			name: product.name,
			description: product.description,
			category: product.category,
			presentationType: product.presentationType,
			priceMinor,
			currency: "USD",
			stock,
			imageUrl: product.imageUrl,
			...(product.imageData && { imageData: product.imageData }),
		});
	};

	return (
		<section id="seller-inventory" className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-xl shadow-black/10 backdrop-blur-xl">
			<div className="mb-5 flex items-center gap-3">
				<div className="rounded-2xl bg-cyan-300/10 p-3 text-cyan-200">
					<Store size={20} />
				</div>
				<div>
					<h2 className="font-semibold text-white">Your creator store</h2>
					<p className="text-xs text-slate-400">Start with a store, grow at your pace.</p>
				</div>
			</div>

			{isLoading ? (
				<div className="h-24 animate-pulse rounded-2xl bg-white/5" />
			) : storeFailed ? (
				<div role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/[0.06] p-4 text-sm text-rose-100">
					<p>{storeError.message}</p>
					<button type="button" onClick={() => refetch()} className="mt-3 font-semibold underline">
						Try again
					</button>
				</div>
			) : !store ? (
				<form
					className="space-y-3"
					onSubmit={(event) => {
						event.preventDefault();
						storeMutation.mutate();
					}}
				>
					<input
						required
						minLength={2}
						maxLength={80}
						value={storeName}
						onChange={(event) => setStoreName(event.target.value)}
						placeholder="Store name"
						className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300/60"
					/>
					<textarea
						maxLength={500}
						value={storeDescription}
						onChange={(event) => setStoreDescription(event.target.value)}
						placeholder="What makes your store special?"
						rows={2}
						className="w-full resize-none rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300/60"
					/>
					<button
						disabled={storeMutation.isPending}
						className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-200 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-100 disabled:opacity-60"
					>
						{storeMutation.isPending ? "Creating..." : "Open your store"}
						<ArrowRight size={16} />
					</button>
				</form>
			) : (
				<form className="space-y-3" onSubmit={submitProduct}>
					<div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300/15 bg-emerald-300/[0.06] px-4 py-3">
						<div className="min-w-0">
							<p className="truncate text-sm font-medium text-emerald-100">{store.name}</p>
							<p className="mt-1 text-xs text-emerald-100/60">Store active · {store.slug}</p>
						</div>
						<Link to="/seller/orders" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-2 text-xs font-medium text-cyan-100 hover:bg-white/[0.06]">
							<ClipboardList size={14} /> Orders
						</Link>
					</div>
					<input
						required
						minLength={2}
						maxLength={120}
						name="name"
						value={product.name}
						onChange={updateProduct}
						placeholder="Product name"
						className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none focus:border-cyan-300/60"
					/>
					<textarea
						name="description"
						maxLength={3000}
						value={product.description}
						onChange={updateProduct}
						placeholder="A short product description"
						rows={2}
						className="w-full resize-none rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none focus:border-cyan-300/60"
					/>
					<div className="grid grid-cols-2 gap-3">
						<select
							name="category"
							value={product.category}
							onChange={updateProduct}
							className="min-w-0 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-3 text-sm text-white outline-none"
						>
							{categories.map(([value, label]) => (
								<option key={value} value={value}>{label}</option>
							))}
						</select>
						<input
							required
							inputMode="decimal"
							pattern="[0-9]+([.][0-9]{1,2})?"
							name="price"
							value={product.price}
							onChange={updateProduct}
							placeholder="Price (USD)"
							className="min-w-0 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-3 text-sm text-white outline-none focus:border-cyan-300/60"
						/>
					</div>
					{product.category === "fashion" && (
						<label className="block">
							<span className="mb-1.5 block text-xs font-medium text-slate-400">
								3D display style
							</span>
							<select
								name="presentationType"
								value={product.presentationType}
								onChange={updateProduct}
								className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-3 text-sm text-white outline-none focus:border-cyan-300/60"
							>
								<option value="auto">Detect from product name</option>
								<option value="apparel">Clothing · mannequin & rack</option>
								<option value="footwear">Shoes · tiered shelves</option>
							</select>
						</label>
					)}
					<div className="grid grid-cols-2 gap-3">
						<input
							required
							type="number"
							min="0"
							step="1"
							name="stock"
							value={product.stock}
							onChange={updateProduct}
							placeholder="Inventory"
							className="min-w-0 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-3 text-sm text-white outline-none focus:border-cyan-300/60"
						/>
						<input
							type="url"
							pattern="https://.*"
							title="Use a secure HTTPS image URL"
							name="imageUrl"
							value={product.imageUrl}
							onChange={updateProduct}
							placeholder="Image URL (HTTPS)"
							className="min-w-0 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-3 text-sm text-white outline-none focus:border-cyan-300/60"
						/>
					</div>
					<div className="rounded-xl border border-white/10 bg-slate-950/40 p-3">
						<label className="block text-xs font-medium text-slate-300" htmlFor="product-image-upload">
							Product photography
						</label>
						<div className="mt-2 flex flex-wrap items-center gap-3">
							{(product.imageData || product.imageUrl) && (
								<img
									src={product.imageData || product.imageUrl}
									alt="Product preview"
									className="h-14 w-14 rounded-lg border border-white/10 object-cover"
								/>
							)}
							<label
								htmlFor="product-image-upload"
								className="cursor-pointer rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-cyan-100 transition hover:bg-white/[0.06]"
							>
								{product.imageData ? "Replace uploaded image" : "Upload image"}
							</label>
							<input
								id="product-image-upload"
								type="file"
								accept="image/jpeg,image/png,image/webp"
								onChange={selectProductImage}
								className="sr-only"
							/>
							<span className="text-[11px] text-slate-500">JPEG, PNG or WebP · up to 3 MB</span>
						</div>
						<p className="mt-2 text-[11px] text-slate-500">
							Or provide an existing secure image URL above. The image is mounted into the matching 3D fixture.
						</p>
					</div>
					<button
						disabled={productMutation.isPending}
						className="w-full rounded-xl bg-cyan-200 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-100 disabled:opacity-60"
					>
						{productMutation.isPending ? "Publishing..." : "Publish product"}
					</button>
					{productsFailed ? (
						<div role="alert" className="mt-5 border-t border-white/10 pt-4 text-sm text-rose-100">
							<p>{productsError.message}</p>
							<button type="button" onClick={() => refetchProducts()} className="mt-2 font-semibold underline">
								Retry inventory
							</button>
						</div>
					) : productsLoading ? (
						<div className="mt-5 h-16 animate-pulse rounded-xl bg-white/5" />
					) : sellerProducts?.items?.length > 0 ? (
						<div className="mt-5 border-t border-white/10 pt-4">
							<h3 className="mb-3 text-sm font-semibold text-white">Inventory</h3>
							<div className="max-h-64 space-y-2 overflow-y-auto pr-1">
								{sellerProducts.items.map((item) => (
									<div
										key={item._id}
										className="space-y-3 rounded-xl border border-white/10 bg-slate-950/50 p-3"
									>
										<div className="flex items-center gap-2">
											<div className="min-w-0 flex-1">
												<p className="truncate text-sm font-medium text-slate-100">{item.name}</p>
												<p className="mt-1 text-xs text-slate-500">{item.category} · {(item.priceMinor / 100).toFixed(2)} {item.currency}</p>
											</div>
											<button
												type="button"
												onClick={() => {
													setEditingProductId(editingProductId === item._id ? null : item._id);
													setEditDraft({
														name: item.name,
														description: item.description || "",
														price: (item.priceMinor / 100).toFixed(2),
													});
												}}
												className="rounded-lg border border-white/10 px-2.5 py-2 text-xs text-slate-200 hover:bg-white/10"
											>
												Edit product
											</button>
											<button
												type="button"
												disabled={archiveMutation.isPending}
												onClick={() => archiveMutation.mutate(item._id)}
												className="rounded-lg px-2.5 py-2 text-xs text-rose-200 hover:bg-rose-300/10 disabled:opacity-50"
											>
												Archive
											</button>
										</div>
										<div className="flex items-center gap-2 border-t border-white/[0.07] pt-3">
											<label className="flex flex-1 items-center gap-2 text-xs text-slate-400">
												Manage stock
												<input
													aria-label={`Inventory for ${item.name}`}
													type="number"
													min="0"
													step="1"
													value={inventory[item._id] ?? item.stock}
													onChange={(event) =>
														setInventory((current) => ({ ...current, [item._id]: event.target.value }))
													}
													className="w-20 rounded-lg border border-white/10 bg-slate-900 px-2 py-2 text-center text-sm text-white"
												/>
											</label>
											<button
												type="button"
												disabled={inventoryMutation.isPending}
												onClick={() =>
													inventoryMutation.mutate({
														productId: item._id,
														stock: Number(inventory[item._id] ?? item.stock),
													})
												}
												className="rounded-lg bg-white/10 px-3 py-2 text-xs text-white hover:bg-white/15 disabled:opacity-50"
											>
												Save stock
											</button>
										</div>
										{editingProductId === item._id && (
											<form
												className="grid gap-2 border-t border-white/[0.07] pt-3 sm:grid-cols-2"
												onSubmit={(event) => {
													event.preventDefault();
													const priceMinor = toMinorUnits(editDraft.price);
													if (!priceMinor) {
														toast.error("Enter a valid product price");
														return;
													}
													editMutation.mutate({
														productId: item._id,
														details: {
															name: editDraft.name,
															description: editDraft.description,
															priceMinor,
														},
													});
												}}
											>
												<input
													required
													minLength={2}
													maxLength={120}
													value={editDraft.name}
													onChange={(event) => setEditDraft((draft) => ({ ...draft, name: event.target.value }))}
													aria-label="Product name"
													className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
												/>
												<input
													required
													inputMode="decimal"
													pattern="[0-9]+([.][0-9]{1,2})?"
													value={editDraft.price}
													onChange={(event) => setEditDraft((draft) => ({ ...draft, price: event.target.value }))}
													aria-label="Product price"
													className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
												/>
												<textarea
													maxLength={3000}
													rows={2}
													value={editDraft.description}
													onChange={(event) => setEditDraft((draft) => ({ ...draft, description: event.target.value }))}
													aria-label="Product description"
													className="resize-y rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white sm:col-span-2"
												/>
												<button type="submit" disabled={editMutation.isPending} className="rounded-lg bg-cyan-200 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-50 sm:col-span-2">
													{editMutation.isPending ? "Saving…" : "Save product"}
												</button>
											</form>
										)}
									</div>
								))}
							</div>
						</div>
					) : null}
				</form>
			)}
		</section>
	);
};

export default SellerPanel;
