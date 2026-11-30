import React, { useEffect, useState } from "react";
import { invoke } from "@forge/bridge";
import { Open } from "./Forms.jsx";
export function IssueBrief() {
  const [result, set] = useState(null),
    [error, fail] = useState("");
  useEffect(() => {
    invoke("issuePanel")
      .then(set)
      .catch((e) => fail(e.message));
  }, []);
  if (error) return <p role="alert">{error}</p>;
  if (!result) return <p role="status">Checking journey sources…</p>;
  return (
    <main className="shell">
      <h2>{result.issue} verification brief</h2>
      {!result.journeys.length && (
        <p>
          No accessible journey obligations reference this item. Open Pathway in
          the Jira project to connect a branch.
        </p>
      )}
      {result.journeys.map((j, i) => (
        <section key={i}>
          <h3>
            {j.journey} · {j.build}
          </h3>
          {j.obligations.map((r, n) => (
            <div className="entry" key={n}>
              <strong>
                {r.branch} · {r.status}
              </strong>
              <p>{r.expected}</p>
              <blockquote>
                {r.current || "Review the source passage."}
              </blockquote>
              <Open href={r.source}>Source revision {r.revision}</Open>
            </div>
          ))}
          {j.checks.map((c, n) => (
            <p key={n}>
              {c.name} · {c.team} · {c.minutes} min
            </p>
          ))}
        </section>
      ))}
    </main>
  );
}
