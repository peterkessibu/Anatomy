import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { action, internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";

const GRANT_URL = "https://api.deepgram.com/v1/auth/grant";
/** Long enough to open the socket. An open socket outlives the token. */
const TOKEN_TTL_SECONDS = 30;

/** Free voice talk time per account, on the project's Deepgram key. */
export const FREE_VOICE_SECONDS = 300;
/** The browser beats every 15 s. One beat never counts more than this. */
export const MAX_BEAT_SECONDS = 20;
export const VOICE_QUOTA_EXHAUSTED = "VOICE_QUOTA_EXHAUSTED";

const usageValidator = v.object({
  usedSeconds: v.number(),
  limitSeconds: v.number(),
  remainingSeconds: v.number(),
  /** False until the welcome screen is done. Any voice use also counts as claimed. */
  claimed: v.boolean(),
});

function usageOf(row: Doc<"voiceUsage"> | null) {
  const usedSeconds = Math.min(FREE_VOICE_SECONDS, row?.secondsUsed ?? 0);
  return {
    usedSeconds,
    limitSeconds: FREE_VOICE_SECONDS,
    remainingSeconds: FREE_VOICE_SECONDS - usedSeconds,
    claimed: row != null,
  };
}

/** Claims the free voice minutes from the welcome screen. Claiming twice changes nothing. */
export const claimFreeVoice = mutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("Sign in to claim your free minutes.");
    const row = await usageRow(ctx, userId);
    if (row) {
      if (row.claimedAt == null) await ctx.db.patch(row._id, { claimedAt: Date.now() });
      return usageOf(row).remainingSeconds;
    }
    await ctx.db.insert("voiceUsage", { userId, secondsUsed: 0, claimedAt: Date.now() });
    return FREE_VOICE_SECONDS;
  },
});

async function usageRow(ctx: QueryCtx | MutationCtx, userId: Id<"users">) {
  return await ctx.db
    .query("voiceUsage")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .unique();
}

/** Free voice time left for the signed-in user. */
export const getVoiceUsage = query({
  args: {},
  returns: usageValidator,
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("Sign in to talk to Mambo.");
    return usageOf(await usageRow(ctx, userId));
  },
});

/** Opens a metered session, or refuses when the free time is used up. */
export const startSession = internalMutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    const row = await usageRow(ctx, userId);
    if (row && row.secondsUsed >= FREE_VOICE_SECONDS) {
      throw new ConvexError({
        code: VOICE_QUOTA_EXHAUSTED,
        message: "Your free voice minutes are used. Add your own Deepgram key to keep talking.",
      });
    }
    const now = Date.now();
    if (row) await ctx.db.patch(row._id, { lastBeatAt: now });
    else await ctx.db.insert("voiceUsage", { userId, secondsUsed: 0, lastBeatAt: now });
    return null;
  },
});

/**
 * Counts talk time since the last beat, measured on the server clock. A client can
 * stop beating, but it cannot add more than MAX_BEAT_SECONDS per beat or rewind usage.
 * `final` closes the session, so time after it is not counted.
 */
export const recordVoiceUsage = mutation({
  args: { final: v.optional(v.boolean()) },
  returns: v.number(),
  handler: async (ctx, { final }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("Sign in to talk to Mambo.");
    const row = await usageRow(ctx, userId);
    if (!row) return FREE_VOICE_SECONDS;
    if (row.lastBeatAt == null) return usageOf(row).remainingSeconds;
    const now = Date.now();
    const delta = Math.min(Math.max(0, (now - row.lastBeatAt) / 1000), MAX_BEAT_SECONDS);
    const secondsUsed = Math.min(FREE_VOICE_SECONDS, row.secondsUsed + delta);
    await ctx.db.patch(row._id, { secondsUsed, lastBeatAt: final ? undefined : now });
    return FREE_VOICE_SECONDS - secondsUsed;
  },
});

/**
 * Mints a short-lived Deepgram token so the browser can open the Voice Agent
 * socket. Only signed-in users with free time left get one, and the key never
 * leaves Convex.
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

    // Throws VOICE_QUOTA_EXHAUSTED before any Deepgram call.
    await ctx.runMutation(internal.voice.startSession, { userId });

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
