# Connect your Convex account

Anatomy Lab already has a `convex/` folder, Convex Auth with email and password, and a `profiles` table. This guide connects that code to **your** Convex account on your machine and on Vercel.

Use the existing `convex/` folder. Skip `npm create convex`; that command replaces the project.

Password sign-in is the default. It does not send email. Resend is optional and is covered at the end.

## Prerequisites

- Node.js 20 or newer, and npm. Check with `node -v`.
- A Convex account. Create one at [dashboard.convex.dev](https://dashboard.convex.dev) if you need one. The CLI login uses this account.
- This repo cloned, then dependencies installed:

```bash
npm install
cp .env.example .env.local
```

`cp` only creates `.env.local` if you do not already have one. `npx convex dev` will fill in the Convex URL.

## 1. Log in and start the dev deployment

In one terminal, from the repo root:

```bash
npx convex dev
```

`npm run convex:dev` is the same command. Leave this process running. It pushes `convex/` and regenerates `convex/_generated/` when those files change.

The first time, the CLI asks you to log in and to create or pick a project. Log in with your own Convex account. Choose a new project for Anatomy Lab, or an existing dev deployment you already use for it.

When configuration finishes, the CLI writes `.env.local` (gitignored). The line the browser needs is:

```bash
VITE_CONVEX_URL=https://<your-deployment>.convex.cloud
```

It also writes:

- `CONVEX_DEPLOYMENT` — which deployment later CLI commands talk to
- `VITE_CONVEX_SITE_URL` — the HTTP actions URL for that deployment

`VITE_CONVEX_URL` is the deployment address, not a secret. It still belongs in `.env.local`, not in git. Vite reads it when `npm run dev` starts and bakes it into the client.

## 2. Set the auth keys

Open a second terminal, still in the repo root. The `npx convex dev` process can keep running.

```bash
npx @convex-dev/auth --web-server-url http://localhost:4317
```

This app is pinned to port **4317**. The wizard’s Vite default is port 5173. Pass `--web-server-url` so `SITE_URL` is `http://localhost:4317`.

The wizard stores these on the **dev deployment** (the one in `.env.local`), not in git:

| Variable | Role |
| --- | --- |
| `JWT_PRIVATE_KEY` | Signs auth tokens |
| `JWKS` | Public keys Convex uses to check those tokens |
| `SITE_URL` | `http://localhost:4317` for local development |

The repo already contains `convex/auth.ts`, `convex/auth.config.ts`, `convex/http.ts`, and `convex/schema.ts`. If the wizard says those files are already set up, continue. Leave the `Password` provider in `convex/auth.ts` as it is.

## 3. Run the app next to Convex

Keep `npx convex dev` running. In the second terminal:

```bash
npm run dev
```

Open [http://localhost:4317](http://localhost:4317).

If `.env.local` did not exist when you first started Vite, stop `npm run dev` and start it again so it picks up `VITE_CONVEX_URL`.

## 4. Gemini (server only)

Explain, Socratic grading, and voice read `GEMINI_API_KEY` on the server. Add it to `.env.local`:

```bash
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-2.5-flash
```

`GEMINI_MODEL` is optional. Leave the key **without** a `VITE_` prefix. A `VITE_` prefix would ship the key to the browser. Restart `npm run dev` after you add or change it.

On Vercel, add the same `GEMINI_API_KEY` as a project environment variable. It stays server-side there as well.

## 5. Deploy on Vercel

Dev environment variables are not copied to production. Production needs its own URL, its own auth keys, and a deploy key.

### Build command and deploy key

In the Vercel project settings, set the build command to:

```bash
npx convex deploy --cmd 'npm run build'
```

That deploys `convex/` to your **production** Convex deployment, then runs the Vite build. During the build it injects the production `VITE_CONVEX_URL`. You do not put that URL in the Vercel dashboard yourself.

In the Convex dashboard, open the project, then the production deployment, and copy the **production deploy key**. In Vercel, add:

```bash
CONVEX_DEPLOY_KEY=<production deploy key>
```

Also add `GEMINI_API_KEY` there, still without a `VITE_` prefix.

In the Vercel project, open the Analytics tab and enable Web Analytics. The app renders `<Analytics />` once at the root. `vercel.json` only sets MediaPipe cache headers and does not rewrite `/_vercel/insights`, which is where the production script is served.

### Production site URL and auth keys

After the Vercel project has a URL (for example `https://anatomy-lab.vercel.app`), point the production Convex deployment at it and give that deployment its own auth keys:

```bash
npx @convex-dev/auth --prod --web-server-url https://<your-vercel-host>
```

`--prod` selects the production deployment. `--web-server-url` sets `SITE_URL` to that HTTPS origin, including `https://`. Use the real host, with no trailing path.

That command sets `JWT_PRIVATE_KEY`, `JWKS`, and `SITE_URL` on production. They are separate from the local dev values. Redeploy on Vercel after the keys exist so the new deployment is what the site calls.

## 6. Check that it works

Locally, with both terminals running:

1. Open [http://localhost:4317](http://localhost:4317). The welcome card asks for an email and a password, and the lead says the profile is saved with the account.
2. Choose **Continue** and create an account. The password must be at least 8 characters.
3. Fill in name, role, institution, and goal, then **Enter the lab**. The header shows **Hi, {first name}**.
4. Open that chip, choose **Sign out**, then sign in again with the same email and password. The lab opens without asking for the details again.
5. Choose **Edit profile**, change the institution, save, and reload. The new institution is still there.
6. In the Convex dashboard, the dev deployment has a row in `users` and a matching row in `profiles`.

On Vercel, repeat the sign-in on the production URL after the production auth keys and a deploy have finished. A local account is not in the production database. Create the account again there, or sign up on the deployed site.

## What never to commit

`.env.local` is gitignored. Keep these out of git, out of screenshots, and out of chat logs:

- `CONVEX_DEPLOY_KEY`
- `JWT_PRIVATE_KEY`
- `JWKS`
- `AUTH_RESEND_KEY`
- `GEMINI_API_KEY`
- `.auth-keys.json`, if a key generator writes one

`SITE_URL` is a URL, not a key, and it lives on the Convex deployment. `VITE_CONVEX_URL` is safe to expose to the browser and is still stored only in `.env.local` locally. Vercel receives it from `npx convex deploy` at build time.

## Optional: email codes with Resend

Skip this unless you want a one-time code emailed on sign-up. Password sign-in already works without it.

1. Create a Resend API key and a verified sender domain.
2. Install the mail dependencies: `npm install resend @oslojs/crypto`.
3. Store the key on the deployment you are using:

```bash
npx convex env set AUTH_RESEND_KEY <key>
```

Add `--prod` when you set it on production.

4. Add a Resend OTP provider and pass it to Password as `verify`. In `convex/auth.ts`:

```ts
import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";
import { ResendOTP } from "./ResendOTP";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Password({ verify: ResendOTP })],
});
```

`ResendOTP` is an `@auth/core/providers/resend` provider whose `apiKey` is `process.env.AUTH_RESEND_KEY`. Password reset uses `Password({ reset: ResendOTPPasswordReset })` the same way. A code-only sign-in, with no password, is the `Email` provider and `signIn("resend-otp", formData)`.

Follow [Passwords](https://labs.convex.dev/auth/config/passwords) for the `verify` provider, and [OTPs](https://labs.convex.dev/auth/config/otps) for a code-only flow. Until that change is in `convex/auth.ts`, the app keeps using password only.

## Troubleshooting

**The welcome step has no password field, or it says the details stay in this browser.**  
`VITE_CONVEX_URL` was missing when Vite started. Confirm `.env.local` contains it, then restart `npm run dev`.

**Sign-in returns to the welcome step, or the lab never opens.**  
The dev deployment is missing `JWT_PRIVATE_KEY`, `JWKS`, or `SITE_URL`. Run `npx @convex-dev/auth --web-server-url http://localhost:4317` again. `SITE_URL` must be `http://localhost:4317` for local work. `convex/auth.config.ts` must stay in the repo. Without it, Convex treats every request as signed out.

**“Use at least 8 characters.”**  
That is the default Password rule. Pick a longer password.

**“An account with that email already exists.”**  
Use **Already have an account? Sign in** with the same email.

**Port 4317 is already in use.**  
`npm run dev` uses `--strictPort`. Stop the other process on 4317, then start it again.

**The Vercel build fails before `npm run build`.**  
`CONVEX_DEPLOY_KEY` is missing or is a preview key. Use the production deploy key from the Convex dashboard, and keep the build command as `npx convex deploy --cmd 'npm run build'`.

**Production sign-in fails after a good local sign-in.**  
Production has its own data and its own keys. Run `npx @convex-dev/auth --prod --web-server-url https://<your-vercel-host>`, then redeploy. `SITE_URL` on production must be the HTTPS Vercel origin.

**Explain or voice says `GEMINI_API_KEY` is not set.**  
Add the key to `.env.local` (local) or the Vercel environment (deployed). No `VITE_` prefix. Restart `npm run dev` after a local change.
