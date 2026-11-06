import { ConvexCredentials } from "@convex-dev/auth/providers/ConvexCredentials";
import { convexAuth, createAccount, retrieveAccount } from "@convex-dev/auth/server";
import type { GenericActionCtx, GenericDataModel } from "convex/server";

const PROVIDER = "email";
// Accounts made before email-only sign-in used the Password provider.
const LEGACY_PROVIDER = "password";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function findUser(ctx: GenericActionCtx<GenericDataModel>, provider: string, id: string) {
  try {
    const { user } = await retrieveAccount(ctx, { provider, account: { id } });
    return user;
  } catch {
    // retrieveAccount throws "InvalidAccountId" when no account matches.
    return null;
  }
}

// Email-only sign-in: the email is the whole credential. There is no password
// and no verification step, so anyone who knows an address can open that account.
export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    ConvexCredentials({
      id: PROVIDER,
      authorize: async (credentials, ctx) => {
        const raw = typeof credentials.email === "string" ? credentials.email.trim() : "";
        const email = raw.toLowerCase();
        if (!EMAIL_PATTERN.test(email) || email.length > 254) {
          throw new Error("Invalid email");
        }
        const existing =
          (await findUser(ctx, PROVIDER, email)) ??
          (await findUser(ctx, LEGACY_PROVIDER, raw)) ??
          (raw !== email ? await findUser(ctx, LEGACY_PROVIDER, email) : null);
        if (existing) return { userId: existing._id };
        const { user } = await createAccount(ctx, {
          provider: PROVIDER,
          account: { id: email },
          profile: { email },
        });
        return { userId: user._id };
      },
    }),
  ],
});
