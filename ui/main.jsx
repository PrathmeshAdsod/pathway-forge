import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { invoke, view } from "@forge/bridge";
import { IssueBrief } from "./IssueBrief.jsx";
import {
  F,
  Open,
  Setup,
  Connect,
  CheckForm,
  EvidenceForm,
  Revise,
} from "./Forms.jsx";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-700.css";
import "./style.css";
const symbol = {
  Verified: "✓",
  Stale: "↻",
  Failed: "×",
  Conflicting: "±",
  Unknown: "?",
  Missing: "○",
};
const Badge = ({ status }) => (
  <span className={"badge " + status.toLowerCase()}>
    <b>{symbol[status]}</b>
    {status}
  </span>
);
function Mark() {
  return (
    <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#183b52" />
      <path
        d="M8 24V12a4 4 0 0 1 4-4h7a5 5 0 0 1 0 10h-4m-7 5 7-8"
        stroke="white"
        strokeWidth="2.7"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="21" cy="8" r="3" fill="#a5dfca" />
    </svg>
  );
}
function Trace() {
  return (
    <svg
      className="trace"
      viewBox="0 0 500 82"
      role="img"
      aria-label="A source passage branches into two verification checks"
    >
      <g fill="none" strokeWidth="3">
        <path
          stroke="#9db4ba"
          d="M0 40h135c30 0 28-25 60-25h90c35 0 30 25 60 25h155"
        />
        <path
          stroke="#408575"
          d="M55 40h105c32 0 30 25 65 25h60c32 0 35-25 65-25"
        />
      </g>
      {[
        [55, 40],
        [220, 15],
        [256, 65],
        [410, 40],
      ].map(([x, y]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r="6"
          fill="#fff"
          stroke="#315c67"
          strokeWidth="3"
        />
      ))}
    </svg>
  );
}
function App({ context }) {
  const slotKey = [
    "pathway-slot",
    context.cloudId,
    context.extension?.project?.id,
    context.accountId,
  ].join("/");
  const [slot, setSlot] = useState(() => {
      try {
        const saved = Number(sessionStorage.getItem(slotKey));
        return [1, 2, 3, 4].includes(saved) ? saved : 1;
      } catch {
        return 1;
      }
    }),
    [v, setV] = useState(null),
    [tab, setTab] = useState("Journey"),
    [rid, setRid] = useState(""),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(""),
    [error, setError] = useState(""),
    [form, formSet] = useState(""),
    [task, taskSet] = useState(null),
    [editing, setEditing] = useState(null);
  const lock = useRef(false);
  async function call(action, data = {}) {
    const r = await invoke("workspace", { action, data: { ...data, slot } });
    if (r.error) throw Error(r.error);
    return r.result;
  }
  async function refresh() {
    const data = await call("view");
    setV(data);
    return data;
  }
  async function run(fn) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMsg("");
    try {
      await fn();
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    try {
      sessionStorage.setItem(slotKey, String(slot));
    } catch {
      /* Embedded storage can be disabled by the browser. */
    }
    setV(null);
    setRid("");
    setTab("Journey");
    formSet("");
    taskSet(null);
    run(refresh);
  }, [slot]);
  async function save(action, data) {
    await run(async () => {
      if (data.json) data = { receipt: JSON.parse(data.json) };
      await call(action, {
        ...data,
        op: crypto.randomUUID(),
        revision: v.revision,
      });
      await refresh();
      formSet("");
      taskSet(null);
      setMsg(
        action === "task"
          ? "Jira work linked."
          : action === "editExample"
            ? "Published to Confluence and refreshed."
            : "Saved and verified against current sources.",
      );
      if (action === "settings" || action === "row" || action === "editExample")
        setTab("Journey");
    });
  }
  async function demo(input) {
    await run(async () => {
      for (let n = 0; n < 16; n++) {
        const step = await call("demo", input);
        setMsg(step.message);
        if (step.done) {
          await refresh();
          setMsg(
            "Example created. Select a branch to edit its real Confluence passage.",
          );
          return;
        }
      }
      throw Error("Resume the example to finish setup.");
    });
  }
  const rows = v?.rows || [],
    row =
      rows.find((r) => r.id === rid) ||
      rows.find((r) => r.status !== "Verified" && r.changed) ||
      rows.find((r) => r.status !== "Verified") ||
      rows[0],
    outstanding = rows.length - (v?.verified || 0);
  const toTab = (t) => {
    setTab(t);
    formSet("");
    taskSet(null);
  };
  return (
    <div className="shell">
      <header>
        <div className="brand">
          <Mark />
          Pathway
        </div>
        <div className="context">{v?.project || "Project workspace"}</div>
        <label className="slot">
          Journey{" "}
          <select
            aria-label="Journey workspace"
            disabled={busy}
            value={slot}
            onChange={(e) => setSlot(+e.target.value)}
          >
            {[1, 2, 3, 4].map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              await refresh();
              setMsg("Sources refreshed.");
            })
          }
        >
          ↻ Refresh
        </button>
      </header>
      <div className="notices" aria-live="polite">
        {busy && (
          <div role="status">
            <span className="pulse" /> {msg || "Reading workspace…"}
          </div>
        )}
        {!busy && msg && <div className="success">{msg}</div>}
        {error && <div role="alert">{error}</div>}
      </div>
      {v?.blocked ? (
        <main>
          <h1>Source access required</h1>
          <p>
            A linked work item or specification is unavailable. Restore source
            access and refresh to view this journey.
          </p>
        </main>
      ) : (
        v && (
          <>
            <div className="mast">
              <div>
                <div className="crumb">
                  {v.name ? "Release verification" : "Journey workspace"}
                </div>
                <h1>{v.name || "Know what needs re-verification."}</h1>
                <p>
                  {v.name ? (
                    <>
                      <span className="build">{v.build}</span> {rows.length}{" "}
                      {rows.length === 1 ? "obligation" : "obligations"} across{" "}
                      {new Set(rows.map((r) => r.team)).size}{" "}
                      {new Set(rows.map((r) => r.team)).size === 1
                        ? "team"
                        : "teams"}
                    </>
                  ) : (
                    "Connect a requirement to the people and checks behind a customer journey."
                  )}
                </p>
              </div>
              {v.name ? (
                <div className="readiness">
                  <strong>
                    {v.verified}
                    <i> / {rows.length}</i>
                  </strong>
                  <span>verified for this build</span>
                </div>
              ) : (
                <Trace />
              )}
            </div>
            {v.name && (
              <nav aria-label="Journey views">
                {["Journey", "Verification plan", "Evidence", "Configure"].map(
                  (t) => (
                    <button
                      aria-current={t === tab ? "page" : undefined}
                      onClick={() => toTab(t)}
                      key={t}
                    >
                      {t}
                      {t === "Verification plan" &&
                        v.plan.activities.length > 0 && (
                          <b>{v.plan.activities.length}</b>
                        )}
                    </button>
                  ),
                )}
              </nav>
            )}
            <main aria-busy={busy}>
              <fieldset className="boundary" disabled={busy}>
                {!v.name ? (
                  <Setup {...{ v, run, call, save }} onDemo={demo} />
                ) : tab === "Journey" ? (
                  <>
                    {!row ? (
                      <section className="empty">
                        <Trace />
                        <h2>Connect the first obligation</h2>
                        <p>
                          Pick a Jira work item, find its governing passage, and
                          confirm the customer outcome to verify.
                        </p>
                        <button
                          className="primary"
                          onClick={() => {
                            setTab("Configure");
                            formSet("branch");
                          }}
                        >
                          Connect a branch
                        </button>
                      </section>
                    ) : (
                      <div className="workspace">
                        <aside>
                          <h2>Journey branches</h2>
                          <small>
                            {outstanding
                              ? outstanding +
                                (outstanding === 1
                                  ? " needs attention"
                                  : " need attention")
                              : "All recorded obligations verified"}
                          </small>
                          <div className="branches">
                            {rows.map((r) => (
                              <button
                                className={
                                  "branch " +
                                  (row.id === r.id ? "selected" : "")
                                }
                                aria-pressed={row.id === r.id}
                                key={r.id}
                                onClick={() => {
                                  setRid(r.id);
                                  formSet("");
                                }}
                              >
                                <span className="station" />
                                <span>
                                  <strong>{r.branch}</strong>
                                  <small>{r.team}</small>
                                  <Badge status={r.status} />
                                </span>
                              </button>
                            ))}
                          </div>
                        </aside>
                        <article>
                          <div className="line">
                            <span className="crumb">Obligation detail</span>
                            <Badge status={row.status} />
                          </div>
                          <h2 className="detailTitle">{row.branch}</h2>
                          <p>{row.expected}</p>
                          <div className="meta">
                            <Open href={v.site + "/browse/" + row.issueKey}>
                              {row.issueKey}
                            </Open>
                            <span>{row.team}</span>
                            {row.critical && <span>Release critical</span>}
                          </div>
                          <hr />
                          <h3>
                            {row.changed
                              ? "Requirement changed"
                              : "Governing requirement"}
                          </h3>
                          <Open href={row.sourceUrl}>{row.sourceTitle}</Open>
                          <small>
                            {[
                              ...(row.current?.parents ||
                                row.baseline.parents ||
                                []),
                              row.current?.heading || row.baseline.heading,
                            ].join(" / ")}{" "}
                            · {row.origin}
                          </small>
                          <div
                            className={
                              "passages " + (row.changed ? "changed" : "")
                            }
                          >
                            {row.changed && (
                              <div>
                                <small>Baseline · {row.baseline.version}</small>
                                <p>
                                  {row.baseline.parents?.length > 0 && (
                                    <small>
                                      {row.baseline.parents.join(" / ")}
                                    </small>
                                  )}
                                  {row.baseline.text}
                                </p>
                              </div>
                            )}
                            <div>
                              <small>Current · {row.version}</small>
                              <p>
                                {row.current?.text ||
                                  "Passage missing, ambiguous or unsupported. Review the specification."}
                              </p>
                            </div>
                          </div>
                          {v.example && row.current && (
                            <details key={row.id + row.version}>
                              <summary>
                                Edit example passage in Confluence
                              </summary>
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  save("editExample", {
                                    row: row.id,
                                    stamp: row.stamp,
                                    after: new FormData(e.target).get("after"),
                                  });
                                }}
                              >
                                <F label="Replacement passage">
                                  <textarea
                                    name="after"
                                    defaultValue={row.current.text}
                                    required
                                  />
                                </F>
                                <button>Publish to Confluence</button>
                              </form>
                            </details>
                          )}
                          {row.revisions?.length > 0 && (
                            <details>
                              <summary>
                                Previous obligation definitions (
                                {row.revisions.length})
                              </summary>
                              {row.revisions.map((entry, i) => (
                                <div className="entry" key={i}>
                                  <strong>{entry.branch}</strong>
                                  <small>
                                    {entry.team} � {entry.at}
                                  </small>
                                  <p>{entry.expected}</p>
                                  <blockquote>
                                    {entry.baseline.heading} �{" "}
                                    {entry.baseline.text}
                                  </blockquote>
                                </div>
                              ))}
                            </details>
                          )}
                          <h3>Verification evidence</h3>
                          {row.history.length ? (
                            <>
                              {[...row.history]
                                .reverse()
                                .slice(0, 2)
                                .map((e) => (
                                  <div className="entry" key={e.id}>
                                    <strong>{e.checkName}</strong>
                                    <small>
                                      {e.result.toUpperCase()} ·{" "}
                                      {e.applicability} · {e.build} · {e.kind}
                                    </small>
                                    <p>{e.note}</p>
                                  </div>
                                ))}
                            </>
                          ) : (
                            <p>No observations recorded.</p>
                          )}
                          <button onClick={() => toTab("Verification plan")}>
                            Review verification plan
                          </button>
                        </article>
                      </div>
                    )}
                  </>
                ) : tab === "Verification plan" ? (
                  <section>
                    <div className="line">
                      <div>
                        <h2>Verification plan</h2>
                        <p>
                          {v.plan.method} across confirmed checks and their
                          prerequisites.
                        </p>
                      </div>
                      <div className="effort">
                        <strong>{v.plan.minutes}</strong> person-min
                      </div>
                    </div>
                    {v.plan.gaps.length > 0 && (
                      <div className="gap">
                        <strong>Uncovered obligations</strong>
                        <p>
                          {v.plan.gaps
                            .map((id) => rows.find((r) => r.id === id)?.branch)
                            .join(" · ")}
                          . Review the source or confirm a covering check.
                        </p>
                      </div>
                    )}
                    {!v.plan.activities.length && (
                      <p>
                        {outstanding
                          ? "Add activities to cover outstanding work."
                          : "There are no outstanding checks for the recorded scope."}
                      </p>
                    )}
                    {v.plan.activities.map((a) => (
                      <div className="activity" key={a.id}>
                        <div>
                          <strong>{a.name}</strong>
                          <small>
                            {a.team} · {a.minutes} min · {a.reason}
                          </small>
                          <p>
                            {a.targets
                              .map(
                                (id) => rows.find((r) => r.id === id)?.branch,
                              )
                              .join(" + ")}
                          </p>
                        </div>
                        {v.work[a.token]?.key ? (
                          <Open
                            href={v.site + "/browse/" + v.work[a.token].key}
                          >
                            {v.work[a.token].key}
                          </Open>
                        ) : (
                          <button
                            onClick={() =>
                              run(async () => {
                                const types = await call("types");
                                taskSet({ a, types });
                              })
                            }
                          >
                            Review Jira task
                          </button>
                        )}
                      </div>
                    ))}
                    {task && (
                      <form
                        className="inset"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.target);
                          save("task", {
                            token: task.a.token,
                            type: f.get("type"),
                            summary: f.get("summary"),
                            assignToMe: f.has("me"),
                            reconcile: f.get("reconcile"),
                          });
                        }}
                      >
                        <h3>Create linked verification work</h3>
                        <p>
                          {task.a.name} · Team {task.a.team}. Parent{" "}
                          {
                            rows.find((r) => task.a.covers.includes(r.id))
                              ?.issueKey
                          }
                          .
                        </p>
                        {v.work[task.a.token]?.pending ? (
                          <F label="Reconcile existing Jira key">
                            <input name="reconcile" required />
                          </F>
                        ) : (
                          <>
                            <F label="Jira task summary">
                              <input
                                name="summary"
                                required
                                maxLength={160}
                                defaultValue="Re-verify customer journey"
                              />
                            </F>
                            <small>
                              This title will be visible to people who can see
                              the Jira subtask.
                            </small>
                            <F label="Subtask type">
                              <select name="type" required>
                                {task.types
                                  .filter((x) => x.subtask)
                                  .map((x) => (
                                    <option key={x.id} value={x.id}>
                                      {x.name}
                                    </option>
                                  ))}
                              </select>
                            </F>
                            {!task.types.some((t) => t.subtask) && (
                              <p>
                                Enable a subtask work type in this Jira project.
                              </p>
                            )}
                            <label>
                              <input name="me" type="checkbox" defaultChecked />{" "}
                              Assign to me (clear to use the project default)
                            </label>
                          </>
                        )}
                        <button className="primary">Confirm Jira work</button>
                      </form>
                    )}
                    <h3>Linked verification work</h3>
                    {Object.values(v.work).length ? (
                      Object.entries(v.work).map(([k, w]) => (
                        <p key={k}>
                          {w.key ? (
                            <Open href={v.site + "/browse/" + w.key}>
                              {w.key}
                            </Open>
                          ) : w.pending ? (
                            "Creation reserved"
                          ) : (
                            "Access restricted"
                          )}
                        </p>
                      ))
                    ) : (
                      <small>Created tasks will appear here.</small>
                    )}
                  </section>
                ) : tab === "Evidence" ? (
                  <div className="setup">
                    <EvidenceForm key={v.revision} {...{ v, save }} />
                    <section>
                      <h2>Evidence history</h2>
                      {rows
                        .flatMap((r) =>
                          r.history.map((e) => ({ ...e, branch: r.branch })),
                        )
                        .sort((a, b) => b.at.localeCompare(a.at))
                        .map((e) => (
                          <details className="entry" key={e.id}>
                            <summary>
                              {e.branch} · {e.result} · {e.applicability}
                            </summary>
                            <small>
                              {e.kind} · {e.build} · {e.at}
                            </small>
                            <p>{e.note}</p>
                            <blockquote>{e.passage}</blockquote>
                            <small>
                              Recorded by {e.actor} · source revision{" "}
                              {e.version}
                            </small>
                            <Open href={e.link}>Execution reference</Open>
                          </details>
                        ))}
                    </section>
                  </div>
                ) : (
                  <>
                    <div className="actions">
                      {[
                        ["branch", "Connect a branch"],
                        ["check", "Define a check"],
                        ["scope", "Release scope"],
                      ].map(([k, n]) => (
                        <button
                          className={form === k ? "primary" : ""}
                          onClick={() => formSet(k)}
                          key={k}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    {form === "branch" ? (
                      <Connect {...{ v, run, call, save }} />
                    ) : form === "check" ? (
                      <CheckForm {...{ v, save }} />
                    ) : form === "revise" && editing ? (
                      <Revise key={editing.row.id} {...editing} save={save} />
                    ) : form === "scope" ? (
                      <Setup {...{ v, run, call, save }} onDemo={demo} />
                    ) : (
                      <section>
                        <h2>Confirmed relationships</h2>
                        <details>
                          <summary>Context discovery settings</summary>
                          <p>
                            Site administrators can enable up to 32
                            single-product graph requests per installation per
                            month. Check the organization’s included Rovo
                            credits and disable pay-as-you-go before enabling
                            discovery.
                          </p>
                          <button
                            onClick={() =>
                              run(async () => {
                                await call("graphSettings", {
                                  enabled: !v.graph,
                                });
                                await refresh();
                              })
                            }
                          >
                            {v.graph
                              ? "Disable graph discovery"
                              : "Enable graph discovery"}
                          </button>
                          {v.example && (
                            <button onClick={() => save("repairExample", {})}>
                              Refresh example source links
                            </button>
                          )}
                        </details>
                        {rows.map((r) => (
                          <div className="activity" key={r.id}>
                            <span>
                              <strong>{r.branch}</strong>
                              <small>
                                {r.issueKey} · {r.baseline.heading}
                              </small>
                            </span>
                            <button
                              onClick={() =>
                                run(async () => {
                                  const doc = await call("passages", {
                                    source: r.source,
                                  });
                                  setEditing({ row: r, doc });
                                  formSet("revise");
                                })
                              }
                            >
                              Revise obligation
                            </button>
                            {!r.history.length &&
                              !v.checks.some((c) =>
                                c.covers.includes(r.id),
                              ) && (
                                <button
                                  onClick={() =>
                                    save("removeRow", { row: r.id })
                                  }
                                >
                                  Remove association
                                </button>
                              )}
                          </div>
                        ))}
                        <h3>Available checks</h3>
                        {v.checks.map((c) => (
                          <div key={c.id} className="activity">
                            <span>
                              <strong>{c.name}</strong>
                              <small>
                                {c.minutes} min · {c.team} · {c.covers.length}{" "}
                                obligations{c.mandatory ? " · Mandatory" : ""}
                              </small>
                            </span>
                            {!rows.some((r) =>
                              r.history.some((e) => e.check === c.id),
                            ) &&
                              !Object.keys(v.work).length && (
                                <button
                                  onClick={() =>
                                    save("removeCheck", { check: c.id })
                                  }
                                >
                                  Remove check
                                </button>
                              )}
                          </div>
                        ))}
                      </section>
                    )}
                  </>
                )}
              </fieldset>
            </main>
          </>
        )
      )}
    </div>
  );
}
const root = createRoot(document.getElementById("root"));
view
  .getContext()
  .then((c) =>
    root.render(
      c.moduleKey === "verification-context" ? (
        <IssueBrief />
      ) : (
        <App context={c} />
      ),
    ),
  )
  .catch(() => root.render(<p>Open Pathway inside Jira.</p>));
