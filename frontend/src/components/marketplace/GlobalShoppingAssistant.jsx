import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import ProductInspectionPanel from "./ProductInspectionPanel";
import ShoppingAssistantPanel from "./ShoppingAssistantPanel";

const GlobalShoppingAssistant = ({ authUser }) => {
	const location = useLocation();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const [selectedProduct, setSelectedProduct] = useState(null);
	const pendingSelectedProduct = useRef(null);
	const storeMatch = location.pathname.match(/^\/store\/([^/]+)\/?$/);
	const storeSlug = storeMatch ? decodeURIComponent(storeMatch[1]) : undefined;
	const marketplacePath = storeSlug ? location.pathname : "/marketplace";

	useEffect(() => {
		setSelectedProduct(pendingSelectedProduct.current);
		pendingSelectedProduct.current = null;
	}, [location.pathname]);

	if (!authUser) return null;

	return (
		<>
			<ShoppingAssistantPanel
				key={`${authUser._id}:${storeSlug || "global"}`}
				authUser={authUser}
				storeSlug={storeSlug}
				onCartUpdated={() => queryClient.invalidateQueries({ queryKey: ["cart"] })}
				onNavigateToRoom={(room) =>
					navigate(marketplacePath, {
						state: { shoppingAssistant: { room } },
					})
				}
				onProductSelect={(product) => {
					setSelectedProduct(product);
					if (!storeMatch && !location.pathname.startsWith("/marketplace")) {
						pendingSelectedProduct.current = product;
						navigate("/marketplace", {
							state: { shoppingAssistant: { products: [product] } },
						});
					}
				}}
				onProducts={(products) => {
					const room = products[0]?.category;
					navigate(marketplacePath, {
						state: {
							shoppingAssistant: {
								products,
								...(room && { room }),
							},
						},
					});
				}}
			/>

			{selectedProduct && (
				<ProductInspectionPanel
					product={selectedProduct}
					authUser={authUser}
					onClose={() => setSelectedProduct(null)}
					onRotate={() => {}}
					allowRotate={false}
					contextLabel="Selected by your shopping assistant"
				/>
			)}
		</>
	);
};

export default GlobalShoppingAssistant;
