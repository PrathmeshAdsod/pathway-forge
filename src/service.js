import { randomUUID } from "node:crypto";
import { z } from "zod";
import { evaluate, hash, matchClause, plan, sourceKey } from "./engine.js";
import * as S from "./schema.js";

export function assert(ok, message) {
  if (!ok) throw Error(message);
}
async function mapBounded(values, work) {
  const queue = [...values];
  await Promise.all(
    Array.from({ length: Math.min(3, queue.length) }, async () => {
      while (queue.length) await work(queue.shift());
    }),
  );
}
const restricted = (e) => [401, 403, 404, 410].includes(e.status);
export function graphEnabled(cloud, env = process.env) {
  return !!cloud && (env.PATHWAY_GRAPH_SITES || "").split(",").includes(cloud);
}
export function service(port, storage) {
  async function inspect(s, site) {
    const issues = new Map(),
      docs = new Map(),
      work = {};
    const pending = new Map();
    const getIssue = async (ref) => {
      if (!pending.has(ref)) pending.set(ref, port.issue(ref));
      const issue = await pending.get(ref);
      issues.set(ref, issue);
      return issue;
    };
    // All excerpts, shared checks and history are part of the same audience.
    // Revalidate every referenced source before returning any derived data.
    await mapBounded(new Set(s.rows.map((r) => r.issue)), getIssue);
    const sources = new Map(s.rows.map((r) => [sourceKey(r.source), r.source]));
    await mapBounded(sources, async ([k, ref]) =>
      docs.set(k, await port.document(ref, getIssue)),
    );
    for (const [token, w] of Object.entries(s.work)) {
      if (!w.issue) {
        work[token] = { pending: true, parentKey: issues.get(w.parent)?.key };
        continue;
      }
      try {
        const i = await getIssue(w.issue);
        work[token] = { key: i.key, id: i.id };
      } catch (e) {
        if (!restricted(e)) throw e;
        work[token] = { restricted: true };
      }
    }
    const report = evaluate(s, docs);
    for (const row of report.rows) {
      row.issueKey = issues.get(row.issue).key;
      const document = docs.get(sourceKey(row.source));
      row.sourceTitle = document.title;
      row.sourceUrl =
        site +
        (row.source.kind === "page"
          ? "/wiki/pages/viewpage.action?pageId=" + row.source.id
          : "/browse/" + document.issueKey);
      const superseded = new Set(
        row.history.flatMap((e) => e.supersedes || []),
      );
      row.history = row.history.map((e) => ({
        ...e,
        ...(e.kind === "Fictional baseline"
          ? { link: site + "/browse/" + row.issueKey }
          : {}),
        applicability: superseded.has(e.id)
          ? "Superseded"
          : !row.stamp
            ? "Source unavailable"
            : e.stamp === row.stamp && e.build === s.build
              ? "Current scope"
              : "Earlier scope",
      }));
    }
    for (const a of report.plan.activities)
      a.token = hash(
        s.build,
        a.id,
        ...a.covers.map((id) => report.rows.find((r) => r.id === id)?.stamp),
      );
    return { ...report, work, checkedAt: new Date().toISOString() };
  }
  async function read(scope, site) {
    const s = await storage.load(scope);
    try {
      return { s, view: await inspect(s, site) };
    } catch (e) {
      if (restricted(e)) return { blocked: true };
      throw e;
    }
  }
  async function dispatch(action, p, ctx) {
    const pid = S.id.parse(String(ctx.project)),
      slot = z
        .number()
        .int()
        .min(1)
        .max(4)
        .parse(p.slot ?? 1);
    const scope = "project-" + pid + "-journey-" + slot;
    const discoveryKey = "discovery-" + hash(pid, ctx.account);
    await storage.reserve();
    const project = await port.project(pid);
    ctx.site = await port.siteOrigin();
    const graphSetting = async () =>
      graphEnabled(ctx.cloud) ||
      !!(await storage.readEntry?.("graph-settings"))?.data?.enabled;
    if (action === "graphSettings") {
      await port.canAdmin(pid);
      const enabled = z.boolean().parse(p.enabled);
      const current = await storage.readEntry("graph-settings");
      await storage.put("graph-settings", current?.revision || 0, { enabled });
      return { enabled };
    }
    if (action === "discover") {
      const graph = p.graph && (await graphSetting());
      if (graph) await storage.reserve("graph", 32);
      const results = await port.discover(
        pid,
        ctx.cloud,
        graph ? "graph" : "rest",
        z.string().max(2000).optional().parse(p.cursor),
      );
      if (results.origin === "Teamwork Graph")
        await storage.rememberDiscovery(
          discoveryKey,
          results.items.map((i) => i.id),
        );
      return results;
    }
    if (action === "connections")
      return port.connections(S.issueRef.parse(p.issue), ctx.site);
    if (action === "passages") return port.document(S.source.parse(p.source));
    if (action === "options")
      return { types: await port.types(pid), spaces: await port.spaces() };
    if (action === "types") return port.types(pid);
    const pack = await read(scope, ctx.site);
    if (pack.blocked) {
      if (action === "view") return { blocked: true, project: project.name };
      throw Error("Journey sources are unavailable to this account.");
    }
    const { s, view } = pack;
    if (action === "view")
      return {
        name: s.name,
        build: s.build,
        revision: s.revision,
        checks: s.checks,
        project: project.name,
        site: ctx.site,
        example: !!s.seed?.done,
        pendingExample:
          s.seed && !s.seed.done
            ? {
                scenario: s.seed.owner === ctx.account ? s.seed.scenario : null,
              }
            : null,
        graph: await graphSetting(),
        ...view,
      };
    await port.canEdit(pid);
    const op = S.key.parse(p.op);
    if (s.operations.includes(op)) return { saved: true };
    assert(
      s.revision === p.revision,
      "Another change was saved. Refresh and review the current revision.",
    );
    if (action === "settings") {
      assert(
        !s.seed || s.seed.done,
        "An example is being created. Resume it or choose another slot.",
      );
      s.name = S.text.parse(p.name);
      s.build = S.text.parse(p.build);
    } else {
      assert(s.name, "Name this journey and set a build first.");
      if (action === "repairExample") {
        assert(s.seed?.done, "A configured sample is required.");
        for (const issue of s.seed.issues)
          await port.linkPage(issue, s.seed.page, ctx.site);
        for (const e of s.evidence.filter(
          (e) => e.kind === "Fictional baseline",
        )) {
          const row = view.rows.find((r) => r.id === e.row);
          e.link = new URL("/browse/" + row.issueKey, ctx.site).href;
        }
      } else if (action === "editExample") {
        const row = view.rows.find((r) => r.id === p.row);
        assert(
          s.seed?.done &&
            row?.source.id === s.seed.page &&
            row.stamp === p.stamp &&
            row.current,
          "Refresh and select a current example passage.",
        );
        const after = z.string().trim().min(1).max(1000).parse(p.after);
        assert(
          after !== row.current.text,
          "Change the passage before publishing.",
        );
        await port.editDemoClause(
          s.seed.page,
          row.current.heading,
          row.current.text,
          after,
          row.version,
        );
      } else if (action === "row" || action === "reviseRow") {
        const input = S.rowInput.parse(p.row),
          i = await port.issue(input.issue),
          doc = await port.document(input.source);
        assert(
          i.fields.project.id === pid,
          "Choose a work item in this Jira project.",
        );
        const clause = matchClause(input, doc.clauses);
        assert(
          clause && clause.fingerprint === input.fingerprint,
          "The passage changed or is ambiguous. Select a unique current heading.",
        );
        const previous =
          action === "reviseRow"
            ? s.rows.find((r) => r.id === S.key.parse(p.id))
            : null;
        if (action === "reviseRow") {
          assert(
            previous &&
              previous.issue === i.id &&
              sourceKey(previous.source) === sourceKey(input.source),
            "Keep the same Jira item and source when revising an existing obligation.",
          );
        } else assert(s.rows.length < 20, "A journey supports 20 obligations.");
        const { localId, heading, fingerprint, ...values } = input;
        const provenance =
          p.origin === "graph"
            ? await storage.recalledDiscovery(discoveryKey)
            : null;
        const origin = provenance?.ids.includes(i.id)
          ? "Teamwork Graph project membership · user-confirmed clause"
          : "User-confirmed work and passage";
        const updated = {
          ...values,
          issue: i.id,
          id: previous?.id || randomUUID(),
          baseline: { ...clause, version: doc.version },
          origin: previous?.origin || origin,
        };
        if (previous) {
          const changed =
            previous.branch !== updated.branch ||
            previous.team !== updated.team ||
            previous.expected !== updated.expected ||
            previous.baseline.localId !== clause.localId ||
            previous.baseline.heading !== clause.heading;
          updated.scopeRevision =
            (previous.scopeRevision || 0) + (changed ? 1 : 0);
          updated.revisions = [
            ...(previous.revisions || []),
            {
              at: new Date().toISOString(),
              actor: ctx.account,
              branch: previous.branch,
              team: previous.team,
              expected: previous.expected,
              baseline: previous.baseline,
            },
          ];
          s.rows[s.rows.indexOf(previous)] = updated;
        } else s.rows.push(updated);
      } else if (action === "removeRow") {
        const rid = S.key.parse(p.row);
        assert(
          !s.evidence.some((e) => e.row === rid),
          "This obligation has evidence. Preserve its audit history and use another journey for a replacement.",
        );
        assert(
          !s.checks.some((c) => c.covers.includes(rid)),
          "Remove its unused checks first.",
        );
        s.rows = s.rows.filter((r) => r.id !== rid);
      } else if (action === "removeCheck") {
        const cid = S.key.parse(p.check);
        assert(
          !s.evidence.some((e) => e.check === cid) &&
            !s.checks.some((c) => c.requires.includes(cid)) &&
            !Object.keys(s.work).length,
          "A used check must remain available for audit.",
        );
        s.checks = s.checks.filter((c) => c.id !== cid);
      } else if (action === "check") {
        const c = S.checkInput.parse(p.check);
        assert(
          s.checks.length < 24 &&
            c.covers.every((id) => s.rows.some((r) => r.id === id)) &&
            c.requires.every((id) => s.checks.some((a) => a.id === id)),
          "Check references must belong to this journey. Limit 24 checks.",
        );
        s.checks.push({ ...c, id: randomUUID() });
        plan(view.rows, s.checks);
      } else if (action === "evidence" || action === "import") {
        const batch = S.receipt.parse(p.receipt),
          check = s.checks.find((c) => c.id === batch.check);
        assert(
          check && batch.build === s.build,
          "The check or build changed. Review the new scope.",
        );
        assert(
          new Set(batch.results.map((r) => r.row)).size ===
            batch.results.length,
          "List each obligation once per run.",
        );
        const receiptId = hash(batch);
        if (
          action === "import" &&
          s.evidence.some((e) => e.receiptId === receiptId)
        )
          return { saved: true };
        const now = new Date().toISOString();
        for (const observation of batch.results) {
          const row = view.rows.find((r) => r.id === observation.row);
          assert(
            row?.stamp &&
              row.stamp === observation.stamp &&
              check.covers.includes(row.id),
            "The requirement changed or this check does not cover that obligation.",
          );
          assert(
            observation.supersedes.every((id) =>
              row.history.some(
                (e) =>
                  e.id === id &&
                  e.build === s.build &&
                  e.stamp === row.stamp &&
                  e.check === check.id,
              ),
            ),
            "Only observations for this check, build and revision may be superseded.",
          );
          s.evidence.push({
            ...observation,
            id: randomUUID(),
            at: now,
            actor: ctx.account,
            build: s.build,
            check: check.id,
            checkName: check.name,
            version: row.version,
            passage: row.current.text,
            kind:
              action === "import"
                ? "Imported run (user supplied)"
                : "Human observation",
            ...(action === "import" ? { receiptId } : {}),
          });
        }
      } else if (action === "task") {
        const a = view.plan.activities.find((a) => a.token === p.token);
        const token = z
          .string()
          .regex(/^[a-f0-9]{64}$/)
          .parse(p.token);
        const existing = s.work[token];
        if (existing?.issue) return { saved: true };
        if (existing) {
          if (!p.reconcile)
            throw Error(
              "Creation was reserved. Reconcile the Jira key shown in the parent work item before retrying.",
            );
          const i = await port.issue(S.issueRef.parse(p.reconcile));
          const m = await port.workMarker(i.id);
          const parent =
            existing.parent ||
            s.rows.find((r) => a?.covers.includes(r.id))?.issue;
          assert(
            m.value?.token === token &&
              i.fields.project.id === pid &&
              (parent
                ? i.fields.parent?.id === parent
                : s.rows.some((r) => r.issue === i.fields.parent?.id)),
            "This work item belongs to another verification request.",
          );
          s.work[token] = {
            issue: i.id,
            ...(existing.activity || a?.id
              ? { activity: existing.activity || a.id }
              : {}),
          };
        } else {
          assert(
            a,
            "The verification plan changed. Refresh before creating work.",
          );
          const parent = s.rows.find((r) => a.covers.includes(r.id));
          assert(parent, "The activity requires a parent obligation.");
          const type = S.id.parse(p.type);
          assert(
            (await port.types(pid)).some((t) => t.subtask && t.id === type),
            "Select an available subtask type.",
          );
          const assignee = p.assignToMe
            ? (await port.person()).accountId
            : null;
          const summary = S.text.parse(
            p.summary ?? "Re-verify customer journey",
          );
          await port.createFields(pid, type, [
            "project",
            "issuetype",
            "parent",
            "summary",
            ...(assignee ? ["assignee"] : []),
          ]);
          s.work[a.token] = {
            pending: true,
            parent: parent.issue,
            activity: a.id,
          };
          await storage.save(scope, s, randomUUID());
          // Keep source passages out of Jira, where the audience can differ.
          let i;
          try {
            i = await port.createIssue(
              {
                project: { id: pid },
                issuetype: { id: type },
                parent: { id: parent.issue },
                summary,
                ...(assignee ? { assignee: { accountId: assignee } } : {}),
              },
              [{ key: "pathway.receipt", value: { token: a.token } }],
            );
          } catch (e) {
            if ([400, 401, 403, 404, 429].includes(e.status)) {
              delete s.work[a.token];
              await storage.save(scope, s, randomUUID());
            }
            throw e;
          }
          s.work[a.token] = { issue: i.id, activity: a.id };
        }
      } else throw Error("Unsupported action.");
    }
    await storage.save(scope, s, op);
    return { saved: true };
  }
  async function brief(ref) {
    const i = await port.issue(S.issueRef.parse(ref)),
      project = i.fields.project.id;
    await storage.reserve();
    const site = await port.siteOrigin();
    const journeys = [];
    for (let slot = 1; slot <= 4; slot++) {
      const s = await storage.load("project-" + project + "-journey-" + slot);
      const receipt = Object.entries(s.work).find(([, w]) => w.issue === i.id);
      if (!receipt && !s.rows.some((r) => r.issue === i.id)) continue;
      let view;
      try {
        view = await inspect(s, site);
      } catch (e) {
        if (restricted(e)) continue;
        throw e;
      }
      const activityId =
        receipt?.[1].activity ||
        view.plan.activities.find((a) => a.token === receipt?.[0])?.id;
      const covered = s.checks.find((c) => c.id === activityId)?.covers || [];
      const rows = view.rows.filter(
        (r) => r.issue === i.id || covered.includes(r.id),
      );
      if (!rows.length) continue;
      journeys.push({
        journey: s.name,
        build: s.build,
        obligations: rows.map((r) => ({
          branch: r.branch,
          team: r.team,
          status: r.status,
          expected: r.expected,
          previous: r.baseline.text,
          current: r.current?.text,
          source: r.sourceUrl,
          revision: r.version,
        })),
        checks: view.plan.activities
          .filter((c) => c.covers.some((id) => rows.some((r) => r.id === id)))
          .map((c) => ({ name: c.name, minutes: c.minutes, team: c.team })),
      });
    }
    return { issue: i.key, journeys };
  }
  return { dispatch, brief, inspect };
}
