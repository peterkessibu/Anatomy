import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const roleValidator = v.union(
  v.literal("medical student"),
  v.literal("doctor"),
  v.literal("lecturer"),
  v.literal("nurse"),
  v.literal("other"),
);

export const goalValidator = v.union(
  v.literal("study"),
  v.literal("teaching"),
  v.literal("exam prep"),
);

export default defineSchema({
  ...authTables,
  profiles: defineTable({
    userId: v.id("users"),
    fullName: v.string(),
    role: roleValidator,
    institution: v.string(),
    yearOrSpecialty: v.optional(v.string()),
    goal: goalValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_userId", ["userId"]),
});
