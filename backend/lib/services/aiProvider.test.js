import test from "node:test";
import assert from "node:assert/strict";
import { AIProviderError, requestAICompletion } from "./aiProvider.js";

test("sends declared tools to Ollama and reads its tool-call response shape", async () => {
	const originalFetch = globalThis.fetch;
	let requestBody;
	let requestHeaders;
	globalThis.fetch = async (_url, options) => {
		requestBody = JSON.parse(options.body);
		requestHeaders = options.headers;
		return new Response(
			JSON.stringify({
				message: {
					content: "",
					tool_calls: [
						{
							type: "function",
							function: { name: "get_cart", arguments: {} },
						},
					],
				},
			}),
			{ status: 200, headers: { "Content-Type": "application/json" } },
		);
	};

	try {
		const result = await requestAICompletion(
			{ name: "Ollama", endpoint: "http://localhost:11434/api/chat", model: "qwen3", local: true },
			[{ role: "user", content: "Show my cart" }],
			{ tools: [{ type: "function", function: { name: "get_cart" } }] },
		);
		assert.equal(requestBody.stream, false);
		assert.equal(requestBody.tools[0].function.name, "get_cart");
		assert.equal(requestHeaders.Authorization, undefined);
		assert.equal(result.toolCalls[0].function.name, "get_cart");
	} finally {
		globalThis.fetch = originalFetch;
	}
});

test("preserves provider rate-limit status for explicit handling", async () => {
	const originalFetch = globalThis.fetch;
	globalThis.fetch = async () =>
		new Response(JSON.stringify({ error: "limited" }), { status: 429 });

	try {
		await assert.rejects(
			requestAICompletion(
				{ name: "Groq", endpoint: "https://provider.test", model: "test" },
				[{ role: "user", content: "hello" }],
			),
			(error) => error instanceof AIProviderError && error.status === 429,
		);
	} finally {
		globalThis.fetch = originalFetch;
	}
});
