import { makeResolver } from "@forge/resolver";
import { z } from "zod";
import * as port from "./platform.js";
import * as storage from "./store.js";
import { service } from "./service.js";
import { seed } from "./demo.js";
const app = service(port, storage);
async function issuePanel({ context }) {
  if (!context.accountId || !context.extension?.issue?.id)
    throw Error("Open this brief from a signed-in Jira work item.");
  return app.brief(String(context.extension.issue.id));
}
async function workspace({ payload, context }) {
  const ctx = {
    project: context.extension?.project?.id,
    cloud: context.cloudId,
    site: context.siteUrl,
    account: context.accountId,
  };
  if (!ctx.account || !ctx.project)
    throw Error("Open Pathway in a signed-in Jira project.");
  try {
    const data = payload.data || {};
    const result =
      payload.action === "demo"
        ? await seed(port, storage, data, ctx)
        : await app.dispatch(payload.action, data, ctx);
    return { result };
  } catch (e) {
    if (String(e.code || e.message).includes("NEEDS_AUTHENTICATION")) throw e;
    if (e instanceof z.ZodError)
      return {
        error:
          "Check the form values. " +
          e.issues
            .map((i) => i.path.join(".") + " " + i.message)
            .join(" · ")
            .slice(0, 380),
      };
    if (e.message?.includes("transaction") || e.code?.includes?.("CONDITION"))
      return {
        error: "The workspace changed or storage is busy. Refresh and retry.",
      };
    return {
      error: e.message?.slice(0, 350) || "The request could not finish.",
    };
  }
}
export const handler = makeResolver({ workspace, issuePanel });
export const brief = async (payload) => app.brief(payload.issueKey);
