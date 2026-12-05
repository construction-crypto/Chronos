(() => {
  const BLOCK_STORAGE_KEY = "chronos_os_block_inspector_v2";
  const SOP_STORAGE_KEY = "chronos_os_custom_sops_v1";
  const DEFAULT_SOPS = {
    "SOP-01: Dispatch & Pickup": [
      "Verify address, contact, and scheduled window",
      "Inspect vehicle/load condition and take photos",
      "Confirm price/terms and log return ETA"
    ],
    "SOP-02: Site Prep & Execution": [
      "Confirm scope, access, and safety controls",
      "Stage tools, equipment, and materials",
      "Verify readiness before starting work"
    ],
    "SOP-03: Closeout & Handoff": [
      "Complete remaining checklist steps",
      "Capture final photos and site notes",
      "Confirm billing/price and follow-up"
    ]
  };
  let store = loadJson(BLOCK_STORAGE_KEY, {});
  let customSops = loadJson(SOP_STORAGE_KEY, {});
  let selectedBlockId = null;
  let selectedBlockTitle = "";
  let activeTab = "agenda";
  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }
  function getAllSops() {
    return { ...DEFAULT_SOPS, ...customSops };
  }
  function ensureBlockRecord(id, title = "") {
    if (!store[id]) {
      store[id] = {
        title,
        agenda: [],
        sops: [],
        checklist: [],
        price: null,
        priceBasis: "Flat",
        resources: { tools: [], equipment: [], materials: [] }
      };
    } else {
      if (title) store[id].title = title;
      if (!Array.isArray(store[id].agenda)) store[id].agenda = [];
      if (!Array.isArray(store[id].sops)) store[id].sops = [];
      if (!Array.isArray(store[id].checklist)) store[id].checklist = [];
      if (!store[id].priceBasis) store[id].priceBasis = "Flat";
      if (!store[id].resources) store[id].resources = { tools: [], equipment: [], materials: [] };
    }
    return store[id];
  }
  function parseRawList(raw) {
    if (!raw || !raw.trim()) return [];
    const lines = raw.includes("\n") ? raw.split(/\r?\n/) : raw.split(",");
    return lines.map(line => line.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, "").trim()).filter(Boolean);
  }
  function inferBlockElement(target) {
    if (!target || !target.closest) return null;
    if (target.closest("#chronos-right-inspector") || target.closest("button, input, textarea, select")) return null;
    const candidate = target.closest('[data-block-id], [data-id], .time-block, .timeline-block, .schedule-block, .event-block');
    if (candidate) return candidate;
    const text = (target.textContent || "").trim();
    if (/Pickup Tahoe from Browerville/i.test(text) || /\(\d+m\)/.test(text)) {
      return target.closest("div") || target;
    }
    return null;
  }
  function getBlockId(el, fallbackTitle) {
    const attrId = el?.getAttribute?.("data-block-id") || el?.getAttribute?.("data-id") || el?.id;
    if (attrId) return String(attrId);
    const slug = (fallbackTitle || el?.textContent || "block")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    return `block-${slug || "default"}`;
  }
  function extractBlockTitle(el) {
    const raw = (el?.textContent || "").trim();
    const firstLine = raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean)[0] || "Selected Block";
    return firstLine.replace(/\s*\d{1,2}:\d{2}\s*(?:AM|PM)?\s*\(\d+m\)/i, "").trim() || firstLine;
  }
  function highlightBlock(el) {
    document.querySelectorAll(".chronos-block-selected").forEach(n => n.classList.remove("chronos-block-selected"));
    if (el) el.classList.add("chronos-block-selected");
  }
  function findRightPane() {
    const headings = Array.from(document.querySelectorAll("h1, h2, h3, h4, div, span"));
    const match = headings.find(n => /^CHECKLISTS\s*&\s*SOPS$/i.test((n.textContent || "").trim()));
    if (!match) return document.body;
    let pane = match.parentElement;
    for (let i = 0; i < 4 && pane && pane.parentElement; i++) {
      if (pane.offsetWidth > 180 && pane.offsetHeight > 200) break;
      pane = pane.parentElement;
    }
    pane?.classList.add("chronos-right-pane-scroll");
    return pane || match.parentElement || document.body;
  }
  function setActiveTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll(".chronos-insp-tab").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === tabName);
    });
    document.querySelectorAll(".chronos-insp-panel").forEach(panel => {
      panel.classList.toggle("active", panel.getAttribute("data-panel") === tabName);
    });
  }
  function populateSopSelect() {
    const sel = document.getElementById("insp-sop-select");
    if (!sel) return;
    const all = getAllSops();
    sel.innerHTML = `<option value="">+ Attach SOP &amp; load steps...</option>`;
    Object.keys(all).forEach(name => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      sel.appendChild(opt);
    });
  }
  function mountInspector() {
    const existing = document.getElementById("chronos-right-inspector");
    if (existing) existing.remove();
    const pane = findRightPane();
    const wrap = document.createElement("div");
    wrap.id = "chronos-right-inspector";
    wrap.className = "chronos-inspector-wrap";
    wrap.innerHTML = `
      <div class="chronos-insp-banner">
        <span id="chronos-active-block-label">Click a timeline block to inspect</span>
        <span id="chronos-active-price-badge"></span>
      </div>
      <div class="chronos-insp-tabs" role="tablist">
        <button type="button" class="chronos-insp-tab active" data-tab="agenda">Agenda &amp; SOPs</button>
        <button type="button" class="chronos-insp-tab" data-tab="checklist">Checklist</button>
        <button type="button" class="chronos-insp-tab" data-tab="specs">Price &amp; Gear</button>
      </div>
      <!-- TAB 1: AGENDA & SOPS -->
      <div class="chronos-insp-panel active" data-panel="agenda">
        <div class="chronos-insp-section">
          <div class="chronos-insp-row-head">
            <label for="insp-agenda-quick">Agenda Items</label>
            <span id="insp-agenda-count" class="chronos-insp-meta">0 items</span>
          </div>
          <div class="chronos-inline-add">
            <input id="insp-agenda-quick" type="text" placeholder="Add agenda item & press Enter..." />
            <button type="button" id="insp-agenda-add-btn" class="chronos-mini-btn primary">Add</button>
          </div>
          <ul id="insp-agenda-list" class="chronos-item-list"></ul>
        </div>
        <div class="chronos-insp-section">
          <label for="insp-sop-select">SOPs (Attaches SOP &amp; Adds Checklist Steps)</label>
          <select id="insp-sop-select"></select>
          <div id="insp-sop-chips" class="chronos-sop-chips"></div>
          <div class="chronos-sop-save-box">
            <input id="insp-custom-sop-title" type="text" placeholder="New SOP name (e.g., SOP-04: Exterior Prep)" />
            <textarea id="insp-custom-sop-steps" rows="2" placeholder="SOP steps (1 per line or comma-separated)..."></textarea>
            <button type="button" id="insp-save-sop-btn" class="chronos-mini-btn">Save Reusable SOP</button>
          </div>
        </div>
      </div>
      <!-- TAB 2: CHECKLIST -->
      <div class="chronos-insp-panel" data-panel="checklist">
        <div class="chronos-insp-section">
          <div class="chronos-insp-row-head">
            <span class="chronos-insp-title">Checklist / To-Do</span>
            <span id="insp-cl-progress" class="chronos-insp-meta">0 / 0 (0%)</span>
          </div>
          <div class="chronos-inline-add">
            <input id="insp-cl-quick" type="text" placeholder="Quick task & press Enter..." />
            <button type="button" id="insp-cl-quick-btn" class="chronos-mini-btn primary">Add</button>
          </div>
          <textarea id="insp-cl-bulk" rows="2" placeholder="Bulk paste lines or comma-separated tasks..."></textarea>
          <div class="chronos-insp-row-head">
            <button type="button" id="insp-cl-clear-done-btn" class="chronos-mini-btn">Clear Done</button>
            <button type="button" id="insp-cl-bulk-btn" class="chronos-mini-btn primary">Add Bulk</button>
          </div>
          <ul id="insp-cl-list" class="chronos-item-list"></ul>
        </div>
      </div>
      <!-- TAB 3: PRICE & GEAR -->
      <div class="chronos-insp-panel" data-panel="specs">
        <div class="chronos-insp-section">
          <label>Price (Optional)</label>
          <div class="chronos-price-grid">
            <input id="insp-price-input" type="number" step="0.01" min="0" placeholder="Amount ($)" />
            <select id="insp-price-basis" aria-label="Price Basis">
              <option value="Flat">Flat / Block</option>
              <option value="Hourly">Hourly</option>
              <option value="Per Square">Per Square</option>
              <option value="Per Sq Ft">Per Sq Ft</option>
            </select>
          </div>
        </div>
        <div class="chronos-insp-section">
          <div class="chronos-insp-row-head">
            <span class="chronos-insp-title">Tools, Equipment &amp; Materials</span>
            <span id="insp-res-summary" class="chronos-insp-meta">0T · 0E · 0M</span>
          </div>
          <div class="chronos-res-stack">
            <textarea id="insp-res-tools" rows="2" placeholder="Tools (1 per line or comma)..."></textarea>
            <textarea id="insp-res-equipment" rows="2" placeholder="Equipment (1 per line or comma)..."></textarea>
            <textarea id="insp-res-materials" rows="2" placeholder="Materials (1 per line or comma)..."></textarea>
          </div>
          <button type="button" id="insp-copy-manifest-btn" class="chronos-mini-btn">Copy Block Brief</button>
        </div>
      </div>
    `;
    pane.appendChild(wrap);
    populateSopSelect();
    bindInspectorEvents();
    setActiveTab(activeTab);
    renderInspector();
  }
  function renderInspector() {
    const labelEl = document.getElementById("chronos-active-block-label");
    const priceBadge = document.getElementById("chronos-active-price-badge");
    const agendaList = document.getElementById("insp-agenda-list");
    const agendaCount = document.getElementById("insp-agenda-count");
    const sopChips = document.getElementById("insp-sop-chips");
    const clList = document.getElementById("insp-cl-list");
    const clProgress = document.getElementById("insp-cl-progress");
    const priceInput = document.getElementById("insp-price-input");
    const priceBasis = document.getElementById("insp-price-basis");
    const toolsEl = document.getElementById("insp-res-tools");
    const equipEl = document.getElementById("insp-res-equipment");
    const matEl = document.getElementById("insp-res-materials");
    const resSummary = document.getElementById("insp-res-summary");
    if (!selectedBlockId) {
      if (labelEl) labelEl.textContent = "Click a timeline block to inspect";
      if (priceBadge) priceBadge.textContent = "";
      return;
    }
    const rec = ensureBlockRecord(selectedBlockId, selectedBlockTitle);
    if (labelEl) labelEl.textContent = `Block: ${rec.title || selectedBlockId}`;
    if (priceBadge) {
      priceBadge.textContent = (rec.price !== null && rec.price !== undefined && rec.price !== "")
        ? `$${Number(rec.price).toFixed(2)} (${rec.priceBasis || "Flat"})`
        : "";
    }
    if (agendaCount) {
      agendaCount.textContent = `${(rec.agenda || []).length} ${(rec.agenda || []).length === 1 ? "item" : "items"}`;
    }
    if (agendaList) {
      agendaList.innerHTML = "";
      (rec.agenda || []).forEach((line, idx) => {
        const li = document.createElement("li");
        li.className = "chronos-list-row";
        const span = document.createElement("span");
        span.textContent = `${idx + 1}. ${line}`;
        const btns = document.createElement("div");
        btns.className = "chronos-row-btns";
        if (idx > 0) {
          const up = document.createElement("button");
          up.type = "button";
          up.className = "chronos-icon-btn";
          up.title = "Move up";
          up.textContent = "↑";
          up.addEventListener("click", () => {
            [rec.agenda[idx - 1], rec.agenda[idx]] = [rec.agenda[idx], rec.agenda[idx - 1]];
            saveJson(BLOCK_STORAGE_KEY, store);
            renderInspector();
          });
          btns.appendChild(up);
        }
        const del = document.createElement("button");
        del.type = "button";
        del.className = "chronos-icon-btn";
        del.title = "Remove";
        del.textContent = "×";
        del.addEventListener("click", () => {
          rec.agenda.splice(idx, 1);
          saveJson(BLOCK_STORAGE_KEY, store);
          renderInspector();
        });
        btns.appendChild(del);
        li.append(span, btns);
        agendaList.appendChild(li);
      });
    }
    if (sopChips) {
      sopChips.innerHTML = "";
      (rec.sops || []).forEach(sopName => {
        const chip = document.createElement("span");
        chip.className = "chronos-sop-chip";
        const txt = document.createElement("span");
        txt.textContent = sopName;
        const rm = document.createElement("button");
        rm.type = "button";
        rm.className = "chronos-icon-btn";
        rm.textContent = "×";
        rm.addEventListener("click", () => {
          rec.sops = rec.sops.filter(s => s !== sopName);
          saveJson(BLOCK_STORAGE_KEY, store);
          renderInspector();
        });
        chip.append(txt, rm);
        sopChips.appendChild(chip);
      });
    }
    const totalCl = (rec.checklist || []).length;
    const doneCl = (rec.checklist || []).filter(c => c.done).length;
    const pctCl = totalCl > 0 ? Math.round((doneCl / totalCl) * 100) : 0;
    if (clProgress) clProgress.textContent = `${doneCl} / ${totalCl} (${pctCl}%)`;
    if (clList) {
      clList.innerHTML = "";
      (rec.checklist || []).forEach(item => {
        const li = document.createElement("li");
        li.className = `chronos-list-row${item.done ? " done" : ""}`;
        const lbl = document.createElement("label");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = Boolean(item.done);
        cb.addEventListener("change", () => {
          item.done = cb.checked;
          saveJson(BLOCK_STORAGE_KEY, store);
          renderInspector();
        });
        const span = document.createElement("span");
        span.textContent = item.text;
        lbl.append(cb, span);
        const del = document.createElement("button");
        del.type = "button";
        del.className = "chronos-icon-btn";
        del.textContent = "×";
        del.addEventListener("click", () => {
          rec.checklist = rec.checklist.filter(x => x.id !== item.id);
          saveJson(BLOCK_STORAGE_KEY, store);
          renderInspector();
        });
        li.append(lbl, del);
        clList.appendChild(li);
      });
    }
    if (priceInput && document.activeElement !== priceInput) {
      priceInput.value = (rec.price === null || rec.price === undefined) ? "" : String(rec.price);
    }
    if (priceBasis) priceBasis.value = rec.priceBasis || "Flat";
    const tArr = rec.resources?.tools || [];
    const eArr = rec.resources?.equipment || [];
    const mArr = rec.resources?.materials || [];
    if (toolsEl && document.activeElement !== toolsEl) toolsEl.value = tArr.join("\n");
    if (equipEl && document.activeElement !== equipEl) equipEl.value = eArr.join("\n");
    if (matEl && document.activeElement !== matEl) matEl.value = mArr.join("\n");
    if (resSummary) resSummary.textContent = `${tArr.length}T · ${eArr.length}E · ${mArr.length}M`;
  }
  function addAgendaFromInput() {
    if (!selectedBlockId) return;
    const inp = document.getElementById("insp-agenda-quick");
    if (!inp || !inp.value.trim()) return;
    const rec = ensureBlockRecord(selectedBlockId, selectedBlockTitle);
    parseRawList(inp.value).forEach(item => rec.agenda.push(item));
    inp.value = "";
    saveJson(BLOCK_STORAGE_KEY, store);
    renderInspector();
  }
  function addChecklistTexts(texts) {
    if (!selectedBlockId) return;
    const rec = ensureBlockRecord(selectedBlockId, selectedBlockTitle);
    texts.forEach(text => {
      rec.checklist.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        text,
        done: false
      });
    });
    saveJson(BLOCK_STORAGE_KEY, store);
    renderInspector();
  }
  function bindInspectorEvents() {
    document.querySelectorAll(".chronos-insp-tab").forEach(btn => {
      btn.addEventListener("click", () => setActiveTab(btn.getAttribute("data-tab") || "agenda"));
    });
    const agendaQuick = document.getElementById("insp-agenda-quick");
    agendaQuick?.addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); addAgendaFromInput(); }
    });
    document.getElementById("insp-agenda-add-btn")?.addEventListener("click", addAgendaFromInput);
    const sopSelect = document.getElementById("insp-sop-select");
    sopSelect?.addEventListener("change", () => {
      if (!selectedBlockId || !sopSelect.value) return;
      const rec = ensureBlockRecord(selectedBlockId, selectedBlockTitle);
      const sopName = sopSelect.value;
      if (!rec.sops.includes(sopName)) rec.sops.push(sopName);
      const steps = getAllSops()[sopName] || [];
      steps.forEach(step => {
        if (!rec.checklist.some(c => c.text === step)) {
          rec.checklist.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text: step, done: false });
        }
      });
      sopSelect.value = "";
      saveJson(BLOCK_STORAGE_KEY, store);
      renderInspector();
    });
    document.getElementById("insp-save-sop-btn")?.addEventListener("click", () => {
      const titleInp = document.getElementById("insp-custom-sop-title");
      const stepsTa = document.getElementById("insp-custom-sop-steps");
      const name = (titleInp?.value || "").trim();
      const steps = parseRawList(stepsTa?.value || "");
      if (!name || steps.length === 0) return;
      customSops[name] = steps;
      saveJson(SOP_STORAGE_KEY, customSops);
      populateSopSelect();
      titleInp.value = "";
      stepsTa.value = "";
      if (selectedBlockId) {
        const rec = ensureBlockRecord(selectedBlockId, selectedBlockTitle);
        if (!rec.sops.includes(name)) rec.sops.push(name);
        addChecklistTexts(steps);
      }
    });
    const clQuick = document.getElementById("insp-cl-quick");
    clQuick?.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (clQuick.value.trim()) { addChecklistTexts(parseRawList(clQuick.value)); clQuick.value = ""; }
      }
    });
    document.getElementById("insp-cl-quick-btn")?.addEventListener("click", () => {
      if (clQuick && clQuick.value.trim()) { addChecklistTexts(parseRawList(clQuick.value)); clQuick.value = ""; }
    });
    const clBulk = document.getElementById("insp-cl-bulk");
    document.getElementById("insp-cl-bulk-btn")?.addEventListener("click", () => {
      if (clBulk && clBulk.value.trim()) { addChecklistTexts(parseRawList(clBulk.value)); clBulk.value = ""; }
    });
    document.getElementById("insp-cl-clear-done-btn")?.addEventListener("click", () => {
      if (!selectedBlockId) return;
      const rec = ensureBlockRecord(selectedBlockId, selectedBlockTitle);
      rec.checklist = rec.checklist.filter(c => !c.done);
      saveJson(BLOCK_STORAGE_KEY, store);
      renderInspector();
    });
    const priceInput = document.getElementById("insp-price-input");
    const priceBasis = document.getElementById("insp-price-basis");
    const syncPrice = () => {
      if (!selectedBlockId) return;
      const rec = ensureBlockRecord(selectedBlockId, selectedBlockTitle);
      const raw = (priceInput?.value || "").trim();
      rec.price = raw === "" ? null : (Number.isFinite(Number(raw)) ? Number(raw) : null);
      rec.priceBasis = priceBasis?.value || "Flat";
      saveJson(BLOCK_STORAGE_KEY, store);
      const badge = document.getElementById("chronos-active-price-badge");
      if (badge) badge.textContent = rec.price !== null ? `$${rec.price.toFixed(2)} (${rec.priceBasis})` : "";
    };
    priceInput?.addEventListener("input", syncPrice);
    priceBasis?.addEventListener("change", syncPrice);
    const toolsEl = document.getElementById("insp-res-tools");
    const equipEl = document.getElementById("insp-res-equipment");
    const matEl = document.getElementById("insp-res-materials");
    const syncResources = () => {
      if (!selectedBlockId) return;
      const rec = ensureBlockRecord(selectedBlockId, selectedBlockTitle);
      rec.resources = {
        tools: parseRawList(toolsEl?.value || ""),
        equipment: parseRawList(equipEl?.value || ""),
        materials: parseRawList(matEl?.value || "")
      };
      saveJson(BLOCK_STORAGE_KEY, store);
      renderInspector();
    };
    toolsEl?.addEventListener("input", syncResources);
    equipEl?.addEventListener("input", syncResources);
    matEl?.addEventListener("input", syncResources);
    document.getElementById("insp-copy-manifest-btn")?.addEventListener("click", () => {
      if (!selectedBlockId) return;
      const rec = ensureBlockRecord(selectedBlockId, selectedBlockTitle);
      const lines = [
        `Block: ${rec.title || selectedBlockId}`,
        rec.price !== null ? `Price: $${Number(rec.price).toFixed(2)} (${rec.priceBasis || "Flat"})` : "Price: Optional / Unset",
        `SOPs: ${(rec.sops || []).join(", ") || "None"}`,
        `Agenda: ${(rec.agenda || []).join(" | ") || "None"}`,
        `Tools: ${(rec.resources?.tools || []).join(", ") || "None"}`,
        `Equipment: ${(rec.resources?.equipment || []).join(", ") || "None"}`,
        `Materials: ${(rec.resources?.materials || []).join(", ") || "None"}`
      ];
      navigator.clipboard?.writeText(lines.join("\n")).catch(() => {});
    });
  }
  document.addEventListener("click", (e) => {
    const blockEl = inferBlockElement(e.target);
    if (!blockEl) return;
    mountInspector();
    selectedBlockTitle = extractBlockTitle(blockEl);
    selectedBlockId = getBlockId(blockEl, selectedBlockTitle);
    ensureBlockRecord(selectedBlockId, selectedBlockTitle);
    highlightBlock(blockEl);
    renderInspector();
  });
  window.ChronosBlockInspector = {
    selectBlock: (id, title = "") => {
      mountInspector();
      selectedBlockId = String(id);
      selectedBlockTitle = title || selectedBlockId;
      ensureBlockRecord(selectedBlockId, selectedBlockTitle);
      renderInspector();
    },
    getBlockData: (id) => store[id] || null
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountInspector);
  } else {
    mountInspector();
  }
})();
