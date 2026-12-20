import { CiImageOn } from "react-icons/ci";
import { BsEmojiSmileFill } from "react-icons/bs";
import { useRef, useState } from "react";
import { IoCloseSharp } from "react-icons/io5";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { apiRequest } from "../../utils/api";
import { formatMoney } from "../../utils/money";

const CreatePost = () => {
	const [text, setText] = useState("");
	const [img, setImg] = useState(null);
	const [productId, setProductId] = useState("");
	const imgRef = useRef(null);

	const { data: authUser } = useQuery({ queryKey: ["authUser"] });
	const queryClient = useQueryClient();
	const {
		data: sellerProducts,
		isLoading: productsLoading,
		isError: productsFailed,
		error: productsError,
		refetch: retryProducts,
	} = useQuery({
		queryKey: ["myProducts", "post-tagging"],
		queryFn: () => apiRequest("/api/products/mine?limit=40"),
		enabled: Boolean(authUser),
		staleTime: 30000,
	});
	const products = sellerProducts?.items || [];
	const selectedProduct = products.find((product) => product._id === productId);

	const {
		mutate: createPost,
		isPending,
		isError,
		error,
	} = useMutation({
		mutationFn: (post) =>
			apiRequest("/api/posts/create", {
				method: "POST",
				body: JSON.stringify(post),
			}),

		onSuccess: () => {
			setText("");
			setImg(null);
			setProductId("");
			if (imgRef.current) imgRef.current.value = "";
			toast.success("Post created successfully");
			queryClient.invalidateQueries({ queryKey: ["posts"] });
		},
	});

	const handleSubmit = (e) => {
		e.preventDefault();
		createPost({ text, img, productId: productId || undefined });
	};

	const handleImgChange = (e) => {
		const file = e.target.files[0];
		if (file) {
			const reader = new FileReader();
			reader.onload = () => {
				setImg(reader.result);
			};
			reader.readAsDataURL(file);
		}
	};

	return (
		<div className='flex p-4 items-start gap-4 border-b border-gray-700 bg-slate-800/70 hover:bg-slate-800 transition-all duration-300 shadow-sm'>
			<div className='avatar'>
				<div className='w-8 rounded-full'>
					<img src={authUser?.profileImg || "/avatar-placeholder.png"} alt="" />
				</div>
			</div>
			<form className='flex flex-col gap-2 w-full' onSubmit={handleSubmit}>
				<textarea
					className='textarea w-full p-2 text-lg text-white bg-slate-800 placeholder-gray-400 resize-none border border-slate-700 rounded-lg focus:outline-none focus:border-blue-500'
					placeholder='What is happening?!'
					value={text}
					onChange={(e) => setText(e.target.value)}
				/>
				<div className="flex flex-wrap items-center gap-2">
					<label htmlFor="post-product" className="sr-only">Tag one of your products</label>
					<select
						id="post-product"
						value={productId}
						onChange={(event) => setProductId(event.target.value)}
						disabled={productsLoading || !products.length}
						className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-200 outline-none transition focus:border-cyan-300/60 disabled:opacity-60"
					>
						<option value="">
							{productsLoading ? "Loading your products..." : "Tag a product (optional)"}
						</option>
						{products.map((product) => (
							<option key={product._id} value={product._id}>
								{product.name} · {formatMoney(product.priceMinor, product.currency)}
							</option>
						))}
					</select>
					{!productsLoading && !productsFailed && products.length === 0 && (
						<Link to="/marketplace" className="text-xs font-medium text-cyan-300 hover:text-cyan-200">
							Set up your store
						</Link>
					)}
					{productsFailed && (
						<button
							type="button"
							onClick={() => retryProducts()}
							className="text-xs font-medium text-rose-300 underline"
						>
							{productsError.message} · Retry
						</button>
					)}
				</div>
				{selectedProduct && (
					<div className="flex items-center gap-3 rounded-xl border border-cyan-300/20 bg-cyan-300/[0.06] p-3">
						{selectedProduct.imageUrl ? (
							<img src={selectedProduct.imageUrl} alt="" className="h-12 w-12 rounded-lg object-cover" />
						) : (
							<div className="h-12 w-12 rounded-lg bg-white/5" aria-hidden="true" />
						)}
						<div className="min-w-0 flex-1">
							<p className="truncate text-sm font-medium text-white">{selectedProduct.name}</p>
							<p className="text-xs text-slate-400">{formatMoney(selectedProduct.priceMinor, selectedProduct.currency)}</p>
						</div>
						<button
							type="button"
							onClick={() => setProductId("")}
							className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/10"
						>
							Remove
						</button>
					</div>
				)}
				{img && (
					<div className='relative w-72 mx-auto'>
						<IoCloseSharp
							className='absolute top-0 right-0 text-white bg-gray-800 rounded-full w-5 h-5 cursor-pointer'
							onClick={() => {
								setImg(null);
								imgRef.current.value = null;
							}}
						/>
						<img src={img} className='w-full mx-auto h-72 object-contain rounded' />
					</div>
				)}

				<div className='flex justify-between border-t py-2 border-t-gray-700'>
					<div className='flex gap-1 items-center'>
						<CiImageOn
							className='fill-primary w-6 h-6 cursor-pointer'
							onClick={() => imgRef.current.click()}
						/>
						<BsEmojiSmileFill className='fill-primary w-5 h-5 cursor-pointer' />
					</div>
					<input type='file' accept='image/*' hidden ref={imgRef} onChange={handleImgChange} />
					<button
						disabled={isPending || (!text.trim() && !img && !productId)}
						className='btn btn-primary rounded-full btn-sm text-white px-4 disabled:opacity-50'
					>
						{isPending ? "Posting..." : "Post"}
					</button>
				</div>
				{isError && <div className='text-red-500'>{error.message}</div>}
			</form>
		</div>
	);
};
export default CreatePost;
