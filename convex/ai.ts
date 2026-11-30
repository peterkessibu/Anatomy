import { chatSystem, parseChatRequest } from "../server/chat.ts";
import { EXPLAIN_SYSTEM, buildExplainPrompt, parseExplainRequest } from "../server/explain.ts";
import { DEFAULT_MODEL, TogetherError, chatStream, type ChatOptions, type TogetherConfig } from "../server/together.ts";
import { httpAction } from "./_generated/server";

/** Chat history plus context stays well under this. */
const MAX_BODY_CHARS = 40_000;

/**
 * The site and the Convex endpoints are on different origins. Requests carry the
 * user's Convex Auth token in the Authorization header, not cookies, so echoing
 * the caller's origin is safe.
 */
function corsHeaders(request: Request): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": request.headers.get("Origin") ?? "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Together-Key",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(request: Request, status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders(request),
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message.slice(0, 400) : fallback;
}

export const preflight = httpAction(async (_ctx, request) => {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
});

/**
 * Streams the model's reply as plain text. A failure before the first token is
 * a JSON error, so the browser can show the message.
 */
async function streamReply(request: Request, options: ChatOptions, prepared: Ready, empty: string) {
  const iterator = chatStream(prepared.config, options)[Symbol.asyncIterator]();
  let first: IteratorResult<string>;
  try {
    do first = await iterator.next();
    while (!first.done && !first.value);
  } catch (error) {
    if (prepared.userKey && error instanceof TogetherError && (error.status === 401 || error.status === 403)) {
      return json(request, 401, { error: "Together AI rejected your API key. Check it in API keys." });
    }
    return json(request, 502, { error: errorText(error, "The model request failed.") });
  }
  if (first.done) return json(request, 502, { error: empty });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(first.value));
    },
    async pull(controller) {
      try {
        const next = await iterator.next();
        if (next.done) controller.close();
        else if (next.value) controller.enqueue(encoder.encode(next.value));
      } catch {
        // The answer so far has been sent. End the stream rather than error it.
        controller.close();
      }
    },
    async cancel() {
      await iterator.return?.(undefined);
    },
  });
  return new Response(body, {
    status: 200,
    headers: {
      ...corsHeaders(request),
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

type Ready = { config: TogetherConfig; raw: string; userKey: boolean };
type Prepared = Ready | { response: Response };

/**
 * A Together key the user pasted into the lab. It is used for this one request and
 * never stored, logged, or sent back.
 */
export function userTogetherKey(request: Request): string | null {
  const key = request.headers.get("X-Together-Key")?.trim() ?? "";
  return key.length >= 20 && key.length <= 200 && !/\s/.test(key) ? key : null;
}

async function prepare(
  ctx: { auth: { getUserIdentity: () => Promise<unknown> } },
  request: Request,
): Promise<Prepared> {
  if (!(await ctx.auth.getUserIdentity())) {
    return { response: json(request, 401, { error: "Sign in to ask Mambo." }) };
  }
  const userKey = userTogetherKey(request);
  const apiKey = userKey ?? process.env.TOGETHER_API_KEY;
  if (!apiKey) {
    // The operator's fix goes to the Convex logs; the student gets something they can act on.
    console.error("TOGETHER_API_KEY is not set on this Convex deployment. Run: npx convex env set TOGETHER_API_KEY <key> (add --prod for production).");
    return {
      response: json(request, 503, {
        error: "Mambo's text answers aren't set up on this server yet. Add your own Together AI key in Settings (the gear icon at the top) to use them now.",
      }),
    };
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY_CHARS) {
    return { response: json(request, 413, { error: "The conversation is too long. Start a new chat." }) };
  }
  return { config: { apiKey, model: DEFAULT_MODEL }, raw, userKey: userKey != null };
}

export const chat = httpAction(async (ctx, request) => {
  const prepared = await prepare(ctx, request);
  if ("response" in prepared) return prepared.response;
  let parsed;
  try {
    parsed = parseChatRequest(prepared.raw);
  } catch (error) {
    return json(request, 400, { error: errorText(error, "Invalid JSON body.") });
  }
  return streamReply(
    request,
    { system: chatSystem(parsed.context), history: parsed.history, temperature: 0.4, maxTokens: 1000 },
    prepared,
    "The model returned an empty answer.",
  );
});

export const explain = httpAction(async (ctx, request) => {
  const prepared = await prepare(ctx, request);
  if ("response" in prepared) return prepared.response;
  let parsed;
  try {
    parsed = parseExplainRequest(prepared.raw);
  } catch (error) {
    return json(request, 400, { error: errorText(error, "Invalid JSON body.") });
  }
  return streamReply(
    request,
    { system: EXPLAIN_SYSTEM, prompt: buildExplainPrompt(parsed), temperature: 0.4, maxTokens: 700 },
    prepared,
    "The model returned an empty explanation.",
  );
});
