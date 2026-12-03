const STORAGE_KEY = "chronos_sales_handyman_painting_v1";

const TEMPLATES = [
  {
    id: "missed_call",
    title: "Missed Call Instant Text-Back",
    body: "Hi {name}, this is Handyman Painting L.L.C. Sorry I missed your call—I am on a job/walkthrough. Is this for interior, exterior, trim/cabinets, or commercial painting, and what is your ZIP code?"
  },
  {
    id: "quote_followup",
    title: "Estimate Follow-Up (3-Day Check-In)",
    body: "Hi {name}, checking in on the painting estimate we sent for {scope}. Happy to answer questions on prep, paint lines, or upcoming schedule dates whenever you are ready."
  },
  {
    id: "arrival_prep",
    title: "Walkthrough / Crew Arrival Note",
    body: "Hi {name}, confirming our Handyman Painting L.L.C visit for {scope}. Please keep small fragile items or pets clear of the work area—text here if anything changes."
  },
  {
    id: "post_job",
    title: "Completion & Satisfaction Check-In",
    body: "Hi {name}, we wrapped up the {scope} work for Handyman Painting L.L.C. Let us know if any touch-ups catch your eye—if everything looks great, we would appreciate a quick review or referral!"
  }
];

function todayStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function defaultState() {
  return {
    module: "chronos-sales",
    parentSuite: "chronos-os",
    business: "Handyman Painting L.L.C",
    selectedId: "lead-1",
    leads: [
      {
        id: "lead-1",
        name: "Sarah Jenkins",
        contact: "(320) 555-0142 · Website Form",
        channel: "SMS",
        scope: "Interior",
        value: 2450,
        stage: "Quote Sent",
        followUpDate: todayStr(0),
        outcome: "",
        messages: [
          { channel: "Web Form", time: "2 days ago", text: "Looking to paint living room, hallway, and ceiling before holidays." },
          { channel: "SMS", time: "Yesterday", text: "Sent itemized interior quote ($2,450) including drywall patch and two coats." }
        ]
      },
      {
        id: "lead-2",
        name: "Northstar Property Mgmt",
        contact: "ops@northstarpm.example · Email",
        channel: "Email",
        scope: "Commercial",
        value: 4800,
        stage: "Walk-Through Booked",
        followUpDate: todayStr(1),
        outcome: "",
        messages: [
          { channel: "Email", time: "3 days ago", text: "Requested bid for office suite repaints and scuff repair." }
        ]
      },
      {
        id: "lead-3",
        name: "Mike & Dana Kowalski",
        contact: "(320) 555-0198 · Missed Call",
        channel: "SMS",
        scope: "Cabinet/Trim",
        value: 3200,
        stage: "New Inquiry",
        followUpDate: todayStr(0),
        outcome: "",
        messages: [
          { channel: "Missed Call -> Text", time: "Today", text: "Auto-sent missed call text-back; asked about kitchen cabinet doors and trim." }
        ]
      }
    ]
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return defaultState();
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function renderAll() {
  saveState();
  renderQueue();
  renderTemplates();
  renderLeads();
  renderDetail();
}

function renderQueue() {
  const today = todayStr(0);
  const due = state.leads.filter(
    (l) => l.stage !== "Lost" && l.followUpDate && l.followUpDate <= today
  );
  const countEl = document.getElementById("queueCount");
  countEl.textContent = String(due.length);
  countEl.className = due.length > 0 ? "pill due" : "pill";

  const container = document.getElementById("followUpQueue");
  container.innerHTML = "";
  if (due.length === 0) {
    container.innerHTML = `<div class="empty-state">No overdue or due-today follow-ups.</div>`;
    return;
  }

  due.forEach((lead) => {
    const div = document.createElement("div");
    div.className = "card" + (lead.id === state.selectedId ? " active" : "");
    div.innerHTML = `
      <div class="card-top">
        <span>${escapeHtml(lead.name)}</span>
        <span>$${Number(lead.value || 0).toLocaleString()}</span>
      </div>
      <div class="card-sub">
        <span>${escapeHtml(lead.stage)} · ${escapeHtml(lead.scope)}</span>
        <span>Due: ${escapeHtml(lead.followUpDate)}</span>
      </div>
    `;
    div.onclick = () => {
      state.selectedId = lead.id;
      renderAll();
    };
    container.appendChild(div);
  });
}

function renderTemplates() {
  const lead = state.leads.find((l) => l.id === state.selectedId) || state.leads[0];
  const container = document.getElementById("templateList");
  container.innerHTML = "";

  TEMPLATES.forEach((tpl) => {
    const filled = tpl.body
      .replaceAll("{name}", lead ? lead.name : "there")
      .replaceAll("{scope}", lead ? lead.scope.toLowerCase() : "painting");

    const card = document.createElement("div");
    card.className = "template-card";
    card.innerHTML = `
      <div class="template-title">${escapeHtml(tpl.title)}</div>
      <div class="template-body">${escapeHtml(filled)}</div>
      <button class="btn btn-secondary" type="button">Copy & Log to Thread</button>
    `;
    card.querySelector("button").onclick = async () => {
      try { await navigator.clipboard.writeText(filled); } catch (_) {}
      if (lead) {
        lead.messages.push({
          channel: lead.channel || "SMS",
          time: "Just now",
          text: `[Template: ${tpl.title}] ${filled}`
        });
        renderAll();
      }
    };
    container.appendChild(card);
  });
}

function renderLeads() {
  const stageFilter = document.getElementById("stageFilter").value;
  const scopeFilter = document.getElementById("scopeFilter").value;
  const container = document.getElementById("leadList");
  container.innerHTML = "";

  const filtered = state.leads.filter((l) => {
    const stageOk = stageFilter === "ALL" || l.stage === stageFilter;
    const scopeOk = scopeFilter === "ALL" || l.scope === scopeFilter;
    return stageOk && scopeOk;
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-state">No leads match the current filter.</div>`;
    return;
  }

  filtered.forEach((lead) => {
    const div = document.createElement("div");
    div.className = "card" + (lead.id === state.selectedId ? " active" : "");
    div.innerHTML = `
      <div class="card-top">
        <span>${escapeHtml(lead.name)}</span>
        <span>$${Number(lead.value || 0).toLocaleString()}</span>
      </div>
      <div class="card-sub">
        <span>${escapeHtml(lead.stage)} · ${escapeHtml(lead.scope)} · ${escapeHtml(lead.channel)}</span>
        <span>Follow-up: ${escapeHtml(lead.followUpDate || "None")}</span>
      </div>
    `;
    div.onclick = () => {
      state.selectedId = lead.id;
      renderAll();
    };
    container.appendChild(div);
  });
}

function renderDetail() {
  const lead = state.leads.find((l) => l.id === state.selectedId);
  const emptyEl = document.getElementById("detailEmpty");
  const contentEl = document.getElementById("detailContent");

  if (!lead) {
    emptyEl.classList.remove("hidden");
    contentEl.classList.add("hidden");
    return;
  }

  emptyEl.classList.add("hidden");
  contentEl.classList.remove("hidden");

  document.getElementById("detailName").textContent = lead.name;
  document.getElementById("detailMeta").textContent = `${lead.contact} · ${lead.scope}`;
  document.getElementById("detailChannel").textContent = `Prefers: ${lead.channel}`;
  document.getElementById("detailStage").value = lead.stage;
  document.getElementById("detailFollowUp").value = lead.followUpDate || "";
  document.getElementById("detailValue").value = lead.value ?? 0;
  document.getElementById("detailOutcome").value = lead.outcome || "";

  const threadEl = document.getElementById("messageThread");
  threadEl.innerHTML = "";
  (lead.messages || []).forEach((m) => {
    const item = document.createElement("div");
    item.className = "thread-item";
    item.innerHTML = `
      <div class="thread-meta">${escapeHtml(m.channel)} · ${escapeHtml(m.time)}</div>
      <div>${escapeHtml(m.text)}</div>
    `;
    threadEl.appendChild(item);
  });
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

document.getElementById("newLeadForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const newLead = {
    id: "lead-" + Date.now(),
    name: document.getElementById("leadName").value.trim(),
    contact: document.getElementById("leadContact").value.trim(),
    channel: document.getElementById("leadChannel").value,
    scope: document.getElementById("leadScope").value,
    value: Number(document.getElementById("leadValue").value || 0),
    stage: "New Inquiry",
    followUpDate: document.getElementById("leadFollowUp").value || todayStr(1),
    outcome: "",
    messages: [{ channel: "System", time: "Just now", text: "Lead created in Chronos Sales." }]
  };
  state.leads.unshift(newLead);
  state.selectedId = newLead.id;
  e.target.reset();
  renderAll();
});

document.getElementById("btnSaveLead").addEventListener("click", () => {
  const lead = state.leads.find((l) => l.id === state.selectedId);
  if (!lead) return;
  lead.stage = document.getElementById("detailStage").value;
  lead.followUpDate = document.getElementById("detailFollowUp").value;
  lead.value = Number(document.getElementById("detailValue").value || 0);
  lead.outcome = document.getElementById("detailOutcome").value.trim();
  renderAll();
});

document.getElementById("btnMarkContactedToday").addEventListener("click", () => {
  const lead = state.leads.find((l) => l.id === state.selectedId);
  if (!lead) return;
  lead.followUpDate = todayStr(3);
  lead.messages.push({
    channel: lead.channel || "Follow-Up",
    time: "Today",
    text: `Follow-up completed; next check-in set for ${lead.followUpDate}.`
  });
  renderAll();
});

document.getElementById("messageForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const lead = state.leads.find((l) => l.id === state.selectedId);
  if (!lead) return;
  const text = document.getElementById("msgText").value.trim();
  if (!text) return;
  lead.messages.push({
    channel: document.getElementById("msgChannel").value,
    time: "Just now",
    text
  });
  document.getElementById("msgText").value = "";
  renderAll();
});

document.getElementById("stageFilter").addEventListener("change", renderLeads);
document.getElementById("scopeFilter").addEventListener("change", renderLeads);

document.getElementById("btnExportJson").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "chronos-sales-handyman-painting.json";
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("btnResetDemo").addEventListener("click", () => {
  state = defaultState();
  renderAll();
});

document.getElementById("leadFollowUp").value = todayStr(1);
renderAll();
