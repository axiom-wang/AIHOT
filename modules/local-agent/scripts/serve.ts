// A local OpenAI-compatible endpoint backed by the Claude Code CLI. Run it on the machine where `claude`
// is logged in, then point the worker at it: LLM_BASE_URL=http://127.0.0.1:8787/v1 (from Docker:
// http://host.docker.internal:8787/v1, with LOCAL_AGENT_HOST=0.0.0.0), LLM_API_KEY=LOCAL_AGENT_API_KEY.
import { timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { cliCall, RequestError, runClaude, toCompletion, type ChatRequest } from "../backend/claude.ts";

const host = process.env.LOCAL_AGENT_HOST || "127.0.0.1";
const port = Number(process.env.LOCAL_AGENT_PORT || 8787);
const apiKey = process.env.LOCAL_AGENT_API_KEY ?? "";
const effort = process.env.LOCAL_AGENT_EFFORT || "medium";
const bin = process.env.LOCAL_AGENT_CLAUDE_BIN || "claude";
// Each run is a whole CLI process; more at once than this wait their turn.
const concurrency = Math.max(1, Number(process.env.LOCAL_AGENT_CONCURRENCY || 2));
if (!apiKey) throw new Error("LOCAL_AGENT_API_KEY is required (the worker sends it as LLM_API_KEY)");

let running = 0;
const waiting: Array<() => void> = [];
async function slot(): Promise<() => void> {
  if (running >= concurrency) await new Promise<void>(r => waiting.push(r));
  running++;
  return () => { running--; waiting.shift()?.(); };
}

function authorized(req: IncomingMessage): boolean {
  const given = Buffer.from(req.headers.authorization ?? "");
  const want = Buffer.from(`Bearer ${apiKey}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
}

async function chat(req: IncomingMessage, res: ServerResponse) {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  let body: ChatRequest;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as ChatRequest;
  } catch {
    throw new RequestError("body must be JSON", 400);
  }
  const call = cliCall(body, effort);
  // The worker gives up on its own timeout; stop the run (or the wait) when it hangs up.
  const hangup = new AbortController();
  res.on("close", () => { if (!res.writableFinished) hangup.abort(); });
  const release = await slot();
  try {
    if (hangup.signal.aborted) return;
    const started = Date.now();
    const out = await runClaude(bin, call, hangup.signal);
    const completion = toCompletion(body.model!, out);
    console.log(`${new Date().toISOString()} ${body.model} ${Date.now() - started}ms in=${completion.usage.prompt_tokens} out=${completion.usage.completion_tokens}`);
    send(res, 200, completion);
  } finally {
    release();
  }
}

createServer((req, res) => {
  const path = (req.url ?? "").split("?")[0]!.replace(/\/$/, "");
  if (req.method !== "POST" || !path.endsWith("/chat/completions")) return send(res, 404, { error: { message: "only POST /v1/chat/completions" } });
  if (!authorized(req)) return send(res, 401, { error: { message: "bad API key" } });
  chat(req, res).catch(error => {
    if (res.headersSent || res.destroyed) return;
    const status = error instanceof RequestError ? error.status : 502;
    console.error(`${new Date().toISOString()} ${status} ${String(error).slice(0, 300)}`);
    send(res, status, { error: { message: error instanceof Error ? error.message : String(error) } });
  });
}).listen(port, host, () => console.log(`local-agent: http://${host}:${port}/v1 (claude, effort ${effort}, ${concurrency} at a time)`));
