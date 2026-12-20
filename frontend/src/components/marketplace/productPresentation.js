const footwearPattern = /\b(shoe|shoes|sneaker|sneakers|boot|boots|sandal|sandals|heel|heels)\b/i;
const apparelPattern = /\b(shirt|t-shirt|tee|jacket|hoodie|dress|coat|sweater|jeans|pants|skirt|clothing|apparel)\b/i;

export const getProductPresentation = (product) => {
	const searchText = `${product.name || ""} ${product.description || ""}`;

	if (product.presentationType === "apparel" || product.presentationType === "footwear") {
		return product.presentationType;
	}
	if (footwearPattern.test(searchText)) return "footwear";
	if (product.category === "fashion" && apparelPattern.test(searchText)) return "apparel";
	if (product.category === "fashion") return "fashion";
	if (product.category === "electronics") return "electronics";
	if (product.category === "home") return "home";
	if (product.category === "beauty") return "beauty";
	if (product.category === "sports") return "sports";
	if (product.category === "toys") return "toys";
	if (product.category === "art") return "art";

	return "general";
};

export const presentationRoom = {
	apparel: "fashion",
	footwear: "fashion",
	fashion: "fashion",
	electronics: "electronics",
	home: "home",
	beauty: "beauty",
	sports: "sports",
	toys: "toys",
	art: "art",
	general: "atrium",
};
