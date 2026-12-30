import crypto from "node:crypto";
import { getAdapter } from "../driver.js";

export async function getTenants() {
  const db = await getAdapter();
  return db.all(`SELECT * FROM tenants ORDER BY createdAt ASC`);
}

export async function getTenantById(id) {
  const db = await getAdapter();
  return db.get(`SELECT * FROM tenants WHERE id = ?`, [id]);
}

export async function createTenant(name) {
  const db = await getAdapter();
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.run(`INSERT INTO tenants(id, name, isActive, createdAt) VALUES(?, ?, 1, ?)`, [id, name, createdAt]);
  return { id, name, isActive: 1, createdAt };
}

export async function setTenantActive(id, isActive) {
  const db = await getAdapter();
  db.run(`UPDATE tenants SET isActive = ? WHERE id = ?`, [isActive ? 1 : 0, id]);
  return getTenantById(id);
}
