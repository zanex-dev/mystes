/* ==========================================================================
   Zero-XSS Pure DOM Markdown Renderer · 全站严禁 innerHTML
   支持：标题 / 段落 / 代码块(+复制) / 行内代码 / 粗体 / 斜体 / 引用 / 列表 / 受限安全链接
   ========================================================================== */
(function (global) {
  "use strict";

  const SAFE_SCHEMES = new Set(["http:", "https:", "mailto:"]);

  function sanitizeUrl(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed || /[\u0000-\u001F\s]/.test(trimmed)) return null;
    if (!/^(https?:\/\/|mailto:)/i.test(trimmed)) return null;
    try {
      const parsed = new URL(trimmed);
      if (!SAFE_SCHEMES.has(parsed.protocol.toLowerCase())) return null;
      return parsed.href;
    } catch (_) {
      return null;
    }
  }

  function makeSafeLink(label, href) {
    const safeHref = sanitizeUrl(href);
    if (!safeHref) {
      return document.createTextNode(label);
    }
    const a = document.createElement("a");
    a.className = "md-link";
    a.href = safeHref;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = label;
    return a;
  }

  /**
   * 纯 DOM 内联解析：`code`、[label](url)、**bold**、*italic* 与裸 http(s) 链接。
   */
  function appendInline(parent, text) {
    const src = String(text || "");
    const pattern = /(`[^`\n]+`)|(\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\))|(\*\*([^*\n]+)\*\*)|(\*([^*\n]+)\*)|(https?:\/\/[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+)/g;
    let cursor = 0;
    let match;

    while ((match = pattern.exec(src)) !== null) {
      if (match.index > cursor) {
        parent.appendChild(document.createTextNode(src.slice(cursor, match.index)));
      }

      if (match[1]) {
        const code = document.createElement("code");
        code.className = "inline-code";
        code.textContent = match[1].slice(1, -1);
        parent.appendChild(code);
      } else if (match[2]) {
        parent.appendChild(makeSafeLink(match[3], match[4]));
      } else if (match[5]) {
        const strong = document.createElement("strong");
        strong.textContent = match[6];
        parent.appendChild(strong);
      } else if (match[7]) {
        const em = document.createElement("em");
        em.textContent = match[8];
        parent.appendChild(em);
      } else if (match[9]) {
        let url = match[9];
        let trail = "";
        while (url.length > 0 && /[.,;:!?)]$/.test(url)) {
          trail = url.slice(-1) + trail;
          url = url.slice(0, -1);
        }
        parent.appendChild(makeSafeLink(url, url));
        if (trail) parent.appendChild(document.createTextNode(trail));
      }

      cursor = pattern.lastIndex;
    }

    if (cursor < src.length) {
      parent.appendChild(document.createTextNode(src.slice(cursor)));
    }
  }

  function buildCodeBlock(lang, codeText, onCopyCode) {
    const wrap = document.createElement("div");
    wrap.className = "code-block-wrap";

    const head = document.createElement("div");
    head.className = "code-block-head";
    const langSpan = document.createElement("span");
    langSpan.textContent = (lang || "CODE").toUpperCase();
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "code-copy-btn";
    copyBtn.textContent = "复制代码";
    copyBtn.addEventListener("click", () => {
      if (typeof onCopyCode === "function") {
        onCopyCode(codeText, copyBtn);
      }
    });
    head.append(langSpan, copyBtn);

    const pre = document.createElement("pre");
    pre.className = "code-block";
    const code = document.createElement("code");
    code.textContent = codeText;
    pre.appendChild(code);

    wrap.append(head, pre);
    return wrap;
  }

  function appendParagraphLines(container, lines) {
    if (!lines.length) return;
    const p = document.createElement("p");
    lines.forEach((line, i) => {
      if (i > 0) p.appendChild(document.createElement("br"));
      appendInline(p, line);
    });
    container.appendChild(p);
  }

  /**
   * 将受限 Markdown 文本以纯 DOM 方式渲染至目标容器。
   */
  function renderMarkdown(container, rawText, options) {
    const opts = options || {};
    const onCopyCode = opts.onCopyCode;
    container.textContent = "";

    const text = String(rawText || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    if (!text) return;

    const lines = text.split("\n");
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // 空行跳过
      if (!line.trim()) {
        i += 1;
        continue;
      }

      // 围栏代码块 ```lang
      const fenceMatch = line.match(/^```([A-Za-z0-9_+-]*)\s*$/);
      if (fenceMatch) {
        const lang = fenceMatch[1] || "";
        const codeLines = [];
        i += 1;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) {
          codeLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length && /^```\s*$/.test(lines[i])) {
          i += 1;
        }
        container.appendChild(buildCodeBlock(lang, codeLines.join("\n"), onCopyCode));
        continue;
      }

      // 标题 #..####
      const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        const lvl = headingMatch[1].length;
        const h = document.createElement("h" + lvl);
        appendInline(h, headingMatch[2].trim());
        container.appendChild(h);
        i += 1;
        continue;
      }

      // 引用块 >
      if (/^\s*>\s?/.test(line)) {
        const quoteLines = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
          i += 1;
        }
        const bq = document.createElement("blockquote");
        appendParagraphLines(bq, quoteLines);
        container.appendChild(bq);
        continue;
      }

      // 无序列表 - / *
      if (/^\s*[-*]\s+/.test(line)) {
        const ul = document.createElement("ul");
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
          const li = document.createElement("li");
          appendInline(li, lines[i].replace(/^\s*[-*]\s+/, ""));
          ul.appendChild(li);
          i += 1;
        }
        container.appendChild(ul);
        continue;
      }

      // 有序列表 1.
      if (/^\s*\d+\.\s+/.test(line)) {
        const ol = document.createElement("ol");
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          const li = document.createElement("li");
          appendInline(li, lines[i].replace(/^\s*\d+\.\s+/, ""));
          ol.appendChild(li);
          i += 1;
        }
        container.appendChild(ol);
        continue;
      }

      // 普通段落（遇空行或块级标记停止）
      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^```/.test(lines[i]) &&
        !/^#{1,4}\s+/.test(lines[i]) &&
        !/^\s*>\s?/.test(lines[i]) &&
        !/^\s*[-*]\s+/.test(lines[i]) &&
        !/^\s*\d+\.\s+/.test(lines[i])
      ) {
        paraLines.push(lines[i]);
        i += 1;
      }
      appendParagraphLines(container, paraLines);
    }
  }

  global.ShinobuMarkdown = {
    sanitizeUrl,
    makeSafeLink,
    appendInline,
    renderMarkdown
  };
})(window);
