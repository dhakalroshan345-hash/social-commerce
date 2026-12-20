
export class AIProviderError extends Error {
	constructor(provider, status, details = "") {
		super(
			`${provider} returned status ${status}${details ? `: ${details}` : ""}`,
		);

		this.name = "AIProviderError";
		this.provider = provider;
		this.status = status;
		this.details = details;
	}
}

export const getAIProvider = () => {
	const selectedProvider = process.env.AI_PROVIDER?.trim().toLowerCase();

	const groqApiKey = process.env.GROQ_API_KEY?.trim();

	const ollamaEndpoint = process.env.OLLAMA_ENDPOINT
		?.trim()
		.replace(/\/+$/, "");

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

	if (selectedProvider) {
		return providers[selectedProvider] || null;
	}

	return providers.groq || providers.ollama || null;
};

export const requestAICompletion = async (
	provider,
	messages,
	{ tools, temperature = 0.6, toolChoice } = {},
) => {
	const isGroqGptOss =
		provider.name === "Groq" &&
		String(provider.model || "").startsWith("openai/gpt-oss");

	const sanitizedMessages = isGroqGptOss
		? messages.map((message) => {
				if (!message || typeof message !== "object") return message;
				const { reasoning, reasoning_content, ...cleanMessage } = message;
				return cleanMessage;
			})
		: messages;

	const response = await fetch(provider.endpoint, {
		method: "POST",

		headers: {
			"Content-Type": "application/json",

			...(provider.apiKey && {
				Authorization: `Bearer ${provider.apiKey}`,
			}),
		},

		body: JSON.stringify({
			model: provider.model,
			messages: sanitizedMessages,
			temperature,

			...(tools?.length && {
				tools,
				tool_choice: toolChoice || "auto",
				parallel_tool_calls: false,
			}),

			...(isGroqGptOss && {
				include_reasoning: false,
			}),

			...(provider.local && {
				stream: false,
			}),
		}),

		signal: AbortSignal.timeout(30000),
	});

	if (!response.ok) {
		const errorData = await response.text();

		console.error(
			`${provider.name} API error (${response.status}):`,
			errorData,
		);

		throw new AIProviderError(
			provider.name,
			response.status,
			errorData,
		);
	}

	const data = await response.json();

	const message = provider.local
		? data.message
		: data.choices?.[0]?.message;

	const content =
		typeof message?.content === "string"
			? message.content.trim()
			: "";

	const toolCalls = Array.isArray(message?.tool_calls)
		? message.tool_calls.map((toolCall) => ({
				...toolCall,
				function: {
					...toolCall?.function,
					arguments:
						typeof toolCall?.function?.arguments === "string"
							? toolCall.function.arguments
							: JSON.stringify(toolCall?.function?.arguments || {}),
				},
			}))
		: [];

	if (!content && !toolCalls.length) {
		throw new Error(`${provider.name} returned an empty response`);
	}

	return {
		content,
		toolCalls,
	};
};
