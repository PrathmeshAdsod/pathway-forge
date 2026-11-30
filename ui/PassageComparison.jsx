import React from "react";

// Separate the unchanged words at either end without rewriting the source.
function changedRange(previous, current) {
  const a = previous.match(/\s+|\S+/gu) || [];
  const b = current.match(/\s+|\S+/gu) || [];
  const limit = Math.min(a.length, b.length);
  let start = 0,
    end = 0;
  while (start < limit && a[start] === b[start]) start++;
  while (end < limit - start && a[a.length - end - 1] === b[b.length - end - 1])
    end++;
  return [a, b].map((tokens) => [
    tokens.slice(0, start).join(""),
    tokens.slice(start, tokens.length - end).join(""),
    tokens.slice(tokens.length - end).join(""),
  ]);
}
export function PassageComparison({ row }) {
  const sides = row.changed
    ? [
        {
          label: "Baseline",
          version: row.baseline.version,
          clause: row.baseline,
        },
        { label: "Current", version: row.version, clause: row.current },
      ]
    : [{ label: "Current", version: row.version, clause: row.current }];
  const edits =
    row.changed && changedRange(row.baseline.text, row.current.text);
  const headingChanged =
    row.changed &&
    (row.baseline.heading !== row.current.heading ||
      JSON.stringify(row.baseline.parents || []) !==
        JSON.stringify(row.current.parents || []));
  return (
    <div className={"passages" + (row.changed ? " changed" : "")}>
      {sides.map(({ label, version, clause }, i) => (
        <div key={label}>
          <small>
            {label} · {version}
          </small>
          {headingChanged && (
            <strong>
              {[...(clause.parents || []), clause.heading].join(" / ")}
            </strong>
          )}
          <p>
            {edits ? (
              <>
                {edits[i][0]}
                {edits[i][1] && <mark>{edits[i][1]}</mark>}
                {edits[i][2]}
              </>
            ) : (
              clause?.text ||
              "Passage missing, ambiguous or unsupported. Review the specification."
            )}
          </p>
        </div>
      ))}
    </div>
  );
}
