import * as api from "@forge/api";
import { route } from "@forge/api";
import { clauses, fingerprint } from "./engine.js";
import { id, issueRef } from "./schema.js";

export class Upstream extends Error {
  constructor(service, status) {
    super(
      status === 429
        ? service + " is rate limited. Wait before refreshing."
        : service + " returned " + status + ". Check access and try again.",
    );
    this.status = status;
  }
}
async function read(response, service) {
  const r = await response;
  if (!r.ok) throw new Upstream(service, r.status);
  return r.status === 204 ? {} : r.json();
}
const headers = {
  "Content-Type": "application/json",
  Accept: "application/json",
};
const jira = (path, body) =>
  read(
    api
      .asUser()
      .requestJira(
        path,
        body ? { method: "POST", headers, body: JSON.stringify(body) } : {},
      ),
    "Jira",
  );
const wiki = (path, body) =>
  read(
    api
      .asUser()
      .requestConfluence(
        path,
        body ? { method: "POST", headers, body: JSON.stringify(body) } : {},
      ),
    "Confluence",
  );
export const project = (pid) =>
  jira(route`/rest/api/3/project/${id.parse(pid)}`);
export async function siteOrigin() {
  const info = await jira(route`/rest/api/3/serverInfo`);
  const u = new URL(info.baseUrl);
  if (u.protocol !== "https:")
    throw Error("A secure Jira site URL is required.");
  return u.origin;
}
export async function canEdit(pid) {
  const r = await jira(
    route`/rest/api/3/mypermissions?projectId=${id.parse(pid)}&permissions=EDIT_ISSUES`,
  );
  if (!r.permissions?.EDIT_ISSUES?.havePermission)
    throw Error("Editing this journey requires Edit Issues in the project.");
}
export async function canAdmin(pid) {
  const r = await jira(
    route`/rest/api/3/mypermissions?projectId=${id.parse(pid)}&permissions=ADMINISTER`,
  );
  if (!r.permissions?.ADMINISTER?.havePermission)
    throw Error("A Jira site administrator must configure graph discovery.");
}
export const issue = (ref) =>
  jira(
    route`/rest/api/3/issue/${issueRef.parse(ref)}?fields=summary,description,project,updated,assignee,parent,issuelinks`,
  );
export async function document(ref, getIssue = issue) {
  let doc, title, version, issueKey;
  if (ref.kind === "jira") {
    const r = await getIssue(ref.id);
    doc = r.fields.description;
    title = r.fields.summary;
    issueKey = r.key;
    version = r.fields.updated;
  } else {
    const r = await wiki(
      route`/wiki/api/v2/pages/${id.parse(ref.id)}?body-format=atlas_doc_format`,
    );
    if (String(r.id) !== ref.id || r.status !== "current")
      throw new Upstream("Confluence", 404);
    const raw = r.body?.atlas_doc_format?.value;
    if (typeof raw !== "string" || raw.length > 180000)
      throw Error("This page exceeds the supported document format or size.");
    doc = JSON.parse(raw);
    title = r.title;
    version = r.version.number;
  }
  return {
    title,
    ...(issueKey ? { issueKey } : {}),
    version,
    clauses: clauses(doc).map((c) => ({ ...c, fingerprint: fingerprint(c) })),
  };
}
export async function searchItems(pid, cursor) {
  const r = await jira(route`/rest/api/3/search/jql`, {
    jql: "project = " + id.parse(pid) + " ORDER BY updated DESC",
    fields: ["summary"],
    maxResults: 12,
    ...(cursor ? { nextPageToken: cursor } : {}),
  });
  return {
    items: (r.issues || []).map((i) => ({
      id: i.id,
      key: i.key,
      title: i.fields.summary,
    })),
    cursor: r.nextPageToken || null,
  };
}
export async function discover(pid, cloud, mode, cursor) {
  if (mode === "graph" && !cursor) {
    const operation = "Pathway_journeyScope";
    let reason = "No project membership edges were available.";
    const prefix = "ari:cloud:jira:" + cloud + ":";
    try {
      const r = await read(
        api
          .asUser()
          .requestTeamworkGraph(
            `query Pathway_journeyScope($spaceAri: ID!) {jiraSpaceWorkItems(spaceAri: $spaceAri, first: 12) {edges {node {... on JiraWorkItem {id key summary}}} pageInfo {hasNextPage}}}`,
            { spaceAri: prefix + "project/" + id.parse(pid) },
            operation,
          ),
        "Teamwork Graph",
      );
      const set = r.data?.jiraSpaceWorkItems;
      if (r.errors?.length) {
        const code = r.errors[0]?.extensions?.code;
        reason =
          "Graph rejected the query" +
          (/^[A-Z_]{2,60}$/.test(code) ? " (" + code + ")" : "") +
          ".";
      }
      if (!r.errors?.length && Array.isArray(set?.edges)) {
        const items = set.edges
          .map((e) => e?.node)
          .filter(
            (n) =>
              n?.id.startsWith(prefix + "issue/") &&
              /^\d+$/.test(n.id.split("/").pop()),
          )
          .map((n) => ({
            id: n.id.split("/").pop(),
            key: n.key,
            title: n.summary,
          }));
        if (items.length)
          return {
            origin: "Teamwork Graph",
            items,
            more: set.pageInfo?.hasNextPage,
            notice:
              "Project membership discovered through jiraSpaceWorkItems. Confirm which items belong to the journey.",
          };
      }
    } catch (e) {
      if (String(e.code || e.message).includes("NEEDS_AUTHENTICATION")) throw e;
      reason = e.status
        ? "Graph returned HTTP " + e.status + "."
        : "Graph service unavailable.";
    }
    return {
      ...(await searchItems(pid)),
      origin: "Jira REST",
      notice: reason + " Showing project work from Jira.",
    };
  }
  return {
    ...(await searchItems(pid, cursor)),
    origin: "Jira REST",
    notice: "Project work from Jira search.",
  };
}
export async function connections(ref, site) {
  const r = await issue(ref);
  const links = await jira(route`/rest/api/3/issue/${r.id}/remotelink`);
  const pages = [];
  for (const link of links.slice(0, 40)) {
    try {
      const u = new URL(link.object.url);
      if (u.origin !== new URL(site).origin) continue;
      const pid =
        u.pathname.match(
          /^\/wiki\/(?:spaces\/[^/]+\/pages|pages)\/(\d+)(?:\/|$)/,
        )?.[1] ||
        (u.pathname === "/wiki/pages/viewpage.action"
          ? u.searchParams.get("pageId")
          : null);
      if (pid && id.safeParse(pid).success)
        pages.push({ id: pid, title: "Linked Confluence page " + pid });
    } catch {
      /* Ignore unsupported remote links. */
    }
  }
  return {
    issue: { id: r.id, key: r.key, title: r.fields.summary },
    pages,
    related: [
      r.fields.parent,
      ...(r.fields.issuelinks || []).map(
        (l) => l.outwardIssue || l.inwardIssue,
      ),
    ]
      .filter(Boolean)
      .slice(0, 16)
      .map((i) => ({ id: i.id, key: i.key, title: i.fields.summary })),
  };
}
export async function spaces() {
  const r = await wiki(route`/wiki/api/v2/spaces?status=current&limit=50`);
  return r.results.map((s) => ({ id: s.id, name: s.name }));
}
export async function types(pid) {
  const r = await jira(
    route`/rest/api/3/issue/createmeta/${id.parse(pid)}/issuetypes?maxResults=100`,
  );
  return (r.issueTypes || r.values || []).map((t) => ({
    id: t.id,
    name: t.name,
    subtask: t.subtask,
  }));
}
export async function createFields(pid, type, provided) {
  const r = await jira(
    route`/rest/api/3/issue/createmeta/${pid}/issuetypes/${id.parse(type)}?maxResults=100`,
  );
  const fields = r.fields || r.values || [];
  if (r.total > fields.length)
    throw Error("More than 100 create fields. Select another issue type.");
  const missing = fields.filter(
    (f) =>
      f.required &&
      !f.hasDefaultValue &&
      !provided.includes(f.fieldId || f.key),
  );
  if (missing.length)
    throw Error(
      "This issue type requires " +
        missing.map((f) => f.name).join(", ") +
        ". Choose another type or configure defaults in Jira.",
    );
  return fields;
}
export const person = () => jira(route`/rest/api/3/myself`);
export const createIssue = (fields, properties) =>
  jira(route`/rest/api/3/issue`, { fields, properties });
export const createPage = (spaceId, title, html) =>
  wiki(route`/wiki/api/v2/pages`, {
    spaceId,
    status: "current",
    title,
    body: { representation: "storage", value: html },
  });
export async function editDemoClause(pid, heading, before, after, version) {
  const path = route`/wiki/api/v2/pages/${id.parse(pid)}`;
  const page = await wiki(
    route`/wiki/api/v2/pages/${pid}?body-format=atlas_doc_format`,
  );
  if (page.status !== "current" || page.version.number !== version)
    throw Error("The specification changed. Refresh first.");
  const doc = JSON.parse(page.body.atlas_doc_format.value);
  const hits = doc.content
    .map((n, i) =>
      n.type === "heading" && n.content?.map((x) => x.text).join("") === heading
        ? i
        : -1,
    )
    .filter((i) => i >= 0);
  const paragraph = doc.content[hits[0] + 1];
  if (
    hits.length !== 1 ||
    paragraph?.type !== "paragraph" ||
    paragraph.content?.length !== 1 ||
    paragraph.content[0].text !== before
  )
    throw Error("Edit this passage in Confluence, then refresh.");
  paragraph.content[0].text = after;
  return read(
    api.asUser().requestConfluence(path, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        id: pid,
        title: page.title,
        status: "current",
        version: {
          number: version + 1,
          message: "Pathway sample clause edit",
        },
        body: {
          representation: "atlas_doc_format",
          value: JSON.stringify(doc),
        },
      }),
    }),
    "Confluence",
  );
}
export const linkPage = (issueId, pageId, site) =>
  jira(route`/rest/api/3/issue/${issueId}/remotelink`, {
    globalId: "pathway-page-" + pageId,
    object: {
      title: "Journey specification",
      url: new URL("/wiki/pages/viewpage.action?pageId=" + pageId, site).href,
    },
  });
export const workMarker = (ref) =>
  jira(
    route`/rest/api/3/issue/${issueRef.parse(ref)}/properties/pathway.receipt`,
  );
export async function findDemoPage(space, title) {
  const r = await wiki(
    route`/wiki/api/v2/pages?space-id=${space}&title=${title}&status=current&limit=2`,
  );
  return r.results.length === 1 ? r.results[0].id : null;
}
export async function findDemoIssue(pid, marker) {
  const r = await jira(route`/rest/api/3/search/jql`, {
    jql: "project = " + id.parse(pid) + ' AND labels = "' + marker + '"',
    fields: ["labels"],
    maxResults: 2,
  });
  return r.issues?.length === 1 ? r.issues[0].id : null;
}
