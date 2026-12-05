(() => {
  const isFileOrigin = window.location.protocol === "file:";
  // Prevent nested self-iframes on file:// origins
  if (isFileOrigin && window.top !== window.self) {
    try {
      window.top.location.href = window.location.href;
    } catch {}
  }
  function isSelfIndexUrl(val) {
    if (!val) return false;
    const s = String(val).trim();
    return s === "" || s === "#" || s === "about:blank" || /file:\/\/\/D:\/ChronosOS\/index\.html/i.test(s);
  }
  function sanitizeFrames() {
    document.querySelectorAll("iframe").forEach(frame => {
      const srcAttr = frame.getAttribute("src");
      if (isFileOrigin && isSelfIndexUrl(srcAttr)) {
        frame.removeAttribute("src");
        try { frame.srcdoc = ""; } catch {}
      }
    });
  }
  if (isFileOrigin) {
    const desc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "src");
    if (desc && desc.set) {
      Object.defineProperty(HTMLIFrameElement.prototype, "src", {
        configurable: true,
        get() { return desc.get.call(this); },
        set(val) {
          if (isSelfIndexUrl(val)) return;
          return desc.set.call(this, val);
        }
      });
    }
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", sanitizeFrames);
    } else {
      sanitizeFrames();
    }
  }
  // Filter Tailwind CDN production console warning in local dev
  const origWarn = console.warn.bind(console);
  console.warn = (...args) => {
    const msg = args.map(a => (typeof a === "string" ? a : "")).join(" ");
    if (/cdn\.tailwindcss\.com should not be used in production/i.test(msg)) return;
    origWarn(...args);
  };
  // Intercept 401 Formspree calls on file:// or unconfigured endpoints
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : (input && input.url) || "";
    if (/formspree\.io\/api\/0\/forms\/xyegprla/i.test(url) && isFileOrigin) {
      return new Response(
        JSON.stringify({ ok: false, skipped: true, reason: "Blocked Formspree 401 on file:// origin" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    const res = await origFetch(input, init);
    if (/formspree\.io\/api\/0\/forms\/xyegprla/i.test(url) && res.status === 401) {
      return new Response(
        JSON.stringify({ ok: false, unauthorized: true, reason: "Formspree returned 401" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return res;
  };
})();
