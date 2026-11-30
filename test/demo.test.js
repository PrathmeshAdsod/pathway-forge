import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { seed } from "../src/demo.js";
import { empty } from "../src/schema.js";
import { service } from "../src/service.js";

for (const scenario of ["returns", "exports"]) {
  test(
    scenario +
      " from interrupted onboarding through subtask, failed run, correction and engineer brief",
    async () => {
      let state = empty(),
        document,
        issueKeys = new Map(),
        dropResponse = true;
      const links = new Set();
      const store = {
        reserve: async () => {},
        load: async (key) =>
          structuredClone(key === "project-42-journey-1" ? state : empty()),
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
        types: async () => [
          { id: "3", subtask: false },
          { id: "7", subtask: true },
        ],
        spaces: async () => [{ id: "4" }],
        createFields: async () => [],
        createPage: async (_, title, html) => {
          document = {
            title,
            version: 1,
            clauses: [
              ...html.matchAll(/<h2>([^<]+)<\/h2><p>([^<]+)<\/p>/g),
            ].map(([, heading, text]) => ({ heading, text, supported: true })),
          };
          return { id: "88" };
        },
        createIssue: async (fields) => {
          if (fields.parent) {
            assert.equal(fields.parent.id, "100");
            return { id: "500" };
          }
          const id = String(100 + issueKeys.size);
          issueKeys.set(fields.labels[0], id);
          if (dropResponse) {
            dropResponse = false;
            throw Error("Interrupted after Jira accepted the item");
          }
          return { id };
        },
        issue: async (id) => ({
          id,
          key: "QA-" + id,
          fields: { project: { id: "42" } },
        }),
        findDemoIssue: async (_, marker) => issueKeys.get(marker),
        linkPage: async (item, page) => links.add(item + "/" + page),
        document: async () => document,
        editDemoClause: async (_, heading, before, after, version) => {
          assert.equal(version, document.version);
          const clause = document.clauses.find((c) => c.heading === heading);
          assert.equal(before, clause.text);
          clause.text = after;
          document.version++;
        },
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
      const app = service(port, store);
      const view = () => app.dispatch("view", {}, { ...ctx });
      const save = (action, data) =>
        app.dispatch(
          action,
          { ...data, revision: state.revision, op: randomUUID() },
          { ...ctx },
        );
      const initial = await view();
      assert.equal(initial.verified, 4);
      const first = initial.rows[0];
      await save("editExample", {
        row: first.id,
        stamp: first.stamp,
        after: first.current.text + " Revised.",
      });
      const after = await view();
      assert.deepEqual(
        after.rows.map((r) => r.status),
        ["Stale", "Stale", "Verified", "Verified"],
      );
      assert.equal(after.plan.minutes, 16);
      assert.equal(after.plan.individualMinutes, 24);
      const check = after.plan.activities[0];
      await save("task", { token: check.token, type: "7" });
      const observation = (index, result, supersedes = []) => ({
        row: after.rows[index].id,
        stamp: after.rows[index].stamp,
        result,
        supersedes,
        link: "https://example.org/qa/acceptance",
        note: "Fictional acceptance observation.",
      });
      const record = (results) =>
        save("evidence", {
          receipt: { check: check.id, build: after.build, results },
        });
      await record([observation(0, "pass"), observation(1, "fail")]);
      const failed = await view();
      assert.equal(failed.verified, 3);
      assert.equal(failed.plan.activities[0].id, check.id);
      assert.equal(failed.work[check.token].key, "QA-500");
      await record([
        observation(1, "pass", [
          failed.rows[1].history.find((e) => e.result === "fail").id,
        ]),
      ]);
      const complete = await view();
      assert.equal(complete.verified, 4);
      assert.equal(complete.plan.minutes, 0);
      assert.equal(
        complete.rows[1].history.find((e) => e.result === "fail").applicability,
        "Superseded",
      );
      const brief = await app.brief("500");
      assert.deepEqual(
        brief.journeys[0].obligations.map((r) => r.status),
        ["Verified", "Verified"],
      );
    },
  );
}
