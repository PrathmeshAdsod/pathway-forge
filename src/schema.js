import { z } from "zod";
export const text = z.string().trim().min(1).max(160);
export const id = z.string().regex(/^\d{1,20}$/);
export const issueRef = z
  .string()
  .regex(/^(?:[A-Z][A-Z0-9_]{0,30}-\d{1,12}|\d{1,20})$/);
export const source = z.object({ kind: z.enum(["jira", "page"]), id });
export const key = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
export const url = z
  .url()
  .max(500)
  .refine((v) => v.startsWith("https://"), "Use an HTTPS evidence link.");
export const checkInput = z.object({
  name: text,
  team: text,
  minutes: z.number().int().min(1).max(1440),
  mandatory: z.boolean(),
  covers: z.array(key).min(1).max(20),
  requires: z.array(key).max(12).default([]),
});
export const rowInput = z.object({
  branch: text,
  team: text,
  expected: z.string().trim().min(1).max(400),
  critical: z.boolean(),
  issue: issueRef,
  source,
  heading: text,
  localId: z.string().max(100).default(""),
  fingerprint: z.string().length(64),
});
export const observation = z.object({
  row: key,
  stamp: z.string().length(64),
  result: z.enum(["pass", "fail"]),
  link: url,
  note: z.string().trim().min(1).max(420),
  supersedes: z.array(key).max(20).default([]),
});
export const receipt = z.object({
  build: text,
  check: key,
  results: z.array(observation).min(1).max(20),
});
export const empty = () => ({
  schema: 1,
  revision: 0,
  name: "",
  build: "",
  rows: [],
  checks: [],
  evidence: [],
  work: {},
  operations: [],
});
