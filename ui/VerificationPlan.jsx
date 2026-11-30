import React, { useState } from "react";
import { F, Open } from "./Forms.jsx";
export function VerificationPlan({ v, run, call, save, onRecord }) {
  const [task, taskSet] = useState(null);
  const rows = v.rows,
    outstanding = rows.length - v.verified;
  return (
    <section>
      <div className="planOverview">
        <div className="planIntro">
          <h2>Verification plan</h2>
          <p>{v.plan.method} across confirmed checks and prerequisites.</p>
          <strong className="planMinutes">
            {v.plan.minutes} <span>person-min</span>
          </strong>
          <small>Estimated effort for the recommended work</small>
        </div>
        {v.plan.individualMinutes && (
          <div className="effortChart">
            <h3>Effort for the same coverage</h3>
            <div className="barLabel">
              <span>Individual checks</span>
              <strong>{v.plan.individualMinutes} min</strong>
            </div>
            <div className="barTrack" aria-hidden="true">
              <i />
            </div>
            <div className="barLabel">
              <span>Recommended plan</span>
              <strong>{v.plan.minutes} min</strong>
            </div>
            <div className="barTrack chosenBar" aria-hidden="true">
              <i
                style={{
                  width:
                    (100 * v.plan.minutes) / v.plan.individualMinutes + "%",
                }}
              />
            </div>
            <small>
              {v.plan.individualMinutes - v.plan.minutes} fewer estimated
              person-minutes
            </small>
          </div>
        )}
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
                .map((id) => rows.find((r) => r.id === id)?.branch)
                .join(" + ")}
            </p>
          </div>
          <div className="activityActions">
            {a.targets.length > 0 && (
              <button className="primary" onClick={() => onRecord(a.id)}>
                Record results
              </button>
            )}
            {v.work[a.token]?.key ? (
              <Open href={v.site + "/browse/" + v.work[a.token].key}>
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
            {rows.find((r) => task.a.covers.includes(r.id))?.issueKey}.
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
                This title will be visible to people who can see the Jira
                subtask.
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
                <p>Enable a subtask work type in this Jira project.</p>
              )}
              <label>
                <input name="me" type="checkbox" defaultChecked /> Assign to me
                (clear to use the project default)
              </label>
            </>
          )}
          <button
            className="primary"
            disabled={
              !v.work[task.a.token]?.pending &&
              !task.types.some((t) => t.subtask)
            }
          >
            Confirm Jira work
          </button>
        </form>
      )}
      <h3>Linked verification work</h3>
      {Object.values(v.work).length ? (
        Object.entries(v.work).map(([k, w]) => (
          <div className="entry" key={k}>
            {w.key ? (
              <Open href={v.site + "/browse/" + w.key}>{w.key}</Open>
            ) : w.pending ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save("task", {
                    token: k,
                    reconcile: new FormData(e.target).get("key"),
                  });
                }}
              >
                <strong>Recover a reserved Jira task</strong>
                <small>
                  Check the subtasks on{" "}
                  {w.parentKey || "the original Jira parent"} and enter the key
                  of the work already created.
                </small>
                <F label="Existing Jira subtask key">
                  <input required name="key" />
                </F>
                <button>Link existing task</button>
              </form>
            ) : (
              "Access restricted"
            )}
          </div>
        ))
      ) : (
        <small>Created tasks will appear here.</small>
      )}
    </section>
  );
}
