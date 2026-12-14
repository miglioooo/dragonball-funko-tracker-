const STORAGE_KEY = "db_funko_tracker_v1";

const state = {
  series: "ALL",
  status: "ALL",
  search: "",
  // collection[id] = "owned" | "wishlist"
  collection: {},
  customPops: []
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state.collection = parsed.collection || {};
      state.customPops = parsed.customPops || [];
    }
  } catch (e) {
    console.error("Errore lettura localStorage:", e);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      collection: state.collection,
      customPops: state.customPops
    }));
  } catch (e) {
    console.error("Errore salvataggio localStorage:", e);
  }
}

const SAGA_ORDER = {
  "Dragon Ball": 1,
  "Dragon Ball Z": 2,
  "Dragon Ball GT": 3,
  "Dragon Ball Super": 4,
  "Dragon Ball Daima": 5
};

function getAllPops() {
  return [...INITIAL_POPS, ...state.customPops].sort((a, b) => {
    const sagaDiff = (SAGA_ORDER[a.series] || 99) - (SAGA_ORDER[b.series] || 99);
    if (sagaDiff !== 0) return sagaDiff;
    const numA = parseInt(a.number, 10) || 0;
    const numB = parseInt(b.number, 10) || 0;
    return numA - numB;
  });
}

function getEstimatedValue(pop) {
  if (typeof pop.value === "number") return pop.value;
  const v = (pop.variant || "").toLowerCase();
  if (v.includes("planet arlia") || v.includes("toy tokyo")) return 250;
  if (v.includes("sdcc") || v.includes("nycc") || v.includes("eccc") || v.includes("dragon con")) return 95;
  if (v.includes("10-inch") || v.includes("jumbo")) return 65;
  if (v.includes("chase")) return 60;
  if (v.includes("6-inch") || v.includes("super sized")) return 45;
  if (v.includes("gitd") || v.includes("glow") || v.includes("metallic") || v.includes("flocked") || v.includes("chrome")) return 38;
  if (v.includes("exclusive") || v.includes("specialty") || v.includes("previews") || v.includes("chalice") || v.includes("galactic") || v.includes("hot topic") || v.includes("boxlunch") || v.includes("gamestop") || v.includes("funimation") || v.includes("over9000") || v.includes("2-pack") || v.includes("ride")) return 28;
  return 15;
}

function setPopStatus(id, targetStatus) {
  if (state.collection[id] === targetStatus) {
    delete state.collection[id];
  } else {
    state.collection[id] = targetStatus;
  }
  saveState();
  render();
}

function render() {
  const allPops = getAllPops();
  const q = state.search.trim().toLowerCase();

  // Filter by series + search first to compute status counts
  const seriesFiltered = allPops.filter((pop) => {
    const matchSeries = state.series === "ALL" || pop.series === state.series;
    const matchSearch =
      !q ||
      pop.name.toLowerCase().includes(q) ||
      pop.number.toLowerCase().includes(q) ||
      (pop.variant && pop.variant.toLowerCase().includes(q));
    return matchSeries && matchSearch;
  });

  let ownedCount = 0;
  let missingCount = 0;

  seriesFiltered.forEach((p) => {
    const st = state.collection[p.id];
    if (st === "owned") ownedCount++;
    else missingCount++;
  });

  document.getElementById("countAll").textContent = seriesFiltered.length;
  document.getElementById("countOwned").textContent = ownedCount;
  document.getElementById("countMissing").textContent = missingCount;

  // Global stats in header
  const totalOwned = allPops.filter((p) => state.collection[p.id] === "owned").length;
  const pct = allPops.length ? Math.round((totalOwned / allPops.length) * 100) : 0;
  document.getElementById("headerStats").textContent = `${totalOwned} / ${allPops.length} nella collezione`;
  document.getElementById("progressFill").style.width = `${pct}%`;
  document.getElementById("progressPct").textContent = `${pct}%`;

  // Apply status filter
  const finalPops = seriesFiltered.filter((p) => {
    const st = state.collection[p.id];
    if (state.status === "owned") return st === "owned";
    if (state.status === "missing") return st !== "owned";
    return true;
  });

  const listEl = document.getElementById("popList");
  const emptyEl = document.getElementById("emptyState");

  if (finalPops.length === 0) {
    listEl.innerHTML = "";
    emptyEl.classList.remove("hidden");
    return;
  }

  emptyEl.classList.add("hidden");
  listEl.innerHTML = finalPops
    .map((pop) => {
      const st = state.collection[pop.id];
      const cardClass = st === "owned" ? "is-owned" : "";
      const estValue = getEstimatedValue(pop);
      return `
        <article class="pop-card ${cardClass}" data-id="${pop.id}">
          <div class="pop-thumb ${getSeriesTagClass(pop.series)}">
            ${pop.image
              ? `<img src="${escapeHtml(pop.image)}" alt="${escapeHtml(pop.name)}" loading="lazy" onerror="this.remove()" />`
              : `<span class="thumb-num">#${escapeHtml(pop.number)}</span>`
            }
          </div>
          <div class="pop-info">
            <div class="pop-meta">
              <span class="pop-series ${getSeriesTagClass(pop.series)}">${escapeHtml(pop.series)}</span>
              <span class="pop-value">~€${estValue}</span>
            </div>
            <h3 class="pop-name">${escapeHtml(pop.name)}</h3>
            <p class="pop-variant">${escapeHtml(pop.variant || "Common")}</p>
          </div>
          <div class="pop-actions">
            <button class="action-btn owned-btn ${st === "owned" ? "active" : ""}" data-action="owned" title="Segna come preso" aria-label="Segna come preso">✓</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderSeriesStats() {
  const allPops = getAllPops();
  const seriesList = [
    "Dragon Ball",
    "Dragon Ball Z",
    "Dragon Ball GT",
    "Dragon Ball Super",
    "Dragon Ball Daima"
  ];

  const grid = document.getElementById("seriesStatsGrid");
  grid.innerHTML = seriesList
    .map((s) => {
      const items = allPops.filter((p) => p.series === s);
      const owned = items.filter((p) => state.collection[p.id] === "owned").length;
      return `
        <div class="stat-card">
          <div class="s-name">${s}</div>
          <div class="s-val">${owned} / ${items.length}</div>
        </div>
      `;
    })
    .join("");
}

function getSeriesTagClass(series) {
  switch (series) {
    case "Dragon Ball": return "tag-db";
    case "Dragon Ball Z": return "tag-dbz";
    case "Dragon Ball GT": return "tag-dbgt";
    case "Dragon Ball Super": return "tag-dbs";
    case "Dragon Ball Daima": return "tag-dbd";
    default: return "";
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Event Listeners
function initEvents() {
  // List button clicks (event delegation)
  document.getElementById("popList").addEventListener("click", (e) => {
    const btn = e.target.closest(".action-btn");
    if (!btn) return;
    const card = btn.closest(".pop-card");
    const id = card.dataset.id;
    const action = btn.dataset.action;
    setPopStatus(id, action);
  });

  // Series tabs
  document.getElementById("seriesTabs").addEventListener("click", (e) => {
    const btn = e.target.closest(".tab-pill");
    if (!btn) return;
    document.querySelectorAll("#seriesTabs .tab-pill").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.series = btn.dataset.series;
    render();
  });

  // Status tabs
  document.getElementById("statusTabs").addEventListener("click", (e) => {
    const btn = e.target.closest(".status-pill");
    if (!btn) return;
    document.querySelectorAll("#statusTabs .status-pill").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.status = btn.dataset.status;
    render();
  });

  // Search
  const searchInput = document.getElementById("searchInput");
  const clearSearch = document.getElementById("clearSearch");

  searchInput.addEventListener("input", () => {
    state.search = searchInput.value;
    clearSearch.classList.toggle("hidden", !state.search);
    render();
  });

  clearSearch.addEventListener("click", () => {
    searchInput.value = "";
    state.search = "";
    clearSearch.classList.add("hidden");
    render();
  });

  // Modals open/close
  document.getElementById("btnAddCustom").addEventListener("click", () => {
    document.getElementById("addModal").classList.remove("hidden");
  });

  document.getElementById("btnBackup").addEventListener("click", () => {
    renderSeriesStats();
    document.getElementById("backupModal").classList.remove("hidden");
  });

  document.querySelectorAll(".close-modal").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.close).classList.add("hidden");
    });
  });

  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.classList.add("hidden");
    });
  });

  // Add custom Pop form
  document.getElementById("customPopForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const series = document.getElementById("customSeries").value;
    const number = document.getElementById("customNumber").value.trim();
    const name = document.getElementById("customName").value.trim();
    const variant = document.getElementById("customVariant").value.trim() || "Common";

    if (!number || !name) return;

    const newPop = {
      id: `custom-${Date.now()}`,
      number,
      name,
      series,
      variant
    };

    state.customPops.unshift(newPop);
    state.collection[newPop.id] = "owned";
    saveState();
    e.target.reset();
    document.getElementById("addModal").classList.add("hidden");
    render();
  });

  // Export JSON
  document.getElementById("btnExport").addEventListener("click", () => {
    const data = JSON.stringify({
      collection: state.collection,
      customPops: state.customPops,
      exportedAt: new Date().toISOString()
    }, null, 2);

    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dragonball-funko-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Import JSON
  document.getElementById("importFile").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (parsed.collection) state.collection = parsed.collection;
        if (Array.isArray(parsed.customPops)) state.customPops = parsed.customPops;
        saveState();
        renderSeriesStats();
        render();
        alert("Backup importato con successo!");
      } catch {
        alert("File JSON non valido.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  // Reset
  document.getElementById("btnReset").addEventListener("click", () => {
    if (confirm("Vuoi davvero azzerare tutta la collezione?")) {
      state.collection = {};
      state.customPops = [];
      saveState();
      renderSeriesStats();
      render();
    }
  });
}

// Register Service Worker for offline PWA
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

loadState();
initEvents();
render();
