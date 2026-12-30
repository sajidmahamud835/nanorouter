import crypto from "crypto";
import { getTenantById } from "@/lib/db/repos/tenantsRepo.js";
import { createApiKey, getApiKeys } from "@/lib/db/repos/apiKeysRepo.js";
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

// GET: list only that tenant's keys. POST: issue another key for that tenant.
export async function GET(request, { params }) {
  if (!adminAuthorized(request)) return errorResponse(HTTP_STATUS.UNAUTHORIZED, "Admin key required");
  const { id } = await params;
  if (!await getTenantById(id)) return errorResponse(HTTP_STATUS.NOT_FOUND, "Tenant not found");
  const keys = await runWithTenant(id, () => getApiKeys());
  return Response.json({ keys: keys.map(({ key, ...rest }) => ({ ...rest, keyPreview: key.slice(0, 12) + "…" })) });
}

export async function POST(request, { params }) {
  if (!adminAuthorized(request)) return errorResponse(HTTP_STATUS.UNAUTHORIZED, "Admin key required");
  const { id } = await params;
  const tenant = await getTenantById(id);
  if (!tenant) return errorResponse(HTTP_STATUS.NOT_FOUND, "Tenant not found");
  let name;
  try { name = (await request.json())?.name?.trim() || tenant.name; } catch { name = tenant.name; }
  const machineId = crypto.randomBytes(8).toString("hex");
  const key = await runWithTenant(id, () => createApiKey(name, machineId));
  return Response.json({ apiKey: key.key }, { status: 201 });
}
