(() => {
  "use strict";

  const STORAGE_KEY = "cura_10_zile_v1";
  const TOTAL_DAYS = 10;
  const MAX_GLASSES = 8;

  const DEFAULT_FOODS = [
    { id: "smoothie", name: "Smoothie", emoji: "🥤", hint: "fructe & frunze verzi" },
    { id: "salata", name: "Salată proaspătă", emoji: "🥗", hint: "crudități cu lămâie" },
    { id: "cartofi", name: "Cartofi copți", emoji: "🥔", hint: "în coajă, fără ulei" },
    { id: "nuci", name: "Nuci crude", emoji: "🥜", hint: "neprăjite, porție mică" },
    { id: "mere", name: "Mere", emoji: "🍎", hint: "proaspete, bogate în fibre" },
    { id: "portocale", name: "Portocale", emoji: "🍊", hint: "vitamina C & hidratare" },
    { id: "grapefruit", name: "Grapefruit", emoji: "🔴", hint: "proaspăt, revigorant" },
    { id: "cruditati", name: "Alte crudități", emoji: "🥒", hint: "morcov, castravete, apio" }
  ];

  const MENU_SUGGESTIONS = [
    {
      breakfast: "Smoothie din 1 portocală, 1 măr, frunze de spanac și apă",
      lunch: "Salată mare de crudități cu zeamă de lămâie + o mână mică de nuci crude",
      snack: "1 grapefruit proaspăt",
      dinner: "2 cartofi copți în coajă cu pătrunjel verde + salată de castraveți"
    },
    {
      breakfast: "1 grapefruit + 1 măr + 4-5 nuci crude hidratate",
      lunch: "Smoothie verde sățios + salată crocantă de varză, morcov și măr",
      snack: "1-2 portocale proaspete",
      dinner: "Cartofi copți la cuptor + salată verde cu roșii și lămâie"
    },
    {
      breakfast: "Smoothie citric (grapefruit, portocală, măr și puțin ghimbir)",
      lunch: "Salată bogată (salată verde, ardei, castravete, ridichi) + miez de nucă",
      snack: "2 mere crocante",
      dinner: "Cartofi copți în coajă cu mărar proaspăt și salată asortată"
    },
    {
      breakfast: "Bol cu felii de măr, portocală, scorțișoară și câteva nuci crude",
      lunch: "Salată mare de crudități + 1 cartof copt rece tăiat cuburi",
      snack: "Smoothie ușor din grapefruit și măr",
      dinner: "Cartofi copți calzi + salată verde cu zeamă de lămâie"
    }
  ];

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function createEmptyDay() {
    return {
      weight: null,
      water: 0,
      cleanDay: false,
      mood: null,
      notes: "",
      foods: {},
      meals: {
        breakfast: "",
        lunch: "",
        snack: "",
        dinner: ""
      }
    };
  }

  function createDefaultState() {
    const days = {};
    for (let i = 1; i <= TOTAL_DAYS; i++) {
      days[i] = createEmptyDay();
    }
    return {
      startDate: getTodayISO(),
      startWeight: null,
      targetWeight: null,
      selectedDay: 1,
      customFoods: [],
      days
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const base = createDefaultState();
      base.startDate = parsed.startDate || base.startDate;
      base.startWeight = typeof parsed.startWeight === "number" ? parsed.startWeight : null;
      base.targetWeight = typeof parsed.targetWeight === "number" ? parsed.targetWeight : null;
      base.customFoods = Array.isArray(parsed.customFoods) ? parsed.customFoods : [];

      if (parsed.days && typeof parsed.days === "object") {
        for (let i = 1; i <= TOTAL_DAYS; i++) {
          if (parsed.days[i]) {
            base.days[i] = {
              ...createEmptyDay(),
              ...parsed.days[i],
              foods: { ...(parsed.days[i].foods || {}) },
              meals: {
                ...createEmptyDay().meals,
                ...(parsed.days[i].meals || {})
              }
            };
          }
        }
      }

      // Compute active day based on startDate if within 1..10
      const autoDay = computeDayIndexFromStart(base.startDate);
      if (autoDay >= 1 && autoDay <= TOTAL_DAYS) {
        base.selectedDay = autoDay;
      } else if (parsed.selectedDay >= 1 && parsed.selectedDay <= TOTAL_DAYS) {
        base.selectedDay = parsed.selectedDay;
      }
      return base;
    } catch (e) {
      return createDefaultState();
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function computeDayIndexFromStart(startDateISO) {
    if (!startDateISO) return 1;
    const [sy, sm, sd] = startDateISO.split("-").map(Number);
    const start = new Date(sy, sm - 1, sd);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.floor((today - start) / 86400000);
    return diffDays + 1;
  }

  function getDateForDay(dayNum, shortFormat = false) {
    if (!state.startDate) return `Ziua ${dayNum}`;
    const [sy, sm, sd] = state.startDate.split("-").map(Number);
    const dt = new Date(sy, sm - 1, sd + (dayNum - 1));
    if (shortFormat) {
      return dt.toLocaleDateString("ro-RO", { day: "2-digit", month: "short" });
    }
    return dt.toLocaleDateString("ro-RO", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }

  function getAllFoods() {
    return [...DEFAULT_FOODS, ...state.customFoods];
  }

  function getBaselineWeight() {
    if (typeof state.startWeight === "number" && !Number.isNaN(state.startWeight)) {
      return state.startWeight;
    }
    for (let i = 1; i <= TOTAL_DAYS; i++) {
      const w = state.days[i].weight;
      if (typeof w === "number" && !Number.isNaN(w)) return w;
    }
    return null;
  }

  function getLatestRecordedWeight() {
    let latest = null;
    for (let i = 1; i <= TOTAL_DAYS; i++) {
      const w = state.days[i].weight;
      if (typeof w === "number" && !Number.isNaN(w)) {
        latest = { day: i, weight: w };
      }
    }
    return latest;
  }

  function getPreviousRecordedWeight(beforeDay) {
    for (let i = beforeDay - 1; i >= 1; i--) {
      const w = state.days[i].weight;
      if (typeof w === "number" && !Number.isNaN(w)) {
        return { day: i, weight: w };
      }
    }
    if (beforeDay > 1 && typeof state.startWeight === "number") {
      return { day: 0, weight: state.startWeight };
    }
    return null;
  }

  function formatSignedKg(diff) {
    const rounded = Math.round(diff * 10) / 10;
    if (rounded === 0) return "0.0 kg";
    const sign = rounded > 0 ? "+" : "";
    return `${sign}${rounded.toFixed(1)} kg`;
  }

  let state = loadState();
  let activeView = "daily";
  let toastTimer = null;

  // DOM Elements
  const el = {
    settingsPanel: document.getElementById("settingsPanel"),
    btnSettings: document.getElementById("btnSettings"),
    btnCloseSettings: document.getElementById("btnCloseSettings"),
    btnSaveSettings: document.getElementById("btnSaveSettings"),
    btnResetAll: document.getElementById("btnResetAll"),
    inputStartDate: document.getElementById("inputStartDate"),
    inputStartWeight: document.getElementById("inputStartWeight"),
    inputTargetWeight: document.getElementById("inputTargetWeight"),
    btnExport: document.getElementById("btnExport"),
    inputImport: document.getElementById("inputImport"),

    statDaysDone: document.getElementById("statDaysDone"),
    progressDaysFill: document.getElementById("progressDaysFill"),
    statDaysSub: document.getElementById("statDaysSub"),
    statCurrentWeight: document.getElementById("statCurrentWeight"),
    statStartWeightSub: document.getElementById("statStartWeightSub"),
    statWeightDiff: document.getElementById("statWeightDiff"),
    statTargetSub: document.getElementById("statTargetSub"),
    statWaterToday: document.getElementById("statWaterToday"),
    statWaterLiters: document.getElementById("statWaterLiters"),

    daysStrip: document.getElementById("daysStrip"),
    viewTabs: document.querySelectorAll(".view-tab"),
    viewDaily: document.getElementById("viewDaily"),
    viewProgress: document.getElementById("viewProgress"),
    viewGuide: document.getElementById("viewGuide"),

    currentDayBadge: document.getElementById("currentDayBadge"),
    currentDayTitle: document.getElementById("currentDayTitle"),
    currentDayDateLabel: document.getElementById("currentDayDateLabel"),
    chkCleanDay: document.getElementById("chkCleanDay"),

    inputDayWeight: document.getElementById("inputDayWeight"),
    btnWeightMinus: document.getElementById("btnWeightMinus"),
    btnWeightPlus: document.getElementById("btnWeightPlus"),
    dayWeightDelta: document.getElementById("dayWeightDelta"),
    weightSavedHint: document.getElementById("weightSavedHint"),

    glassesGrid: document.getElementById("glassesGrid"),
    waterBadge: document.getElementById("waterBadge"),

    moodSelector: document.getElementById("moodSelector"),
    inputDayNotes: document.getElementById("inputDayNotes"),

    allowedFoodsGrid: document.getElementById("allowedFoodsGrid"),
    formCustomFood: document.getElementById("formCustomFood"),
    inputCustomFood: document.getElementById("inputCustomFood"),

    mealInputs: document.querySelectorAll(".meal-input"),
    btnSuggestMenu: document.getElementById("btnSuggestMenu"),

    weightChartContainer: document.getElementById("weightChartContainer"),
    summaryTableBody: document.getElementById("summaryTableBody"),
    toast: document.getElementById("toast")
  };

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("show");
    }, 2400);
  }

  function isDayCompleted(dayObj) {
    return Boolean(dayObj.cleanDay);
  }

  function renderTopStats() {
    let cleanCount = 0;
    let weighedCount = 0;
    for (let i = 1; i <= TOTAL_DAYS; i++) {
      if (isDayCompleted(state.days[i])) cleanCount++;
      if (typeof state.days[i].weight === "number") weighedCount++;
    }

    el.statDaysDone.textContent = `${cleanCount} / ${TOTAL_DAYS}`;
    el.progressDaysFill.style.width = `${(cleanCount / TOTAL_DAYS) * 100}%`;
    el.statDaysSub.textContent =
      weighedCount > 0
        ? `${weighedCount} cântăriri înregistrate`
        : "Bifează zilele respectate";

    const baseline = getBaselineWeight();
    const latest = getLatestRecordedWeight();

    if (latest) {
      el.statCurrentWeight.textContent = `${latest.weight.toFixed(1)} kg`;
    } else if (baseline !== null) {
      el.statCurrentWeight.textContent = `${baseline.toFixed(1)} kg`;
    } else {
      el.statCurrentWeight.textContent = "— kg";
    }

    el.statStartWeightSub.textContent =
      baseline !== null ? `Start: ${baseline.toFixed(1)} kg` : "Introdu kg în Ziua 1";

    if (baseline !== null && latest !== null) {
      const diff = latest.weight - baseline;
      el.statWeightDiff.textContent = formatSignedKg(diff);
      el.statWeightDiff.classList.toggle("positive-loss", diff < 0);
    } else {
      el.statWeightDiff.textContent = "0.0 kg";
      el.statWeightDiff.classList.remove("positive-loss");
    }

    if (typeof state.targetWeight === "number") {
      const currentW = latest ? latest.weight : baseline;
      if (currentW !== null) {
        const toGo = Math.round((currentW - state.targetWeight) * 10) / 10;
        el.statTargetSub.textContent =
          toGo > 0
            ? `Țintă: ${state.targetWeight.toFixed(1)} kg (mai ai ${toGo.toFixed(1)} kg)`
            : `Țintă atinsă! (${state.targetWeight.toFixed(1)} kg) 🎉`;
      } else {
        el.statTargetSub.textContent = `Țintă: ${state.targetWeight.toFixed(1)} kg`;
      }
    } else {
      el.statTargetSub.textContent = "Poți seta o țintă din ⚙️ Obiectiv";
    }

    const curDay = state.days[state.selectedDay];
    const glasses = curDay.water || 0;
    el.statWaterToday.textContent = `${glasses} / ${MAX_GLASSES}`;
    el.statWaterLiters.textContent = `${(glasses * 0.25).toFixed(2)} litri (Ziua ${state.selectedDay})`;
  }

  function renderDaysStrip() {
    el.daysStrip.innerHTML = "";
    for (let i = 1; i <= TOTAL_DAYS; i++) {
      const d = state.days[i];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "day-chip";
      if (i === state.selectedDay) btn.classList.add("active");
      if (d.cleanDay) btn.classList.add("done");

      const checkHtml = d.cleanDay ? `<span class="day-chip-check" title="Zi respectată">✓</span>` : "";
      const weightText = typeof d.weight === "number" ? `${d.weight.toFixed(1)} kg` : "— kg";

      btn.innerHTML = `
        ${checkHtml}
        <span class="day-chip-num">Ziua ${i}</span>
        <span class="day-chip-date">${getDateForDay(i, true)}</span>
        <span class="day-chip-weight">${weightText}</span>
      `;

      btn.addEventListener("click", () => {
        state.selectedDay = i;
        saveState();
        renderAll();
      });

      el.daysStrip.appendChild(btn);
    }
  }

  function renderDailyJournal() {
    const dayNum = state.selectedDay;
    const dayData = state.days[dayNum];

    el.currentDayBadge.textContent = `Ziua ${dayNum}`;
    el.currentDayTitle.textContent = `Ziua ${dayNum} din ${TOTAL_DAYS}`;
    el.currentDayDateLabel.textContent = getDateForDay(dayNum, false);
    el.chkCleanDay.checked = Boolean(dayData.cleanDay);

    // Weight input (only update if not currently focused to avoid cursor jumps)
    if (document.activeElement !== el.inputDayWeight) {
      el.inputDayWeight.value = typeof dayData.weight === "number" ? dayData.weight.toFixed(1) : "";
    }

    // Weight delta badge
    el.dayWeightDelta.className = "pill-delta";
    const prev = getPreviousRecordedWeight(dayNum);
    if (typeof dayData.weight === "number" && prev) {
      const delta = Math.round((dayData.weight - prev.weight) * 10) / 10;
      const refLabel = prev.day === 0 ? "start" : `Ziua ${prev.day}`;
      el.dayWeightDelta.textContent = `${formatSignedKg(delta)} față de ${refLabel}`;
      if (delta < 0) el.dayWeightDelta.classList.add("good");
      else if (delta > 0) el.dayWeightDelta.classList.add("up");
    } else if (dayNum === 1) {
      el.dayWeightDelta.textContent = "Cântărirea de start";
    } else {
      el.dayWeightDelta.textContent = "Necompletat";
    }

    // Hydration glasses
    el.waterBadge.textContent = `${dayData.water || 0} / ${MAX_GLASSES} pahare`;
    el.glassesGrid.innerHTML = "";
    for (let g = 1; g <= MAX_GLASSES; g++) {
      const gBtn = document.createElement("button");
      gBtn.type = "button";
      const filled = g <= (dayData.water || 0);
      gBtn.className = `glass-btn ${filled ? "filled" : ""}`;
      gBtn.setAttribute("aria-label", `${g} pahare de apă`);
      gBtn.innerHTML = `💧<span>${g * 250}ml</span>`;
      gBtn.addEventListener("click", () => {
        dayData.water = dayData.water === g ? g - 1 : g;
        saveState();
        renderTopStats();
        renderDailyJournal();
      });
      el.glassesGrid.appendChild(gBtn);
    }

    // Mood buttons
    el.moodSelector.querySelectorAll(".mood-btn").forEach((btn) => {
      btn.classList.toggle("selected", btn.dataset.mood === dayData.mood);
    });

    // Notes
    if (document.activeElement !== el.inputDayNotes) {
      el.inputDayNotes.value = dayData.notes || "";
    }

    // Allowed foods grid
    el.allowedFoodsGrid.innerHTML = "";
    for (const food of getAllFoods()) {
      const qty = dayData.foods[food.id] || 0;
      const card = document.createElement("div");
      card.className = `food-item ${qty > 0 ? "active" : ""}`;
      card.innerHTML = `
        <div class="food-info">
          <span class="food-emoji">${food.emoji}</span>
          <div class="food-text">
            <span class="food-name" title="${escapeHtml(food.name)}">${escapeHtml(food.name)}</span>
            <span class="food-hint">${escapeHtml(food.hint)}</span>
          </div>
        </div>
        <div class="food-counter">
          <button type="button" class="qty-btn" data-action="dec" aria-label="Scade porție">−</button>
          <span class="qty-val">${qty}</span>
          <button type="button" class="qty-btn" data-action="inc" aria-label="Adaugă porție">+</button>
        </div>
      `;

      card.querySelector('[data-action="dec"]').addEventListener("click", () => {
        const current = dayData.foods[food.id] || 0;
        if (current > 0) {
          dayData.foods[food.id] = current - 1;
          if (dayData.foods[food.id] === 0) delete dayData.foods[food.id];
          saveState();
          renderDailyJournal();
        }
      });

      card.querySelector('[data-action="inc"]').addEventListener("click", () => {
        dayData.foods[food.id] = (dayData.foods[food.id] || 0) + 1;
        saveState();
        renderDailyJournal();
      });

      el.allowedFoodsGrid.appendChild(card);
    }

    // Meals
    el.mealInputs.forEach((inp) => {
      const key = inp.dataset.meal;
      if (document.activeElement !== inp) {
        inp.value = (dayData.meals && dayData.meals[key]) || "";
      }
    });
  }

  function renderChartAndSummary() {
    renderWeightChart();
    renderSummaryTable();
  }

  function renderWeightChart() {
    const points = [];
    for (let i = 1; i <= TOTAL_DAYS; i++) {
      const w = state.days[i].weight;
      if (typeof w === "number" && !Number.isNaN(w)) {
        points.push({ day: i, weight: w });
      }
    }

    if (points.length === 0) {
      el.weightChartContainer.innerHTML = `
        <div class="chart-empty">
          <p><strong>Încă nu există cântăriri înregistrate.</strong></p>
          <p>Completează greutatea din Ziua 1 în tab-ul „Jurnalul Zilei” pentru a vedea graficul evoluției tale.</p>
        </div>
      `;
      return;
    }

    const values = points.map((p) => p.weight);
    if (typeof state.targetWeight === "number") values.push(state.targetWeight);
    if (typeof state.startWeight === "number") values.push(state.startWeight);

    let minW = Math.min(...values);
    let maxW = Math.max(...values);
    if (maxW - minW < 1.6) {
      minW -= 1.0;
      maxW += 1.0;
    } else {
      const pad = (maxW - minW) * 0.2;
      minW -= pad;
      maxW += pad;
    }
    minW = Math.floor(minW * 2) / 2;
    maxW = Math.ceil(maxW * 2) / 2;

    const width = 760;
    const height = 270;
    const padL = 54;
    const padR = 26;
    const padT = 28;
    const padB = 40;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const xForDay = (day) => padL + ((day - 1) / (TOTAL_DAYS - 1)) * plotW;
    const yForWeight = (w) => padT + ((maxW - w) / (maxW - minW)) * plotH;

    // Horizontal grid lines
    let gridHtml = "";
    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      const val = maxW - (s / steps) * (maxW - minW);
      const y = yForWeight(val);
      gridHtml += `
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#dfe8dc" stroke-width="1" />
        <text x="${padL - 10}" y="${y + 4}" text-anchor="end" font-size="11" fill="#5b6d5e" font-weight="600">
          ${val.toFixed(1)}
        </text>
      `;
    }

    // X-axis day labels
    let xAxisHtml = "";
    for (let d = 1; d <= TOTAL_DAYS; d++) {
      const x = xForDay(d);
      xAxisHtml += `
        <line x1="${x}" y1="${padT}" x2="${x}" y2="${height - padB}" stroke="#eef3ec" stroke-width="1" />
        <text x="${x}" y="${height - 14}" text-anchor="middle" font-size="11.5" fill="#465949" font-weight="700">
          Z${d}
        </text>
      `;
    }

    // Target line if present
    let targetLineHtml = "";
    if (typeof state.targetWeight === "number") {
      const ty = yForWeight(state.targetWeight);
      targetLineHtml = `
        <line x1="${padL}" y1="${ty}" x2="${width - padR}" y2="${ty}"
              stroke="#e06d2b" stroke-width="2" stroke-dasharray="6 5" />
        <text x="${width - padR - 4}" y="${ty - 6}" text-anchor="end" font-size="11" fill="#e06d2b" font-weight="700">
          Țintă: ${state.targetWeight.toFixed(1)} kg
        </text>
      `;
    }

    // Polyline + shaded area
    const coords = points.map((p) => ({ x: xForDay(p.day), y: yForWeight(p.weight), ...p }));
    const polyPoints = coords.map((c) => `${c.x},${c.y}`).join(" ");

    let areaHtml = "";
    if (coords.length >= 2) {
      const first = coords[0];
      const last = coords[coords.length - 1];
      const areaPath = `M ${first.x} ${height - padB} ` +
        coords.map((c) => `L ${c.x} ${c.y}`).join(" ") +
        ` L ${last.x} ${height - padB} Z`;
      areaHtml = `<path d="${areaPath}" fill="url(#weightGrad)" />`;
    }

    const lineHtml =
      coords.length >= 2
        ? `<polyline fill="none" stroke="#2d7a47" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}" />`
        : "";

    const dotsHtml = coords
      .map(
        (c) => `
        <g>
          <circle cx="${c.x}" cy="${c.y}" r="5.5" fill="#ffffff" stroke="#2d7a47" stroke-width="3" />
          <text x="${c.x}" y="${c.y - 11}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1c291f">
            ${c.weight.toFixed(1)}
          </text>
        </g>
      `
      )
      .join("");

    el.weightChartContainer.innerHTML = `
      <svg class="weight-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafic evoluție greutate">
        <defs>
          <linearGradient id="weightGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2d7a47" stop-opacity="0.24" />
            <stop offset="100%" stop-color="#2d7a47" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridHtml}
        ${xAxisHtml}
        ${targetLineHtml}
        ${areaHtml}
        ${lineHtml}
        ${dotsHtml}
      </svg>
    `;
  }

  function renderSummaryTable() {
    const baseline = getBaselineWeight();
    const allFoodsMap = new Map(getAllFoods().map((f) => [f.id, f]));
    el.summaryTableBody.innerHTML = "";

    for (let i = 1; i <= TOTAL_DAYS; i++) {
      const d = state.days[i];
      const tr = document.createElement("tr");
      tr.style.cursor = "pointer";
      tr.title = `Deschide Ziua ${i}`;

      const prev = getPreviousRecordedWeight(i);
      let dailyDiffText = "—";
      if (typeof d.weight === "number" && prev) {
        dailyDiffText = formatSignedKg(d.weight - prev.weight);
      }

      let totalDiffText = "—";
      if (typeof d.weight === "number" && baseline !== null) {
        totalDiffText = formatSignedKg(d.weight - baseline);
      }

      const eatenEntries = Object.entries(d.foods || {}).filter(([, count]) => count > 0);
      const foodsSummary =
        eatenEntries.length > 0
          ? eatenEntries
              .map(([fid, count]) => {
                const f = allFoodsMap.get(fid);
                return f ? `${f.emoji} ${f.name} (×${count})` : `${fid} (×${count})`;
              })
              .join(", ")
          : "—";

      const statusBadge = d.cleanDay
        ? `<span class="badge-green">✓ Respectată</span>`
        : `<span class="pill-delta">În curs</span>`;

      tr.innerHTML = `
        <td><strong>Ziua ${i}</strong></td>
        <td>${getDateForDay(i, true)}</td>
        <td><strong>${typeof d.weight === "number" ? `${d.weight.toFixed(1)} kg` : "—"}</strong></td>
        <td>${dailyDiffText}</td>
        <td>${totalDiffText}</td>
        <td>${d.water || 0}/${MAX_GLASSES} 💧</td>
        <td>${foodsSummary}</td>
        <td>${statusBadge}</td>
      `;

      tr.addEventListener("click", () => {
        state.selectedDay = i;
        saveState();
        switchView("daily");
        renderAll();
      });

      el.summaryTableBody.appendChild(tr);
    }
  }

  function switchView(viewName) {
    activeView = viewName;
    el.viewTabs.forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.view === viewName);
    });
    el.viewDaily.classList.toggle("hidden", viewName !== "daily");
    el.viewProgress.classList.toggle("hidden", viewName !== "progress");
    el.viewGuide.classList.toggle("hidden", viewName !== "guide");
    if (viewName === "progress") {
      renderChartAndSummary();
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderAll() {
    renderTopStats();
    renderDaysStrip();
    renderDailyJournal();
    if (activeView === "progress") {
      renderChartAndSummary();
    }
  }

  // Event Listeners
  el.viewTabs.forEach((tab) => {
    tab.addEventListener("click", () => switchView(tab.dataset.view));
  });

  // Settings Panel
  el.btnSettings.addEventListener("click", () => {
    el.inputStartDate.value = state.startDate || getTodayISO();
    el.inputStartWeight.value = typeof state.startWeight === "number" ? state.startWeight : "";
    el.inputTargetWeight.value = typeof state.targetWeight === "number" ? state.targetWeight : "";
    el.settingsPanel.classList.toggle("hidden");
  });

  el.btnCloseSettings.addEventListener("click", () => {
    el.settingsPanel.classList.add("hidden");
  });

  el.btnSaveSettings.addEventListener("click", () => {
    if (el.inputStartDate.value) {
      state.startDate = el.inputStartDate.value;
    }
    const sw = parseFloat(el.inputStartWeight.value);
    state.startWeight = !Number.isNaN(sw) && sw > 0 ? Math.round(sw * 10) / 10 : null;

    const tw = parseFloat(el.inputTargetWeight.value);
    state.targetWeight = !Number.isNaN(tw) && tw > 0 ? Math.round(tw * 10) / 10 : null;

    // If Day 1 has no weight yet and startWeight was entered, prefill Day 1 weight
    if (state.startWeight !== null && state.days[1].weight === null) {
      state.days[1].weight = state.startWeight;
    }

    saveState();
    el.settingsPanel.classList.add("hidden");
    renderAll();
    showToast("Setările curei au fost salvate!");
  });

  el.btnResetAll.addEventListener("click", () => {
    const ok = window.confirm(
      "Sigur dorești să ștergi toate datele și să începi o cură nouă de 10 zile?"
    );
    if (!ok) return;
    state = createDefaultState();
    saveState();
    el.settingsPanel.classList.add("hidden");
    renderAll();
    showToast("Jurnalul a fost resetat pentru o cură nouă.");
  });

  // Clean Day checkbox
  el.chkCleanDay.addEventListener("change", () => {
    const d = state.days[state.selectedDay];
    d.cleanDay = el.chkCleanDay.checked;
    saveState();
    renderTopStats();
    renderDaysStrip();
    if (d.cleanDay) {
      showToast(`Felicitări! Ziua ${state.selectedDay} a fost marcată ca respectată 🌿`);
    }
  });

  // Weight input & +/- 0.1 step buttons
  function updateSelectedDayWeight(newVal) {
    const d = state.days[state.selectedDay];
    if (newVal === null || Number.isNaN(newVal) || newVal <= 0) {
      d.weight = null;
    } else {
      d.weight = Math.round(newVal * 10) / 10;
      if (state.selectedDay === 1 && state.startWeight === null) {
        state.startWeight = d.weight;
      }
    }
    saveState();
    renderTopStats();
    renderDaysStrip();
    renderDailyJournal();
  }

  el.inputDayWeight.addEventListener("input", () => {
    const raw = el.inputDayWeight.value.trim();
    if (raw === "") {
      updateSelectedDayWeight(null);
      return;
    }
    const parsed = parseFloat(raw);
    if (!Number.isNaN(parsed) && parsed >= 25 && parsed <= 350) {
      updateSelectedDayWeight(parsed);
      el.weightSavedHint.textContent = `✓ Salvat: ${parsed.toFixed(1)} kg în Ziua ${state.selectedDay}`;
    }
  });

  function stepWeight(delta) {
    const d = state.days[state.selectedDay];
    let base = d.weight;
    if (typeof base !== "number") {
      const prev = getPreviousRecordedWeight(state.selectedDay);
      base = prev ? prev.weight : state.startWeight || 65.0;
      delta = 0;
    }
    const next = Math.max(30, Math.round((base + delta) * 10) / 10);
    el.inputDayWeight.value = next.toFixed(1);
    updateSelectedDayWeight(next);
    el.weightSavedHint.textContent = `✓ Salvat: ${next.toFixed(1)} kg în Ziua ${state.selectedDay}`;
  }

  el.btnWeightMinus.addEventListener("click", () => stepWeight(-0.1));
  el.btnWeightPlus.addEventListener("click", () => stepWeight(0.1));

  // Mood buttons
  el.moodSelector.querySelectorAll(".mood-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const d = state.days[state.selectedDay];
      d.mood = d.mood === btn.dataset.mood ? null : btn.dataset.mood;
      saveState();
      renderDailyJournal();
    });
  });

  // Notes textarea
  el.inputDayNotes.addEventListener("input", () => {
    state.days[state.selectedDay].notes = el.inputDayNotes.value;
    saveState();
  });

  // Add custom live/unprocessed food
  el.formCustomFood.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = el.inputCustomFood.value.trim();
    if (!name) return;
    const id = "custom_" + Date.now();
    state.customFoods.push({
      id,
      name,
      emoji: "🌱",
      hint: "aliment viu / neprocesat"
    });
    state.days[state.selectedDay].foods[id] = 1;
    el.inputCustomFood.value = "";
    saveState();
    renderDailyJournal();
    showToast(`„${name}” a fost adăugat în lista alimentelor permise!`);
  });

  // Meal inputs
  el.mealInputs.forEach((inp) => {
    inp.addEventListener("input", () => {
      const key = inp.dataset.meal;
      state.days[state.selectedDay].meals[key] = inp.value;
      saveState();
    });
  });

  // Suggest menu button
  el.btnSuggestMenu.addEventListener("click", () => {
    const d = state.days[state.selectedDay];
    const hasExisting = Object.values(d.meals || {}).some((v) => v && v.trim() !== "");
    if (hasExisting) {
      const ok = window.confirm("Înlocuiești mesele scrise azi cu o propunere de meniu viu?");
      if (!ok) return;
    }
    const suggestion = MENU_SUGGESTIONS[(state.selectedDay - 1) % MENU_SUGGESTIONS.length];
    d.meals = { ...suggestion };
    saveState();
    renderDailyJournal();
    showToast("Model de meniu completat pentru azi!");
  });

  // Export backup JSON
  el.btnExport.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cura-10-zile-${state.startDate || "backup"}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Backup descărcat cu succes!");
  });

  // Import backup JSON
  el.inputImport.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result));
        if (!imported || typeof imported !== "object" || !imported.days) {
          throw new Error("Format invalid");
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(imported));
        state = loadState();
        renderAll();
        showToast("Datele au fost încărcate cu succes!");
      } catch (err) {
        window.alert("Fișierul selectat nu este un backup valid pentru Cură 10 Zile.");
      } finally {
        el.inputImport.value = "";
      }
    };
    reader.readAsText(file);
  });

  // Initial render
  renderAll();
})();
