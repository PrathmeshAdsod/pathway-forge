import React, { useEffect, useState } from "react";
import { invoke } from "@forge/bridge";
import { Open } from "./Forms.jsx";
export function IssueBrief() {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [request, setRequest] = useState(0);
  useEffect(() => {
    let active = true;
    invoke("issuePanel")
      .then((value) => {
        if (active) setResult(value);
      })
      .catch((e) => {
        if (active) setError(e.message || "The brief could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, [request]);
  function refresh() {
    setResult(null);
    setError("");
    setRequest((n) => n + 1);
  }
  if (!result)
    return (
      <main className="shell">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button onClick={refresh}>Retry brief</button>
          </>
        ) : (
          <p role="status">Checking journey sources…</p>
        )}
      </main>
    );
  return (
    <main className="shell">
      <div className="line">
        <h2>{result.issue} verification brief</h2>
        <button onClick={refresh}>Refresh brief</button>
      </div>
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
