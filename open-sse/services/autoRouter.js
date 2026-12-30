/**
 * "auto" combo strategy — heuristic cost + task + capability scoring.
 *
 * Orders a combo's candidate models so the most appropriate one (cheapest
 * capable model for the task) is tried first. The combo's existing fallback
 * loop still runs afterwards, so an ordering mistake degrades to plain
 * fallback rather than a failure.
 *
 * Pure: reads only the static provider pricing/capability tables (and their
 * synced list-price overlays). No DB, no network, no external service.
 */

import { getPricingForModel } from "../providers/pricing.js";
import { getCapabilitiesForModel } from "../providers/capabilities.js";

const HARD_CAPS = ["vision", "pdf", "audioInput", "videoInput"];
// Cost used when a model has no pricing entry. Keeps an unknown (often
// premium) model from masquerading as free and outranking a real $0 model.
const UNKNOWN_COST = 8;
// Hermes-class clients carry a large system prompt + tool schemas, so "auto"
// must not fall back to a tiny-context model even for short prompts.
const MIN_CONTEXT = 65536;

function splitModel(modelStr) {
  if (typeof modelStr !== "string") return { provider: "", model: "" };
  const slash = modelStr.indexOf("/");
  return slash > 0
    ? { provider: modelStr.slice(0, slash), model: modelStr.slice(slash + 1) }
    : { provider: "", model: modelStr };
}

function textFromContent(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part?.type === "text" && typeof part.text === "string") return part.text;
        return "";
      })
      .filter(Boolean)
      .join(" ");
  }
  return "";
}

/** Rough character count of the request's input (prompt + system + tools). */
export function estimateInputChars(body) {
  if (!body || typeof body !== "object") return 0;
  try {
    const parts = [];
    if (body.messages) parts.push(JSON.stringify(body.messages));
    if (body.input) parts.push(JSON.stringify(body.input));
    if (body.system) parts.push(JSON.stringify(body.system));
    if (typeof body.prompt === "string") parts.push(body.prompt);
    if (body.tools) parts.push(JSON.stringify(body.tools));
    return parts.join("").length;
  } catch {
    return 0;
  }
}

/** Latest user turn text (truncated) — used for task classification. */
export function lastUserText(body, maxChars = 4000) {
  if (!body || typeof body !== "object") return "";
  const messages = Array.isArray(body.messages) ? body.messages : null;
  if (messages && messages.length > 0) {
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg?.role === "user" || (!msg?.role && msg?.content)) {
        const text = textFromContent(msg.content ?? msg.text);
        if (text && text.trim()) return text.trim().slice(0, maxChars);
      }
    }
    const last = messages[messages.length - 1];
    const t = textFromContent(last?.content ?? last?.text);
    if (t) return t.trim().slice(0, maxChars);
  }
  if (typeof body.prompt === "string" && body.prompt.trim()) return body.prompt.trim().slice(0, maxChars);
  if (typeof body.input === "string" && body.input.trim()) return body.input.trim().slice(0, maxChars);
  return "";
}

/** Hard input modalities required by the current user turn. */
export function detectNeededCaps(body) {
  const needs = new Set();
  if (!body || typeof body !== "object") return needs;
  const messages = Array.isArray(body.messages) ? body.messages
    : (Array.isArray(body.input) ? body.input : null);
  if (!messages) return needs;

  // Scan only the trailing user turn so history media doesn't pin the combo.
  const isAssistant = (r) => r === "assistant" || r === "model";
  let start = messages.length - 1;
  while (start >= 0 && !isAssistant(messages[start]?.role)) start--;

  for (let i = start + 1; i < messages.length; i++) {
    const msg = messages[i];
    const content = msg?.content;
    if (Array.isArray(content)) {
      for (const part of content) {
        if (!part || typeof part === "string") continue;
        const type = part.type;
        if (type === "image_url" || type === "image" || type === "input_image") needs.add("vision");
        else if (type === "input_audio" || type === "audio_url") needs.add("audioInput");
        else if (type === "file" || type === "document") needs.add("pdf");
      }
    }
    const raw = typeof content === "string" ? content : "";
    if (raw.includes("data:image/")) needs.add("vision");
    if (raw.includes("data:audio/")) needs.add("audioInput");
    if (raw.includes("data:application/pdf")) needs.add("pdf");
  }
  return needs;
}

/**
 * Classify the request into a coarse task class.
 * @returns {{ task: "code"|"reason"|"long"|"chat", long: boolean }}
 */
export function classifyTask(prompt, body) {
  const p = (prompt || "").toLowerCase();
  // Tool availability constrains eligibility, not user intent.
  const codeSignals = [
    "```", "function ", "def ", "class ", "import ", "const ", "select ", "<html",
    ".js", " bug", "debug", "refactor", "unit test", "compile", "stack trace",
    "traceback", "regex", " npm ", " pip ", "git ", "api", "json", "sql",
  ];
  const reasonSignals = [
    "prove", "derive", "calculate", "step by step", "step-by-step", "algorithm",
    "complexity", "equation", "logic", "reason", "explain why", "analyze",
  ];
  const long = (prompt || "").length > 3000;
  const codeHit = codeSignals.some((s) => p.includes(s));
  const reasonHit = reasonSignals.some((s) => p.includes(s));
  if (codeHit) return { task: "code", long };
  if (reasonHit) return { task: "reason", long };
  if (long) return { task: "long", long: true };
  return { task: "chat", long };
}

function modelTraits(provider, model, caps, cost) {
  const id = `${provider}/${model}`.toLowerCase();
  const isCoder = /coder|codex|starcoder|devstral|deepseek|qwen.*code|code-/.test(id);
  const isReasoning = /reason|think|gpt-oss|nemotron|glm|\bsol\b|astra|terra|luna|o\d/.test(id);
  // "free" only when the id says so or the price table explicitly bills $0.
  const isFree = /free/.test(id) || (cost !== null && cost <= 0);
  const ctx = caps.contextWindow || 0;
  return { isCoder, isReasoning, isFree, ctx };
}

function priceCost(price) {
  if (!price || typeof price !== "object") return null;
  const hasIn = typeof price.input === "number";
  const hasOut = typeof price.output === "number";
  if (!hasIn && !hasOut) return null;
  return (price.input || 0) + (price.output || 0);
}

/**
 * Score and order combo models. Higher score = tried first.
 * @param {{ body: object, models: string[], log?: object }} opts
 * @returns {string[]} ordered models
 */
export function scoreModels({ body, models }) {
  const text = lastUserText(body);
  const { task, long } = classifyTask(text, body);
  const needs = detectNeededCaps(body);
  const wantsTools = Array.isArray(body?.tools) && body.tools.length > 0;
  // Context window the request actually needs: prompt + tool schemas + the
  // requested output, with a margin. Reserved output is capped so a very large
  // max_tokens doesn't disqualify every model.
  const estInputTokens = Math.ceil(estimateInputChars(body) / 4) + (wantsTools ? 400 : 0);
  const maxOut = Number(body?.max_tokens || body?.max_completion_tokens || 0) || 0;
  const reservedOut = Math.min(maxOut, 32000);
  const requiredContext = Math.max(MIN_CONTEXT, Math.ceil(estInputTokens * 1.2) + reservedOut + 512);

  const rows = (models || []).map((m, i) => {
    const { provider, model } = splitModel(m);
    const caps = getCapabilitiesForModel(provider, model) || {};
    let price = null;
    try {
      price = getPricingForModel(provider, model);
      if (!price && model.endsWith("[1m]")) price = getPricingForModel(provider, model.slice(0, -4));
    } catch { price = null; }
    const cost = priceCost(price);
    const t = modelTraits(provider, model, caps, cost);
    const effCost = t.isFree ? 0 : (cost ?? UNKNOWN_COST);

    let score = 0;

    // Capability gate: missing a required hard modality is disqualifying —
    // demote hard but keep for fallback (a capable model may still fail later).
    const missingHard = [...needs].filter((c) => HARD_CAPS.includes(c) && caps[c] !== true);
    if (missingHard.length) score -= 1000 * missingHard.length;

    // A request carrying tools is only usable by a model that declares tool
    // support — anything not explicitly `true` is a liability.
    if (wantsTools && caps.tools !== true) score -= 800;

    // The chosen model must fit the request; a window smaller than
    // prompt+output is unusable and must never win on cost.
    if (t.ctx > 0 && t.ctx < requiredContext) score -= 900;

    // Cost — cheaper is better. Scaled so premium models lose to cheap ones.
    score += -Math.min(effCost, 100) * 0.5;

    // Task fit.
    if (task === "code") {
      // Task-fit dominates cost here: a coder beats a cheap generic model.
      if (t.isCoder) score += 40;
      if (t.isReasoning) score += 10;
    } else if (task === "reason") {
      if (t.isReasoning) score += 35;
      if (t.isCoder) score += 8;
    } else if (task === "long") {
      if (t.ctx >= 200000) score += 25;
      else if (t.ctx >= 128000) score += 10;
    } else {
      // Simple chat: strongly prefer free/cheap; don't reward premium reasoning.
      if (t.isFree) score += 25;
    }

    // A request that needs long context on a model just above the floor: mild extra nudge.
    if (long && t.ctx > 0 && t.ctx < Math.max(requiredContext, 128000)) score -= 40;

    // Hard eligibility: a seat that fails a requirement is EXCLUDED from routing
    // (not merely ranked lower), so "auto" never falls back onto a model that
    // cannot carry the request (wrong modalities, no tool support, or a window
    // smaller than prompt+output).
    const eligible = missingHard.length === 0
      && (!wantsTools || caps.tools === true)
      && (t.ctx === 0 || t.ctx >= requiredContext);

    return { m, i, score, eligible };
  });

  rows.sort((a, b) => (b.score - a.score) || (a.i - b.i));
  // Prefer only eligible seats; degrade to the full ordered list only when
  // nothing qualifies (so an impossible request still gets a best-effort try).
  const eligibleRows = rows.filter((r) => r.eligible);
  return (eligibleRows.length ? eligibleRows : rows).map((r) => r.m);
}

/**
 * Combo strategy entry point. Returns the ordered candidate list; never throws.
 * @param {{ body: object, models: string[], log?: object }} opts
 * @returns {Promise<string[]>}
 */
export async function orderByAuto({ body, models, log }) {
  if (!Array.isArray(models) || models.length <= 1) return models || [];
  try {
    const ordered = scoreModels({ body, models });
    log?.info?.("COMBO", `auto-router ordered [${ordered.join(", ")}]`);
    return ordered;
  } catch (err) {
    log?.warn?.("COMBO", `auto-router error, using original order: ${err?.message || String(err)}`);
    return models;
  }
}
