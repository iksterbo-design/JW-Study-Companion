/**
 * Token stream painter. Tokens accumulate between frames and the outline
 * DOM is replaced once per animation frame.
 */

export function buildEnhancementDelta(outline, context) {
  const reference = oneLine(context && context.reference) || "this passage";
  const question = oneLine(context && context.prompt) || "What is this passage asking?";
  const salient = oneLine(salientLine(outline) || reference);
  return [
    "Read " + reference + " again beside this line and keep only what the verse supports: \"" + clip(salient, 90) + "\".",
    "Answer \"" + clip(question, 80) + "\" in a single sentence, then remove anything " + reference + " does not say.",
    "Bookmark " + reference + " with one verb to practice, and open that bookmark the next time this desk is offline."
  ];
}

export function ensureEnhancementDelta(markdown, context) {
  const body = String(markdown || "").replace(/\s+$/, "");
  if (!body) return body;
  if (/^#{1,3}\s+Enhancement Delta\s*$/im.test(body)) return body.endsWith("\n") ? body : body + "\n";
  const bullets = buildEnhancementDelta(body, context || {});
  return body + "\n\n### Enhancement Delta\n" + bullets.map((bullet) => "- " + bullet).join("\n") + "\n";
}

export function createOutlineRenderer(mount) {
  let buffer = "";
  let pending = "";
  let frame = 0;
  let running = false;
  let queued = null;
  let abortController = null;
  let lastRequest = null;

  function flush() {
    frame = 0;
    if (!pending) return;
    buffer += pending;
    pending = "";
    paint(buffer);
  }

  function enqueue(token) {
    if (!token) return;
    pending += token;
    if (!frame) frame = requestAnimationFrame(flush);
  }

  function paint(markdown) {
    const fragment = renderMarkdown(markdown);
    mount.replaceChildren(fragment);
  }

  function resetSurface() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    pending = "";
    buffer = "";
    mount.replaceChildren();
  }

  async function runJob(request, streamFn) {
    lastRequest = request;
    resetSurface();
    abortController = new AbortController();
    mount.setAttribute("aria-busy", "true");
    const signal = abortController.signal;
    let result;
    try {
      result = await streamFn(Object.assign({}, request, { signal: signal }), enqueue);
    } catch (error) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (pending) flush();
      const aborted = signal.aborted && !isTimeout(signal.reason);
      result = {
        source: aborted ? "aborted" : "offline",
        text: buffer,
        aborted: aborted,
        fallback: !aborted,
        detail: aborted ? "Outline stopped." : "Outline failed. Check the local study endpoint."
      };
    }
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (pending) flush();
    if (result && result.aborted) {
      mount.setAttribute("aria-busy", "false");
      return result;
    }
    const withDelta = ensureEnhancementDelta(buffer, request);
    if (withDelta !== buffer) {
      buffer = withDelta;
      paint(buffer);
    }
    mount.setAttribute("aria-busy", "false");
    if (result) result.text = buffer;
    return result;
  }

  function show(markdown) {
    if (running) return false;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    pending = "";
    buffer = String(markdown || "");
    paint(buffer);
    return true;
  }

  async function pump() {
    if (running) return;
    running = true;
    try {
      while (queued) {
        const job = queued;
        queued = null;
        let result = null;
        try {
          result = await runJob(job.request, job.streamFn);
        } catch (error) {
          result = { source: "offline", aborted: false, fallback: true, detail: "Outline failed.", text: buffer };
        }
        job.resolve(result);
      }
    } finally {
      running = false;
      abortController = null;
      mount.setAttribute("aria-busy", "false");
    }
  }

  return {
    isRunning: function () { return running; },
    getBuffer: function () { return buffer; },
    getLastRequest: function () { return lastRequest; },
    show: show,
    abort: function () {
      if (abortController) abortController.abort();
    },
    retry: function (streamFn) {
      if (!lastRequest) return Promise.resolve(null);
      return this.start(lastRequest, streamFn);
    },
    start: function (request, streamFn) {
      return new Promise(function (resolve) {
        if (queued && queued.resolve) {
          queued.resolve({ source: "aborted", aborted: true, replaced: true, detail: "Outline replaced.", text: buffer });
        }
        queued = { request: request, streamFn: streamFn, resolve: resolve };
        if (running) {
          if (abortController) abortController.abort();
          return;
        }
        pump();
      });
    }
  };
}

export function renderMarkdown(markdown) {
  const fragment = document.createDocumentFragment();
  const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
  let list = null;
  let listKind = "";
  let headingIndex = 0;

  function closeList() {
    list = null;
    listKind = "";
  }

  lines.forEach((raw) => {
    const line = raw.replace(/\s+$/, "");
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    const bullet = /^[-*]\s+(.+)$/.exec(line);
    const ordered = /^\d+\.\s+(.+)$/.exec(line);
    if (!line.trim()) {
      closeList();
      return;
    }
    if (heading) {
      closeList();
      const level = Math.min(3, heading[1].length);
      const el = document.createElement(level === 1 ? "h2" : "h3");
      el.id = "outline-h-" + headingIndex;
      headingIndex += 1;
      renderInline(el, heading[2]);
      if (/^enhancement delta$/i.test(heading[2].trim())) el.className = "delta-title";
      fragment.appendChild(el);
      return;
    }
    if (bullet || ordered) {
      const kind = bullet ? "ul" : "ol";
      if (!list || listKind !== kind) {
        list = document.createElement(kind);
        listKind = kind;
        fragment.appendChild(list);
      }
      const item = document.createElement("li");
      renderInline(item, (bullet || ordered)[1]);
      list.appendChild(item);
      return;
    }
    closeList();
    const paragraph = document.createElement("p");
    renderInline(paragraph, line);
    fragment.appendChild(paragraph);
  });
  return fragment;
}

function renderInline(parent, text) {
  const pattern = /(\*\*([^*]+)\*\*|_([^_]+)_)/g;
  let last = 0;
  let match;
  const source = String(text);
  while ((match = pattern.exec(source))) {
    if (match.index > last) parent.appendChild(document.createTextNode(source.slice(last, match.index)));
    if (match[2]) {
      const strong = document.createElement("strong");
      strong.textContent = match[2];
      parent.appendChild(strong);
    } else if (match[3]) {
      const em = document.createElement("em");
      em.textContent = match[3];
      parent.appendChild(em);
    }
    last = match.index + match[0].length;
  }
  if (last < source.length) parent.appendChild(document.createTextNode(source.slice(last)));
}

function salientLine(outline) {
  const lines = String(outline || "").split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line.charAt(0) === "#") continue;
    if (line.indexOf("_Source") === 0) continue;
    const text = line.replace(/^[-*]\s+/, "").replace(/^\d+\.\s+/, "");
    if (/^enhancement delta$/i.test(text)) continue;
    if (text.length >= 24) return text;
  }
  return "";
}

function oneLine(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function clip(value, max) {
  const text = oneLine(value);
  if (text.length <= max) return text;
  const sliced = text.slice(0, max - 1);
  const space = sliced.lastIndexOf(" ");
  return (space > 40 ? sliced.slice(0, space) : sliced).trim() + "…";
}

function isTimeout(reason) {
  return reason === "timeout" || (reason && reason.name === "TimeoutError");
}
