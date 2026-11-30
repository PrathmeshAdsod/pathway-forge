import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { plan, evaluate, revision } from "../src/engine.js";
let seed = 92741;
const rand = (n) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % n;
const times = [];
let count = 0,
  impacted = 0,
  preserved = 0,
  unknown = 0;
for (let trial = 0; trial < 180; trial++) {
  const rows = Array.from({ length: 2 + rand(5) }, (_, i) => ({
    id: "r" + i,
    status: "Stale",
    critical: !!rand(2),
  }));
  const checks = Array.from({ length: 3 + rand(6) }, (_, i) => ({
    id: "c" + i,
    minutes: 1 + rand(29),
    mandatory: rand(9) === 0,
    requires: i && rand(5) === 0 ? ["c" + rand(i)] : [],
    covers: rows.filter(() => rand(7) < 3).map((r) => r.id),
  }));
  const target = new Set(checks.flatMap((c) => c.covers));
  let best = Infinity;
  for (let mask = 0; mask < 2 ** checks.length; mask++) {
    const selected = checks.filter((_, i) => mask & (1 << i)),
      names = new Set(selected.map((c) => c.id));
    if (checks.some((c) => c.mandatory && c.covers.length && !names.has(c.id)))
      continue;
    if (selected.some((c) => c.requires.some((id) => !names.has(id)))) continue;
    const covered = new Set(selected.flatMap((c) => c.covers));
    if (covered.size === target.size)
      best = Math.min(
        best,
        selected.reduce((v, c) => v + c.minutes, 0),
      );
  }
  const start = performance.now(),
    result = plan(rows, checks);
  times.push(performance.now() - start);
  assert.equal(result.minutes, best, "Reference disagreement at case " + trial);
  assert.equal(result.gaps.length, rows.length - target.size);
  count++;
  const baseline = rows.map((r, i) => ({
    ...r,
    branch: "Flow " + i,
    expected: "Eligible",
    team: "T" + i,
    issue: String(i + 1),
    source: { kind: "page", id: "1" },
    baseline: {
      heading: "Clause " + i,
      text: "Accept " + (i + 2) + " units.",
      supported: true,
    },
  }));
  const journey = {
    rows: baseline,
    checks: [],
    build: "release",
    evidence: baseline.map((r) => ({
      row: r.id,
      build: "release",
      stamp: revision(r, r.baseline),
      result: "pass",
    })),
  };
  const expected = [],
    clauses = [];
  for (const r of baseline) {
    const mode = rand(6);
    if (mode === 0) {
      expected.push("Unknown");
      unknown++;
    } else if (mode <= 2) {
      clauses.push({ ...r.baseline, text: "Require review." });
      expected.push("Stale");
      impacted++;
    } else {
      clauses.push(r.baseline);
      expected.push("Verified");
      preserved++;
    }
  }
  assert.deepEqual(
    evaluate(journey, new Map([["page/1", { clauses }]])).rows.map(
      (r) => r.status,
    ),
    expected,
  );
}
times.sort((a, b) => a - b);
console.log(
  JSON.stringify(
    {
      seed: 92741,
      referenceMatches: count,
      changed: impacted,
      preserved,
      unavailable: unknown,
      plannerMedianMs: +times[Math.floor(times.length / 2)].toFixed(3),
      plannerP95Ms: +times[Math.floor(times.length * 0.95)].toFixed(3),
    },
    null,
    2,
  ),
);
