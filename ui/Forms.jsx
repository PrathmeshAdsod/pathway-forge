import React, { useState } from "react";
import { router } from "@forge/bridge";
export const F = ({ label, children }) => (
  <label className="field">
    <span>{label}</span>
    {children}
  </label>
);
export const Open = ({ href, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    onClick={async (e) => {
      e.preventDefault();
      await router.open(href);
    }}
  >
    {children} ↗
  </a>
);
export function Setup({ v, run, save, call, onDemo }) {
  const [name, setName] = useState(v.name),
    [build, setBuild] = useState(v.build),
    [options, opt] = useState(null),
    [space, sp] = useState(""),
    [type, ty] = useState(""),
    [scenario, sc] = useState("returns");
  if (v.pendingExample)
    return (
      <section className="example">
        <h2>Example setup in progress</h2>
        {v.pendingExample.scenario ? (
          <>
            <p>
              Continue creating the linked Jira work and Confluence policy from
              the last completed step.
            </p>
            <button
              className="primary"
              onClick={() => onDemo({ scenario: v.pendingExample.scenario })}
            >
              Resume example
            </button>
          </>
        ) : (
          <p>
            The person who started this example can resume setup. Choose another
            journey slot to start your own.
          </p>
        )}
      </section>
    );
  return (
    <div className="setup">
      <section>
        <h2>{v.name ? "Release scope" : "Start with your release"}</h2>
        <p>
          Name the journey and identify the exact build your evidence will
          cover.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save("settings", { name, build });
          }}
        >
          <F label="Journey name">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Subscription renewal"
            />
          </F>
          <F label="Build or release candidate">
            <input
              required
              value={build}
              onChange={(e) => setBuild(e.target.value)}
              placeholder="e.g. web-2026.11.4"
            />
          </F>
          <button className="primary">
            {v.name ? "Save release scope" : "Create journey"}
          </button>
        </form>
      </section>
      {!v.name && (
        <section className="example">
          <h2>Try a worked example</h2>
          <p>
            Create a fictional policy, four Jira items and four baseline
            observations in a space you choose. Edit the policy to see which
            checks reopen.
          </p>
          {!options ? (
            <button
              onClick={() =>
                run(async () => {
                  const o = await call("options");
                  opt(o);
                  ty(
                    o.types.find((t) => !t.subtask && t.name === "Task")?.id ||
                      o.types.find((t) => !t.subtask)?.id ||
                      "",
                  );
                })
              }
            >
              Choose example
            </button>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onDemo({ scenario, type, space });
              }}
            >
              <F label="Scenario">
                <select value={scenario} onChange={(e) => sc(e.target.value)}>
                  <option value="returns">E-commerce returns</option>
                  <option value="exports">SaaS data exports</option>
                </select>
              </F>
              <F label="Confluence space">
                <select
                  required
                  value={space}
                  onChange={(e) => sp(e.target.value)}
                >
                  <option value="">Choose a space</option>
                  {options.spaces.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </F>
              <F label="Jira work type">
                <select
                  required
                  value={type}
                  onChange={(e) => ty(e.target.value)}
                >
                  {options.types
                    .filter((t) => !t.subtask)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
              </F>
              <button className="primary">Create or resume example</button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
export function Connect({ v, run, call, save }) {
  const [items, setItems] = useState(null),
    [issue, setIssue] = useState(""),
    [links, setLinks] = useState(null),
    [kind, setKind] = useState("jira"),
    [ref, setRef] = useState(""),
    [doc, setDoc] = useState(null),
    [sel, select] = useState(""),
    [origin, setOrigin] = useState("");
  async function pick(item) {
    const l = await call("connections", { issue: item });
    setIssue(l.issue.key);
    setLinks(l);
    setKind(l.pages.length ? "page" : "jira");
    setRef(l.pages[0]?.id || l.issue.id);
    setDoc(null);
  }
  async function discover(graph, cursor) {
    const r = await call("discover", { graph, cursor });
    setItems(r);
    setOrigin(r.origin);
  }
  return (
    <section>
      <h2>Connect a journey branch</h2>
      <p>
        Choose an engineering item and confirm the passage that governs its
        expected outcome.
      </p>
      <div className="actions">
        <button onClick={() => run(() => discover(false))}>
          Find project work
        </button>
        {v.graph && (
          <button onClick={() => run(() => discover(true))}>
            Discover with Teamwork Graph
          </button>
        )}
      </div>
      {items && (
        <div className="sourceList">
          <strong>{items.origin}</strong>
          <small>{items.notice}</small>
          {items.items.map((i) => (
            <button key={i.id} onClick={() => run(() => pick(i.id))}>
              {i.key || "#" + i.id} · {i.title}
            </button>
          ))}
          {items.cursor && (
            <button onClick={() => run(() => discover(false, items.cursor))}>
              Next work items
            </button>
          )}
          {items.more && (
            <small>
              First 12 graph results. Use a work item key for another branch.
            </small>
          )}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => pick(issue));
        }}
      >
        <F label="Jira work item">
          <input
            required
            value={issue}
            onChange={(e) => {
              setIssue(e.target.value.toUpperCase());
              setLinks(null);
              setDoc(null);
            }}
            placeholder="Project key or issue ID"
          />
        </F>
        <button>Inspect work item</button>
      </form>
      {links && (
        <>
          <h3>
            {links.issue.key} · {links.issue.title}
          </h3>
          {links.related.length > 0 && (
            <p>
              Related work ·{" "}
              {links.related.map((i) => (
                <button
                  type="button"
                  key={i.id}
                  onClick={() => run(() => pick(i.id))}
                >
                  {i.key}
                </button>
              ))}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const d = await call("passages", { source: { kind, id: ref } });
                setDoc(d);
                select("");
              });
            }}
          >
            <F label="Requirement source">
              <select
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value);
                  setRef(
                    e.target.value === "jira"
                      ? links.issue.id
                      : links.pages[0]?.id || "",
                  );
                  setDoc(null);
                }}
              >
                <option value="jira">Jira description</option>
                <option value="page">Confluence page</option>
              </select>
            </F>
            <F label={kind === "page" ? "Confluence page ID" : "Jira issue ID"}>
              <input
                required
                pattern="[0-9]+"
                value={ref}
                onChange={(e) => {
                  setRef(e.target.value);
                  setDoc(null);
                }}
              />
            </F>
            {links.pages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setKind("page");
                  setRef(p.id);
                  setDoc(null);
                }}
              >
                Jira web link · {p.id}
              </button>
            ))}
            <button>Read passages</button>
          </form>
        </>
      )}
      {doc && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.target),
              c = doc.clauses[Number(sel)];
            save("row", {
              origin: origin === "Teamwork Graph" ? "graph" : "manual",
              row: {
                issue,
                source: { kind, id: ref },
                branch: f.get("branch"),
                team: f.get("team"),
                expected: f.get("expected"),
                critical: f.has("critical"),
                heading: c.heading,
                localId: c.localId,
                fingerprint: c.fingerprint,
              },
            });
          }}
        >
          <h3>{doc.title}</h3>
          <F label="Governing passage">
            <select
              required
              value={sel}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Select a passage</option>
              {doc.clauses.map((c, i) => (
                <option key={i} disabled={!c.supported} value={i}>
                  {c.heading}
                </option>
              ))}
            </select>
          </F>
          {sel !== "" && (
            <blockquote>{doc.clauses[Number(sel)].text}</blockquote>
          )}
          <F label="Journey branch">
            <input
              required
              name="branch"
              placeholder="What is the customer doing?"
            />
          </F>
          <F label="Responsible team">
            <input required name="team" />
          </F>
          <F label="Expected outcome">
            <textarea required name="expected" />
          </F>
          <label>
            <input type="checkbox" name="critical" /> Release-critical
            obligation
          </label>
          <button className="primary">Confirm obligation</button>
        </form>
      )}
    </section>
  );
}
export function CheckForm({ v, save }) {
  return (
    <section>
      <h2>Define a verification activity</h2>
      <p>
        A shared check can cover several branches. Estimates are in
        person-minutes.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.target);
          save("check", {
            check: {
              name: f.get("name"),
              team: f.get("team"),
              minutes: Number(f.get("minutes")),
              mandatory: f.has("mandatory"),
              covers: f.getAll("covers"),
              requires: f.getAll("requires"),
            },
          });
        }}
      >
        <F label="Check name">
          <input required name="name" />
        </F>
        <div className="pair">
          <F label="Responsible team">
            <input required name="team" />
          </F>
          <F label="Minutes">
            <input
              name="minutes"
              type="number"
              min="1"
              max="1440"
              required
              defaultValue="10"
            />
          </F>
        </div>
        <fieldset>
          <legend>Obligations covered</legend>
          {v.rows.map((r) => (
            <label key={r.id}>
              <input name="covers" type="checkbox" value={r.id} />
              {r.branch}
            </label>
          ))}
        </fieldset>
        {v.checks.length > 0 && (
          <details>
            <summary>Prerequisite checks</summary>
            {v.checks.map((c) => (
              <label key={c.id}>
                <input name="requires" type="checkbox" value={c.id} />
                {c.name}
              </label>
            ))}
          </details>
        )}
        <label>
          <input name="mandatory" type="checkbox" /> Mandatory for these
          obligations
        </label>
        <button className="primary">Confirm check</button>
      </form>
    </section>
  );
}
export function EvidenceForm({ v, save, initialCheck }) {
  const [check, setCheck] = useState(
      initialCheck ||
        v.plan.activities.find((a) => a.targets.length)?.id ||
        v.checks[0]?.id ||
        "",
    ),
    [mode, setMode] = useState("record");
  const selected = v.checks.find((x) => x.id === check),
    rows = v.rows.filter((r) => selected?.covers.includes(r.id) && r.stamp);
  if (!selected)
    return (
      <p>
        Configure a check covering at least one obligation before recording
        results.
      </p>
    );
  const example = {
    build: v.build,
    check,
    results: rows.map((r) => ({
      row: r.id,
      stamp: r.stamp,
      result: "pass",
      link: "https://example.org/runs/123",
      note: "Replace with the observed result.",
    })),
  };
  return (
    <section>
      <h2>Record a verification run</h2>
      <div className="pair">
        <F label="Activity">
          <select value={check} onChange={(e) => setCheck(e.target.value)}>
            {v.checks.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </F>
        <F label="Evidence origin">
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="record">Human observation</option>
            <option value="import">Import JSON run</option>
          </select>
        </F>
      </div>
      <small>
        Build {v.build} · Results and notes are shared with people who can
        access the journey sources.
      </small>
      {mode === "import" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save("import", { json: new FormData(e.target).get("json") });
          }}
        >
          <details>
            <summary>Run format with current revision identifiers</summary>
            <pre>{JSON.stringify(example, null, 2)}</pre>
          </details>
          <F label="Run JSON">
            <textarea required name="json" rows="7" />
          </F>
          <button className="primary">Import results</button>
        </form>
      ) : (
        <form
          key={check}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.target);
            save("evidence", {
              receipt: {
                check,
                build: v.build,
                results: rows
                  .filter((r) => f.get(r.id))
                  .map((r) => ({
                    row: r.id,
                    stamp: r.stamp,
                    result: f.get(r.id),
                    note: f.get("note"),
                    link: f.get("link"),
                    supersedes: f
                      .getAll("supersedes")
                      .filter((id) => r.history.some((e) => e.id === id)),
                  })),
              },
            });
          }}
        >
          {rows.map((r) => (
            <F key={r.id} label={r.branch}>
              <select name={r.id} defaultValue="">
                <option value="">Unobserved</option>
                <option value="pass">Pass</option>
                <option value="fail">Fail</option>
              </select>
            </F>
          ))}
          <F label="Execution or evidence URL">
            <input name="link" type="url" required placeholder="https://…" />
          </F>
          <F label="Observed outcome">
            <textarea name="note" required maxLength="420" />
          </F>
          <details
            open={rows.some((r) => r.failedChecks.includes(check)) || undefined}
          >
            <summary>Supersede earlier results for this check</summary>
            {rows.flatMap((r) =>
              r.history
                .filter(
                  (e) =>
                    e.check === check && e.applicability === "Current scope",
                )
                .map((e) => (
                  <label key={e.id}>
                    <input type="checkbox" name="supersedes" value={e.id} />
                    {r.branch} · {e.result} · {e.at}
                  </label>
                )),
            )}
          </details>
          <button className="primary">Save observations</button>
        </form>
      )}
    </section>
  );
}

export function Revise({ row, doc, save }) {
  const initial = doc.clauses.findIndex(
    (c) =>
      c.supported &&
      (row.baseline.localId
        ? c.localId === row.baseline.localId
        : c.heading === row.baseline.heading),
  );
  const [selected, setSelected] = useState(initial < 0 ? "" : String(initial));
  return (
    <section>
      <h2>Revise obligation</h2>
      <p>
        {row.issueKey} · {doc.title}. Earlier evidence stays in the history of
        this source.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fields = new FormData(e.target),
            clause = doc.clauses[Number(selected)];
          save("reviseRow", {
            id: row.id,
            row: {
              issue: row.issue,
              source: row.source,
              heading: clause.heading,
              localId: clause.localId,
              fingerprint: clause.fingerprint,
              branch: fields.get("branch"),
              team: fields.get("team"),
              expected: fields.get("expected"),
              critical: fields.has("critical"),
            },
          });
        }}
      >
        <F label="Governing passage">
          <select
            required
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Select a passage</option>
            {doc.clauses.map((c, i) => (
              <option key={i} value={i} disabled={!c.supported}>
                {[...(c.parents || []), c.heading].join(" / ")}
              </option>
            ))}
          </select>
        </F>
        {selected !== "" && (
          <blockquote>{doc.clauses[Number(selected)].text}</blockquote>
        )}
        <F label="Journey branch">
          <input required name="branch" defaultValue={row.branch} />
        </F>
        <F label="Responsible team">
          <input required name="team" defaultValue={row.team} />
        </F>
        <F label="Expected outcome">
          <textarea required name="expected" defaultValue={row.expected} />
        </F>
        <label>
          <input
            type="checkbox"
            name="critical"
            defaultChecked={row.critical}
          />{" "}
          Release-critical obligation
        </label>
        <button className="primary">Save revised obligation</button>
      </form>
    </section>
  );
}
