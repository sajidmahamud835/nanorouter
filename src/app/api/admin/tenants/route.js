import crypto from "crypto";
import { createTenant, getTenants, getTenantById } from "@/lib/db/repos/tenantsRepo.js";
import { createApiKey } from "@/lib/db/repos/apiKeysRepo.js";
import { runWithTenant } from "@/lib/db/tenantContext.js";
import { errorResponse } from "open-sse/utils/error.js";
import { HTTP_STATUS } from "open-sse/config/runtimeConfig.js";

function adminAuthorized(request) {
  const expected = process.env.NANO_ADMIN_KEY;
  if (!expected) return false;
  const got = request.headers.get("x-admin-key") || "";
  const a = Buffer.from(got), b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function GET(request) {
  if (!adminAuthorized(request)) return errorResponse(HTTP_STATUS.UNAUTHORIZED, "Admin key required");
  return Response.json({ tenants: await getTenants() });
}

// POST { name } -> creates tenant + one API key, returned once.
export async function POST(request) {
  if (!adminAuthorized(request)) return errorResponse(HTTP_STATUS.UNAUTHORIZED, "Admin key required");
  let name;
  try { name = (await request.json())?.name?.trim(); } catch {}
  if (!name || name.length > 120) return errorResponse(HTTP_STATUS.BAD_REQUEST, "Invalid tenant name");
  const tenant = await createTenant(name);
  const machineId = crypto.randomBytes(8).toString("hex");
  const key = await runWithTenant(tenant.id, () => createApiKey(name, machineId));
  return Response.json({ tenant, apiKey: key.key }, { status: 201 });
}
