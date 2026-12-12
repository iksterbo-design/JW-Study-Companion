/**
 * Dual-mode study outliner.
 * Ollama qwen3.5:9b at http://127.0.0.1:11434, Hermes at http://127.0.0.1:8642.
 * Timeouts, unreachable endpoints, and a forced offline engine use a deterministic outline.
 */

export const OLLAMA_ORIGIN = "http://127.0.0.1:11434";
export const OLLAMA_MODEL = "qwen3.5:9b";
export const HERMES_ORIGIN = "http://127.0.0.1:8642";
export const HERMES_MODEL = "hermes3";
export const PROBE_TIMEOUT_MS = 1500;
export const GENERATE_TIMEOUT_MS = 20000;

const ENGINES = ["auto", "ollama", "hermes", "offline"];

export function studyEndpoint(origin, role) {
  let url;
  try {
    url = new URL(origin);
  } catch (error) {
    throw new Error("Study endpoint is not a URL.");
  }
  if (url.protocol !== "http:") throw new Error("Study endpoint must use http.");
  if (url.hostname !== "127.0.0.1") throw new Error("Study endpoint must stay on 127.0.0.1.");
  const port = Number(url.port);
  const allowed = role === "ollama" ? port === 11434 : port === 8642;
  if (!allowed) throw new Error("Study endpoint port is not available to this desk.");
  return url.origin;
}

export function resolveEngine(preference, probe) {
  const pref = ENGINES.indexOf(preference) >= 0 ? preference : "auto";
  const ollamaReady = probe && probe.ollama === "ready";
  const hermesReady = probe && probe.hermes === "ready";
  if (pref === "offline") return "offline";
  if (pref === "ollama") return ollamaReady ? "ollama" : "offline";
  if (pref === "hermes") return hermesReady ? "hermes" : "offline";
  if (ollamaReady) return "ollama";
  if (hermesReady) return "hermes";
  return "offline";
}

export async function probeTelemetry(signal) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { ollama: "offline", hermes: "offline", checkedAt: Date.now() };
  }
  const [ollama, hermes] = await Promise.all([
    probeOllama(signal),
    probeHermes(signal)
  ]);
  return { ollama: ollama, hermes: hermes, checkedAt: Date.now() };
}

async function probeOllama(parent) {
  const origin = studyEndpoint(OLLAMA_ORIGIN, "ollama");
  const result = await probeJson(origin + "/api/tags", parent);
  if (result.state !== "ready") return result.state;
  const models = result.data && Array.isArray(result.data.models) ? result.data.models : [];
  const present = models.some((model) => {
    const name = String((model && (model.name || model.model)) || "");
    return name === OLLAMA_MODEL || name.indexOf(OLLAMA_MODEL) === 0;
  });
  return present ? "ready" : "model-missing";
}

async function probeHermes(parent) {
  const origin = studyEndpoint(HERMES_ORIGIN, "hermes");
  const result = await probeJson(origin + "/v1/models", parent);
  return result.state === "ready" ? "ready" : result.state;
}

function timeoutReason() {
  return typeof DOMException === "function"
    ? new DOMException("The study endpoint timed out.", "TimeoutError")
    : "timeout";
}

function isTimeoutReason(reason) {
  return reason === "timeout" || (reason && reason.name === "TimeoutError");
}

async function probeJson(url, parent) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(timeoutReason()), PROBE_TIMEOUT_MS);
  const onParent = () => controller.abort(parent.reason);
  if (parent) {
    if (parent.aborted) controller.abort(parent.reason);
    else parent.addEventListener("abort", onParent, { once: true });
  }
  try {
    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
      mode: "cors",
      credentials: "omit",
      referrerPolicy: "no-referrer"
    });
    if (!response.ok) return { state: "unreachable", data: null };
    const data = await response.json().catch(() => null);
    return { state: "ready", data: data };
  } catch (error) {
    if (isTimeoutReason(controller.signal.reason)) return { state: "timeout", data: null };
    return { state: "unreachable", data: null };
  } finally {
    clearTimeout(timer);
    if (parent) parent.removeEventListener("abort", onParent);
  }
}

export async function streamOutline(request, onToken) {
  const preference = request && request.engine;
  const probe = request && request.probe ? request.probe : await probeTelemetry(request && request.signal);
  const engine = resolveEngine(preference, probe);
  if (engine === "offline") {
    const reason = offlineReason(preference, probe, engine);
    const text = emitOffline(request, onToken);
    return { source: "offline", text: text, aborted: false, fallback: true, detail: reason };
  }
  try {
    const remote = await streamRemote(engine, request, onToken);
    return {
      source: engine,
      text: remote,
      aborted: false,
      fallback: false,
      detail: engine === "ollama" ? "Outline from Ollama " + OLLAMA_MODEL + "." : "Outline from Hermes."
    };
  } catch (error) {
    const userAbort = request && request.signal && request.signal.aborted && !isTimeoutReason(request.signal.reason);
    if (userAbort || (error && error.name === "AbortError")) {
      return { source: "aborted", text: (error && error.partial) || "", aborted: true, fallback: false, detail: "Outline stopped." };
    }
    const partial = error && error.partial;
    if (partial && String(partial).trim()) {
      return {
        source: engine,
        text: partial,
        aborted: false,
        fallback: false,
        partial: true,
        detail: "Stream interrupted after a partial outline. Enhancement Delta added."
      };
    }
    const text = emitOffline(request, onToken);
    const why = isTimeoutReason(error) ? "Timed out. Offline outline used." : "Endpoint unreachable. Offline outline used.";
    return { source: "offline", text: text, aborted: false, fallback: true, detail: why };
  }
}

function offlineReason(preference, probe, engine) {
  if (preference === "offline" || engine === "offline" && preference === "offline") {
    return "Offline outline selected.";
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "Browser offline. Structured outline used.";
  if (probe && (probe.ollama === "timeout" || probe.hermes === "timeout")) return "Probe timed out. Offline outline used.";
  if (probe && probe.ollama === "model-missing") return "Ollama is up without " + OLLAMA_MODEL + ". Offline outline used.";
  return "No study model reachable. Offline outline used.";
}

function emitOffline(request, onToken) {
  const text = buildOfflineOutline(request || {});
  const parts = text.split(/(\s+)/);
  parts.forEach((part) => {
    if (part && onToken) onToken(part);
  });
  return text;
}

async function streamRemote(engine, request, onToken) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(timeoutReason()), GENERATE_TIMEOUT_MS);
  const parent = request && request.signal;
  const onParent = () => controller.abort(parent.reason);
  if (parent) {
    if (parent.aborted) controller.abort(parent.reason);
    else parent.addEventListener("abort", onParent, { once: true });
  }
  let emitted = "";
  try {
    const response = await fetch(remoteUrl(engine), {
      method: "POST",
      signal: controller.signal,
      cache: "no-store",
      mode: "cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json", "Accept": "application/json, text/event-stream" },
      body: JSON.stringify(remoteBody(engine, request))
    });
    if (!response.ok) throw new Error("Study endpoint returned " + response.status + ".");
    if (!response.body || !response.body.getReader) {
      const payload = await response.json();
      const text = pullFullText(engine, payload);
      if (text && onToken) onToken(text);
      return text;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let carry = "";
    while (true) {
      if (controller.signal.aborted) throw controller.signal.reason || new Error("aborted");
      const step = await reader.read();
      if (step.done) break;
      carry += decoder.decode(step.value, { stream: true });
      if (engine === "ollama") {
        const parsed = drainNdjson(carry);
        carry = parsed.rest;
        parsed.tokens.forEach((token) => {
          emitted += token;
          if (onToken) onToken(token);
        });
      } else {
        const parsed = drainSse(carry);
        carry = parsed.rest;
        parsed.tokens.forEach((token) => {
          emitted += token;
          if (onToken) onToken(token);
        });
      }
    }
    if (!emitted.trim()) throw new Error("Study endpoint returned an empty outline.");
    return emitted;
  } catch (error) {
    if (isTimeoutReason(controller.signal.reason)) throw attachPartial(timeoutReason(), emitted);
    if (parent && parent.aborted && !isTimeoutReason(parent.reason)) {
      const stopped = new Error("Outline stopped.");
      stopped.name = "AbortError";
      throw attachPartial(stopped, emitted);
    }
    throw attachPartial(error instanceof Error ? error : new Error("Study endpoint failed."), emitted);
  } finally {
    clearTimeout(timer);
    if (parent) parent.removeEventListener("abort", onParent);
  }
}

function attachPartial(error, partial) {
  try {
    if (error && typeof error === "object") {
      error.partial = partial || "";
      return error;
    }
  } catch (ignored) {
    /* Some host exceptions refuse new fields. */
  }
  const wrapped = new Error(error && error.message ? error.message : "Study endpoint failed.");
  wrapped.name = error && error.name ? error.name : "Error";
  wrapped.partial = partial || "";
  return wrapped;
}

function remoteUrl(engine) {
  if (engine === "hermes") return studyEndpoint(HERMES_ORIGIN, "hermes") + "/v1/chat/completions";
  return studyEndpoint(OLLAMA_ORIGIN, "ollama") + "/api/chat";
}

function remoteBody(engine, request) {
  const messages = [
    { role: "system", content: systemPrompt() },
    { role: "user", content: userPrompt(request) }
  ];
  if (engine === "hermes") {
    return { model: HERMES_MODEL, stream: true, temperature: 0.2, messages: messages };
  }
  return { model: OLLAMA_MODEL, stream: true, messages: messages };
}

function systemPrompt() {
  return [
    "You are a careful personal Bible study outliner for JW Study Companion.",
    "Write a concise Markdown outline with the sections Passage, Reading moves, Themes to test, Study questions, and Application.",
    "Stay with the passage the reader supplied. Do not invent chapter-and-verse citations.",
    "If a point is an inference, phrase it as a study question.",
    "Do not add a section titled Enhancement Delta."
  ].join(" ");
}

function userPrompt(request) {
  const lines = [
    "Reference: " + ((request && request.reference) || "unspecified"),
    "Topic: " + ((request && request.topic) || "personal study"),
    "Study paraphrase: " + ((request && request.scriptureText) || "none stored locally"),
    "Study question: " + ((request && request.prompt) || "What does this passage ask of a careful reader?")
  ];
  if (request && request.note) lines.push("Reader note: " + request.note);
  return lines.join("\n");
}

export function drainNdjson(buffer) {
  const lines = buffer.split("\n");
  const rest = lines.pop();
  const tokens = [];
  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const row = JSON.parse(trimmed);
      const piece = row && row.message && row.message.content;
      if (piece) tokens.push(piece);
    } catch (error) {
      tokens.push("");
    }
  });
  return { rest: rest, tokens: tokens.filter(Boolean) };
}

export function drainSse(buffer) {
  const chunks = buffer.split("\n\n");
  const rest = chunks.pop();
  const tokens = [];
  chunks.forEach((block) => {
    block.split("\n").forEach((line) => {
      if (line.indexOf("data:") !== 0) return;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") return;
      try {
        const row = JSON.parse(data);
        const choice = row && row.choices && row.choices[0];
        const delta = choice && choice.delta && choice.delta.content;
        const message = choice && choice.message && choice.message.content;
        if (delta) tokens.push(delta);
        else if (message) tokens.push(message);
      } catch (error) {
        tokens.push("");
      }
    });
  });
  return { rest: rest, tokens: tokens.filter(Boolean) };
}

function pullFullText(engine, payload) {
  if (engine === "hermes") {
    const choice = payload && payload.choices && payload.choices[0];
    return (choice && choice.message && choice.message.content) || "";
  }
  return (payload && payload.message && payload.message.content) || "";
}

export function buildOfflineOutline(request) {
  const reference = oneLine((request && request.reference) || "Selected passage");
  const topic = oneLine((request && request.topic) || "Personal study");
  const paraphrase = oneLine((request && request.scriptureText) || "No local paraphrase is stored for this reference. Keep the question attached to the words you are studying.");
  const question = oneLine((request && request.prompt) || "What does this passage ask of a careful reader?");
  const note = oneLine((request && request.note) || "");
  const lens = question.split(/\s+/).slice(0, 8).join(" ") || "the question";
  const lines = [
    "## Study outline",
    "",
    "### Passage",
    reference + " — " + topic,
    "",
    paraphrase,
    "",
    "### Reading moves",
    "1. Read " + reference + " once for the verbs, and mark who is addressed.",
    "2. Hold the study question in view: " + question,
    "3. Separate what the paraphrase states from what a reader might add.",
    "",
    "### Themes to test",
    "- " + topic + ": name the phrase that actually carries this theme.",
    "- Context: what would change if the line were read without its neighbors?",
    "- Audience: what response does the wording request, and from whom?",
    "",
    "### Study questions",
    "1. What does " + reference + " say in plain words about " + lens + "?",
    "2. Which single word, if removed, would collapse the meaning?",
    "3. What would attentive obedience look like in the next ordinary hour?",
    "",
    "### Application",
    note ? "- From your notes: " + note : "- Write one action the passage itself will support.",
    "- Teach " + reference + " back in a single breath, then check it against the paraphrase.",
    "",
    "_Source: deterministic offline outline. No model was reached._"
  ];
  return lines.join("\n");
}

function oneLine(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}
