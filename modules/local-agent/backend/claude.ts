// Answers OpenAI-style chat requests with the Claude Code CLI on this machine (`claude -p`), so the
// worker's LLM_BASE_URL can point here instead of a cloud API. One request, one CLI run, no tools.
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";

type Part = { type: string; text?: string };
type Message = { role: string; content: string | Part[] };

export interface ChatRequest {
  model?: string;
  messages?: Message[];
  response_format?: { type?: string };
}

export class RequestError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// A process argument cannot carry NUL, and the system prompt travels as one; scraped pages sometimes hold it.
function textOf(content: string | Part[]): string {
  if (typeof content === "string") return content.replaceAll("\0", "");
  if (content.some(p => p.type !== "text")) throw new RequestError("only text content is supported (set LLM_VISION=false)", 400);
  return content.map(p => p.text ?? "").join("\n").replaceAll("\0", "");
}

/** The CLI's arguments and stdin for one chat request. The prompts travel as arguments and stdin, never as files. */
export function cliCall(body: ChatRequest, effort: string): { args: string[]; stdin: string } {
  const messages = body.messages ?? [];
  if (!body.model) throw new RequestError("model is required", 400);
  if (!messages.some(m => m.role === "user")) throw new RequestError("a user message is required", 400);
  let system = messages.filter(m => m.role === "system").map(m => textOf(m.content)).join("\n\n");
  if (body.response_format?.type === "json_object") system += "\n\nAnswer with one JSON object only, no other text.";
  const stdin = messages.filter(m => m.role !== "system").map(m => textOf(m.content)).join("\n\n");
  return {
    args: [
      "-p", "--output-format", "json", "--model", body.model, "--effort", effort,
      ...(system.trim() ? ["--system-prompt", system.trim()] : []),
      // No tools, MCP servers, settings or CLAUDE.md files: the answer comes from the prompt alone.
      "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence",
    ],
    stdin,
  };
}

interface CliResult {
  is_error?: boolean;
  result?: string;
  session_id?: string;
  stop_reason?: string;
  api_error_status?: number | null;
  total_cost_usd?: number;
  usage?: { input_tokens?: number; output_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number };
}

/** The CLI's JSON result as a chat completion, with usage in the OpenAI fields the receipts read. */
export function toCompletion(model: string, out: CliResult) {
  if (out.is_error) {
    const status = out.api_error_status && out.api_error_status >= 400 ? out.api_error_status : 502;
    throw new RequestError(`claude: ${String(out.result ?? "error").slice(0, 500)}`, status);
  }
  const u = out.usage ?? {};
  const cached = u.cache_read_input_tokens ?? 0;
  const prompt = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + cached;
  const completion = u.output_tokens ?? 0;
  return {
    id: out.session_id ?? null,
    object: "chat.completion",
    model,
    choices: [{ index: 0, message: { role: "assistant", content: out.result ?? "" }, finish_reason: out.stop_reason === "max_tokens" ? "length" : "stop" }],
    usage: { prompt_tokens: prompt, completion_tokens: completion, total_tokens: prompt + completion, prompt_tokens_details: { cached_tokens: cached }, cost_usd: out.total_cost_usd ?? null },
  };
}

/** Runs the CLI once; aborting the signal (the caller hung up) ends the run. */
export function runClaude(bin: string, call: { args: string[]; stdin: string }, signal: AbortSignal): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, call.args, { cwd: tmpdir(), signal, windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", d => { stdout += d; });
    child.stderr.setEncoding("utf8").on("data", d => { stderr += d; });
    child.on("error", reject);
    child.on("close", code => {
      try {
        resolve(JSON.parse(stdout) as CliResult);
      } catch {
        reject(new RequestError(`claude exited ${code}: ${(stderr || stdout).slice(0, 500)}`, 502));
      }
    });
    child.stdin.end(call.stdin, "utf8");
  });
}
