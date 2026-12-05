from dataclasses import dataclass, field, asdict
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import socket
import sys
import threading
import tkinter as tk
from tkinter import ttk
import webbrowser
from typing import List, Optional


def get_runtime_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent


def get_bundle_dir() -> Path:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(getattr(sys, "_MEIPASS"))
    return Path(__file__).resolve().parent


APP_DIR = get_runtime_dir()
BUNDLE_DIR = get_bundle_dir()
HTML_FILE = BUNDLE_DIR / "index.html" if (BUNDLE_DIR / "index.html").exists() else APP_DIR / "index.html"
STATE_FILE = APP_DIR / "chronos_support_state.json"
LOG_FILE = APP_DIR / "chronos_support.log"


@dataclass
class Contractor:
    contractor_id: str
    name: str
    trade: str
    tier: str  # "Current" or "New"
    contact_method: str
    phone_or_email: str = ""
    hourly_rate: float = 0.0
    available: bool = True
    outreach_count: int = 0
    last_contacted: Optional[str] = None


@dataclass
class WorkOrder:
    work_order_id: str
    title: str
    trade: str
    location: str
    priority: str = "P2"
    status: str = "Open"
    assigned_contractor_id: Optional[str] = None
    created_at: str = field(default_factory=lambda: datetime.now().strftime("%Y-%m-%d %H:%M:%S"))


def write_log(msg: str) -> None:
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with open(LOG_FILE, mode="a", encoding="utf-8") as f:
        f.write(f"[{stamp}] {msg}\n")


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def start_local_ui_server(port: int, serve_dir: Path) -> ThreadingHTTPServer:
    root_str = str(serve_dir)

    class QuietHandler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs) -> None:
            super().__init__(*args, directory=root_str, **kwargs)

        def log_message(self, format: str, *args) -> None:
            return

    server = ThreadingHTTPServer(("127.0.0.1", port), QuietHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server


class ContractorSupportEngine:
    def __init__(self) -> None:
        self.contractors: List[Contractor] = []
        self.work_orders: List[WorkOrder] = []
        self.load()

    def load(self) -> None:
        if not STATE_FILE.exists():
            self.contractors = [
                Contractor("CTR-01", "Northstar Coating Crew", "Painting", "Current", "SMS / Phone", "320-555-0141", 65.0, True),
                Contractor("CTR-02", "Prairie Ridge Builders", "Roofing", "Current", "Email / Phone", "320-555-0188", 85.0, True),
                Contractor("CTR-03", "Valley Drywall & Trim", "Painting", "New", "Phone / Onboarding", "320-555-0192", 55.0, True),
            ]
            self.save()
            return
        try:
            with open(STATE_FILE, mode="r", encoding="utf-8") as f:
                data = json.load(f)
            self.contractors = [Contractor(**c) for c in data.get("contractors", [])]
            self.work_orders = [WorkOrder(**w) for w in data.get("work_orders", [])]
        except Exception as exc:
            write_log(f"State load warning: {exc}")

    def save(self) -> None:
        payload = {
            "contractors": [asdict(c) for c in self.contractors],
            "work_orders": [asdict(w) for w in self.work_orders],
        }
        with open(STATE_FILE, mode="w", encoding="utf-8") as f:
            json.dump(payload, f, indent=2)

    def add_contractor(self, name: str, trade: str, tier: str, contact_method: str, phone_or_email: str = "", hourly_rate: float = 0.0) -> Contractor:
        ctr = Contractor(
            contractor_id=f"CTR-{len(self.contractors) + 1:02d}",
            name=name.strip(),
            trade=trade.strip(),
            tier="Current" if tier.lower() == "current" else "New",
            contact_method=contact_method.strip() or "Phone / SMS",
            phone_or_email=phone_or_email.strip(),
            hourly_rate=hourly_rate,
            available=True,
        )
        self.contractors.append(ctr)
        self.save()
        return ctr

    def create_work_order(self, title: str, trade: str, location: str, priority: str = "P2") -> WorkOrder:
        wo = WorkOrder(
            work_order_id=f"WO-{1001 + len(self.work_orders)}",
            title=title.strip() or f"{trade} Work Order",
            trade=trade.strip(),
            location=location.strip(),
            priority=priority,
        )
        self.work_orders.append(wo)
        self.save()
        return wo

    def run_outreach_for_work_order(self, wo: WorkOrder) -> List[str]:
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        matches = [
            c for c in self.contractors
            if c.available and c.trade.lower() == wo.trade.lower()
        ]
        matches.sort(key=lambda c: (0 if c.tier == "Current" else 1, c.outreach_count))

        events: List[str] = []
        if not matches:
            wo.status = "Needs Recruiting"
            msg = f"[Support Team] {wo.work_order_id} ({wo.trade} @ {wo.location}): No available contractors -> Flagged for new contractor sourcing."
            events.append(msg)
            write_log(msg)
            self.save()
            return events

        wo.status = "Outreach Active"
        for ctr in matches:
            ctr.outreach_count += 1
            ctr.last_contacted = now_str
            line = (
                f"[Support Team] {wo.work_order_id} -> Contacting {ctr.name} ({ctr.tier} {ctr.trade}) "
                f"via {ctr.contact_method} [{ctr.phone_or_email or 'no direct handle'}] for '{wo.title}' @ {wo.location}"
            )
            events.append(line)
            write_log(line)

        self.save()
        return events


class ChronosCommandWindow:
    def __init__(self, root: tk.Tk, engine: ContractorSupportEngine, ui_url: str) -> None:
        self.root = root
        self.engine = engine
        self.ui_url = ui_url
        self.stop_event = threading.Event()

        self.root.title("Chronos OS — Command & Contractor Support")
        self.root.geometry("820x520")
        self._build_ui()
        self._refresh_tables()

        self.loop_thread = threading.Thread(target=self._background_monitor, daemon=True)
        self.loop_thread.start()
        self.root.protocol("WM_DELETE_WINDOW", self._on_close)

    def _build_ui(self) -> None:
        top = ttk.Frame(self.root, padding=10)
        top.pack(fill=tk.X)

        ttk.Label(top, text="Chronos OS Local URL:").pack(side=tk.LEFT)
        url_entry = ttk.Entry(top, width=32)
        url_entry.insert(0, self.ui_url)
        url_entry.configure(state="readonly")
        url_entry.pack(side=tk.LEFT, padx=(6, 8))

        ttk.Button(top, text="Open Command Center UI", command=lambda: webbrowser.open(self.ui_url)).pack(side=tk.LEFT)

        nb = ttk.Notebook(self.root)
        nb.pack(fill=tk.BOTH, expand=True, padx=10, pady=(0, 10))

        wo_tab = ttk.Frame(nb, padding=10)
        nb.add(wo_tab, text="Work Orders & Support Dispatch")

        form = ttk.Frame(wo_tab)
        form.pack(fill=tk.X, pady=(0, 8))

        ttk.Label(form, text="Scope:").grid(row=0, column=0, sticky=tk.W)
        self.wo_title = tk.StringVar(value="Exterior Repaint")
        ttk.Entry(form, textvariable=self.wo_title, width=18).grid(row=0, column=1, padx=4)

        ttk.Label(form, text="Trade:").grid(row=0, column=2, sticky=tk.W)
        self.wo_trade = tk.StringVar(value="Painting")
        ttk.Entry(form, textvariable=self.wo_trade, width=14).grid(row=0, column=3, padx=4)

        ttk.Label(form, text="Location:").grid(row=0, column=4, sticky=tk.W)
        self.wo_loc = tk.StringVar(value="Montevideo, MN")
        ttk.Entry(form, textvariable=self.wo_loc, width=16).grid(row=0, column=5, padx=4)

        ttk.Button(form, text="Create & Dispatch", command=self._handle_create_wo).grid(row=0, column=6, padx=6)

        self.wo_tree = ttk.Treeview(wo_tab, columns=("id", "title", "trade", "loc", "status"), show="headings", height=7)
        for col, text, w in [("id", "WO ID", 80), ("title", "Scope", 180), ("trade", "Trade", 110), ("loc", "Location", 150), ("status", "Support Status", 150)]:
            self.wo_tree.heading(col, text=text)
            self.wo_tree.column(col, width=w, anchor=tk.W)
        self.wo_tree.pack(fill=tk.X, pady=(0, 8))

        self.log_text = tk.Text(wo_tab, height=10, wrap=tk.WORD, state=tk.DISABLED)
        self.log_text.pack(fill=tk.BOTH, expand=True)

        ctr_tab = ttk.Frame(nb, padding=10)
        nb.add(ctr_tab, text="Contractor Roster")

        cform = ttk.Frame(ctr_tab)
        cform.pack(fill=tk.X, pady=(0, 8))

        self.ctr_name = tk.StringVar()
        self.ctr_trade = tk.StringVar(value="Painting")
        self.ctr_tier = tk.StringVar(value="New")
        self.ctr_contact = tk.StringVar(value="SMS / Phone")
        self.ctr_handle = tk.StringVar()

        ttk.Label(cform, text="Name:").pack(side=tk.LEFT)
        ttk.Entry(cform, textvariable=self.ctr_name, width=16).pack(side=tk.LEFT, padx=3)
        ttk.Label(cform, text="Trade:").pack(side=tk.LEFT)
        ttk.Entry(cform, textvariable=self.ctr_trade, width=11).pack(side=tk.LEFT, padx=3)
        ttk.Label(cform, text="Tier:").pack(side=tk.LEFT)
        ttk.Combobox(cform, textvariable=self.ctr_tier, values=["Current", "New"], width=8, state="readonly").pack(side=tk.LEFT, padx=3)
        ttk.Label(cform, text="Via:").pack(side=tk.LEFT)
        ttk.Entry(cform, textvariable=self.ctr_contact, width=12).pack(side=tk.LEFT, padx=3)
        ttk.Label(cform, text="Contact:").pack(side=tk.LEFT)
        ttk.Entry(cform, textvariable=self.ctr_handle, width=14).pack(side=tk.LEFT, padx=3)
        ttk.Button(cform, text="Add", command=self._handle_add_contractor).pack(side=tk.LEFT, padx=4)

        self.ctr_tree = ttk.Treeview(ctr_tab, columns=("id", "name", "trade", "tier", "via", "avail", "contacts"), show="headings", height=12)
        for col, text, w in [
            ("id", "ID", 70), ("name", "Contractor", 190), ("trade", "Trade", 105),
            ("tier", "Tier", 80), ("via", "Outreach", 120), ("avail", "Avail", 70), ("contacts", "Sent", 65)
        ]:
            self.ctr_tree.heading(col, text=text)
            self.ctr_tree.column(col, width=w, anchor=tk.W)
        self.ctr_tree.pack(fill=tk.BOTH, expand=True)

    def _append_log(self, lines: List[str]) -> None:
        def apply() -> None:
            self.log_text.configure(state=tk.NORMAL)
            for line in lines:
                self.log_text.insert(tk.END, line + "\n")
            self.log_text.see(tk.END)
            self.log_text.configure(state=tk.DISABLED)
        self.root.after(0, apply)

    def _refresh_tables(self) -> None:
        for row in self.wo_tree.get_children():
            self.wo_tree.delete(row)
        for w in self.engine.work_orders:
            self.wo_tree.insert("", tk.END, values=(w.work_order_id, w.title, w.trade, w.location, w.status))

        for row in self.ctr_tree.get_children():
            self.ctr_tree.delete(row)
        for c in self.engine.contractors:
            self.ctr_tree.insert("", tk.END, values=(c.contractor_id, c.name, c.trade, c.tier, c.contact_method, "Yes" if c.available else "No", c.outreach_count))

    def _handle_create_wo(self) -> None:
        wo = self.engine.create_work_order(self.wo_title.get(), self.wo_trade.get(), self.wo_loc.get())
        events = [f"Created {wo.work_order_id}: '{wo.title}' ({wo.trade}) @ {wo.location}"]
        events.extend(self.engine.run_outreach_for_work_order(wo))
        self._append_log(events)
        self._refresh_tables()

    def _handle_add_contractor(self) -> None:
        if not self.ctr_name.get().strip():
            return
        ctr = self.engine.add_contractor(
            self.ctr_name.get(),
            self.ctr_trade.get(),
            self.ctr_tier.get(),
            self.ctr_contact.get(),
            self.ctr_handle.get(),
        )
        self.ctr_name.set("")
        self.ctr_handle.set("")
        self._append_log([f"Added {ctr.tier} contractor {ctr.name} ({ctr.trade}) via {ctr.contact_method}."])
        self._refresh_tables()

    def _background_monitor(self) -> None:
        self._append_log(["[Background Loop] Contractor Support monitor online (checks every 15s)."])
        while not self.stop_event.wait(15):
            open_wos = [w for w in self.engine.work_orders if w.status == "Outreach Active"]
            if open_wos:
                msg = f"[Background Loop] {len(open_wos)} active work order(s) awaiting contractor fulfillment."
                write_log(msg)
                self._append_log([msg])

    def _on_close(self) -> None:
        self.stop_event.set()
        self.root.destroy()


def main() -> None:
    serve_root = HTML_FILE.parent if HTML_FILE.exists() else APP_DIR
    port = find_free_port()
    server = start_local_ui_server(port, serve_root)
    target_path = "index.html" if HTML_FILE.exists() else ""
    ui_url = f"http://127.0.0.1:{port}/{target_path}"

    engine = ContractorSupportEngine()
    webbrowser.open(ui_url)

    root = tk.Tk()
    ChronosCommandWindow(root, engine, ui_url)
    root.mainloop()
    server.shutdown()


if __name__ == "__main__":
    main()
