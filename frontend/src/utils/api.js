export const apiRequest = async (url, options = {}) => {
	const response = await fetch(url, {
		...options,
		credentials: "include",
		headers: {
			...(options.body ? { "Content-Type": "application/json" } : {}),
			...options.headers,
		},
	});

	const contentType = response.headers.get("content-type") || "";
	const isJson = contentType.includes("application/json");
	const data = isJson
		? await response.json()
		: null;

	if (!response.ok) {
		throw new Error(data?.error || `Request failed (${response.status})`);
	}
	if (!isJson) {
		throw new Error("The server returned an invalid response");
	}

	return data;
};
