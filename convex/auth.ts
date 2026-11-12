import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";
import type { MutationCtx } from "./_generated/server";
import { ResendOTPPasswordReset } from "./ResendOTPPasswordReset";

// Between Nov 6 and Nov 12 2026 sign-in was email only, through a provider with
// this id. Those users have no password. When one of them signs up with a
// password, the new password account joins their existing user so the profile
// stays with them.
const EMAIL_ONLY_PROVIDER = "email";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Password({ reset: ResendOTPPasswordReset })],
  callbacks: {
    async createOrUpdateUser(genericCtx, { existingUserId, profile }) {
      if (existingUserId) return existingUserId;
      // The callback is typed for any data model; this app's schema includes authTables.
      const ctx = genericCtx as unknown as MutationCtx;
      const email = typeof profile.email === "string" ? profile.email.trim() : "";
      const lower = email.toLowerCase();
      if (lower) {
        const candidates = await ctx.db
          .query("users")
          .withIndex("email", (q) => q.eq("email", lower))
          .take(10);
        for (const user of candidates) {
          const emailOnly = await ctx.db
            .query("authAccounts")
            .withIndex("userIdAndProvider", (q) =>
              q.eq("userId", user._id).eq("provider", EMAIL_ONLY_PROVIDER),
            )
            .first();
          if (emailOnly) return user._id;
        }
      }
      return await ctx.db.insert("users", { email });
    },
  },
});
