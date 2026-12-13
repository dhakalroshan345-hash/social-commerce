import {
	AIProviderError,
	getAIProvider,
	requestAICompletion,
} from "../lib/services/aiProvider.js";
import { isProductRagConfigured } from "../lib/services/productRag.js";

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 4000;

export const getAIStatus = (_req, res) => {
	const provider = getAIProvider();
	return res.status(200).json({
		configured: Boolean(provider),
		provider: provider?.name || null,
		productRagConfigured: isProductRagConfigured(),
	});
};

export const chatWithAI = async (req, res) => {
	const { messages } = req.body || {};
	const provider = getAIProvider();

	if (!provider) {
		return res.status(503).json({
			error: "The AI assistant is not configured. Set GROQ_API_KEY for Groq or OLLAMA_ENDPOINT for local Ollama.",
		});
	}

	if (
		!Array.isArray(messages) ||
		messages.length === 0 ||
		messages.length > MAX_MESSAGES ||
		messages.some(
			(message) =>
				!["user", "assistant"].includes(message?.role) ||
				typeof message.content !== "string" ||
				!message.content.trim() ||
				message.content.length > MAX_MESSAGE_LENGTH,
		) ||
		messages[messages.length - 1].role !== "user"
	) {
		return res.status(400).json({ error: "Provide up to 20 valid chat messages." });
	}

	const messagesForModel = [
		{
			role: "system",
			content:
				"You are a concise, thoughtful writing assistant inside a social messaging app. Help users draft, rewrite, and summarize text they provide. You cannot access or send their private messages; never claim that you have.",
		},
		...messages.map(({ role, content }) => ({
			role,
			content: content.trim(),
		})),
	];

	try {
		const { content, toolCalls } = await requestAICompletion(provider, messagesForModel);
		if (!content || toolCalls.length) {
			console.error(`${provider.name} returned an invalid writing-assistant response`);
			return res.status(502).json({ error: "The AI assistant returned an invalid response." });
		}
		return res.status(200).json({ reply: content });
	} catch (error) {
		console.error("AI chat request failed:", error.message);
		const timedOut = error.name === "TimeoutError" || error.name === "AbortError";
		return res.status(timedOut ? 504 : 502).json({
			error: error instanceof AIProviderError && error.status === 429
				? "The AI provider's rate limit was reached. Try again later or use local Ollama."
				: timedOut
				? "The AI assistant took too long to respond. Try again."
				: "The AI assistant could not respond right now.",
		});
	}
};
