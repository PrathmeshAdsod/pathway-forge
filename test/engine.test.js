import test from "node:test";
import assert from "node:assert/strict";
import {
  clauses,
  matchClause,
  revision,
  evaluate,
  plan,
  normalize,
} from "../src/engine.js";
const doc = (...nodes) => ({ type: "doc", content: nodes });
const text = (v, marks = []) => ({ type: "text", text: v, marks });
const p = (v, marks) => ({ type: "paragraph", content: [text(v, marks)] });
const h = (v, k) => ({
  type: "heading",
  attrs: { level: 2, localId: k },
  content: [text(v)],
});
const original = clauses(
  doc(
    h("Boundary", "one"),
    p("Allow up to 12 GB."),
    h("Retention", "two"),
    p("Keep for 4 days."),
  ),
);
const rows = original.map((baseline, i) => ({
  id: "r" + i,
  branch: "Branch " + i,
  issue: String(i + 1),
  team: "Team",
  expected: "Check " + i,
  source: { kind: "page", id: "12" },
  baseline,
}));
const checks = rows.map((r, i) => ({
  id: "a" + i,
  name: "Check " + i,
  minutes: 8,
  covers: [r.id],
  requires: [],
}));
const base = {
  rows,
  build: "rc1",
  checks,
  evidence: rows.map((r, i) => ({
    id: "old" + i,
    row: r.id,
    result: "pass",
    stamp: revision(r, r.baseline),
    build: "rc1",
    check: checks[i].id,
  })),
};
function run(j = base, c = original) {
  return evaluate(j, new Map([["page/12", { version: 2, clauses: c }]]));
}
test("formatting and whitespace preserve a revision while case and thresholds remain meaningful", () => {
  assert.equal(normalize("A\n  B"), "A B");
  const v = clauses(
    doc(h("Boundary", "one"), p("Allow   up to 12 GB.", [{ type: "strong" }])),
  );
  assert.equal(revision(rows[0], v[0]), revision(rows[0], original[0]));
  assert.notEqual(
    revision(rows[0], { ...v[0], text: "Allow up to 12 Gb." }),
    revision(rows[0], original[0]),
  );
});
test("unrelated heading, order and document version preserve verified evidence", () => {
  const v = clauses(
    doc(
      h("Foreword"),
      p("Revision B"),
      h("Retention", "two"),
      p("Keep for 4 days."),
      h("Boundary", "one"),
      p("Allow up to 12 GB."),
    ),
  );
  assert.equal(run(base, v).verified, 2);
});
test("changing one source section selectively invalidates only its obligations", () => {
  const r = run(base, [
    { ...original[0], text: "Allow up to 5 GB." },
    original[1],
  ]);
  assert.deepEqual(
    r.rows.map((x) => x.status),
    ["Stale", "Verified"],
  );
  assert.equal(r.plan.minutes, 8);
});
test("deleted section and ambiguous duplicate without stable id require review", () => {
  assert.equal(run(base, original.slice(1)).rows[0].status, "Unknown");
  const c = { ...original[0], localId: "" };
  assert.equal(matchClause(c, [c, c]), null);
  assert.equal(matchClause(original[0], [original[0], original[0]]), null);
});
test("unreadable tables, oversized text, and missing documents cannot verify", () => {
  for (const body of [
    doc(h("X"), { type: "table" }),
    doc(h("X"), p("w".repeat(2550))),
  ])
    assert.equal(clauses(body)[0].supported, false);
  assert.equal(evaluate(base, new Map()).rows[0].status, "Unknown");
});
test("replacing an anchored heading with a lookalike requires explicit review", () => {
  const replacement = { ...original[0], localId: "replacement" };
  assert.equal(run(base, [replacement, original[1]]).rows[0].status, "Unknown");
  assert.equal(
    matchClause({ heading: replacement.heading }, [replacement]),
    replacement,
  );
});
test("both planners require every actively failing check until explicitly superseded", () => {
  for (const extra of [0, 15]) {
    const failures = ["external", "manual"].map((id, i) => ({
      ...checks[0],
      id,
      minutes: 20 + i,
      requires: ["setup"],
    }));
    const duplicates = Array.from({ length: extra }, (_, i) => ({
      ...checks[0],
      id: "cheap" + i,
      minutes: 1,
    }));
    const all = [
      ...checks,
      { id: "setup", covers: [], minutes: 2 },
      ...failures,
      ...duplicates,
    ];
    const observations = failures.map((c) => ({
      ...base.evidence[0],
      id: "fail-" + c.id,
      check: c.id,
      result: "fail",
    }));
    const active = run({
      ...base,
      checks: all,
      evidence: [...base.evidence, ...observations],
    });
    assert.equal(active.rows[0].status, "Conflicting");
    assert.equal(active.plan.minutes, 43);
    assert.deepEqual(
      active.plan.activities.map((c) => c.id),
      ["setup", "external", "manual"],
    );
    const corrected = observations.map((e) => ({
      ...e,
      id: "rerun-" + e.id,
      result: "pass",
      supersedes: [e.id],
    }));
    const resolved = run({
      ...base,
      checks: all,
      evidence: [...base.evidence, ...observations, ...corrected],
    });
    assert.equal(resolved.verified, 2);
    assert.equal(resolved.plan.minutes, 0);
    assert.equal(
      run({
        ...base,
        checks: all,
        evidence: [...base.evidence, { ...observations[0], build: "old" }],
      }).plan.minutes,
      0,
    );
  }
});
test("individual effort compares equivalent coverage and counts shared setup once", () => {
  const rows = ["a", "b"].map((id) => ({ id, status: "Missing" }));
  const setup = { id: "setup", covers: [], minutes: 3 };
  const singles = rows.map((r) => ({
    id: r.id,
    covers: [r.id],
    minutes: 12,
    requires: ["setup"],
  }));
  const shared = { id: "shared", covers: ["a", "b"], minutes: 16 };
  const r = plan(rows, [shared, setup, ...singles]);
  assert.equal(r.minutes, 16);
  assert.equal(r.individualMinutes, 27);
  assert.equal(plan(rows, [shared, setup, singles[0]]).individualMinutes, null);
  assert.equal(
    plan(rows, [{ ...shared, mandatory: true }, setup, ...singles])
      .individualMinutes,
    null,
  );
  assert.equal(
    plan(rows, [
      shared,
      setup,
      singles[0],
      { ...singles[1], requires: ["shared"] },
    ]).individualMinutes,
    null,
  );
});
test("a completed check on a previous build is stale", () =>
  assert.equal(run({ ...base, build: "rc2" }).verified, 0));
test("moving a stable section under a different policy changes its scope", () => {
  const section = (parent) =>
    clauses(
      doc(
        { ...h(parent, "group"), attrs: { level: 1 } },
        h("Boundary", "one"),
        p("Allow up to 12 GB."),
      ),
    )[0];
  assert.notEqual(
    revision(rows[0], section("Retail")),
    revision(rows[0], section("Wholesale")),
  );
  assert.deepEqual(section("Wholesale").parents, ["Wholesale"]);
});
test("revised ownership or obligation invalidates old evidence", () => {
  assert.equal(
    run({ ...base, rows: [{ ...rows[0], team: "Another team" }] }).rows[0]
      .status,
    "Stale",
  );
});
test("missing, failed, conflicting, explicitly superseded and passing results", () => {
  const one = base.evidence[0],
    fail = { ...one, id: "failure", result: "fail" },
    pass = { ...one, id: "rerun", supersedes: ["failure"] };
  for (const [e, want] of [
    [[], "Missing"],
    [[fail], "Failed"],
    [[one, fail], "Conflicting"],
    [[one, fail, pass], "Verified"],
    [[one, { ...fail, stamp: "older" }], "Verified"],
  ])
    assert.equal(run({ ...base, evidence: e }).rows[0].status, want);
});
test("mandatory checks cannot be bypassed by another passing activity", () => {
  const more = { ...checks[0], id: "audit", mandatory: true, minutes: 70 };
  const r = run({ ...base, checks: [...checks, more] });
  assert.equal(r.rows[0].status, "Missing");
  assert.deepEqual(
    r.plan.activities.map((c) => c.id),
    ["audit"],
  );
  assert.equal(r.plan.minutes, 70);
});
test("shared coverage, prerequisites and uncovered unknowns have explicit cost", () => {
  const obligations = ["a", "b", "c"].map((id) => ({ id, status: "Missing" }));
  const c = [
    { id: "setup", minutes: 2, covers: [] },
    { id: "cross", minutes: 8, covers: ["a", "b"], requires: ["setup"] },
    { id: "a", minutes: 8, covers: ["a"] },
    { id: "b", minutes: 7, covers: ["b"] },
  ];
  const r = plan(obligations, c);
  assert.equal(r.minutes, 10);
  assert.deepEqual(
    r.activities.map((a) => a.id),
    ["setup", "cross"],
  );
  assert.deepEqual(r.gaps, ["c"]);
  assert.deepEqual(r, plan(obligations, [...c].reverse()));
});
test("a dependency cycle is rejected and large plans declare the heuristic", () => {
  assert.throws(
    () => plan([], [{ id: "one", covers: [], requires: ["one"] }]),
    /circular/,
  );
  const r = plan(
    [{ id: "a", status: "Stale" }],
    Array.from({ length: 16 }, (_, i) => ({
      id: "x" + i,
      covers: ["a"],
      minutes: i + 1,
    })),
  );
  assert.equal(r.method, "Weighted greedy estimate");
  assert.equal(r.minutes, 1);
});
