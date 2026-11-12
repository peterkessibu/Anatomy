import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { action } from "./_generated/server";

const GRANT_URL = "https://api.deepgram.com/v1/auth/grant";
/** Long enough to open the socket. An open socket outlives the token. */
const TOKEN_TTL_SECONDS = 30;

/**
 * Mints a short-lived Deepgram token so the browser can open the Voice Agent
 * socket. Only signed-in users get one, and the key never leaves Convex.
 */
export const createToken = action({
  args: {},
  returns: v.object({ token: v.string(), expiresIn: v.number() }),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("Sign in to talk to Mambo.");

    const apiKey = process.env.DEEPGRAM_API_KEY;
    if (!apiKey) {
      throw new ConvexError(
        "Voice is not set up: DEEPGRAM_API_KEY is missing on the Convex deployment.",
      );
    }

    const response = await fetch(GRANT_URL, {
      method: "POST",
      headers: { Authorization: `Token ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl_seconds: TOKEN_TTL_SECONDS }),
    });
    const body = (await response.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      err_msg?: string;
      message?: string;
    };
    if (response.status === 401) {
      throw new ConvexError("Deepgram rejected DEEPGRAM_API_KEY on the Convex deployment.");
    }
    if (response.status === 403) {
      throw new ConvexError(
        "This Deepgram key cannot create voice tokens. Use a key with the Member role or higher.",
      );
    }
    if (!response.ok) {
      throw new ConvexError(body.err_msg || body.message || `Deepgram returned ${response.status}.`);
    }
    const token = body.access_token?.trim();
    if (!token) throw new ConvexError("Deepgram did not return a voice token.");
    return { token, expiresIn: body.expires_in ?? TOKEN_TTL_SECONDS };
  },
});
