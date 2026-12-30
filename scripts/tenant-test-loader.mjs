function tryResolve(specifier, context, nextResolve) {
  try { return nextResolve(specifier, context); }
  catch { return nextResolve(specifier + ".js", context); }
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "uuid") return nextResolve("/app/scripts/uuid-shim.mjs", context);
  if (specifier.startsWith("open-sse/")) return tryResolve("/app/" + specifier, context, nextResolve);
  if (specifier.startsWith("@/")) return tryResolve("/app/src/" + specifier.slice(2), context, nextResolve);
  if (/^[a-z_]+\.js$/.test(specifier)) return tryResolve("node:" + specifier.replace(/\.js$/, ""), context, nextResolve);
  if (!specifier.startsWith(".") && !specifier.startsWith("/") && !specifier.startsWith("node:") && !specifier.startsWith("file:")) {
    return tryResolve("/app/node_modules/" + specifier, context, nextResolve);
  }
  return tryResolve(specifier, context, nextResolve);
}
