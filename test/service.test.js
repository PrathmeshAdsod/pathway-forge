import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { service, graphEnabled } from "../src/service.js";
import { empty } from "../src/schema.js";
import { hash } from "../src/engine.js";
function fixture() {
  const data = new Map(),
    scope = {
      project: "42",
      site: "https://test.atlassian.net",
      cloud: "test",
      account: "tester",
    };
  const store = {
    reserve: async () => {},
    load: async (k) => structuredClone(data.get(k) || empty()),
    save: async (k, s, op) => {
      if ((data.get(k)?.revision || 0) !== s.revision)
        throw Error("Concurrent change");
      s.revision++;
      s.operations.push(op);
      data.set(k, structuredClone(s));
    },
  };
  let denied = false,
    created = 0,
    text = "Allow export for 9 hours.",
    network = false;
  const port = {
    project: async () => ({ id: "42", name: "Test", self: scope.site }),
    siteOrigin: async () => scope.site,
    canEdit: async () => {},
    issue: async (ref) => ({
      id: ref === "D-1" ? "11" : String(ref),
      key: "D-" + (ref === "99" ? 2 : 1),
      fields: { project: { id: "42" }, parent: { id: "11" } },
    }),
    document: async () => {
      if (denied) throw Object.assign(Error("Denied"), { status: 403 });
      return {
        title: "Export contract",
        version: 2,
        clauses: [
          {
            heading: "Lifetime",
            text,
            supported: true,
            fingerprint: hash("Lifetime", text),
          },
        ],
      };
    },
    types: async () => [{ id: "8", subtask: true }],
    createFields: async () => [],
    person: async () => ({ accountId: "me" }),
    createIssue: async () => {
      created++;
      if (network) throw Error("Connection interrupted");
      return { id: "99" };
    },
    workMarker: async () => ({ value: {} }),
  };
  const app = service(port, store);
  const invoke = (action, p = {}) => app.dispatch(action, p, { ...scope });
  const read = () => invoke("view");
  const write = async (action, p = {}) =>
    invoke(action, {
      ...p,
      revision: (await read()).revision,
      op: randomUUID(),
    });
  const setup = async () => {
    await write("settings", { name: "Tenant export", build: "server-13" });
    await write("row", {
      row: {
        branch: "Download",
        team: "Access",
        expected: "Expire the signed URL.",
        critical: true,
        issue: "D-1",
        source: { id: "27", kind: "page" },
        heading: "Lifetime",
        fingerprint: hash("Lifetime", text),
      },
    });
    let v = await read();
    await write("check", {
      check: {
        name: "Replay expired URL",
        team: "Access",
        minutes: 7,
        mandatory: false,
        covers: [v.rows[0].id],
      },
    });
    return read();
  };
  return {
    app,
    invoke,
    read,
    write,
    setup,
    port,
    store,
    scope,
    deny: () => (denied = true),
    change: () => (text = "Allow export for 2 hours."),
    breakNetwork: () => (network = true),
    created: () => created,
  };
}
test("Jira sources use the current key and graph provenance needs a caller-specific discovery receipt", async () => {
  const t = fixture();
  const getDocument = t.port.document;
  t.port.document = async () => ({
    ...(await getDocument()),
    issueKey: "SPEC-25",
  });
  const recalled = new Map();
  t.store.recalledDiscovery = async (key) => recalled.get(key);
  t.store.rememberDiscovery = async (key, ids) => recalled.set(key, { ids });
  t.store.readEntry = async () => ({ data: { enabled: true } });
  t.port.discover = async () => ({
    origin: "Teamwork Graph",
    items: [{ id: "11", key: "D-1" }],
  });
  await t.write("settings", { name: "Dispatch", build: "r1" });
  const input = {
    origin: "graph",
    row: {
      branch: "Open",
      team: "QA",
      expected: "Allow download",
      critical: false,
      issue: "D-1",
      source: { kind: "jira", id: "25" },
      heading: "Lifetime",
      fingerprint: hash("Lifetime", "Allow export for 9 hours."),
    },
  };
  await t.write("row", input);
  await t.invoke("discover", { graph: true });
  await t.write("row", input);
  const { rows } = await t.read();
  assert.equal(rows[0].origin, "User-confirmed work and passage");
  assert.match(rows[1].origin, /Teamwork Graph/);
  assert.equal(rows[1].sourceUrl, "https://test.atlassian.net/browse/SPEC-25");
  assert.equal(
    (await t.app.brief("D-1")).journeys[0].obligations[0].source,
    rows[1].sourceUrl,
  );
});
test("permission revocation conceals all stored material in UI and MCP", async () => {
  const t = fixture();
  await t.setup();
  t.deny();
  assert.deepEqual(await t.read(), { blocked: true, project: "Test" });
  assert.deepEqual((await t.app.brief("D-1")).journeys, []);
});
test("independent journeys and projects have separate storage keys", async () => {
  const t = fixture();
  await t.setup();
  assert.equal((await t.invoke("view", { slot: 2 })).name, "");
  assert.equal(
    (await t.app.dispatch("view", {}, { ...t.scope, project: "21" })).name,
    "",
  );
});
test("read-only external brief follows a real change in the adapter and checks build", async () => {
  const t = fixture(),
    v = await t.setup(),
    r = v.rows[0];
  const receipt = {
    build: v.build,
    check: v.checks[0].id,
    results: [
      {
        row: r.id,
        stamp: r.stamp,
        result: "pass",
        link: "https://qa.example/run/9",
        note: "Returned 410.",
      },
    ],
  };
  await t.write("import", { receipt });
  await t.write("import", { receipt });
  assert.equal((await t.read()).rows[0].history.length, 1);
  assert.equal(
    (await t.app.brief("D-1")).journeys[0].obligations[0].status,
    "Verified",
  );
  t.change();
  assert.equal(
    (await t.app.brief("D-1")).journeys[0].obligations[0].status,
    "Stale",
  );
  await assert.rejects(t.write("evidence", { receipt }), /requirement changed/);
});
test("two simultaneous mutations do not overwrite a winner", async () => {
  const t = fixture();
  const v = await t.setup();
  const results = await Promise.allSettled(
    ["a", "b"].map((n) =>
      t.invoke("settings", {
        name: n,
        build: v.build,
        revision: v.revision,
        op: randomUUID(),
      }),
    ),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
});
test("interrupted example reserves its slot and offers the owner a resume action", async () => {
  const t = fixture(),
    state = empty();
  state.seed = { owner: t.scope.account, scenario: "exports" };
  await t.store.save("project-42-journey-1", state, randomUUID());
  assert.deepEqual((await t.read()).pendingExample, { scenario: "exports" });
  assert.deepEqual(
    (await t.app.dispatch("view", {}, { ...t.scope, account: "other" }))
      .pendingExample,
    { scenario: null },
  );
  await assert.rejects(
    t.write("settings", { name: "Overwrite", build: "B" }),
    /example is being created/,
  );
});
test("a reserved subtask can be recovered after the build changes without a second create", async () => {
  const t = fixture(),
    v = await t.setup(),
    token = v.plan.activities[0].token;
  t.breakNetwork();
  await assert.rejects(t.write("task", { token, type: "8" }), /interrupted/);
  await t.write("settings", { name: v.name, build: "rc-next" });
  assert.notEqual((await t.read()).plan.activities[0].token, token);
  await assert.rejects(
    t.write("task", { token, reconcile: "99" }),
    /another verification request/,
  );
  t.port.workMarker = async () => ({ value: { token } });
  await t.write("task", { token, reconcile: "99" });
  assert.equal((await t.read()).work[token].key, "D-2");
  assert.equal((await t.app.brief("99")).journeys[0].obligations.length, 1);
  assert.equal(t.created(), 1);
});
test("correcting a confirmed obligation preserves the audit trail and invalidates prior observations", async () => {
  const t = fixture(),
    v = await t.setup(),
    r = v.rows[0];
  await t.write("evidence", {
    receipt: {
      check: v.checks[0].id,
      build: v.build,
      results: [
        {
          row: r.id,
          stamp: r.stamp,
          result: "pass",
          link: "https://qa.example/42",
          note: "Acceptance run.",
        },
      ],
    },
  });
  const row = {
    ...r,
    issue: r.issue,
    source: r.source,
    heading: r.baseline.heading,
    fingerprint: r.baseline.fingerprint,
    expected: "Reject expired URLs on the mobile endpoint.",
  };
  await t.write("reviseRow", { id: r.id, row });
  const changed = (await t.read()).rows[0];
  assert.equal(changed.status, "Stale");
  assert.equal(changed.history[0].applicability, "Earlier scope");
  assert.equal(changed.revisions[0].expected, r.expected);
  await assert.rejects(
    t.write("reviseRow", {
      id: r.id,
      row: { ...row, source: { kind: "page", id: "29" } },
    }),
    /same Jira item and source/,
  );
});
test("duplicate and concurrent Jira writes reserve before creating and return one key", async () => {
  const t = fixture(),
    v = await t.setup();
  const p = {
    token: v.plan.activities[0].token,
    type: "8",
    revision: v.revision,
    op: randomUUID(),
  };
  await Promise.allSettled([
    t.invoke("task", p),
    t.invoke("task", { ...p, op: randomUUID() }),
  ]);
  await t.invoke("task", p);
  assert.equal(t.created(), 1);
  assert.equal((await t.read()).work[p.token].key, "D-2");
});
test("uncertain Jira create stays reserved across retries", async () => {
  const t = fixture(),
    v = await t.setup();
  t.breakNetwork();
  const p = { token: v.plan.activities[0].token, type: "8" };
  await assert.rejects(t.write("task", p), /interrupted/);
  await assert.rejects(t.write("task", p), /reserved/);
  assert.equal(t.created(), 1);
});
test("rate limit halts work before source bodies and scope changes are checked", async () => {
  const t = fixture(),
    v = await t.setup();
  t.store.reserve = async () => {
    throw Error("Monthly limit");
  };
  await assert.rejects(t.read(), /Monthly limit/);
  assert.equal(graphEnabled("a", { PATHWAY_GRAPH_SITES: "a,b" }), true);
  assert.equal(graphEnabled("ab", { PATHWAY_GRAPH_SITES: "a,b" }), false);
});
