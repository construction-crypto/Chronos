(() => {
  const isFileOrigin = window.location.protocol === "file:";
  // 1. Prevent nested self-iframes on file:// origins
  if (isFileOrigin && window.top !== window.self) {
    try {
      window.top.location.href = window.location.href;
    } catch {}
  }
  // Block any iframe src pointing back to index.html under file://
  if (isFileOrigin) {
    const cleanFrames = () => {
      document.querySelectorAll("iframe").forEach(frame => {
        const src = (frame.getAttribute("src") || "").trim();
        if (!src || src === "#" || src === "about:blank" || /file:\/\/\/D:\/ChronosOS\/index\.html/i.test(src)) {
          frame.removeAttribute("src");
        }
      });
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", cleanFrames);
    } else {
      cleanFrames();
    }
  }
  // 2. Intercept unauthenticated/401 Formspree fetch requests when running locally or unconfigured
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
        JSON.stringify({ ok: false, unauthorized: true, reason: "Formspree returned 401; check form key or origin settings" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return res;
  };
})();
