/* ==========================================================================
   Shinobu × Mystes API Client · 鉴权 / SSE 自动重连 / 鸭子时间戳 / 流式读取
   ========================================================================== */
(function (global) {
  "use strict";

  const TOKEN_KEY = "shinobu_token";
  let unauthorizedHandler = null;

  class ApiError extends Error {
    constructor(message, status, data) {
      super(message);
      this.name = "ApiError";
      this.status = status || 0;
      this.data = data || null;
    }
  }

  function getToken() {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || "";
    } catch (_) {
      return "";
    }
  }

  function setToken(token) {
    const clean = String(token || "").trim();
    try {
      if (clean) sessionStorage.setItem(TOKEN_KEY, clean);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch (_) {
      // sessionStorage 不可用时静默降级
    }
    return clean;
  }

  function clearToken() {
    setToken("");
  }

  function onUnauthorized(fn) {
    unauthorizedHandler = typeof fn === "function" ? fn : null;
  }

  /**
   * 解析 URL hash 中的 #token=... 存入 sessionStorage 并立即清理地址栏中的令牌，
   * 同时保留其余非敏感 hash 参数（如 #preset=...&facet=...）。
   */
  function extractTokenFromHash() {
    const rawHash = global.location.hash ? global.location.hash.replace(/^#/, "") : "";
    if (!rawHash) return { token: getToken(), params: new URLSearchParams() };

    const params = new URLSearchParams(rawHash);
    const hashToken = params.get("token");
    if (hashToken && hashToken.trim()) {
      setToken(hashToken.trim());
      params.delete("token");
      const rest = params.toString();
      const nextUrl = global.location.pathname + global.location.search + (rest ? "#" + rest : "");
      try {
        global.history.replaceState(null, "", nextUrl);
      } catch (_) {
        global.location.hash = rest;
      }
    }
    return { token: getToken(), params };
  }

  /**
   * Event.ts 鸭子兼容解析器：同时兼容 int 秒、float 秒、epoch 毫秒与 ISO-8601 字符串。
   */
  function parseEventTs(raw) {
    let ms = NaN;
    let kindTag = "raw";

    if (typeof raw === "number" && Number.isFinite(raw)) {
      kindTag = Number.isInteger(raw) ? "int" : "float";
      ms = Math.abs(raw) >= 1e12 ? raw : raw * 1000;
    } else if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
        const num = Number(trimmed);
        if (Number.isFinite(num)) {
          kindTag = trimmed.includes(".") ? "float" : "int";
          ms = Math.abs(num) >= 1e12 ? num : num * 1000;
        }
      } else if (trimmed) {
        const parsed = Date.parse(trimmed);
        if (Number.isFinite(parsed)) {
          kindTag = "ISO";
          ms = parsed;
        }
      }
    }

    if (!Number.isFinite(ms)) {
      ms = Date.now();
    }
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, "0");
    return {
      ms,
      kindTag,
      hhmm: pad(d.getHours()) + ":" + pad(d.getMinutes()),
      hhmmss: pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()),
      isoDate: d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate())
    };
  }

  async function apiFetch(path, options) {
    const opts = Object.assign({}, options || {});
    const headers = Object.assign({}, opts.headers || {});
    const token = opts.tokenOverride !== undefined ? String(opts.tokenOverride) : getToken();
    delete opts.tokenOverride;

    if (token) {
      headers.Authorization = "Bearer " + token;
    }
    if (opts.body !== undefined && opts.body !== null && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    opts.headers = headers;

    const resp = await global.fetch(path, opts);
    if (resp.status === 401) {
      if (!opts.suppressUnauthorized && unauthorizedHandler) {
        unauthorizedHandler();
      }
      throw new ApiError("unauthorized", 401, null);
    }
    return resp;
  }

  async function apiJson(path, options) {
    const resp = await apiFetch(path, options);
    const text = await resp.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (_) {
        data = { raw: text };
      }
    }
    if (!resp.ok) {
      const msg = (data && (data.detail || data.error)) || ("HTTP " + resp.status);
      throw new ApiError(String(msg), resp.status, data);
    }
    return data;
  }

  /**
   * 探测四核脉搏：在独立 shinobu serve（无 suite）下返回 404 时优雅降级为单核模式。
   */
  async function apiPulse() {
    const resp = await apiFetch("/api/suite/pulse", { method: "GET" });
    if (resp.status === 404) {
      return { singleCore: true, data: null };
    }
    const text = await resp.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = null;
    }
    if (!resp.ok) {
      throw new ApiError((data && data.error) || ("HTTP " + resp.status), resp.status, data);
    }
    return { singleCore: false, data };
  }

  /**
   * 校验候选令牌有效性（直探 GET /health）。
   */
  async function verifyToken(candidate) {
    const clean = String(candidate || "").trim();
    if (!clean) return { ok: false, status: 400, error: "empty_token" };
    try {
      const data = await apiJson("/health", {
        method: "GET",
        tokenOverride: clean,
        suppressUnauthorized: true
      });
      return { ok: true, status: 200, data };
    } catch (err) {
      return { ok: false, status: err.status || 0, error: err.message || "verify_failed" };
    }
  }

  /**
   * 读取 POST /chat SSE 响应流，并逐帧解析分发。
   */
  async function streamChat(payload, onFrame) {
    const resp = await apiFetch("/chat", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    if (!resp.ok) {
      const errText = await resp.text();
      let errData = null;
      try {
        errData = errText ? JSON.parse(errText) : null;
      } catch (_) {
        errData = null;
      }
      throw new ApiError(
        (errData && (errData.detail || errData.error)) || ("HTTP " + resp.status),
        resp.status,
        errData
      );
    }

    const contentType = (resp.headers.get("content-type") || "").toLowerCase();
    if (contentType.includes("application/json")) {
      const jsonData = await resp.json();
      if (jsonData.cancelled) {
        onFrame({ kind: "cancelled", payload: { cancelled: true }, episode_id: jsonData.episode_id || "", ts: Date.now() / 1000 });
      } else {
        onFrame({ kind: "done", payload: { text: jsonData.text || "" }, episode_id: jsonData.episode_id || "", ts: Date.now() / 1000 });
      }
      return;
    }

    if (!resp.body || !resp.body.getReader) {
      throw new ApiError("stream_unsupported", 0, null);
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    const dispatchBlock = (block) => {
      if (!block || !block.trim()) return;
      let evName = "";
      const dataLines = [];
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith(":")) continue;
        if (line.startsWith("event:")) {
          evName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trimStart());
        }
      }
      if (!dataLines.length) return;
      let parsed = null;
      const joined = dataLines.join("\n");
      try {
        parsed = JSON.parse(joined);
      } catch (_) {
        parsed = { kind: evName || "message", payload: { text: joined } };
      }
      if (!parsed.kind && evName) {
        parsed.kind = evName;
      }
      if (!parsed.payload || typeof parsed.payload !== "object") {
        parsed.payload = {};
      }
      onFrame(parsed);
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        if (value) buffer += decoder.decode(value, { stream: true });
        buffer += decoder.decode();
        if (buffer.trim()) {
          for (const tail of buffer.split(/\r?\n\r?\n/)) {
            dispatchBlock(tail);
          }
        }
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() || "";
      for (const blk of blocks) {
        dispatchBlock(blk);
      }
    }
  }

  /**
   * 持久 /events SSE 订阅器（支持断线指数退避自动重连 + 401 鉴权探测停止重连风暴）。
   */
  function createEventStream(callbacks) {
    const cbs = callbacks || {};
    let es = null;
    let closed = false;
    let reconnectTimer = null;
    let backoffMs = 1200;

    const EVENT_NAMES = [
      "state_changed",
      "mood_changed",
      "token_delta",
      "bubble",
      "tool_call",
      "done",
      "cancelled",
      "heartbeat",
      "error",
      "approval_requested",
      "approval_decided"
    ];

    function setStatus(level, label) {
      if (cbs.onStatus) cbs.onStatus(level, label);
    }

    function clearTimer() {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    }

    function disconnect() {
      closed = true;
      clearTimer();
      if (es) {
        try { es.close(); } catch (_) {}
        es = null;
      }
    }

    function scheduleReconnect() {
      if (closed || reconnectTimer) return;
      const delay = backoffMs;
      backoffMs = Math.min(10000, Math.round(backoffMs * 1.8));
      setStatus("warn", "SSE 重连中");
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (!closed) connect();
      }, delay);
    }

    function connect() {
      closed = false;
      clearTimer();
      if (es) {
        try { es.close(); } catch (_) {}
        es = null;
      }
      const token = getToken();
      if (!token) {
        setStatus("err", "未鉴权");
        return;
      }

      setStatus("warn", "SSE 连接中");
      const url = "/events?token=" + encodeURIComponent(token);
      const source = new EventSource(url);
      es = source;

      source.onopen = () => {
        if (es !== source) return;
        backoffMs = 1200;
        setStatus("ok", "SSE 在线");
      };

      const makeHandler = (fallbackKind) => (evt) => {
        if (es !== source) return;
        backoffMs = 1200;
        setStatus("ok", "SSE 在线");
        let frame = {};
        try {
          frame = JSON.parse(evt.data);
        } catch (_) {
          frame = { payload: { text: String(evt.data || "") } };
        }
        const kind = frame.kind || fallbackKind || "event";
        const payload = (frame.payload && typeof frame.payload === "object") ? frame.payload : {};
        const parsedTs = parseEventTs(frame.ts);
        if (cbs.onEvent) {
          cbs.onEvent({
            kind,
            payload,
            episode_id: frame.episode_id || payload.episode_id || "",
            ts: frame.ts,
            parsedTs
          });
        }
      };

      EVENT_NAMES.forEach((name) => {
        source.addEventListener(name, makeHandler(name));
      });
      source.onmessage = makeHandler("message");

      source.onerror = async () => {
        if (es !== source || closed) return;
        if (source.readyState === 2) {
          // 检测是否为 401 失效令牌，避免死循环重连
          const probe = await verifyToken(getToken());
          if (closed) return;
          if (!probe.ok && probe.status === 401) {
            setStatus("err", "令牌失效");
            if (unauthorizedHandler) unauthorizedHandler();
            return;
          }
          scheduleReconnect();
        } else {
          setStatus("warn", "SSE 重连中");
        }
      };
    }

    return { connect, disconnect };
  }

  global.ShinobuApi = {
    ApiError,
    getToken,
    setToken,
    clearToken,
    onUnauthorized,
    extractTokenFromHash,
    parseEventTs,
    apiFetch,
    apiJson,
    apiPulse,
    verifyToken,
    streamChat,
    createEventStream
  };
})(window);
