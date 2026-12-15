import assert from "node:assert/strict";
import { test } from "node:test";
import { cliCall, RequestError, toCompletion } from "../backend/claude.ts";

test("system messages become the CLI's system prompt, the rest goes in on stdin; JSON mode asks for one object", () => {
  const { args, stdin } = cliCall({
    model: "claude-sonnet-5-5",
    messages: [{ role: "system", content: "评分规则" }, { role: "user", content: [{ type: "text", text: "第一段" }, { type: "text", text: "第二段" }] }],
    response_format: { type: "json_object" },
  }, "medium");
  assert.equal(stdin, "第一段\n第二段");
  assert.deepEqual(args.slice(args.indexOf("--model"), args.indexOf("--model") + 4), ["--model", "claude-sonnet-5-5", "--effort", "medium"]);
  const system = args[args.indexOf("--system-prompt") + 1]!;
  assert.ok(system.startsWith("评分规则") && system.includes("JSON object"));
  assert.equal(args[args.indexOf("--tools") + 1], "");
});

test("NUL characters from scraped text are dropped, since process arguments cannot carry them", () => {
  const { args, stdin } = cliCall({
    model: "m",
    messages: [{ role: "system", content: "规则\0正文" }, { role: "user", content: [{ type: "text", text: "a\0b" }] }],
  }, "medium");
  assert.equal(args[args.indexOf("--system-prompt") + 1], "规则正文");
  assert.equal(stdin, "ab");
});

test("images are refused rather than silently dropped", () => {
  assert.throws(
    () => cliCall({ model: "m", messages: [{ role: "user", content: [{ type: "image_url" }] }] }, "medium"),
    (e: unknown) => e instanceof RequestError && e.status === 400,
  );
});

test("usage counts cache writes and reads as prompt tokens; CLI errors keep their HTTP status", () => {
  const c = toCompletion("m", { result: "{}", usage: { input_tokens: 2, cache_creation_input_tokens: 800, cache_read_input_tokens: 100, output_tokens: 18 } });
  assert.equal(c.choices[0]!.message.content, "{}");
  assert.deepEqual([c.usage.prompt_tokens, c.usage.completion_tokens, c.usage.prompt_tokens_details.cached_tokens], [902, 18, 100]);
  assert.throws(() => toCompletion("m", { is_error: true, result: "rate limited", api_error_status: 429 }), (e: unknown) => e instanceof RequestError && e.status === 429);
  assert.throws(() => toCompletion("m", { is_error: true, result: "boom" }), (e: unknown) => e instanceof RequestError && e.status === 502);
});
