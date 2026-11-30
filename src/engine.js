import { createHash } from "node:crypto";
export const normalize = (text) =>
  String(text).normalize("NFC").replace(/\s+/gu, " ").trim();
export const hash = (...parts) =>
  createHash("sha256").update(JSON.stringify(parts)).digest("hex");
export const sourceKey = (ref) => ref.kind + "/" + ref.id;
const ancestry = (clause) => (clause.parents?.length ? [clause.parents] : []);
export const fingerprint = (clause) =>
  hash(clause.heading, clause.text, ...ancestry(clause));

// A heading and its direct text form a clause. Opaque content invalidates the
// entire section. Truncation could otherwise make two different clauses equal.
function inline(n) {
  if (n.type === "text") {
    const marks = (n.marks || []).filter(
      (m) =>
        !["strong", "em", "underline", "textColor", "backgroundColor"].includes(
          m.type,
        ),
    );
    return n.text + (marks.length ? " [" + JSON.stringify(marks) + "]" : "");
  }
  if (n.type === "hardBreak") return " ";
  if (
    !["paragraph", "heading", "orderedList", "bulletList", "listItem"].includes(
      n.type,
    )
  )
    throw Error("Unsupported content");
  const sep = ["paragraph", "heading"].includes(n.type) ? "" : "\n";
  const value = (n.content || []).map(inline).join(sep);
  return n.type === "orderedList"
    ? "Ordered from " + (n.attrs?.order || 1) + " " + value
    : value;
}
export function clauses(doc) {
  if (
    doc?.type !== "doc" ||
    !Array.isArray(doc.content) ||
    doc.content.length > 1000
  )
    return [];
  const result = [];
  const stack = [];
  let group = {
    heading: "Description",
    localId: "",
    lines: [],
    valid: true,
    parents: [],
  };
  function close() {
    const text = normalize(group.lines.join(" "));
    if (text || !group.valid)
      result.push({
        heading: group.heading,
        parents: group.parents,
        localId: group.localId,
        text: text.length <= 1800 ? text : "",
        supported:
          group.valid &&
          !!text &&
          text.length <= 1800 &&
          group.heading.length <= 160 &&
          group.parents.every(Boolean),
      });
  }
  for (const n of doc.content) {
    if (n.type === "heading") {
      close();
      const level = Number(n.attrs?.level) || 1;
      while (stack.length && stack.at(-1).level >= level) stack.pop();
      group = {
        heading: "",
        localId: n.attrs?.localId || "",
        lines: [],
        valid: true,
        parents: stack.map((parent) => parent.name),
      };
      try {
        group.heading = normalize(inline(n));
      } catch {
        group.valid = false;
      }
      stack.push({
        level,
        name: group.valid && group.heading.length <= 160 ? group.heading : "",
      });
    } else {
      try {
        group.lines.push(inline(n));
      } catch {
        group.valid = false;
      }
    }
  }
  close();
  return result;
}
export function matchClause(anchor, sections) {
  const matches = anchor.localId
    ? sections.filter((c) => c.localId === anchor.localId)
    : sections.filter((c) => c.heading === anchor.heading);
  if (matches.length !== 1 || !matches[0].supported) return null;
  return matches[0];
}
export function revision(row, clause) {
  return hash(
    sourceKey(row.source),
    row.id,
    row.issue,
    row.branch,
    row.team,
    row.expected,
    clause.heading,
    clause.text,
    ...ancestry(clause),
    ...(row.scopeRevision ? [row.scopeRevision] : []),
  );
}
export function evaluate(journey, documents) {
  const rows = journey.rows.map((row) => {
    const doc = documents.get(sourceKey(row.source));
    const current = doc && matchClause(row.baseline, doc.clauses);
    const stamp = current ? revision(row, current) : null;
    const history = journey.evidence.filter((e) => e.row === row.id);
    const comparable = history.filter(
      (e) => e.stamp === stamp && e.build === journey.build,
    );
    const superseded = new Set(comparable.flatMap((e) => e.supersedes || []));
    const active = comparable.filter((e) => !superseded.has(e.id));
    const passes = active.filter((e) => e.result === "pass");
    const failures = active.filter((e) => e.result === "fail");
    const missingMandatory = journey.checks
      .filter(
        (c) =>
          c.mandatory &&
          c.covers.includes(row.id) &&
          !passes.some((e) => e.check === c.id),
      )
      .map((c) => c.id);
    let status = "Missing";
    if (!stamp) status = "Unknown";
    else if (passes.length && failures.length) status = "Conflicting";
    else if (failures.length) status = "Failed";
    else if (passes.length && !missingMandatory.length) status = "Verified";
    else if (!comparable.length && history.length) status = "Stale";
    return {
      ...row,
      current,
      stamp,
      version: doc?.version,
      status,
      missingMandatory,
      failedChecks: [...new Set(failures.map((e) => e.check).filter(Boolean))],
      changed: !!current && revision(row, row.baseline) !== stamp,
      history,
    };
  });
  return {
    rows,
    plan: plan(rows, journey.checks),
    verified: rows.filter((r) => r.status === "Verified").length,
  };
}

// Minimize estimated minutes over every coverable obligation. Unknowns stay
// visible for source review. All prerequisites are included at their full cost.
export function plan(rows, checks) {
  const outstanding = rows.filter((r) => r.status !== "Verified");
  const known = outstanding.filter((r) => r.status !== "Unknown");
  const weights = new Map(known.map((r) => [r.id, r.critical ? 3 : 1]));
  const sorted = [...checks].sort((a, b) => a.id.localeCompare(b.id));
  const table = new Map(sorted.map((c) => [c.id, c]));
  const closures = new Map();
  function closure(id, path = []) {
    if (closures.has(id)) return closures.get(id);
    if (path.includes(id) || !table.has(id))
      throw Error("Check prerequisites are missing or circular.");
    const c = table.get(id);
    const ids = new Set(
      (c.requires || []).flatMap((d) => [...closure(d, [...path, id])]),
    );
    ids.add(id);
    closures.set(id, ids);
    return ids;
  }
  for (const c of sorted) closure(c.id);
  const candidates = sorted.filter((c) =>
    c.covers.some((id) => weights.has(id)),
  );
  const mandatory = new Set(
    candidates
      .filter((c) =>
        known.some(
          (r) =>
            c.covers.includes(r.id) &&
            (r.failedChecks?.includes(c.id) ||
              (c.mandatory && (r.missingMandatory ?? [c.id]).includes(c.id))),
        ),
      )
      .flatMap((c) => [...closure(c.id)]),
  );
  const target = new Set(
    candidates.flatMap((c) => c.covers).filter((id) => weights.has(id)),
  );
  function score(ids) {
    const coverage = new Set();
    let minutes = 0;
    for (const id of ids) {
      const c = table.get(id);
      minutes += c.minutes;
      for (const r of c.covers) if (target.has(r)) coverage.add(r);
    }
    return { coverage, minutes };
  }
  const union = (a, b) => new Set([...a, ...b]);
  let chosen = new Set(mandatory);
  const method =
    candidates.length <= 14
      ? "Exact minimum effort"
      : "Weighted greedy estimate";
  if (method.startsWith("Exact")) {
    let best = Infinity;
    function search(i, ids) {
      const { coverage, minutes } = score(ids);
      if (minutes >= best) return;
      if (coverage.size === target.size) {
        best = minutes;
        chosen = ids;
        return;
      }
      if (i === candidates.length) return;
      search(i + 1, ids);
      search(i + 1, union(ids, closure(candidates[i].id)));
    }
    search(0, chosen);
  } else {
    let base = score(chosen);
    while (base.coverage.size < target.size) {
      let best = 0,
        next;
      for (const c of candidates) {
        const ids = union(chosen, closure(c.id)),
          s = score(ids);
        const gain = [...s.coverage].reduce(
          (n, r) => n + (base.coverage.has(r) ? 0 : weights.get(r)),
          0,
        );
        const ratio = gain / (s.minutes - base.minutes || 1);
        if (ratio > best) {
          best = ratio;
          next = ids;
        }
      }
      if (!next) break;
      chosen = next;
      base = score(chosen);
    }
  }
  const ordered = new Set([...chosen].flatMap((id) => [...closure(id)]));
  const minutes = score(chosen).minutes;
  let individualMinutes = null;
  // Compare like-for-like coverage. Every selected check and prerequisite in
  // the alternative must be runnable without a multi-obligation check.
  if ([...chosen].some((id) => table.get(id).covers.length > 1)) {
    const individual = sorted.filter((c) =>
      [...closure(c.id)].every((id) => table.get(id).covers.length <= 1),
    );
    const available = new Set(individual.map((c) => c.id));
    if ([...mandatory].every((id) => available.has(id))) {
      const other = plan(rows, individual);
      if (
        other.gaps.length === outstanding.length - target.size &&
        other.minutes > minutes
      )
        individualMinutes = other.minutes;
    }
  }
  return {
    method,
    minutes,
    individualMinutes,
    activities: [...ordered].map((id) => ({
      ...table.get(id),
      targets: table.get(id).covers.filter((r) => weights.has(r)),
      reason: known.some((r) => r.failedChecks?.includes(id))
        ? "Re-run a check with a current failure"
        : mandatory.has(id)
          ? "Required check or prerequisite"
          : candidates.some((c) => c.id === id)
            ? "Covers outstanding obligations"
            : "Prerequisite",
    })),
    gaps: outstanding.filter((r) => !target.has(r.id)).map((r) => r.id),
  };
}
