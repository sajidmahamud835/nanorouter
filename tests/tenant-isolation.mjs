import assert from "node:assert/strict";
import { createTenant, setTenantActive } from "@/lib/db/repos/tenantsRepo.js";
import { createApiKey, getApiKeys, getApiKeyByKey } from "@/lib/db/repos/apiKeysRepo.js";
import { makeKv } from "@/lib/db/helpers/kvStore.js";
import { getSettings, updateSettings } from "@/lib/db/repos/settingsRepo.js";
import { getProviderConnections } from "@/lib/db/repos/connectionsRepo.js";
import { getCombos } from "@/lib/db/repos/combosRepo.js";
import { runWithTenant } from "@/lib/db/tenantContext.js";
import { withRequestTenant } from "@/sse/services/tenantAuth.js";

const A = await createTenant("tenant-A");
const B = await createTenant("tenant-B");
const keyA = await runWithTenant(A.id, () => createApiKey("A key", "a".repeat(16)));
const keyB = await runWithTenant(B.id, () => createApiKey("B key", "b".repeat(16)));
assert.equal((await getApiKeyByKey(keyA.key)).tenantId, A.id);
assert.equal((await runWithTenant(A.id, () => getApiKeys())).length, 1);
assert.equal((await runWithTenant(B.id, () => getApiKeys()))[0].id, keyB.id);
assert.ok((await getApiKeys()).length >= 2, "admin sees all keys");

const rootKv = makeKv("testScope");
await rootKv.set("shared", "root");
await rootKv.set("override", "root");
await runWithTenant(A.id, () => makeKv("testScope").set("override", "A"));
await runWithTenant(B.id, () => makeKv("testScope").set("override", "B"));
assert.equal(await runWithTenant(A.id, () => makeKv("testScope").get("shared")), "root");
assert.equal(await runWithTenant(A.id, () => makeKv("testScope").get("override")), "A");
assert.equal(await runWithTenant(B.id, () => makeKv("testScope").get("override")), "B");
assert.equal(await runWithTenant(A.id, () => makeKv("testScope").getAll().override), "A");
assert.equal(await rootKv.get("override"), "root", "tenant write cannot touch root");

await runWithTenant(A.id, () => updateSettings({ tenantTag: "A-only" }));
assert.equal((await runWithTenant(A.id, () => getSettings())).tenantTag, "A-only");
assert.equal((await runWithTenant(B.id, () => getSettings())).tenantTag, undefined);
assert.equal((await getSettings()).tenantTag, undefined);
assert.deepEqual((await runWithTenant(A.id, () => getCombos())).map(c => c.name).sort(), ["auto", "coding"]);
assert.ok((await runWithTenant(A.id, () => getProviderConnections())).length > 0, "shared provider baseline");

const req = (k) => ({ headers: { get: (n) => n.toLowerCase() === "authorization" ? `Bearer ${k}` : null } });
assert.equal(await withRequestTenant(req(keyA.key), () => "ok-A"), "ok-A");
assert.equal(await withRequestTenant(req(keyB.key), () => "ok-B"), "ok-B");
assert.equal((await withRequestTenant(req("sk-invalid"), () => "bad")).status, 401);
await setTenantActive(B.id, false);
assert.equal((await withRequestTenant(req(keyB.key), () => "bad")).status, 403);
console.log("TENANT ISOLATION OK: 2 tenants, keys/KV/settings isolated, shared baseline, inactive/invalid denied");
