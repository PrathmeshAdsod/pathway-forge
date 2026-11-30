import test from "node:test";
import assert from "node:assert/strict";
import { seed } from "../src/demo.js";
import { empty } from "../src/schema.js";
import { evaluate } from "../src/engine.js";

test("a lost create response resumes both example domains without duplicating Jira work", async () => {
  for (const scenario of ["returns", "exports"]) {
    let state = empty(),
      document,
      issueKeys = new Map(),
      dropResponse = true;
    const links = new Set();
    const store = {
      reserve: async () => {},
      load: async () => structuredClone(state),
      save: async (_, s) => {
        assert.equal(s.revision, state.revision);
        s.revision++;
        state = structuredClone(s);
      },
    };
    const port = {
      project: async () => ({}),
      siteOrigin: async () => "https://example.atlassian.net",
      canEdit: async () => {},
      types: async () => [{ id: "3", subtask: false }],
      spaces: async () => [{ id: "4" }],
      createFields: async () => [],
      createPage: async (_, title, html) => {
        document = {
          title,
          version: 1,
          clauses: [...html.matchAll(/<h2>([^<]+)<\/h2><p>([^<]+)<\/p>/g)].map(
            ([, heading, text]) => ({ heading, text, supported: true }),
          ),
        };
        return { id: "88" };
      },
      createIssue: async (fields) => {
        const id = String(100 + issueKeys.size);
        issueKeys.set(fields.labels[0], id);
        if (dropResponse) {
          dropResponse = false;
          throw Error("Interrupted after Jira accepted the item");
        }
        return { id };
      },
      issue: async (id) => ({ id, key: "QA-" + id }),
      findDemoIssue: async (_, marker) => issueKeys.get(marker),
      linkPage: async (item, page) => links.add(item + "/" + page),
      document: async () => document,
    };
    const input = { slot: 1, scenario, type: "3", space: "4" },
      ctx = { project: "42", account: "reviewer" };
    await seed(port, store, input, ctx);
    await seed(port, store, input, ctx);
    await assert.rejects(
      seed(port, store, input, ctx),
      /Interrupted after Jira/,
    );
    for (let n = 0; n < 16 && !state.seed.done; n++)
      await seed(port, store, input, ctx);
    assert.equal((await seed(port, store, input, ctx)).done, true);
    assert.equal(issueKeys.size, 4);
    assert.equal(links.size, 4);
    assert.equal(state.evidence.length, 4);
    assert.match(state.evidence[0].link, /\/browse\/QA-100$/);
    const docs = new Map([["page/88", document]]);
    assert.equal(evaluate(state, docs).verified, 4);
    document.clauses[0].text += " Revised.";
    document.version++;
    const after = evaluate(state, docs);
    assert.deepEqual(
      after.rows.map((r) => r.status),
      ["Stale", "Stale", "Verified", "Verified"],
    );
    assert.equal(after.plan.minutes, 16);
  }
});
