import { kvs, Filter, FilterConditions } from "@forge/kvs";
import { empty } from "./schema.js";
export const readEntry = (key) => kvs.entity("workspace").get(key);
export const rememberDiscovery = (key, ids) =>
  kvs.set(
    key,
    { ids, at: new Date().toISOString() },
    { ttl: { value: 15, unit: "MINUTES" } },
  );
export const recalledDiscovery = (key) => kvs.get(key);
export async function load(key) {
  const e = await readEntry(key);
  if (e && e.data.schema !== 1)
    throw Error("This workspace requires a newer version of Pathway.");
  return e?.data || empty();
}
export async function put(key, revision, data, ttl) {
  if (Buffer.byteLength(JSON.stringify(data)) > 85000)
    throw Error(
      "Workspace capacity reached. Start another journey for new evidence.",
    );
  const conditions = new Filter().and(
    "revision",
    revision
      ? FilterConditions.equalTo(revision)
      : FilterConditions.notExists(),
  );
  await kvs
    .transact()
    .set(
      key,
      { revision: revision + 1, data },
      { entityName: "workspace", conditions },
      ...(ttl ? [{ ttl: { value: 40, unit: "DAYS" } }] : []),
    )
    .execute();
}
export async function save(key, state, op) {
  const previous = state.revision;
  state.revision++;
  state.operations = [...state.operations.slice(-23), op];
  await put(key, previous, state);
}
export async function reserve(meter = "workspace", limit = 600) {
  if (process.env.PATHWAY_PAUSED === "1")
    throw Error("The app owner has paused usage.");
  const key = "meter-" + meter + "-" + new Date().toISOString().slice(0, 7),
    rev = (await readEntry(key))?.revision || 0;
  if (rev >= limit)
    throw Error(
      "This installation has reached its monthly " +
        meter +
        " limit (" +
        limit +
        ").",
    );
  await put(key, rev, { count: rev + 1 }, true);
}
