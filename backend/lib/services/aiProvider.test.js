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

test("normalizes Groq GPT-OSS tool calls and disables reasoning replay", async () => {
	const originalFetch = globalThis.fetch;
	let requestBody;
	globalThis.fetch = async (_url, options) => {
		requestBody = JSON.parse(options.body);
		return new Response(
			JSON.stringify({
				choices: [{
					message: {
						content: "",
						tool_calls: [{
							id: "call_search",
							type: "function",
							function: { name: "search_products", arguments: { query: "gaming" } },
						}],
					},
				}],
			}),
			{ status: 200, headers: { "Content-Type": "application/json" } },
		);
	};

	try {
		const result = await requestAICompletion(
			{
				name: "Groq",
				endpoint: "https://provider.test",
				model: "openai/gpt-oss-120b",
				apiKey: "test",
			},
			[{ role: "assistant", content: "", reasoning_content: "private" }, { role: "user", content: "Find gaming gear" }],
			{ tools: [{ type: "function", function: { name: "search_products" } }] },
		);
		assert.equal(requestBody.include_reasoning, false);
		assert.equal(requestBody.parallel_tool_calls, false);
		assert.equal(requestBody.tool_choice, "auto");
		assert.equal(requestBody.messages[0].reasoning_content, undefined);
		assert.equal(result.toolCalls[0].function.arguments, '{"query":"gaming"}');
	} finally {
		globalThis.fetch = originalFetch;
	}
});
