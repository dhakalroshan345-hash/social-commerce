export class AIProviderError extends Error {
	constructor(provider, status) {
		super(`${provider} returned status ${status}`);
		this.provider = provider;
		this.status = status;
	}
}

export const getAIProvider = () => {
	const selectedProvider = process.env.AI_PROVIDER?.trim().toLowerCase();
	const groqApiKey = process.env.GROQ_API_KEY?.trim();
	const ollamaEndpoint = process.env.OLLAMA_ENDPOINT?.trim().replace(/\/+$/, "");
	const openAIKey = process.env.OPENAI_API_KEY?.trim();
	const openAIBaseUrl = (
		process.env.OPENAI_BASE_URL || "https://api.openai.com/v1"
	).replace(/\/+$/, "");

	const providers = {
		groq: groqApiKey && {
			name: "Groq",
			endpoint: "https://api.groq.com/openai/v1/chat/completions",
			apiKey: groqApiKey,
			model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
		},
		ollama: ollamaEndpoint && {
			name: "Ollama",
			endpoint: `${ollamaEndpoint}/api/chat`,
			model: process.env.OLLAMA_MODEL || "llama3.2",
			local: true,
		},
		openai: openAIKey && {
			name: "OpenAI-compatible",
			endpoint: `${openAIBaseUrl}/chat/completions`,
			apiKey: openAIKey,
			model: process.env.OPENAI_MODEL || "gpt-4o-mini",
		},
	};

	if (selectedProvider) return providers[selectedProvider] || null;
	return providers.groq || providers.ollama || null;
};

export const requestAICompletion = async (
	provider,
	messages,
	{ tools, temperature = 0.6 } = {},
) => {
	const response = await fetch(provider.endpoint, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			...(provider.apiKey && { Authorization: `Bearer ${provider.apiKey}` }),
		},
		body: JSON.stringify({
			model: provider.model,
			messages,
			temperature,
			...(tools?.length && { tools }),
			...(provider.local && { stream: false }),
		}),
		signal: AbortSignal.timeout(30000),
	});

	if (!response.ok) throw new AIProviderError(provider.name, response.status);

	const data = await response.json();
	const message = provider.local ? data.message : data.choices?.[0]?.message;
	const content = typeof message?.content === "string" ? message.content.trim() : "";
	const toolCalls = Array.isArray(message?.tool_calls) ? message.tool_calls : [];

	if (!content && !toolCalls.length) {
		throw new Error(`${provider.name} returned an empty response`);
	}

	return { content, toolCalls };
};
