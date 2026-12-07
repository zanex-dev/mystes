/* ==========================================================================
   Shinobu × Mystes Studio V1.0 · 主交互控制器（零 innerHTML / 全真实后端契约）
   ========================================================================== */
(function (global) {
  "use strict";

  const Api = global.ShinobuApi;
  const Md = global.ShinobuMarkdown;

  const PRESETS = [
    { id: "moss-tactical",   name: "护眼深苔战术", sub: "默认 · 墨黑×琥珀金", defaultFacet: "endfield", bg: "#2C3630", ink: "#131815", acc: "#EAB338" },
    { id: "endfield-paper",  name: "终末地冷图纸白", sub: "门面 · 炭黑×琥珀金", defaultFacet: "endfield", bg: "#F5F6F4", ink: "#141716", acc: "#E5A924" },
    { id: "monet-linen",     name: "莫奈亚麻手账", sub: "阅读 · 深松×鼠尾草", defaultFacet: "origami",  bg: "#FCF9F2", ink: "#27322A", acc: "#425A48" },
    { id: "phantom-crimson", name: "绯影舞台",     sub: "张力 · 黑白×刀锋红", defaultFacet: "slash",    bg: "#14161B", ink: "#F2EFE9", acc: "#CC2236" }
  ];

  const FACETS = [
    { id: "endfield", code: "A", tag: "ENDFIELD SHARD",  name: "装甲斜切", desc: "45°双层装甲面 + 炭黑硬切锚块 + 撞色斜纹" },
    { id: "prism",    code: "B", tag: "GEOMETRIC PRISM", name: "折纸棱镜", desc: "三层锐角梯形叠面 + 刺出式高饱和撞色棱片" },
    { id: "slash",    code: "C", tag: "PHANTOM SLASH",   name: "刀锋快切", desc: "18°贯通黑白硬切带 + 双撞色刀口裂隙" },
    { id: "origami",  code: "D", tag: "ZEN ORIGAMI",     name: "极简折纸", desc: "右上书签折角画框 + 复古印章色块" }
  ];

  const STATES = [
    { id: "idle",     label: "在场待命" },
    { id: "thinking", label: "推演中" },
    { id: "speaking", label: "回应输出中" },
    { id: "donut",    label: "小憩吃甜甜圈" },
    { id: "sleepy",   label: "低功耗小憩" }
  ];
  const VALID_STATE_SET = new Set(STATES.map((s) => s.id));

  const MOODS = [
    { id: "calm",    label: "语气平静" },
    { id: "happy",   label: "心情不错" },
    { id: "smug",    label: "略带得意" },
    { id: "sleepy",  label: "有点犯困" },
    { id: "annoyed", label: "略微挑眉" }
  ];
  const VALID_MOOD_SET = new Set(MOODS.map((m) => m.id));

  const SOUL_ORDER = ["SOUL.md", "STYLE.md", "USER.md", "MEMORY.md"];
  const MAX_SSE_LOG = 60;
  const PREF_PREFIX = "shinobu_studio_";

  const state = {
    view: "chat",
    drawer: null, // null | episodes | workshop | appearance
    workshopTab: "pulse", // pulse | system | runtime
    preset: "moss-tactical",
    facet: "endfield",
    quiet: false,
    petGuide: false,
    stageBreath: true,
    stageGrid: true,
    stageStamp: true,
    stampTag: "MYSTES",

    botState: "idle",
    botMood: "calm",
    activeEpisodeId: "",
    viewingEpisodeId: "",
    episodesActive: null,
    episodesClosed: [],

    messages: [],
    streaming: false,
    cancelRequested: false,
    activeTurn: null,

    singleCore: false,
    pulse: null,
    health: null,
    approvals: [],
    engine: null,
    workers: [],
    mcp: null,
    mcpProbe: null,
    compat: null,
    compatRevealKey: false,
    schedules: [],
    sseEvents: [],
    sseStatus: { level: "warn", label: "SSE 未连接" },

    soulServer: {},
    soulDrafts: {},
    activeSoul: "SOUL.md",
    facts: [],
    searchResults: null,
    compactPreview: null,
    journals: [],
    activeJournal: "",

    intelStatus: null,
    intelUnavailable: false,
    intelDigest: null,
    intelBusy: false
  };

  let eventStream = null;
  let pulseTimer = null;
  let activeTtsAudio = null;
  let activeTtsUrl = null;
  let activeTtsBtn = null;
  let sseSyncTimer = null;
  let bubbleTimer = null;
  let msgSeq = 0;
  let lastLocalTurnAt = 0;

  /* ========================================================================
     1. DOM Helpers, Preferences & WCAG Math
     ======================================================================== */
  const $ = (id) => document.getElementById(id);

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgIcon(paths, size) {
    const NS = "http://www.w3.org/2000/svg";
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    if (size) {
      s.setAttribute("width", String(size));
      s.setAttribute("height", String(size));
    }
    paths.forEach((d) => {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      s.appendChild(p);
    });
    return s;
  }

  function loadPref(key, fallback) {
    try {
      const v = localStorage.getItem(PREF_PREFIX + key);
      return v === null ? fallback : v;
    } catch (_) {
      return fallback;
    }
  }

  function savePref(key, val) {
    try {
      localStorage.setItem(PREF_PREFIX + key, String(val));
    } catch (_) {}
  }

  function showToast(msg) {
    const t = $("toast");
    t.textContent = String(msg || "");
    t.classList.add("show");
    clearTimeout(showToast._tid);
    showToast._tid = setTimeout(() => t.classList.remove("show"), 2600);
  }

  async function copyText(text, successMsg) {
    const value = String(text || "");
    if (!value) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
        showToast(successMsg || "已复制到剪贴板");
        return;
      }
    } catch (_) {}
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMsg || "已复制到剪贴板");
    } catch (_) {
      showToast("复制失败，请手动选中复制");
    } finally {
      document.body.removeChild(ta);
    }
  }

  function hexToRgb(hex) {
    const clean = hex.trim().replace("#", "");
    if (clean.length === 3) {
      return clean.split("").map((c) => parseInt(c + c, 16));
    }
    return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16));
  }
  function relLum(rgb) {
    const s = rgb.map((v) => {
      const n = v / 255;
      return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2];
  }
  function contrastRatio(hexA, hexB) {
    const l1 = relLum(hexToRgb(hexA));
    const l2 = relLum(hexToRgb(hexB));
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function readVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  /* ========================================================================
     2. Abstract 5-State SVG Glyph & Header / Stage Synchronization
     ======================================================================== */
  function renderStateGlyph() {
    const host = $("stateGlyph");
    host.className = "state-glyph " + state.botState;
    host.textContent = "";
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");

    if (state.botState === "idle") {
      const r = document.createElementNS(NS, "rect");
      r.setAttribute("x", "3"); r.setAttribute("y", "3"); r.setAttribute("width", "10"); r.setAttribute("height", "10");
      r.setAttribute("fill", "none"); r.setAttribute("stroke", "currentColor"); r.setAttribute("stroke-width", "1.6");
      const d = document.createElementNS(NS, "rect");
      d.setAttribute("x", "6.5"); d.setAttribute("y", "6.5"); d.setAttribute("width", "3"); d.setAttribute("height", "3");
      d.setAttribute("fill", "currentColor");
      svg.append(r, d);
    } else if (state.botState === "thinking") {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", "M8 2 A6 6 0 1 1 2.8 11");
      p.setAttribute("fill", "none"); p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", "1.8");
      svg.appendChild(p);
    } else if (state.botState === "speaking") {
      [3, 7, 11].forEach((x) => {
        const b = document.createElementNS(NS, "rect");
        b.setAttribute("class", "bar");
        b.setAttribute("x", String(x)); b.setAttribute("y", "3");
        b.setAttribute("width", "2.2"); b.setAttribute("height", "10");
        b.setAttribute("fill", "currentColor");
        b.style.transformOrigin = "center";
        svg.appendChild(b);
      });
    } else if (state.botState === "donut") {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", "8"); c.setAttribute("cy", "8"); c.setAttribute("r", "5.5");
      c.setAttribute("fill", "none"); c.setAttribute("stroke", "currentColor"); c.setAttribute("stroke-width", "2.6");
      c.setAttribute("stroke-dasharray", "26 8");
      svg.appendChild(c);
    } else {
      const r1 = document.createElementNS(NS, "rect");
      r1.setAttribute("x", "3"); r1.setAttribute("y", "3"); r1.setAttribute("width", "10"); r1.setAttribute("height", "10");
      r1.setAttribute("fill", "none"); r1.setAttribute("stroke", "currentColor"); r1.setAttribute("stroke-width", "1.4");
      const r2 = document.createElementNS(NS, "rect");
      r2.setAttribute("x", "3"); r2.setAttribute("y", "8"); r2.setAttribute("width", "10"); r2.setAttribute("height", "5");
      r2.setAttribute("fill", "currentColor");
      svg.append(r1, r2);
    }
    host.appendChild(svg);
  }

  function applyBotState(nextState, nextMood, nextEp) {
    if (nextState && VALID_STATE_SET.has(String(nextState).toLowerCase())) {
      state.botState = String(nextState).toLowerCase();
    }
    if (nextMood && VALID_MOOD_SET.has(String(nextMood).toLowerCase())) {
      state.botMood = String(nextMood).toLowerCase();
    }
    if (nextEp && typeof nextEp === "string") {
      const prevActive = state.activeEpisodeId;
      state.activeEpisodeId = nextEp;
      if (!state.viewingEpisodeId || state.viewingEpisodeId === prevActive) {
        state.viewingEpisodeId = nextEp;
      }
    }
    document.documentElement.dataset.botState = state.botState;
    syncHeaderAndStage();
  }

  function formatEpCode(epId) {
    if (!epId) return "EP-INIT";
    return epId.length > 18 ? epId.slice(0, 16) + "…" : epId;
  }

  function syncHeaderAndStage() {
    const stObj = STATES.find((s) => s.id === state.botState) || STATES[0];
    const mdObj = MOODS.find((m) => m.id === state.botMood) || MOODS[0];
    const fObj = FACETS.find((f) => f.id === state.facet) || FACETS[0];

    const displayEp = state.viewingEpisodeId || state.activeEpisodeId || "EP-INIT";
    $("slimEp").textContent = formatEpCode(displayEp);
    $("slimEp").title = displayEp;
    $("stageVertical").textContent = "SHINOBU // " + formatEpCode(displayEp);

    const pText = $("presenceText");
    pText.textContent = "";
    pText.appendChild(el("b", "", stObj.label));
    pText.appendChild(document.createTextNode(" · " + mdObj.label));

    const modelHint = (state.engine && state.engine.model) ? (" · " + state.engine.model) : "";
    $("composerStateLabel").textContent = "STATE: " + state.botState + " · " + state.botMood + modelHint;

    $("topPulseLine").classList.toggle("active", state.botState === "thinking" || state.botState === "speaking");
    renderStateGlyph();

    // SSE 状态提示仅在重连/异常时显现，平时零干扰
    const sseChip = $("sseStatusChip");
    sseChip.className = "sse-status-chip";
    if (state.sseStatus.level === "warn" || state.sseStatus.level === "err") {
      sseChip.classList.add(state.sseStatus.level);
      sseChip.textContent = state.sseStatus.label;
    }

    // 审批徽标
    const aprCount = state.approvals.length;
    const topApr = $("topApprovalChip");
    topApr.classList.toggle("hidden", aprCount === 0);
    topApr.textContent = aprCount + " 待审批";
    const railApr = $("railApprovalBadge");
    railApr.textContent = String(aprCount);
    railApr.classList.toggle("show", aprCount > 0);

    // 单核标记 & 2x2 四核迷你呼吸灯矩阵
    $("singleCoreChip").classList.toggle("show", state.singleCore);
    const coresData = (state.pulse && state.pulse.cores) || null;
    $("coreMatrix").querySelectorAll(".core-dot").forEach((dot) => {
      const name = dot.dataset.core;
      dot.classList.remove("warn", "off");
      if (state.singleCore) {
        if (name !== "shinobu") dot.classList.add("off");
        return;
      }
      if (!coresData || !coresData[name]) {
        dot.classList.add("off");
        return;
      }
      const h = coresData[name].health || {};
      const unhealthy = Object.values(h).some((v) => v === false);
      if (unhealthy) dot.classList.add("warn");
    });

    // 右侧几何舞台元数据 + 角落状态落款
    $("stageFacetLabel").textContent = fObj.tag;
    $("stageMoodMini").textContent = fObj.code + " · " + fObj.name;
    const cleanTag = (state.stampTag || "MYSTES").trim().slice(0, 24) || "MYSTES";
    $("stageStampText").textContent = state.botState.toUpperCase() + " // " + cleanTag;
    document.querySelectorAll("[data-facet-btn]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.facetBtn === state.facet);
    });

    // 只读历史剧集横幅与输入区联动
    const isClosedView = Boolean(
      state.viewingEpisodeId &&
      state.episodesClosed.some((ep) => ep.id === state.viewingEpisodeId)
    );
    const isReadonly = Boolean(
      state.viewingEpisodeId &&
      (isClosedView || (state.activeEpisodeId && state.viewingEpisodeId !== state.activeEpisodeId))
    );
    $("readonlyBanner").classList.toggle("show", isReadonly);
    if (isReadonly) {
      $("readonlyText").textContent = "正在只读回看历史剧集 " + state.viewingEpisodeId;
    }
    const input = $("composerInput");
    input.disabled = isReadonly;
    input.placeholder = isReadonly
      ? "历史剧集为只读模式，点击上方「返回当前剧集」继续对话"
      : "说点什么……（Enter 发送，Shift+Enter 换行）";

    // 发送 / 停止生成按钮联动
    const sendBtn = $("sendBtn");
    sendBtn.classList.toggle("stopping", state.streaming);
    sendBtn.disabled = isReadonly && !state.streaming;
    $("sendBtnLabel").textContent = state.streaming ? "停止生成" : "发送";
  }

  function showBubbleBanner(src, text) {
    $("bubbleSrc").textContent = String(src || "EVENT").toUpperCase();
    $("bubbleText").textContent = String(text || "");
    $("bubbleBanner").classList.add("show");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => $("bubbleBanner").classList.remove("show"), 9000);
  }

  /* ========================================================================
     3. SSE Rolling Log (60 Entries) & Dual-Channel Event Dispatcher
     ======================================================================== */
  function pushSseLog(kind, summary, rawTs) {
    const parsed = Api.parseEventTs(rawTs !== undefined ? rawTs : Date.now() / 1000);
    state.sseEvents.unshift({
      kind: String(kind || "event"),
      summary: String(summary || ""),
      hhmmss: parsed.hhmmss,
      tsKind: parsed.kindTag
    });
    if (state.sseEvents.length > MAX_SSE_LOG) {
      state.sseEvents.length = MAX_SSE_LOG;
    }
    if (state.drawer === "workshop" && state.workshopTab === "runtime") {
      renderDrawerContent();
    }
  }

  function scheduleSseSync(opts) {
    clearTimeout(sseSyncTimer);
    sseSyncTimer = setTimeout(() => {
      if (opts.refreshEpisodes) loadEpisodes().catch(() => {});
      if (opts.refreshTurns && !state.streaming) loadTurns(state.viewingEpisodeId || state.activeEpisodeId).catch(() => {});
      if (opts.refreshPulse) loadPulse().catch(() => {});
      if (opts.refreshApprovals) loadApprovals().catch(() => {});
    }, 280);
  }

  function handleSseEvent(ev) {
    const kind = ev.kind;
    const p = ev.payload || {};

    if (kind === "state_changed") {
      const nextSt = p.state || p.to_state || state.botState;
      const nextMd = p.mood || p.to_mood || state.botMood;
      const nextEp = ev.episode_id || p.episode_id || state.activeEpisodeId;
      const epChanged = Boolean(nextEp && nextEp !== state.activeEpisodeId);
      applyBotState(nextSt, nextMd, nextEp);
      pushSseLog(kind, nextSt + " / " + nextMd + (p.reason ? " (" + p.reason + ")" : ""), ev.ts);
      scheduleSseSync({ refreshEpisodes: epChanged, refreshTurns: epChanged, refreshPulse: true });
    } else if (kind === "mood_changed") {
      const nextMd = p.mood || p.to_mood || state.botMood;
      applyBotState(null, nextMd, ev.episode_id);
      pushSseLog(kind, nextMd + (p.reason ? " (" + p.reason + ")" : ""), ev.ts);
    } else if (kind === "bubble") {
      const text = p.text || p.message || "";
      const src = p.source || "daemon";
      if (text) showBubbleBanner(src, text);
      pushSseLog(kind, "[" + src + "] " + text.slice(0, 72), ev.ts);
    } else if (kind === "cancelled") {
      pushSseLog(kind, "remaining=" + (p.remaining_turns !== undefined ? p.remaining_turns : 0), ev.ts);
      // 双通道取消：即使 /chat 流尚未读到帧，也在 /events 收到 cancelled 时立即保留半截文本收口
      if (state.activeTurn && !state.activeTurn.terminal) {
        finalizeActiveTurn("cancelled", p);
      }
      scheduleSseSync({ refreshPulse: true, refreshEpisodes: true });
    } else if (kind === "done") {
      const txt = String(p.text || "");
      pushSseLog(kind, txt ? txt.slice(0, 64) : "turn done", ev.ts);
      if (ev.episode_id && ev.episode_id !== state.activeEpisodeId) {
        applyBotState(null, null, ev.episode_id);
      }
      const isExternalTurn = !state.streaming && (Date.now() - lastLocalTurnAt > 2500);
      scheduleSseSync({ refreshEpisodes: true, refreshPulse: true, refreshTurns: isExternalTurn });
    } else if (kind === "tool_call") {
      const toolName = p.name || p.tool || "tool";
      pushSseLog(kind, toolName + (p.ok === false ? " [err]" : " [ok]"), ev.ts);
    } else if (kind === "approval_requested" || kind === "approval_decided") {
      pushSseLog(kind, (p.action || p.approval_id || "approval") + " · " + kind, ev.ts);
      loadApprovals().catch(() => {});
    } else if (kind === "heartbeat") {
      pushSseLog(kind, p.source || "tick", ev.ts);
    } else if (kind === "error") {
      pushSseLog(kind, p.error || "error", ev.ts);
    } else if (kind !== "token_delta") {
      pushSseLog(kind, JSON.stringify(p).slice(0, 80), ev.ts);
    }
  }

  function connectSse() {
    if (eventStream) eventStream.disconnect();
    eventStream = Api.createEventStream({
      onStatus(level, label) {
        state.sseStatus = { level, label };
        syncHeaderAndStage();
      },
      onEvent: handleSseEvent
    });
    eventStream.connect();
  }

  /* ========================================================================
     4. Single-Channel TTS Player (with 503 Graceful Fallback)
     ======================================================================== */
  function stopActiveTts() {
    if (activeTtsAudio) {
      try {
        activeTtsAudio.pause();
        activeTtsAudio.src = "";
      } catch (_) {}
      activeTtsAudio = null;
    }
    if (activeTtsUrl) {
      try { URL.revokeObjectURL(activeTtsUrl); } catch (_) {}
      activeTtsUrl = null;
    }
    if (activeTtsBtn) {
      activeTtsBtn.disabled = false;
      activeTtsBtn.classList.remove("playing");
      setTtsBtnLabel(activeTtsBtn, "朗读");
      activeTtsBtn = null;
    }
  }

  function setTtsBtnLabel(btn, label) {
    btn.textContent = "";
    btn.appendChild(svgIcon(["M11 5L6 9H3v6h3l5 4V5z", "M15.5 8.5a5 5 0 0 1 0 7"], 13));
    btn.appendChild(document.createTextNode(label));
  }

  async function toggleTts(rawText, btn) {
    const clean = String(rawText || "").trim();
    if (!clean) return;
    if (activeTtsBtn === btn && activeTtsAudio) {
      stopActiveTts();
      return;
    }
    stopActiveTts();
    btn.disabled = true;
    setTtsBtnLabel(btn, "合成中…");

    try {
      const resp = await Api.apiFetch("/api/tts", {
        method: "POST",
        body: JSON.stringify({ text: clean, mood: state.botMood || "calm", fmt: "mp3" })
      });
      if (!resp.ok) {
        if (resp.status === 503) {
          showToast("语音合成服务未启用（503），已静默降级");
        } else {
          showToast("语音合成失败（HTTP " + resp.status + "）");
        }
        btn.disabled = false;
        setTtsBtnLabel(btn, "朗读");
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      activeTtsAudio = audio;
      activeTtsUrl = url;
      activeTtsBtn = btn;
      btn.disabled = false;
      btn.classList.add("playing");
      setTtsBtnLabel(btn, "停止");

      audio.addEventListener("ended", () => {
        if (activeTtsAudio === audio) stopActiveTts();
      });
      audio.addEventListener("error", () => {
        if (activeTtsAudio === audio) {
          stopActiveTts();
          showToast("音频播放失败");
        }
      });
      await audio.play();
    } catch (err) {
      if (err && err.status !== 401) {
        showToast("语音合成请求异常：" + (err.message || "unknown"));
      }
      stopActiveTts();
      btn.disabled = false;
      setTtsBtnLabel(btn, "朗读");
    }
  }

  /* ========================================================================
     5. Chat Stream Rendering, Streaming /chat & Dual-Channel Cancel
     ======================================================================== */
  function isNearBottom(scroller) {
    return (scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight) < 88;
  }

  function renderApprovalCard(apr) {
    const aprId = String(apr.approval_id || apr.id || "");
    const card = el("div", "approval-card chamfer-md");
    card.dataset.approvalId = aprId;
    card.appendChild(el("div", "approval-kicker", "待审批 // APPROVAL GATE #" + (aprId || "PENDING")));

    const desc = el("div", "approval-desc");
    desc.appendChild(el("code", "", apr.action || "command"));
    if (apr.target) {
      desc.appendChild(document.createTextNode(" @ "));
      desc.appendChild(el("code", "", apr.target));
    }
    if (apr.detail) {
      desc.appendChild(document.createTextNode(" — " + apr.detail));
    }
    card.appendChild(desc);

    const acts = el("div", "approval-acts");
    const okBtn = el("button", "ui-btn primary chamfer-sm", "批准执行");
    okBtn.type = "button";
    const noBtn = el("button", "ui-btn chamfer-sm", "拒绝");
    noBtn.type = "button";
    okBtn.addEventListener("click", () => decideApproval(aprId, true, [okBtn, noBtn]));
    noBtn.addEventListener("click", () => decideApproval(aprId, false, [okBtn, noBtn]));
    acts.append(okBtn, noBtn);
    card.appendChild(acts);
    return card;
  }

  function renderAiMessageNode(m) {
    const wrap = el("article", "msg-ai");
    wrap.dataset.msgId = m.id;

    const head = el("div", "msg-ai-head");
    head.appendChild(el("span", "ai-speaker", "SHINOBU"));
    head.appendChild(el("span", "", m.time + (m.dur ? " · " + m.dur : "")));
    if (m.cancelled) {
      head.appendChild(el("span", "cancelled-tag", "已中断 · 保留 " + (m.cancelledChars || 0) + " 字"));
    }
    if (m.error) {
      head.appendChild(el("span", "error-tag", "ERROR: " + m.error));
    }
    wrap.appendChild(head);

    if (m.tools && m.tools.length) {
      const tl = el("div", "tool-trace-list");
      m.tools.forEach((t) => {
        tl.appendChild(el("span", "tool-trace-chip", "TOOL: " + t.name + (t.ok === false ? " [ERR]" : "")));
      });
      wrap.appendChild(tl);
    }

    const body = el("div", "msg-ai-body");
    if (m.text) {
      Md.renderMarkdown(body, m.text, {
        onCopyCode: (code) => copyText(code, "已复制代码块")
      });
    } else if (m.live) {
      body.appendChild(el("p", "", "正在思考……"));
    } else if (m.cancelled) {
      body.appendChild(el("p", "", "（在首字输出前已中断）"));
    } else if (!m.error) {
      body.appendChild(el("p", "", "（空回复）"));
    }

    if (m.live) {
      const target = body.lastElementChild || body;
      target.appendChild(el("span", "stream-caret"));
    }
    wrap.appendChild(body);

    if (!m.live && m.text) {
      const acts = el("div", "msg-actions");
      const copyBtn = el("button", "msg-act-btn");
      copyBtn.type = "button";
      copyBtn.appendChild(svgIcon(["M9 9h10v11H9z", "M5 15H4V4h11v1"], 13));
      copyBtn.appendChild(document.createTextNode("复制"));
      copyBtn.addEventListener("click", () => copyText(m.text, "已复制回复文本"));

      const ttsBtn = el("button", "msg-act-btn");
      ttsBtn.type = "button";
      setTtsBtnLabel(ttsBtn, "朗读");
      ttsBtn.addEventListener("click", () => toggleTts(m.text, ttsBtn));

      acts.append(copyBtn, ttsBtn);
      wrap.appendChild(acts);
    }

    return wrap;
  }

  function renderChat(forceScroll) {
    const scroller = $("chatScroll");
    const shouldStick = forceScroll || isNearBottom(scroller);
    const box = $("chatInner");
    box.textContent = "";

    const epLabel = state.viewingEpisodeId || state.activeEpisodeId || "EP-INIT";
    const today = Api.parseEventTs(Date.now() / 1000).isoDate;
    box.appendChild(el("div", "date-divider", formatEpCode(epLabel) + " · " + today));

    if (!state.messages.length && !state.approvals.length) {
      const empty = el("div", "chat-empty chamfer-sm");
      empty.appendChild(el("div", "chat-empty-kicker", "READY // LOOPBACK SESSION"));
      empty.appendChild(el("div", "chat-empty-title", "会话已就绪，右侧舞台留给桌宠与几何切面"));
      empty.appendChild(el("div", "chat-empty-sub", "在下方托盘输入内容即可开始流式对话；四核脉搏、剧集归档与配色切面均收于左侧操作轨二级菜单。"));
      box.appendChild(empty);
    }

    state.messages.forEach((m) => {
      if (m.role === "user") {
        const wrap = el("article", "msg-user");
        wrap.appendChild(el("div", "msg-meta", m.time + "  YOU"));
        wrap.appendChild(el("div", "msg-user-body chamfer-sm", m.text));
        box.appendChild(wrap);
      } else {
        box.appendChild(renderAiMessageNode(m));
      }
    });

    if (state.approvals.length) {
      state.approvals.forEach((apr) => {
        box.appendChild(renderApprovalCard(apr));
      });
    }

    if (shouldStick) {
      requestAnimationFrame(() => {
        scroller.scrollTop = scroller.scrollHeight;
      });
    }
  }

  function updateLiveTurnNode(turn) {
    const scroller = $("chatScroll");
    const shouldStick = isNearBottom(scroller);
    const existing = document.querySelector('[data-msg-id="' + turn.id + '"]');
    if (!existing) {
      renderChat(true);
      return;
    }
    const fresh = renderAiMessageNode(turn);
    existing.replaceWith(fresh);
    if (shouldStick) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }

  function finalizeActiveTurn(outcome, payload) {
    const turn = state.activeTurn;
    if (!turn || turn.terminal) return;

    turn.terminal = true;
    turn.live = false;
    lastLocalTurnAt = Date.now();
    const elapsedSec = Math.max(0.1, (performance.now() - turn.startedAt) / 1000);

    if (outcome === "cancelled") {
      turn.cancelled = true;
      turn.cancelledChars = turn.text.length;
      turn.dur = elapsedSec.toFixed(1) + "s";
      showToast("已中断生成，保留 " + turn.cancelledChars + " 字");
    } else if (outcome === "error") {
      turn.error = (payload && payload.error) || "生成异常";
      turn.dur = elapsedSec.toFixed(1) + "s";
    } else {
      if (!turn.text && payload && payload.text) {
        turn.text = String(payload.text);
      }
      turn.dur = elapsedSec.toFixed(1) + "s";
    }

    state.streaming = false;
    state.cancelRequested = false;
    state.activeTurn = null;
    if (state.botState === "thinking" || state.botState === "speaking") {
      applyBotState("idle", null, null);
    } else {
      syncHeaderAndStage();
    }
    updateLiveTurnNode(turn);
    loadEpisodes().catch(() => {});
    loadPulse().catch(() => {});
  }

  async function sendChatMessage() {
    if (state.streaming) {
      await cancelActiveStream();
      return;
    }
    const input = $("composerInput");
    const text = input.value.trim();
    if (!text) return;

    // 若当前在只读历史剧集，先切回当前剧集
    if (state.viewingEpisodeId && state.activeEpisodeId && state.viewingEpisodeId !== state.activeEpisodeId) {
      await switchEpisode(state.activeEpisodeId);
    }

    input.value = "";
    autoResizeComposer();

    const nowTs = Api.parseEventTs(Date.now() / 1000);
    state.messages.push({
      id: "m_" + (++msgSeq),
      role: "user",
      time: nowTs.hhmm,
      text
    });

    const liveTurn = {
      id: "m_" + (++msgSeq),
      role: "assistant",
      time: nowTs.hhmm,
      text: "",
      live: true,
      terminal: false,
      cancelled: false,
      cancelledChars: 0,
      error: null,
      tools: [],
      dur: "",
      startedAt: performance.now()
    };
    state.messages.push(liveTurn);
    state.activeTurn = liveTurn;
    state.streaming = true;
    state.cancelRequested = false;

    applyBotState("thinking", null, null);
    renderChat(true);

    try {
      await Api.streamChat({ text, stream: true, allow_parallel: true }, (frame) => {
        if (liveTurn.terminal) return;
        const kind = frame.kind;
        const p = frame.payload || {};

        if (kind === "token_delta") {
          const delta = p.delta !== undefined ? String(p.delta) : String(p.text || "");
          if (delta) {
            liveTurn.text += delta;
            if (state.botState !== "speaking") {
              applyBotState("speaking", null, frame.episode_id || null);
            }
            updateLiveTurnNode(liveTurn);
          }
        } else if (kind === "tool_call") {
          liveTurn.tools.push({ name: p.name || p.tool || "tool", ok: p.ok !== false });
          updateLiveTurnNode(liveTurn);
        } else if (kind === "state_changed") {
          applyBotState(p.state || p.to_state, p.mood || p.to_mood, frame.episode_id || p.episode_id);
        } else if (kind === "mood_changed") {
          applyBotState(null, p.mood || p.to_mood, frame.episode_id);
        } else if (kind === "cancelled") {
          finalizeActiveTurn("cancelled", p);
        } else if (kind === "done") {
          if (frame.episode_id) applyBotState(null, null, frame.episode_id);
          finalizeActiveTurn("done", p);
        } else if (kind === "error") {
          finalizeActiveTurn("error", p);
        }
      });

      if (!liveTurn.terminal) {
        finalizeActiveTurn(state.cancelRequested ? "cancelled" : "done", {});
      }
    } catch (err) {
      if (!liveTurn.terminal) {
        if (state.cancelRequested) {
          finalizeActiveTurn("cancelled", {});
        } else if (err && err.status === 401) {
          finalizeActiveTurn("error", { error: "鉴权失效（401）" });
        } else {
          finalizeActiveTurn("error", { error: (err && err.message) || "网络请求失败" });
        }
      }
    }
  }

  async function cancelActiveStream() {
    state.cancelRequested = true;
    const sendBtn = $("sendBtn");
    sendBtn.disabled = true;
    try {
      const res = await Api.apiJson("/api/chat/cancel", {
        method: "POST",
        body: JSON.stringify({})
      });
      const count = Number((res && res.cancelled) || 0);
      pushSseLog("chat_cancel", "cancelled=" + count, Date.now() / 1000);
      if (count === 0) {
        // 正常抢先结束：不报错，若仍在 streaming 则保留现状并轻提示
        if (!state.activeTurn || state.activeTurn.terminal) {
          showToast("生成已先一步完成（cancelled: 0）");
        }
      } else {
        showToast("已请求中断生成…");
      }
    } catch (err) {
      if (err && err.status !== 401) {
        showToast("中断请求失败：" + err.message);
      }
    } finally {
      sendBtn.disabled = false;
    }
  }

  function autoResizeComposer() {
    const ta = $("composerInput");
    ta.style.height = "auto";
    ta.style.height = Math.min(140, Math.max(26, ta.scrollHeight)) + "px";
  }

  /* ========================================================================
     6. Backend Data Loaders & Mutations
     ======================================================================== */
  async function loadHealthAndState() {
    const [health, st] = await Promise.all([
      Api.apiJson("/health"),
      Api.apiJson("/state")
    ]);
    state.health = health;
    applyBotState(
      st && st.state,
      st && st.mood,
      (st && st.episode_id) || (health && health.episode_id) || ""
    );
  }

  async function loadPulse() {
    const res = await Api.apiPulse();
    state.singleCore = res.singleCore;
    state.pulse = res.data;
    if (res.data && res.data.active_episode_id && !state.activeEpisodeId) {
      applyBotState(null, null, res.data.active_episode_id);
    } else {
      syncHeaderAndStage();
    }
    if (state.drawer === "workshop" && state.workshopTab === "pulse") {
      renderDrawerContent();
    }
  }

  async function loadEpisodes() {
    const data = await Api.apiJson("/api/episodes?limit=16");
    const prevActive = state.activeEpisodeId;
    state.episodesActive = data.active_episode || null;
    state.episodesClosed = Array.isArray(data.recent_closed) ? data.recent_closed : [];
    const nextActiveId = (state.episodesActive && state.episodesActive.id) ? state.episodesActive.id : "";
    state.activeEpisodeId = nextActiveId;
    if (!state.viewingEpisodeId || state.viewingEpisodeId === prevActive) {
      state.viewingEpisodeId = nextActiveId;
    }
    syncHeaderAndStage();
    if (state.drawer === "episodes") renderDrawerContent();
  }

  async function loadTurns(episodeId) {
    const qs = episodeId ? ("?episode_id=" + encodeURIComponent(episodeId) + "&limit=120") : "?limit=120";
    const data = await Api.apiJson("/api/turns" + qs);
    if (episodeId) {
      state.viewingEpisodeId = episodeId;
    } else if (data.episode_id) {
      state.viewingEpisodeId = data.episode_id;
      if (!state.activeEpisodeId) state.activeEpisodeId = data.episode_id;
    } else {
      state.viewingEpisodeId = "";
    }
    const rows = Array.isArray(data.turns) ? data.turns : [];
    state.messages = rows
      .filter((r) => r.role === "user" || r.role === "assistant")
      .map((r) => ({
        id: "db_" + (r.id || (++msgSeq)),
        role: r.role === "user" ? "user" : "assistant",
        time: Api.parseEventTs(r.created_at).hhmm,
        text: String(r.content || ""),
        live: false,
        terminal: true,
        cancelled: false,
        error: null,
        tools: [],
        dur: ""
      }));
    syncHeaderAndStage();
    renderChat(true);
  }

  async function switchEpisode(episodeId) {
    if (!episodeId) return;
    state.viewingEpisodeId = episodeId;
    await loadTurns(episodeId);
    if (state.drawer === "episodes") renderDrawerContent();
  }

  async function createNewEpisode(summaryText) {
    const res = await Api.apiJson("/api/episodes/new", {
      method: "POST",
      body: JSON.stringify({ summary: String(summaryText || "").trim() })
    });
    state.viewingEpisodeId = "";
    state.activeEpisodeId = "";
    await loadEpisodes();
    await loadTurns(state.activeEpisodeId);
    showToast("已归档旧剧集并开启新会话" + (res.new_episode_id ? (" " + res.new_episode_id) : ""));
  }

  async function triggerSleepConsolidate() {
    try {
      const res = await Api.apiJson("/sleep", {
        method: "POST",
        body: JSON.stringify({})
      });
      if (res.state) applyBotState(res.state.state, res.state.mood, res.state.episode_id);
      await loadEpisodes();
      showToast("睡眠归档完成（" + (res.status || "ok") + "）");
    } catch (err) {
      if (err && err.status === 409) {
        showToast("当前剧集暂无需归档或存在冲突：" + err.message);
      } else if (err && err.status !== 401) {
        showToast("睡眠归档失败：" + err.message);
      }
    }
  }

  async function loadApprovals() {
    const data = await Api.apiJson("/api/approvals");
    state.approvals = Array.isArray(data.pending) ? data.pending : [];
    syncHeaderAndStage();
    renderChat(false);
    if (state.drawer === "workshop" && state.workshopTab === "pulse") {
      renderDrawerContent();
    }
  }

  async function decideApproval(approvalId, approved, buttons) {
    if (!approvalId) return;
    (buttons || []).forEach((b) => { b.disabled = true; });
    try {
      await Api.apiJson("/api/approvals/" + encodeURIComponent(approvalId) + "/decide", {
        method: "POST",
        body: JSON.stringify({ approved: Boolean(approved), actor: "web_studio" })
      });
      showToast(approved ? "已批准 #" + approvalId : "已拒绝 #" + approvalId);
      await loadApprovals();
    } catch (err) {
      if (err && err.status !== 401) showToast("审批操作失败：" + err.message);
      (buttons || []).forEach((b) => { b.disabled = false; });
    }
  }

  async function loadEngine() {
    state.engine = await Api.apiJson("/api/engine");
    syncHeaderAndStage();
    if (state.drawer === "workshop" && state.workshopTab === "system") renderDrawerContent();
  }

  async function loadWorkers() {
    const data = await Api.apiJson("/api/workers");
    state.workers = Array.isArray(data.workers) ? data.workers : [];
    if (state.drawer === "workshop" && state.workshopTab === "system") renderDrawerContent();
  }

  async function loadMcp() {
    state.mcp = await Api.apiJson("/api/mcp");
    if (state.drawer === "workshop" && state.workshopTab === "system") renderDrawerContent();
  }

  async function probeMcp() {
    state.mcpProbe = await Api.apiJson("/api/mcp/probe", { method: "POST", body: JSON.stringify({}) });
    showToast("MCP 探测完成（" + (state.mcpProbe.elapsed_ms || 0) + "ms）");
    if (state.drawer === "workshop" && state.workshopTab === "system") renderDrawerContent();
  }

  async function loadCompat() {
    state.compat = await Api.apiJson("/api/compat");
    if (state.drawer === "workshop" && state.workshopTab === "system") renderDrawerContent();
  }

  async function loadTimemap() {
    const data = await Api.apiJson("/api/timemap?limit=100");
    state.schedules = Array.isArray(data.schedules) ? data.schedules : [];
    if (state.drawer === "workshop" && state.workshopTab === "runtime") renderDrawerContent();
  }

  async function updateDaemonState(nextState, nextMood) {
    const payload = { reason: "studio_panel" };
    if (nextState) payload.state = nextState;
    if (nextMood) payload.mood = nextMood;
    const snap = await Api.apiJson("/api/state", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    applyBotState(snap.state, snap.mood, snap.episode_id);
    if (state.drawer === "workshop") renderDrawerContent();
  }

  /* ========================================================================
     7. View 02: Notebook (Soul 4-File Draft Protection, Facts, Search, Compact, Journals)
     ======================================================================== */
  async function loadNotebookData(preserveDrafts) {
    const [soulRes, factsRes, journalsRes] = await Promise.all([
      Api.apiJson("/api/soul"),
      Api.apiJson("/api/memory/facts?limit=150"),
      Api.apiJson("/api/journals")
    ]);
    const files = (soulRes && soulRes.files) || {};
    SOUL_ORDER.forEach((name) => {
      const serverVal = String(files[name] || "");
      const hadDirty = preserveDrafts &&
        state.soulDrafts[name] !== undefined &&
        state.soulDrafts[name] !== state.soulServer[name];
      state.soulServer[name] = serverVal;
      if (!hadDirty) {
        state.soulDrafts[name] = serverVal;
      }
    });
    state.facts = Array.isArray(factsRes && factsRes.facts) ? factsRes.facts : [];
    state.journals = Array.isArray(journalsRes && journalsRes.journals) ? journalsRes.journals : [];
    if (state.journals.length && !state.journals.some((j) => j.name === state.activeJournal)) {
      state.activeJournal = state.journals[0].name;
    }
    renderNotebook();
  }

  function isSoulDirty(name) {
    return (state.soulDrafts[name] || "") !== (state.soulServer[name] || "");
  }

  function renderNotebook() {
    const tabs = $("soulTabs");
    tabs.textContent = "";
    SOUL_ORDER.forEach((name) => {
      const btn = el("button", "soul-tab" + (name === state.activeSoul ? " active" : ""));
      btn.type = "button";
      btn.appendChild(document.createTextNode(name));
      if (isSoulDirty(name)) {
        const dot = el("span", "dirty-dot");
        dot.title = "有未保存草稿";
        btn.appendChild(dot);
      }
      btn.addEventListener("click", () => {
        state.soulDrafts[state.activeSoul] = $("soulEditor").value;
        state.activeSoul = name;
        renderNotebook();
      });
      tabs.appendChild(btn);
    });

    const editor = $("soulEditor");
    editor.value = state.soulDrafts[state.activeSoul] !== undefined
      ? state.soulDrafts[state.activeSoul]
      : (state.soulServer[state.activeSoul] || "");

    const saveBtn = $("saveSoulBtn");
    saveBtn.textContent = isSoulDirty(state.activeSoul) ? ("保存 " + state.activeSoul + " *") : ("保存 " + state.activeSoul);

    // Compact preview
    const cBox = $("compactPreviewBox");
    const applyBtn = $("compactApplyBtn");
    if (state.compactPreview) {
      cBox.style.display = "flex";
      applyBtn.style.display = "inline-flex";
      cBox.textContent = "";
      const r = state.compactPreview;
      cBox.appendChild(el("div", "", "预览：" + (r.summary || "无变化") + "（" + (r.before_chars || 0) + " → " + (r.after_chars || 0) + " 字符）"));
      if (r.preview_memory_md) {
        cBox.appendChild(el("pre", "", r.preview_memory_md));
      }
    } else {
      cBox.style.display = "none";
      applyBtn.style.display = "none";
    }

    // Memory Search Results
    const srGrid = $("searchResultsGrid");
    const clearBtn = $("memorySearchClearBtn");
    if (state.searchResults !== null) {
      srGrid.style.display = "flex";
      clearBtn.style.display = "inline-flex";
      srGrid.textContent = "";
      srGrid.appendChild(el("div", "sec-label", "检索结果（" + state.searchResults.length + " 条）"));
      if (!state.searchResults.length) {
        srGrid.appendChild(el("div", "empty-hint", "未找到匹配记忆片段"));
      } else {
        state.searchResults.forEach((item) => {
          const row = el("div", "fact-row");
          const main = el("div", "fact-main");
          main.appendChild(el("span", "fact-key", item.source || item.key || item.kind || "MATCH"));
          main.appendChild(el("span", "fact-val", item.content || item.value || JSON.stringify(item)));
          row.appendChild(main);
          srGrid.appendChild(row);
        });
      }
    } else {
      srGrid.style.display = "none";
      clearBtn.style.display = "none";
    }

    // Facts list
    $("factsCountLabel").textContent = "长期记忆 FACTS（" + state.facts.length + " 条）";
    const fg = $("factsGrid");
    fg.textContent = "";
    if (!state.facts.length) {
      fg.appendChild(el("div", "empty-hint", "暂无结构化长期记忆，可在上方表单新增。"));
    } else {
      state.facts.forEach((f) => {
        const row = el("div", "fact-row");
        const main = el("div", "fact-main");
        main.appendChild(el("span", "fact-key", f.key));
        main.appendChild(el("span", "fact-val", f.value));
        const conf = f.confidence !== undefined ? Number(f.confidence).toFixed(2) : "0.80";
        main.appendChild(el("span", "fact-meta", "conf=" + conf + (f.source_episode ? " · " + f.source_episode : "")));
        const del = el("button", "ui-btn sm", "移除");
        del.type = "button";
        del.addEventListener("click", async () => {
          try {
            await Api.apiJson("/api/memory/facts/" + encodeURIComponent(String(f.id)), { method: "DELETE" });
            state.facts = state.facts.filter((x) => x.id !== f.id);
            renderNotebook();
            showToast("已移除记忆 " + f.key);
          } catch (err) {
            if (err && err.status !== 401) showToast("移除失败：" + err.message);
          }
        });
        row.append(main, del);
        fg.appendChild(row);
      });
    }

    // Journals
    $("journalCountLabel").textContent = state.journals.length + " 篇";
    const jList = $("journalList");
    const jViewer = $("journalViewer");
    jList.textContent = "";
    jViewer.textContent = "";
    if (!state.journals.length) {
      jList.appendChild(el("div", "empty-hint", "暂无日记归档"));
      jViewer.appendChild(el("div", "empty-hint", "执行「睡眠归档」后将在此生成每日手账日记。"));
    } else {
      state.journals.forEach((j) => {
        const btn = el("button", "journal-item" + (j.name === state.activeJournal ? " active" : ""), j.name);
        btn.type = "button";
        btn.addEventListener("click", () => {
          state.activeJournal = j.name;
          renderNotebook();
        });
        jList.appendChild(btn);
      });
      const activeJ = state.journals.find((j) => j.name === state.activeJournal) || state.journals[0];
      Md.renderMarkdown(jViewer, activeJ.content || "", {
        onCopyCode: (code) => copyText(code, "已复制代码块")
      });
    }
  }

  /* ========================================================================
     8. View 03: Intel Digest (Incremental vs Full Read-Only)
     ======================================================================== */
  async function loadIntelStatus() {
    try {
      state.intelStatus = await Api.apiJson("/api/intel");
      state.intelUnavailable = false;
    } catch (err) {
      if (err && err.status === 503) {
        state.intelUnavailable = true;
        state.intelStatus = null;
      } else if (err && err.status !== 401) {
        showToast("读取简报状态失败：" + err.message);
      }
    }
    renderIntel();
  }

  async function runIntelDigest(fullMode) {
    if (state.intelBusy) return;
    state.intelBusy = true;
    $("intelIncBtn").disabled = true;
    $("intelFullBtn").disabled = true;
    try {
      const res = await Api.apiJson("/api/intel/digest", {
        method: "POST",
        body: JSON.stringify({ full: Boolean(fullMode), push: false })
      });
      state.intelUnavailable = false;
      state.intelDigest = res;
      showToast(fullMode ? "全量只读拉取完成（未推进水位）" : "增量简报拉取完成（已推进水位）");
      await loadIntelStatus();
    } catch (err) {
      if (err && err.status === 503) {
        state.intelUnavailable = true;
        showToast("情报传感器暂不可用（503）");
      } else if (err && err.status !== 401) {
        showToast("简报拉取失败：" + err.message);
      }
      renderIntel();
    } finally {
      state.intelBusy = false;
      $("intelIncBtn").disabled = false;
      $("intelFullBtn").disabled = false;
    }
  }

  function renderIntel() {
    const wm = $("intelWatermark");
    if (state.intelUnavailable) {
      wm.textContent = "03 // INTEL DIGEST · 传感器未挂载 (503)";
    } else if (state.intelStatus) {
      const autoTxt = state.intelStatus.enabled ? ("自动采集 ON · " + state.intelStatus.target_hour + ":00") : "自动采集 OFF（可手动拉取）";
      const lastTxt = state.intelStatus.last_date ? (" · 上次 " + state.intelStatus.last_date) : "";
      wm.textContent = "03 // INTEL DIGEST · " + autoTxt + lastTxt;
    } else {
      wm.textContent = "03 // INTEL DIGEST";
    }

    const list = $("intelList");
    list.textContent = "";

    if (state.intelUnavailable) {
      list.appendChild(el("div", "empty-hint", "当前守护进程未挂载情报简报传感器（HTTP 503 intel_unavailable）。"));
      return;
    }

    if (!state.intelDigest) {
      list.appendChild(el("div", "empty-hint", "点击右上角「增量拉取」（推进水位）或「全量只读」（不推进水位）手动拉取开发简报。"));
      return;
    }

    const d = state.intelDigest;
    const errs = d.errors && typeof d.errors === "object" ? Object.entries(d.errors) : [];
    if (errs.length) {
      const eBox = el("div", "intel-errors");
      eBox.appendChild(el("div", "", "部分数据源拉取受限："));
      errs.forEach(([k, v]) => eBox.appendChild(el("div", "", "• " + k + ": " + v)));
      list.appendChild(eBox);
    }

    const sec = d.sections || {};
    let renderedCount = 0;

    const sectionDefs = [
      { key: "releases", title: "OFFICIAL RELEASES" },
      { key: "docs", title: "DOCS UPDATES" },
      { key: "official_forum", title: "OFFICIAL FORUM" },
      { key: "community", title: "COMMUNITY SIGNALS" }
    ];

    sectionDefs.forEach((def) => {
      const arr = Array.isArray(sec[def.key]) ? sec[def.key] : [];
      if (!arr.length) return;
      list.appendChild(el("div", "intel-section-head", def.title + " (" + arr.length + ")"));
      arr.forEach((item) => {
        renderedCount += 1;
        const card = el("article", "intel-card chamfer-sm");
        const h3 = document.createElement("h3");
        const titleTxt = item.title || item.repo || item.url || "条目";
        if (item.url) {
          h3.appendChild(Md.makeSafeLink(titleTxt, item.url));
        } else {
          h3.textContent = titleTxt;
        }
        card.appendChild(h3);

        const metaParts = [];
        if (item.label) metaParts.push(item.label);
        if (item.repo) metaParts.push(item.repo);
        if (item.tag) metaParts.push(item.tag);
        if (item.line_count !== undefined) metaParts.push(item.line_count + " lines");
        if (metaParts.length) {
          card.appendChild(el("div", "intel-meta", metaParts.join(" · ")));
        }

        if (Array.isArray(item.added) && item.added.length) {
          card.appendChild(el("p", "", "新增 " + item.added.length + " 行 · " + item.added.slice(0, 2).join(" / ").slice(0, 140)));
        } else if (item.summary || item.excerpt) {
          card.appendChild(el("p", "", String(item.summary || item.excerpt)));
        }
        list.appendChild(card);
      });
    });

    if (d.text) {
      const rawCard = el("article", "intel-card chamfer-sm");
      rawCard.appendChild(el("div", "intel-meta", (d.date || "") + (d.is_baseline ? " · 首次基线建档" : (d.has_updates ? " · 有新变化" : " · 暂无新增变更"))));
      const body = el("div", "msg-ai-body");
      Md.renderMarkdown(body, d.text, { onCopyCode: (code) => copyText(code, "已复制代码块") });
      rawCard.appendChild(body);
      list.appendChild(rawCard);
    }
  }

  /* ========================================================================
     9. Secondary Menu Drawer (episodes / workshop / appearance — NO LAB!)
     ======================================================================== */
  function openDrawer(kind) {
    if (state.drawer === kind) {
      closeDrawer();
      return;
    }
    state.drawer = kind;
    $("drawer").classList.add("open");
    $("drawerBackdrop").classList.add("open");
    document.querySelectorAll("[data-drawer]").forEach((b) => {
      b.classList.toggle("drawer-open", b.dataset.drawer === kind);
    });
    renderDrawerContent();

    if (kind === "episodes") {
      loadEpisodes().catch(() => {});
    } else if (kind === "workshop") {
      refreshWorkshopData();
    }
  }

  function closeDrawer() {
    state.drawer = null;
    $("drawer").classList.remove("open");
    $("drawerBackdrop").classList.remove("open");
    document.querySelectorAll("[data-drawer]").forEach((b) => b.classList.remove("drawer-open"));
  }

  function refreshWorkshopData() {
    if (state.workshopTab === "pulse") {
      loadPulse().catch(() => {});
      loadApprovals().catch(() => {});
    } else if (state.workshopTab === "system") {
      loadEngine().catch(() => {});
      loadWorkers().catch(() => {});
      loadMcp().catch(() => {});
      loadCompat().catch(() => {});
    } else if (state.workshopTab === "runtime") {
      loadTimemap().catch(() => {});
    }
  }

  function makeToggle(label, checked, onToggle) {
    const row = el("div", "toggle-row");
    row.appendChild(el("span", "", label));
    const sw = el("button", "switch-pill" + (checked ? " on" : ""));
    sw.type = "button";
    sw.setAttribute("aria-pressed", String(Boolean(checked)));
    sw.addEventListener("click", onToggle);
    row.appendChild(sw);
    return row;
  }

  function renderDrawerContent() {
    const body = $("drawerBody");
    body.textContent = "";
    const k = state.drawer;

    if (k === "episodes") {
      renderEpisodesDrawer(body);
    } else if (k === "workshop") {
      renderWorkshopDrawer(body);
    } else if (k === "appearance") {
      renderAppearanceDrawer(body);
    }
  }

  function renderEpisodesDrawer(body) {
    $("drawerKicker").textContent = "SUBMENU // EPISODES";
    $("drawerTitle").textContent = "剧集与睡眠归档";

    // L0:FROZEN 当前剧集摘要卡
    const sumBlock = el("div", "sec-block");
    sumBlock.appendChild(el("div", "sec-label", "L0:FROZEN 活跃剧集"));
    const card = el("div", "menu-card accent-edge chamfer-sm");
    if (state.episodesActive) {
      card.appendChild(el("div", "ep-code", state.episodesActive.id));
      card.appendChild(el("div", "ep-meta", (state.episodesActive.turn_count || 0) + " turns · " + (state.episodesActive.created_at || "")));
    } else {
      card.appendChild(el("div", "ep-code", state.activeEpisodeId || "待首轮对话创建"));
      card.appendChild(el("div", "ep-meta", "发送首条消息后自动冻结 L0 前缀"));
    }
    sumBlock.appendChild(card);
    body.appendChild(sumBlock);

    // 快捷创建与睡眠归档
    const actBlock = el("div", "sec-block");
    actBlock.appendChild(el("div", "sec-label", "剧集操作"));
    const summaryInput = el("input", "mini-input");
    summaryInput.type = "text";
    summaryInput.placeholder = "新建剧集时可选填写归档摘要……";
    const actRow = el("div", "btn-row");
    const newBtn = el("button", "ui-btn primary chamfer-sm", "新建剧集");
    newBtn.type = "button";
    newBtn.addEventListener("click", () => {
      createNewEpisode(summaryInput.value).catch((err) => {
        if (err && err.status !== 401) showToast("新建剧集失败：" + err.message);
      });
    });
    const sleepBtn = el("button", "ui-btn chamfer-sm", "睡眠归档 /sleep");
    sleepBtn.type = "button";
    sleepBtn.addEventListener("click", () => triggerSleepConsolidate());
    actRow.append(newBtn, sleepBtn);
    actBlock.append(summaryInput, actRow);
    body.appendChild(actBlock);

    // 剧集列表
    const listBlock = el("div", "sec-block");
    listBlock.appendChild(el("div", "sec-label", "全部剧集（点击切换回看）"));
    if (state.episodesActive) {
      const ep = state.episodesActive;
      const btn = el("button", "ep-item" + (ep.id === state.viewingEpisodeId ? " active" : ""));
      btn.type = "button";
      btn.appendChild(el("span", "ep-code", ep.id + " [ACTIVE]"));
      btn.appendChild(el("span", "ep-meta", (ep.turn_count || 0) + " turns"));
      btn.addEventListener("click", () => switchEpisode(ep.id).then(() => showToast("已切回当前剧集")));
      listBlock.appendChild(btn);
    }
    if (!state.episodesClosed.length) {
      listBlock.appendChild(el("div", "empty-hint", "暂无已归档的历史剧集"));
    } else {
      state.episodesClosed.forEach((ep) => {
        const btn = el("button", "ep-item" + (ep.id === state.viewingEpisodeId ? " active" : ""));
        btn.type = "button";
        btn.appendChild(el("span", "ep-code", ep.id));
        if (ep.summary) btn.appendChild(el("span", "ep-name", ep.summary));
        btn.appendChild(el("span", "ep-meta", (ep.turn_count || 0) + " turns · " + (ep.closed_at || ep.created_at || "")));
        btn.addEventListener("click", () => switchEpisode(ep.id).then(() => showToast("正在只读回看 " + ep.id)));
        listBlock.appendChild(btn);
      });
    }
    body.appendChild(listBlock);
  }

  function renderWorkshopDrawer(body) {
    $("drawerKicker").textContent = "SUBMENU // QUAD-KERNEL & WORKSHOP";
    $("drawerTitle").textContent = "四核脉搏与工坊";

    const tabs = el("div", "drawer-tabs");
    [
      { id: "pulse", label: "四核/审批" },
      { id: "system", label: "引擎/MCP" },
      { id: "runtime", label: "定时/流水" }
    ].forEach((t) => {
      const b = el("button", "drawer-tab" + (state.workshopTab === t.id ? " active" : ""), t.label);
      b.type = "button";
      b.addEventListener("click", () => {
        state.workshopTab = t.id;
        renderDrawerContent();
        refreshWorkshopData();
      });
      tabs.appendChild(b);
    });
    body.appendChild(tabs);

    if (state.workshopTab === "pulse") {
      // 四核实时脉搏
      const coreBlock = el("div", "sec-block");
      const head = el("div", "sec-label");
      head.appendChild(document.createTextNode(state.singleCore ? "SINGLE-CORE 降级模式" : "4/4 四核真实脉搏"));
      const refBtn = el("button", "code-copy-btn", "刷新");
      refBtn.type = "button";
      refBtn.addEventListener("click", () => loadPulse().then(() => showToast("已刷新四核脉搏")));
      head.appendChild(refBtn);
      coreBlock.appendChild(head);

      if (state.singleCore) {
        const card = el("div", "core-card chamfer-sm");
        const ch = el("div", "core-card-head");
        ch.appendChild(el("span", "core-name", "SHINOBU (SINGLE-CORE)"));
        ch.appendChild(el("span", "core-status", "OK"));
        card.appendChild(ch);
        card.appendChild(el("div", "core-kv", "当前连接独立守护进程（/api/suite/pulse 返回 404），四核视图已优雅折叠。"));
        coreBlock.appendChild(card);
      } else if (state.pulse && state.pulse.cores) {
        const cores = state.pulse.cores;
        const specs = [
          {
            name: "SHINOBU",
            ok: !(cores.shinobu && cores.shinobu.health && cores.shinobu.health.open === false),
            kv: cores.shinobu ? [
              "tools=" + (cores.shinobu.counts ? cores.shinobu.counts.tools : 0),
              "plugins=" + (cores.shinobu.counts ? cores.shinobu.counts.plugins : 0),
              "open=" + Boolean(cores.shinobu.health && cores.shinobu.health.open)
            ] : []
          },
          {
            name: "REIJI",
            ok: Boolean(cores.reiji && cores.reiji.health && cores.reiji.health.audit_ok),
            kv: cores.reiji ? [
              ...Object.entries(cores.reiji.counts || {}).slice(0, 4).map(([k, v]) => k + "=" + v),
              "audit_ok=" + Boolean(cores.reiji.health && cores.reiji.health.audit_ok)
            ] : []
          },
          {
            name: "RASEN",
            ok: Boolean(cores.rasen && cores.rasen.health && cores.rasen.health.audit_ok && cores.rasen.health.seals_ok),
            kv: cores.rasen ? [
              "intentions=" + (cores.rasen.counts ? cores.rasen.counts.intentions : 0),
              "whispers=" + (cores.rasen.counts ? cores.rasen.counts.pending_whispers : 0),
              "seals_ok=" + Boolean(cores.rasen.health && cores.rasen.health.seals_ok)
            ] : []
          },
          {
            name: "JIZAI",
            ok: Boolean(cores.jizai && cores.jizai.health && cores.jizai.health.audit_ok),
            kv: cores.jizai ? [
              "skills=" + (cores.jizai.counts ? (cores.jizai.counts.skills_active + "/" + cores.jizai.counts.skills_total) : "0/0"),
              "targets=" + (cores.jizai.counts ? cores.jizai.counts.targets : 0),
              "audit=" + (cores.jizai.counts ? cores.jizai.counts.audit_entries : 0)
            ] : []
          }
        ];
        specs.forEach((c) => {
          const card = el("div", "core-card chamfer-sm");
          const ch = el("div", "core-card-head");
          ch.appendChild(el("span", "core-name", c.name));
          ch.appendChild(el("span", "core-status" + (c.ok ? "" : " warn"), c.ok ? "OK" : "WARN"));
          card.appendChild(ch);
          const kv = el("div", "core-kv");
          c.kv.forEach((item) => kv.appendChild(el("span", "", item)));
          card.appendChild(kv);
          coreBlock.appendChild(card);
        });
      } else {
        coreBlock.appendChild(el("div", "empty-hint", "正在读取四核脉搏……"));
      }
      body.appendChild(coreBlock);

      // 审批队列
      const aprBlock = el("div", "sec-block");
      aprBlock.appendChild(el("div", "sec-label", "待审批队列（" + state.approvals.length + "）"));
      if (!state.approvals.length) {
        aprBlock.appendChild(el("div", "empty-hint", "当前无待审批命令请求"));
      } else {
        state.approvals.forEach((apr) => aprBlock.appendChild(renderApprovalCard(apr)));
      }
      body.appendChild(aprBlock);

      // 5×5 正交状态机真实同步（POST /api/state）
      const stBlock = el("div", "sec-block");
      stBlock.appendChild(el("div", "sec-label", "5×5 状态机实时同步"));
      const stGrid = el("div", "chip-grid");
      STATES.forEach((s) => {
        const b = el("button", "state-chip" + (state.botState === s.id ? " active" : ""), s.id);
        b.type = "button";
        b.addEventListener("click", () => updateDaemonState(s.id, null).catch((e) => showToast(e.message)));
        stGrid.appendChild(b);
      });
      const mdGrid = el("div", "chip-grid");
      MOODS.forEach((m) => {
        const b = el("button", "state-chip" + (state.botMood === m.id ? " active" : ""), m.id);
        b.type = "button";
        b.addEventListener("click", () => updateDaemonState(null, m.id).catch((e) => showToast(e.message)));
        mdGrid.appendChild(b);
      });
      stBlock.append(stGrid, mdGrid);
      body.appendChild(stBlock);
    }

    else if (state.workshopTab === "system") {
      // Engine
      const engBlock = el("div", "sec-block");
      engBlock.appendChild(el("div", "sec-label", "推理引擎 ENGINE"));
      if (state.engine) {
        const e = state.engine;
        const card = el("div", "core-card chamfer-sm");
        const ch = el("div", "core-card-head");
        ch.appendChild(el("span", "core-name", e.engine || "engine"));
        ch.appendChild(el("span", "core-status", e.route_mode || "DIRECT"));
        card.appendChild(ch);
        const kv = el("div", "core-kv");
        kv.appendChild(el("span", "", "model=" + (e.model || "(default)")));
        if (e.reasoning_effort) kv.appendChild(el("span", "", "effort=" + e.reasoning_effort));
        kv.appendChild(el("span", "", "workers=" + ((e.online_brain_workers || []).length)));
        card.appendChild(kv);
        engBlock.appendChild(card);

        if (e.supports_model_switch) {
          const row = el("div", "inline-field-row");
          const inp = el("input", "mini-input mono");
          inp.value = e.model || "";
          inp.placeholder = "切换模型名（留空恢复默认）";
          const btn = el("button", "ui-btn sm primary", "设模型");
          btn.type = "button";
          btn.addEventListener("click", async () => {
            try {
              await Api.apiJson("/api/engine/model", { method: "POST", body: JSON.stringify({ model: inp.value }) });
              await loadEngine();
              showToast("引擎模型已更新");
            } catch (err) {
              if (err && err.status !== 401) showToast("更新模型失败：" + err.message);
            }
          });
          row.append(inp, btn);
          engBlock.appendChild(row);
        }

        if (e.supports_route_switch) {
          const rRow = el("div", "inline-field-row");
          const rSel = el("select", "mini-select");
          ["auto", "local", "cloud"].forEach((mode) => {
            const o = el("option", "", mode);
            o.value = mode;
            if (e.route_mode === mode) o.selected = true;
            rSel.appendChild(o);
          });
          const rBtn = el("button", "ui-btn sm", "切路由");
          rBtn.type = "button";
          rBtn.addEventListener("click", async () => {
            try {
              await Api.apiJson("/api/engine/route", { method: "POST", body: JSON.stringify({ mode: rSel.value }) });
              await loadEngine();
              showToast("引擎路由已切换为 " + rSel.value);
            } catch (err) {
              if (err && err.status !== 401) showToast("切换路由失败：" + err.message);
            }
          });
          rRow.append(rSel, rBtn);
          engBlock.appendChild(rRow);
        }

        if (e.supports_reasoning_switch) {
          const fRow = el("div", "inline-field-row");
          const fSel = el("select", "mini-select");
          ["", "low", "medium", "high"].forEach((eff) => {
            const o = el("option", "", eff || "auto");
            o.value = eff;
            if ((e.reasoning_effort || "") === eff) o.selected = true;
            fSel.appendChild(o);
          });
          const fBtn = el("button", "ui-btn sm", "设推理档");
          fBtn.type = "button";
          fBtn.addEventListener("click", async () => {
            try {
              await Api.apiJson("/api/engine/reasoning", { method: "POST", body: JSON.stringify({ reasoning_effort: fSel.value }) });
              await loadEngine();
              showToast("推理档位已更新");
            } catch (err) {
              if (err && err.status !== 401) showToast("更新推理档位失败：" + err.message);
            }
          });
          fRow.append(fSel, fBtn);
          engBlock.appendChild(fRow);
        }
      } else {
        engBlock.appendChild(el("div", "empty-hint", "正在读取引擎信息……"));
      }
      body.appendChild(engBlock);

      // Workers
      const wBlock = el("div", "sec-block");
      wBlock.appendChild(el("div", "sec-label", "在线节点 WORKERS（" + state.workers.length + "）"));
      if (!state.workers.length) {
        wBlock.appendChild(el("div", "empty-hint", "暂无外部注册的 Worker 节点"));
      } else {
        state.workers.forEach((w) => {
          const card = el("div", "core-card chamfer-sm");
          const ch = el("div", "core-card-head");
          ch.appendChild(el("span", "core-name", w.worker_id || "worker"));
          const rm = el("button", "code-copy-btn", "注销");
          rm.type = "button";
          rm.addEventListener("click", async () => {
            try {
              await Api.apiJson("/api/workers/" + encodeURIComponent(w.worker_id), { method: "DELETE" });
              await loadWorkers();
              showToast("已注销节点 " + w.worker_id);
            } catch (err) {
              if (err && err.status !== 401) showToast(err.message);
            }
          });
          ch.appendChild(rm);
          card.appendChild(ch);
          card.appendChild(el("div", "core-kv", "caps=" + (w.capabilities || []).join(",")));
          wBlock.appendChild(card);
        });
      }
      body.appendChild(wBlock);

      // MCP
      const mBlock = el("div", "sec-block");
      const mHead = el("div", "sec-label");
      mHead.appendChild(document.createTextNode("MCP 桥接"));
      const probeBtn = el("button", "code-copy-btn", "探测");
      probeBtn.type = "button";
      probeBtn.addEventListener("click", () => probeMcp().catch((e) => showToast(e.message)));
      mHead.appendChild(probeBtn);
      mBlock.appendChild(mHead);
      if (state.mcp) {
        const servers = Array.isArray(state.mcp.servers) ? state.mcp.servers : [];
        const mounted = Array.isArray(state.mcp.mounted_tools) ? state.mcp.mounted_tools : [];
        const summary = el("div", "core-card chamfer-sm");
        summary.appendChild(el("div", "core-kv", "servers=" + servers.length + " · mounted_tools=" + mounted.length));
        if (state.mcp.config_error) {
          summary.appendChild(el("div", "core-kv", "error=" + state.mcp.config_error));
        }
        mBlock.appendChild(summary);
        if (state.mcpProbe && Array.isArray(state.mcpProbe.servers)) {
          state.mcpProbe.servers.forEach((s) => {
            const sc = el("div", "core-card chamfer-sm");
            const sh = el("div", "core-card-head");
            sh.appendChild(el("span", "core-name", s.name));
            sh.appendChild(el("span", "core-status" + (s.connected || s.disabled ? "" : " warn"),
              s.disabled ? "DISABLED" : (s.connected ? (s.tool_count + " TOOLS") : "ERR")));
            sc.appendChild(sh);
            if (s.error) sc.appendChild(el("div", "core-kv", s.error));
            mBlock.appendChild(sc);
          });
        }
      } else {
        mBlock.appendChild(el("div", "empty-hint", "正在读取 MCP 配置……"));
      }
      body.appendChild(mBlock);

      // Compat
      const cBlock = el("div", "sec-block");
      cBlock.appendChild(el("div", "sec-label", "社区兼容入口 COMPAT"));
      if (state.compat) {
        [
          { label: "OpenAI Base URL", val: state.compat.openai_base_url },
          { label: "SSE Events URL", val: state.compat.events_url },
          { label: "Bubble API URL", val: state.compat.bubble_url }
        ].forEach((item) => {
          const row = el("div", "compat-row");
          const rh = el("div", "compat-row-head");
          rh.appendChild(el("span", "", item.label));
          const cp = el("button", "code-copy-btn", "复制");
          cp.type = "button";
          cp.addEventListener("click", () => copyText(item.val, "已复制 " + item.label));
          rh.appendChild(cp);
          row.append(rh, el("span", "compat-val", item.val || "-"));
          cBlock.appendChild(row);
        });
      }
      body.appendChild(cBlock);
    }

    else if (state.workshopTab === "runtime") {
      // Timemap
      const tBlock = el("div", "sec-block");
      tBlock.appendChild(el("div", "sec-label", "定时提醒 TIMEMAP（" + state.schedules.length + "）"));
      const tAt = el("input", "mini-input mono");
      tAt.placeholder = "触发时间 ISO，如 2026-12-08T18:00:00Z";
      const tLbl = el("input", "mini-input");
      tLbl.placeholder = "提醒内容 label";
      const addBtn = el("button", "ui-btn sm primary chamfer-sm", "新增定时提醒");
      addBtn.type = "button";
      addBtn.addEventListener("click", async () => {
        if (!tAt.value.trim() || !tLbl.value.trim()) {
          showToast("请填写触发时间与提醒内容");
          return;
        }
        try {
          await Api.apiJson("/api/timemap", {
            method: "POST",
            body: JSON.stringify({ trigger_at: tAt.value.trim(), label: tLbl.value.trim() })
          });
          tAt.value = "";
          tLbl.value = "";
          await loadTimemap();
          showToast("已新增定时提醒");
        } catch (err) {
          if (err && err.status !== 401) showToast("新增失败：" + err.message);
        }
      });
      tBlock.append(tAt, tLbl, addBtn);

      if (!state.schedules.length) {
        tBlock.appendChild(el("div", "empty-hint", "暂无待触发定时提醒"));
      } else {
        state.schedules.forEach((sc) => {
          const card = el("div", "core-card chamfer-sm");
          const ch = el("div", "core-card-head");
          ch.appendChild(el("span", "core-name", sc.label));
          const del = el("button", "code-copy-btn", "删除");
          del.type = "button";
          del.addEventListener("click", async () => {
            try {
              await Api.apiJson("/api/timemap/" + encodeURIComponent(String(sc.id)), { method: "DELETE" });
              await loadTimemap();
              showToast("已删除定时提醒 #" + sc.id);
            } catch (err) {
              if (err && err.status !== 401) showToast(err.message);
            }
          });
          ch.appendChild(del);
          card.appendChild(ch);
          card.appendChild(el("div", "core-kv", sc.trigger_at + (sc.done ? " [DONE]" : "")));
          tBlock.appendChild(card);
        });
      }
      body.appendChild(tBlock);

      // SSE Rolling Log (60 entries)
      const sBlock = el("div", "sec-block");
      sBlock.appendChild(el("div", "sec-label", "SSE 实时流水（最多 " + MAX_SSE_LOG + " 条）"));
      const log = el("div", "sse-log");
      if (!state.sseEvents.length) {
        log.appendChild(el("div", "sse-line", "等待后端实时事件帧……"));
      } else {
        state.sseEvents.forEach((ev) => {
          const line = el("div", "sse-line");
          line.appendChild(el("span", "ts-kind", ev.kind));
          line.appendChild(el("span", "ts-type", ev.tsKind));
          line.appendChild(document.createTextNode(ev.hhmmss + " · " + ev.summary));
          log.appendChild(line);
        });
      }
      sBlock.appendChild(log);
      body.appendChild(sBlock);
    }
  }

  function renderAppearanceDrawer(body) {
    $("drawerKicker").textContent = "SUBMENU // PALETTE & GEOMETRY";
    $("drawerTitle").textContent = "视觉配色与舞台设置";

    // 1. 4 套配色预设
    const pBlock = el("div", "sec-block");
    pBlock.appendChild(el("div", "sec-label", "出厂校色预设（4 套）"));
    const pGrid = el("div", "preset-grid");
    PRESETS.forEach((p) => {
      const card = el("button", "preset-card chamfer-sm" + (state.preset === p.id ? " active" : ""));
      card.type = "button";
      const chip = el("div", "preset-chip");
      chip.style.background = p.bg;
      const cInk = el("span", "c-ink"); cInk.style.background = p.ink;
      const cAcc = el("span", "c-acc"); cAcc.style.background = p.acc;
      chip.append(cInk, cAcc);
      card.append(chip, el("span", "preset-name", p.name), el("span", "preset-sub", p.sub));
      card.addEventListener("click", () => applyPreset(p.id, true));
      pGrid.appendChild(card);
    });
    pBlock.appendChild(pGrid);
    body.appendChild(pBlock);

    // 2. 4 套几何切面构图
    const fBlock = el("div", "sec-block");
    fBlock.appendChild(el("div", "sec-label", "右侧舞台几何切面（4 套可混搭）"));
    const fGrid = el("div", "facet-grid");
    FACETS.forEach((f) => {
      const opt = el("button", "facet-opt chamfer-sm" + (state.facet === f.id ? " active" : ""));
      opt.type = "button";
      opt.append(el("span", "f-tag", f.code + " · " + f.tag), el("span", "f-name", f.name), el("span", "f-desc", f.desc));
      opt.addEventListener("click", () => applyFacet(f.id));
      fGrid.appendChild(opt);
    });
    fBlock.appendChild(fGrid);
    body.appendChild(fBlock);

    // 3. 舞台与极轻可选项（含状态机微呼吸 & 底纹/角落极轻状态落款）
    const optBlock = el("div", "sec-block");
    optBlock.appendChild(el("div", "sec-label", "舞台与微动效"));
    optBlock.appendChild(makeToggle("显示 Live2D 桌宠占位参考框", state.petGuide, () => {
      state.petGuide = !state.petGuide;
      document.documentElement.dataset.petGuide = String(state.petGuide);
      savePref("pet_guide", state.petGuide);
      renderDrawerContent();
    }));
    optBlock.appendChild(makeToggle("静谧模式（关闭全部装饰动效）", state.quiet, () => {
      state.quiet = !state.quiet;
      document.documentElement.dataset.quiet = String(state.quiet);
      savePref("quiet", state.quiet);
      renderDrawerContent();
    }));
    optBlock.appendChild(makeToggle("状态机微呼吸（右侧舞台联动）", state.stageBreath, () => {
      state.stageBreath = !state.stageBreath;
      document.documentElement.dataset.stageBreath = String(state.stageBreath);
      savePref("stage_breath", state.stageBreath);
      renderDrawerContent();
    }));
    optBlock.appendChild(makeToggle("舞台建筑图纸细网格底纹", state.stageGrid, () => {
      state.stageGrid = !state.stageGrid;
      document.documentElement.dataset.stageGrid = String(state.stageGrid);
      savePref("stage_grid", state.stageGrid);
      renderDrawerContent();
    }));
    optBlock.appendChild(makeToggle("角落极轻状态落款", state.stageStamp, () => {
      state.stageStamp = !state.stageStamp;
      document.documentElement.dataset.stageStamp = String(state.stageStamp);
      savePref("stage_stamp", state.stageStamp);
      renderDrawerContent();
    }));

    if (state.stageStamp) {
      const stampRow = el("div", "inline-field-row");
      const stampInput = el("input", "mini-input mono");
      stampInput.type = "text";
      stampInput.maxLength = 24;
      stampInput.value = state.stampTag;
      stampInput.placeholder = "自定义落款签（默认 MYSTES）";
      stampInput.setAttribute("aria-label", "自定义角落状态落款签");
      stampInput.addEventListener("input", () => {
        state.stampTag = stampInput.value.trim().slice(0, 24) || "MYSTES";
        savePref("stamp_tag", state.stampTag);
        syncHeaderAndStage();
      });
      stampRow.appendChild(stampInput);
      optBlock.appendChild(stampRow);
    }
    body.appendChild(optBlock);

    // 4. 实时 WCAG 2.1 数学验算
    const wBlock = el("div", "sec-block");
    const checks = [
      { label: "正文 / 画布", fg: "--text", bg: "--surface", min: 7.0 },
      { label: "边注 / 画布", fg: "--muted", bg: "--surface", min: 4.5 },
      { label: "撞色块字 / 底", fg: "--on-accent", bg: "--accent", min: 4.5 },
      { label: "硬反差块字 / 底", fg: "--on-ink", bg: "--ink", min: 7.0 },
      { label: "控件边框 / 浮层", fg: "--control-border", bg: "--elevated", min: 3.0 }
    ];
    let passCount = 0;
    const wList = el("div", "wcag-list");
    checks.forEach((c) => {
      const fgHex = readVar(c.fg);
      const bgHex = readVar(c.bg);
      const ratio = contrastRatio(fgHex, bgHex);
      const ok = ratio >= c.min;
      if (ok) passCount += 1;
      const row = el("div", "wcag-row");
      const pair = el("span", "wcag-pair");
      const d1 = el("span", "wcag-dot"); d1.style.background = fgHex;
      const d2 = el("span", "wcag-dot"); d2.style.background = bgHex;
      pair.append(d1, d2, document.createTextNode(c.label));
      row.append(pair, el("span", ok ? "wcag-pass" : "wcag-fail", ratio.toFixed(2) + ":1 " + (ok ? "PASS" : "LOW")));
      wList.appendChild(row);
    });
    const wHead = el("div", "sec-label");
    wHead.appendChild(document.createTextNode("WCAG 实时数学验算"));
    wHead.appendChild(el("strong", "", passCount + "/" + checks.length + " PASS"));
    wBlock.append(wHead, wList);
    body.appendChild(wBlock);
  }

  /* ========================================================================
     10. Theme / Facet Switching, Auth Overlay & Session Bootstrap
     ======================================================================== */
  function applyPreset(id, linkDefaultFacet) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    state.preset = p.id;
    document.documentElement.dataset.preset = p.id;
    savePref("preset", state.preset);
    if (linkDefaultFacet) {
      state.facet = p.defaultFacet;
      document.documentElement.dataset.facet = p.defaultFacet;
      savePref("facet", state.facet);
    }
    syncHeaderAndStage();
    if (state.drawer === "appearance") renderDrawerContent();
  }

  function applyFacet(id) {
    if (!FACETS.some((f) => f.id === id)) return;
    state.facet = id;
    document.documentElement.dataset.facet = id;
    savePref("facet", state.facet);
    syncHeaderAndStage();
    if (state.drawer === "appearance") renderDrawerContent();
  }

  function openLockOverlay(errText) {
    if (eventStream) eventStream.disconnect();
    if (pulseTimer) {
      clearInterval(pulseTimer);
      pulseTimer = null;
    }
    $("lockErr").textContent = errText || "";
    $("lockOverlay").classList.add("open");
    setTimeout(() => $("lockInput").focus(), 30);
  }

  function closeLockOverlay() {
    $("lockErr").textContent = "";
    $("lockInput").value = "";
    $("lockOverlay").classList.remove("open");
  }

  async function submitUnlock() {
    const inp = $("lockInput");
    const candidate = inp.value.trim();
    if (!candidate) {
      $("lockErr").textContent = "请输入有效 Bearer 令牌";
      return;
    }
    const btn = $("unlockBtn");
    btn.disabled = true;
    $("lockErr").textContent = "正在验证令牌……";
    try {
      const check = await Api.verifyToken(candidate);
      if (!check.ok) {
        $("lockErr").textContent = check.status === 401 ? "令牌校验未通过（401）" : ("连接失败：" + check.error);
        return;
      }
      Api.setToken(candidate);
      closeLockOverlay();
      showToast("令牌验证通过，已恢复实时会话");
      await bootstrapSession();
    } finally {
      btn.disabled = false;
    }
  }

  async function bootstrapSession() {
    try {
      await loadHealthAndState();
    } catch (err) {
      if (err && err.status === 401) return;
      showToast("连接后端失败：" + (err && err.message ? err.message : "offline"));
      return;
    }

    connectSse();
    await Promise.allSettled([
      loadEpisodes(),
      loadTurns(state.activeEpisodeId),
      loadApprovals(),
      loadPulse(),
      loadEngine()
    ]);

    if (pulseTimer) clearInterval(pulseTimer);
    pulseTimer = setInterval(() => {
      if (document.visibilityState === "visible" && Api.getToken()) {
        loadPulse().catch(() => {});
      }
    }, 15000);
  }

  /* ========================================================================
     11. Event Binding & Initialization
     ======================================================================== */
  function initPreferences(hashParams) {
    const savedPreset = loadPref("preset", "moss-tactical");
    const savedFacet = loadPref("facet", "endfield");
    if (PRESETS.some((p) => p.id === savedPreset)) state.preset = savedPreset;
    if (FACETS.some((f) => f.id === savedFacet)) state.facet = savedFacet;
    state.quiet = loadPref("quiet", "false") === "true";
    state.petGuide = loadPref("pet_guide", "false") === "true";
    state.stageBreath = loadPref("stage_breath", "true") !== "false";
    state.stageGrid = loadPref("stage_grid", "true") !== "false";
    state.stageStamp = loadPref("stage_stamp", "true") !== "false";
    state.stampTag = (loadPref("stamp_tag", "MYSTES") || "MYSTES").trim().slice(0, 24) || "MYSTES";

    if (hashParams) {
      const hp = hashParams.get("preset");
      const hf = hashParams.get("facet");
      if (hp && PRESETS.some((p) => p.id === hp)) state.preset = hp;
      if (hf && FACETS.some((f) => f.id === hf)) state.facet = hf;
      if (hashParams.get("guide") === "1") state.petGuide = true;
    }

    const root = document.documentElement.dataset;
    root.preset = state.preset;
    root.facet = state.facet;
    root.quiet = String(state.quiet);
    root.petGuide = String(state.petGuide);
    root.stageBreath = String(state.stageBreath);
    root.stageGrid = String(state.stageGrid);
    root.stageStamp = String(state.stageStamp);
    root.botState = state.botState;
  }

  function bindEvents() {
    // 一级主视图切换
    document.querySelectorAll("[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeDrawer();
        const target = btn.dataset.view;
        if (state.view === target) return;
        state.view = target;
        document.querySelectorAll("[data-view]").forEach((b) => b.classList.toggle("active", b.dataset.view === target));
        document.querySelectorAll(".view-pane").forEach((p) => p.classList.toggle("active", p.id === "view-" + target));
        if (target === "notebook") loadNotebookData(true).catch(() => {});
        if (target === "intel") loadIntelStatus().catch(() => {});
      });
    });

    // 二级菜单抽屉
    document.querySelectorAll("[data-drawer]").forEach((btn) => {
      btn.addEventListener("click", () => openDrawer(btn.dataset.drawer));
    });
    $("drawerClose").addEventListener("click", closeDrawer);
    $("drawerBackdrop").addEventListener("click", closeDrawer);

    // 舞台右下角切面快切
    document.querySelectorAll("[data-facet-btn]").forEach((btn) => {
      btn.addEventListener("click", () => applyFacet(btn.dataset.facetBtn));
    });

    // 状态眉待审批角标跳转
    $("topApprovalChip").addEventListener("click", () => {
      if (state.view !== "chat") document.querySelector('[data-view="chat"]').click();
      const card = document.querySelector("#view-chat .approval-card");
      if (card) {
        card.scrollIntoView({ behavior: state.quiet ? "auto" : "smooth", block: "center" });
      } else {
        state.workshopTab = "pulse";
        openDrawer("workshop");
      }
    });

    // 返回当前活跃剧集 / 收起气泡横幅
    $("backActiveEpBtn").addEventListener("click", () => {
      state.viewingEpisodeId = state.activeEpisodeId || "";
      loadTurns(state.activeEpisodeId || "").catch(() => {});
    });
    $("bubbleDismissBtn").addEventListener("click", () => $("bubbleBanner").classList.remove("show"));

    // 聊天输入与 IME 守卫
    $("sendBtn").addEventListener("click", () => { sendChatMessage(); });
    $("composerInput").addEventListener("input", autoResizeComposer);
    $("composerInput").addEventListener("keydown", (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendChatMessage();
      }
    });

    // 手账：草稿保护、保存、Facts、搜索、压缩
    $("soulEditor").addEventListener("input", () => {
      state.soulDrafts[state.activeSoul] = $("soulEditor").value;
      const dirty = isSoulDirty(state.activeSoul);
      $("saveSoulBtn").textContent = dirty ? ("保存 " + state.activeSoul + " *") : ("保存 " + state.activeSoul);
      // 刷新当前标签上的 dirty dot
      const activeTab = $("soulTabs").querySelector(".soul-tab.active");
      if (activeTab) {
        const hasDot = activeTab.querySelector(".dirty-dot");
        if (dirty && !hasDot) activeTab.appendChild(el("span", "dirty-dot"));
        else if (!dirty && hasDot) hasDot.remove();
      }
    });

    $("reloadNotebookBtn").addEventListener("click", () => {
      loadNotebookData(true).then(() => showToast("已刷新手账与记忆数据")).catch(() => {});
    });

    $("saveSoulBtn").addEventListener("click", async () => {
      const name = state.activeSoul;
      const content = $("soulEditor").value;
      state.soulDrafts[name] = content;
      const btn = $("saveSoulBtn");
      btn.disabled = true;
      try {
        const res = await Api.apiJson("/api/soul/" + encodeURIComponent(name), {
          method: "PUT",
          body: JSON.stringify({ content })
        });
        state.soulServer[name] = content;
        renderNotebook();
        showToast("已保存 " + name + (res.backup ? ("（备份：" + res.backup + "）") : ""));
      } catch (err) {
        if (err && err.status !== 401) showToast("保存失败：" + err.message);
      } finally {
        btn.disabled = false;
      }
    });

    $("factForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const key = $("factKeyInput").value.trim();
      const value = $("factValInput").value.trim();
      const conf = Number($("factConfInput").value || 0.85);
      if (!key || !value) {
        showToast("请填写记忆键名与内容");
        return;
      }
      try {
        await Api.apiJson("/api/memory/facts", {
          method: "POST",
          body: JSON.stringify({ key, value, confidence: Number.isFinite(conf) ? conf : 0.85 })
        });
        $("factKeyInput").value = "";
        $("factValInput").value = "";
        await loadNotebookData(true);
        showToast("已写入记忆 " + key);
      } catch (err) {
        if (err && err.status !== 401) showToast("写入记忆失败：" + err.message);
      }
    });

    const runSearch = async () => {
      const q = $("memorySearchInput").value.trim();
      if (!q) {
        state.searchResults = null;
        renderNotebook();
        return;
      }
      try {
        const res = await Api.apiJson("/api/memory/search?q=" + encodeURIComponent(q) + "&limit=20");
        state.searchResults = Array.isArray(res.results) ? res.results : [];
        renderNotebook();
      } catch (err) {
        if (err && err.status !== 401) showToast("记忆检索失败：" + err.message);
      }
    };
    $("memorySearchBtn").addEventListener("click", runSearch);
    $("memorySearchInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        runSearch();
      }
    });
    $("memorySearchClearBtn").addEventListener("click", () => {
      $("memorySearchInput").value = "";
      state.searchResults = null;
      renderNotebook();
    });

    $("compactPreviewBtn").addEventListener("click", async () => {
      const btn = $("compactPreviewBtn");
      btn.disabled = true;
      try {
        const res = await Api.apiJson("/api/memory/compact", {
          method: "POST",
          body: JSON.stringify({ dry_run: true })
        });
        state.compactPreview = res.result || null;
        renderNotebook();
        showToast("已生成记忆压缩预览");
      } catch (err) {
        if (err && err.status !== 401) showToast("压缩预览不可用：" + err.message);
      } finally {
        btn.disabled = false;
      }
    });

    $("compactApplyBtn").addEventListener("click", async () => {
      const btn = $("compactApplyBtn");
      btn.disabled = true;
      try {
        const res = await Api.apiJson("/api/memory/compact", {
          method: "POST",
          body: JSON.stringify({ dry_run: false })
        });
        state.compactPreview = null;
        await loadNotebookData(true);
        showToast("记忆压缩已完成（" + (res.status || "applied") + "）");
      } catch (err) {
        if (err && err.status !== 401) showToast("应用压缩失败：" + err.message);
      } finally {
        btn.disabled = false;
      }
    });

    // 简报操作
    $("intelIncBtn").addEventListener("click", () => runIntelDigest(false));
    $("intelFullBtn").addEventListener("click", () => runIntelDigest(true));

    // 401 令牌解锁
    $("lockForm").addEventListener("submit", (e) => {
      e.preventDefault();
      submitUnlock();
    });

    // Esc 快捷收起二级菜单（401 锁定时不放行未鉴权关闭）
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.drawer) {
        closeDrawer();
      }
    });
  }

  function init() {
    Api.onUnauthorized(() => {
      openLockOverlay("会话令牌无效或已过期，请重新输入");
    });

    const { token, params } = Api.extractTokenFromHash();
    initPreferences(params);
    bindEvents();
    syncHeaderAndStage();
    renderChat(false);
    renderIntel();

    if (!token) {
      openLockOverlay("");
    } else {
      bootstrapSession();
    }
  }

  init();
})(window);
