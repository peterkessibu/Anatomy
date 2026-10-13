import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { goalValidator, roleValidator } from "./schema";

const profileResult = v.object({
  email: v.string(),
  fullName: v.string(),
  role: roleValidator,
  institution: v.string(),
  yearOrSpecialty: v.union(v.string(), v.null()),
  goal: goalValidator,
  createdAt: v.number(),
  updatedAt: v.number(),
});

const accountResult = v.object({
  email: v.string(),
  profile: v.union(profileResult, v.null()),
});

function requireText(value: string, label: string, max: number): string {
  const trimmed = value.trim();
  if (!trimmed) throw new Error(`Enter ${label}.`);
  if (trimmed.length > max) throw new Error(`${label} must be ${max} characters or fewer.`);
  return trimmed;
}

export const getMyProfile = query({
  args: {},
  returns: v.union(accountResult, v.null()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get(userId);
    const row = await ctx.db
      .query("profiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    return {
      email: user?.email ?? "",
      profile: row
        ? {
            email: user?.email ?? "",
            fullName: row.fullName,
            role: row.role,
            institution: row.institution,
            yearOrSpecialty: row.yearOrSpecialty ?? null,
            goal: row.goal,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
          }
        : null,
    };
  },
});

export const upsertProfile = mutation({
  args: {
    fullName: v.string(),
    role: roleValidator,
    institution: v.string(),
    yearOrSpecialty: v.optional(v.string()),
    goal: goalValidator,
  },
  returns: profileResult,
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Sign in required.");
    const user = await ctx.db.get(userId);
    const email = user?.email ?? "";
    if (!email) throw new Error("This account has no email.");

    const fullName = requireText(args.fullName, "your name", 80);
    const institution = requireText(args.institution, "an institution", 120);
    const year = args.yearOrSpecialty?.trim() ?? "";
    if (year.length > 80) throw new Error("Year or specialty must be 80 characters or fewer.");

    const existing = await ctx.db
      .query("profiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    const now = Date.now();
    const createdAt = existing?.createdAt ?? now;
    const document = {
      userId,
      fullName,
      role: args.role,
      institution,
      goal: args.goal,
      createdAt,
      updatedAt: now,
      ...(year ? { yearOrSpecialty: year } : {}),
    };
    if (existing) await ctx.db.replace(existing._id, document);
    else await ctx.db.insert("profiles", document);

    return {
      email,
      fullName,
      role: args.role,
      institution,
      yearOrSpecialty: year || null,
      goal: args.goal,
      createdAt,
      updatedAt: now,
    };
  },
});
