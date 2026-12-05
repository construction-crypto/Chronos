import json
import os
import socket
import sys
import threading
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import webview
APP_TITLE = "Chronos OS"
APP_VERSION = "1.0.0"
LIVE_DASHBOARD_URL = "https://handymanpaintingllc.co/admin-dashboard"
UPDATE_MANIFEST_URL = os.environ.get(
    "CHRONOS_UPDATE_URL",
    "https://handymanpaintingllc.co/chronos-os/version.json"
)
def parse_version(ver_str):
    parts = []
    for chunk in str(ver_str).strip().lstrip("vV").split("."):
        digits = "".join(ch for ch in chunk if ch.isdigit())
        parts.append(int(digits) if digits else 0)
    while len(parts) < 3:
        parts.append(0)
    return tuple(parts[:3])
def check_for_update(current_version=APP_VERSION, manifest_url=UPDATE_MANIFEST_URL, timeout=3.0):
    if not manifest_url:
        return None
    req = urllib.request.Request(
        manifest_url,
        headers={"User-Agent": f"ChronosOS/{current_version}", "Cache-Control": "no-cache"}
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        return None
    latest = data.get("version")
    if not latest:
        return None
    if parse_version(latest) > parse_version(current_version):
        return {
            "current_version": current_version,
            "latest_version": str(latest),
            "title": str(data.get("title") or f"Chronos OS {latest} Available"),
            "notes": str(data.get("notes") or "A newer version of Chronos OS is ready to download."),
            "download_url": str(data.get("download_url") or LIVE_DASHBOARD_URL)
        }
    return None
def show_update_popup(update_info):
    title = json.dumps(update_info["title"])
    current_ver = json.dumps(update_info["current_version"])
    latest_ver = json.dumps(update_info["latest_version"])
    notes = json.dumps(update_info["notes"])
    download_url = json.dumps(update_info["download_url"])
    popup_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Update Available</title>
  <style>
    body {{
      margin: 0;
      padding: 22px;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: #0d1015;
      color: #f3f5f8;
    }}
    .box {{
      background: #151a22;
      border: 1px solid #2b3548;
      border-radius: 12px;
      padding: 20px;
    }}
    h2 {{ margin: 0 0 8px; font-size: 1.15rem; color: #d4af37; }}
    .meta {{ font-size: 0.85rem; color: #9aa5b4; margin-bottom: 12px; }}
    .notes {{
      background: #0e1218;
      border: 1px solid #232b3a;
      border-radius: 8px;
      padding: 12px;
      font-size: 0.9rem;
      line-height: 1.45;
      margin-bottom: 18px;
      white-space: pre-wrap;
    }}
    .row {{ display: flex; gap: 10px; justify-content: flex-end; }}
    button {{
      padding: 9px 14px;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
      border: 1px solid #2b3548;
    }}
    .later {{ background: transparent; color: #cbd5e1; }}
    .upgrade {{ background: #d4af37; color: #111317; border-color: #d4af37; }}
  </style>
</head>
<body>
  <div class="box">
    <h2 id="title"></h2>
    <div class="meta" id="meta"></div>
    <div class="notes" id="notes"></div>
    <div class="row">
      <button class="later" id="btn-later" type="button">Remind Me Later</button>
      <button class="upgrade" id="btn-upgrade" type="button">Download / Upgrade</button>
    </div>
  </div>
  <script>
    const info = {{
      title: {title},
      currentVersion: {current_ver},
      latestVersion: {latest_ver},
      notes: {notes},
      downloadUrl: {download_url}
    }};
    document.getElementById("title").textContent = info.title;
    document.getElementById("meta").textContent = `Current: v${{info.currentVersion}}  |  Latest: v${{info.latestVersion}}`;
    document.getElementById("notes").textContent = info.notes;
    document.getElementById("btn-later").addEventListener("click", () => window.close());
    document.getElementById("btn-upgrade").addEventListener("click", () => {{
      if (window.pywebview && window.pywebview.api) {{
        window.pywebview.api.open_download(info.downloadUrl);
      }} else {{
        window.open(info.downloadUrl, "_blank");
      }}
      window.close();
    }});
  </script>
</body>
</html>"""
    class PopupApi:
        def open_download(self, url):
            import webbrowser
            webbrowser.open(url)
    webview.create_window(
        f"{APP_TITLE} — Update Available",
        html=popup_html,
        js_api=PopupApi(),
        width=460,
        height=300,
        resizable=False
    )
def get_bundle_dir():
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return os.path.join(sys._MEIPASS, "web_bundle")
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), "web_bundle")
def start_local_server(directory):
    os.makedirs(directory, exist_ok=True)
    class QuietHandler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=directory, **kwargs)
        def log_message(self, format, *args):
            pass
    server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    target_file = os.path.join(directory, "admin-dashboard.html")
    page = "admin-dashboard.html" if os.path.isfile(target_file) else ""
    return server, f"http://127.0.0.1:{port}/{page}"
def has_internet(host="handymanpaintingllc.co", port=443, timeout=2.0):
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False
def main():
    mode = os.environ.get("CHRONOS_MODE", "offline").lower()
    bundle_dir = get_bundle_dir()
    server = None
    if mode == "live" or (mode == "auto" and has_internet()):
        target_url = LIVE_DASHBOARD_URL
    else:
        server, target_url = start_local_server(bundle_dir)
    main_window = webview.create_window(
        APP_TITLE,
        url=target_url,
        width=1440,
        height=920,
        min_size=(1024, 680),
        background_color="#0d1015"
    )
    def on_shown():
        def _worker():
            update_info = check_for_update()
            if update_info:
                show_update_popup(update_info)
        threading.Thread(target=_worker, daemon=True).start()
    main_window.events.shown += on_shown
    webview.start(private_mode=False)
    if server:
        server.shutdown()
if __name__ == "__main__":
    main()
