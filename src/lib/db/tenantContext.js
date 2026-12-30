import { AsyncLocalStorage } from "node:async_hooks";

const store = new AsyncLocalStorage();

export function getTenantId() {
  return store.getStore()?.tenantId ?? null;
}

export function runWithTenant(tenantId, fn) {
  return store.run({ tenantId: tenantId || null }, fn);
}

/** KV scope for current tenant; falls back to global scope for root/admin. */
export function tenantScope(scope) {
  const t = getTenantId();
  return t ? `t:${t}:${scope}` : scope;
}

/** Shared-baseline predicate: tenant sees own rows plus root rows (NULL). */
export function tenantWhere(column = "tenantId", alias = "") {
  const t = getTenantId();
  if (!t) return "";
  const c = alias ? `${alias}.${column}` : column;
  return ` AND (${c} = ? OR ${c} IS NULL)`;
}

export function tenantParams(...rest) {
  const t = getTenantId();
  return t ? [t, ...rest] : rest;
}

/** Strict predicate: only rows owned by the current tenant. */
export function tenantOwnWhere(column = "tenantId") {
  return getTenantId() ? ` AND ${column} = ?` : "";
}
