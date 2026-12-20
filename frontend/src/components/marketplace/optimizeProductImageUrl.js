const CLOUDINARY_UPLOAD_PATH = "/image/upload/";
const CLOUDINARY_TRANSFORM = "f_auto,q_auto,w_1200,c_limit/";

export const optimizeProductImageUrl = (imageUrl) => {
	if (typeof imageUrl !== "string") return imageUrl;

	try {
		const url = new URL(imageUrl);
		const uploadIndex = url.pathname.indexOf(CLOUDINARY_UPLOAD_PATH);
		if (
			url.hostname !== "res.cloudinary.com" ||
			uploadIndex === -1 ||
			url.pathname.slice(uploadIndex + CLOUDINARY_UPLOAD_PATH.length)
				.startsWith(CLOUDINARY_TRANSFORM)
		) {
			return imageUrl;
		}

		url.pathname = `${url.pathname.slice(0, uploadIndex + CLOUDINARY_UPLOAD_PATH.length)}${CLOUDINARY_TRANSFORM}${url.pathname.slice(uploadIndex + CLOUDINARY_UPLOAD_PATH.length)}`;
		return url.toString();
	} catch {
		return imageUrl;
	}
};
