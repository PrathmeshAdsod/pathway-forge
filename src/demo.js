import { randomUUID } from "node:crypto";
import { z } from "zod";
import { id } from "./schema.js";
import { evaluate, matchClause, sourceKey } from "./engine.js";
import { assert } from "./service.js";

export const samples = {
  returns: {
    name: "Returns and refunds",
    build: "Storefront RC 12",
    title: "Returns operating policy",
    rules: [
      [
        "Partial return eligibility",
        "A partial return is eligible within 30 days of delivery.",
      ],
      [
        "Full return eligibility",
        "A full return is eligible within 30 days of delivery.",
      ],
      [
        "Cancellation",
        "An order may be cancelled before its first warehouse scan.",
      ],
    ],
    branches: [
      [
        "Self-service partial return",
        "Customer experience",
        0,
        "Show the eligible items at the boundary.",
      ],
      [
        "Assisted partial refund",
        "Payments",
        0,
        "Apply the same eligibility boundary to an assisted refund.",
      ],
      [
        "Full order return",
        "Order management",
        1,
        "Accept a complete order at the full-return boundary.",
      ],
      [
        "Cancel before dispatch",
        "Warehouse integration",
        2,
        "Block cancellation after the first scan.",
      ],
    ],
    shared: "Exercise the returns boundary through both channels",
  },
  exports: {
    name: "Workspace data export",
    build: "Archive RC 7",
    title: "Tenant export contract",
    rules: [
      ["Download lifetime", "A signed download expires after 48 hours."],
      ["Retention", "Purge temporary archives after seven days."],
      ["Audit record", "Record the actor and tenant for every export."],
    ],
    branches: [
      [
        "Browser download",
        "Workspace UI",
        0,
        "Reject access after the signed link expires.",
      ],
      [
        "API download",
        "Integrations",
        0,
        "Return an expired-link response at the same boundary.",
      ],
      [
        "Archive cleanup",
        "Storage",
        1,
        "Purge the archive at the retention boundary.",
      ],
      [
        "Export audit",
        "Trust engineering",
        2,
        "Preserve actor and tenant in the audit event.",
      ],
    ],
    shared: "Replay one expired link through both download clients",
  },
};
// Each invocation completes one bounded provisioning step. Receipts survive
// interrupted browsers; an uncertain create is reconciled by its unique marker.
export async function seed(port, store, p, ctx) {
  const pid = id.parse(String(ctx.project)),
    slot = z.number().int().min(1).max(4).parse(p.slot);
  await store.reserve();
  await port.project(pid);
  ctx.site = await port.siteOrigin();
  await port.canEdit(pid);
  const scope = "project-" + pid + "-journey-" + slot,
    s = await store.load(scope);
  if (s.seed?.done) return { done: true };
  assert(!s.name, "Choose an empty journey for the example.");
  const spec = samples[z.enum(["returns", "exports"]).parse(p.scenario)];
  if (!s.seed) {
    const type = id.parse(p.type),
      space = id.parse(p.space);
    assert(
      (await port.types(pid)).some((t) => t.id === type && !t.subtask),
      "Select a standard work type.",
    );
    await port.createFields(pid, type, [
      "project",
      "issuetype",
      "summary",
      "labels",
    ]);
    assert(
      (await port.spaces()).some((v) => v.id === space),
      "Select an accessible Confluence space.",
    );
    s.seed = {
      scenario: p.scenario,
      type,
      space,
      token: randomUUID().slice(0, 12),
      issues: [],
      linked: 0,
      owner: ctx.account,
    };
    await store.save(scope, s, randomUUID());
    return { message: "Creating the specification…" };
  }
  const d = s.seed;
  assert(
    d.owner === ctx.account && d.scenario === p.scenario,
    "Resume the in-progress example with its original account and scenario.",
  );
  const pageTitle = spec.title + " · " + d.token,
    html = spec.rules
      .map(([h, v]) => "<h2>" + h + "</h2><p>" + v + "</p>")
      .join("");
  const marker = "pathway-" + d.token + "-" + d.issues.length;
  if (!d.page || d.issues.length < spec.branches.length) {
    const page = !d.page;
    if (d.pending) {
      const found = page
        ? await port.findDemoPage(d.space, pageTitle)
        : await port.findDemoIssue(pid, marker);
      assert(
        found,
        "A previous create is still pending. Wait for Jira or Confluence to index the new record and resume the example.",
      );
      if (page) d.page = found;
      else d.issues.push(found);
      d.pending = false;
    } else {
      d.pending = true;
      await store.save(scope, s, randomUUID());
      try {
        if (page)
          d.page = String((await port.createPage(d.space, pageTitle, html)).id);
        else {
          const i = await port.createIssue(
            {
              project: { id: pid },
              issuetype: { id: d.type },
              summary: spec.branches[d.issues.length][0],
              labels: [marker],
            },
            [],
          );
          d.issues.push(i.id);
        }
      } catch (e) {
        if ([400, 401, 403, 404, 429].includes(e.status)) {
          d.pending = false;
          await store.save(scope, s, randomUUID());
        }
        throw e;
      }
      d.pending = false;
    }
  } else if (d.linked < d.issues.length) {
    await port.linkPage(d.issues[d.linked], d.page, ctx.site);
    d.linked++;
  } else {
    const ref = { kind: "page", id: d.page },
      doc = await port.document(ref);
    const issueKeys = [];
    for (const issue of d.issues) issueKeys.push((await port.issue(issue)).key);
    s.name = spec.name;
    s.build = spec.build;
    s.rows = spec.branches.map(([branch, team, index, expected], n) => {
      const c = matchClause({ heading: spec.rules[index][0] }, doc.clauses);
      assert(
        c && c.text === spec.rules[index][1],
        "The example specification changed before setup finished. Restore the original passages to finish.",
      );
      return {
        id: randomUUID(),
        branch,
        team,
        expected,
        critical: n < 2,
        issue: d.issues[n],
        source: ref,
        baseline: { ...c, version: doc.version },
        origin: "Fictional example · confirmed mapping",
      };
    });
    s.checks = s.rows.map((r) => ({
      id: randomUUID(),
      name: r.expected,
      team: r.team,
      minutes: 12,
      mandatory: false,
      covers: [r.id],
      requires: [],
    }));
    s.checks.push({
      id: randomUUID(),
      name: spec.shared,
      team: "Release QA",
      minutes: 16,
      mandatory: false,
      covers: s.rows.slice(0, 2).map((r) => r.id),
      requires: [],
    });
    const report = evaluate(s, new Map([[sourceKey(ref), doc]]));
    s.evidence = report.rows.map((r, i) => ({
      id: randomUUID(),
      row: r.id,
      stamp: r.stamp,
      build: s.build,
      at: new Date().toISOString(),
      actor: ctx.account,
      result: "pass",
      link: new URL("/browse/" + issueKeys[i], ctx.site).href,
      note: "Fictional baseline observation for the sample journey.",
      check: s.checks[i].id,
      checkName: s.checks[i].name,
      passage: r.current.text,
      version: doc.version,
      kind: "Fictional baseline",
      supersedes: [],
    }));
    d.done = true;
  }
  await store.save(scope, s, randomUUID());
  return {
    done: !!d.done,
    message: d.page
      ? "Preparing linked work and baseline observations…"
      : "Preparing the specification…",
  };
}
