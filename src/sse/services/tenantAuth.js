import { extractClientApiKey } from "./keyAccess.js";
import { getApiKeyByKey } from "@/lib/db/repos/apiKeysRepo.js";
import { getTenantById } from "@/lib/db/repos/tenantsRepo.js";
import { runWithTenant } from "@/lib/db/tenantContext.js";
import { errorResponse } from "open-sse/utils/error.js";
import { HTTP_STATUS } from "open-sse/config/runtimeConfig.js";

/**
 * Bind a /v1 request to the tenant that owns its API key.
 * Root keys (tenantId null) stay unrestricted for admin/platform clients.
 * With TENANT_MODE=1, an unknown key or disabled tenant is rejected.
 */
export async function withRequestTenant(request, fn) {
  const rawKey = extractClientApiKey(request);
  const record = rawKey ? await getApiKeyByKey(rawKey) : null;
  if (record?.tenantId) {
    const tenant = await getTenantById(record.tenantId);
    if (!tenant || tenant.isActive !== 1) {
      return errorResponse(HTTP_STATUS.FORBIDDEN, "Tenant inactive or not found");
    }
    return runWithTenant(tenant.id, fn);
  }
  if (process.env.TENANT_MODE === "1" && (!record || record.isActive === 0)) {
    return errorResponse(HTTP_STATUS.UNAUTHORIZED, "Valid API key required");
  }
  return runWithTenant(null, fn);
}
