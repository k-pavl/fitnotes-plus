/* FitNotes+ v2.21.2 — analytics.js (Calendar, Volume, Progress, Body/Femmto & Diagnostics) */
/* -------------------- VIEW 2: CALENDAR -------------------- */
function isCalendarExcludedCat(catName) {
  if (!catName) return true;
  if (catName === 'Movilidad' || catName === 'Estiramiento') return true;
  const cObj = getCatObj(catName);
  if (cObj && !cObj.countVolume && (cObj.defaultPhase === 'warmup' || cObj.defaultPhase === 'cooldown')) return true;
  return false;
}

function selectCalPreviewDate(iso) {
  calPreviewDate = iso;
  renderCalendarView();
}

function renderCalendarView() {
  const el = document.getElementById('view-calendar');
  const prevScrollY = window.scrollY || 0;
  const mons = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const firstDow = (new Date(calYear, calMonth, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const today = todayISO();
  if (!calPreviewDate) calPreviewDate = currentDate;
  let monthSessions = 0;

  let cells = ['L','M','X','J','V','S','D'].map(d => `<div class="cal-dow">${d}</div>`).join('');
  for (let i = 0; i < firstDow; i++) cells += `<div class="cal-cell empty"></div>`;

  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const blocks = state.workouts[iso] || [];
    const muscOrder = [], muscDone = {};
    const actOrder = [], actDone = {};
    if (blocks.length) {
      monthSessions++;
      blocks.forEach(b => {
        const c = (state.exercises[b.ex] || {}).cat;
        if (isCalendarExcludedCat(c)) return;
        const exComplete = b.sets.length > 0 && b.sets.every(s => s.done);
        if (isVolumeCategory(c)) {
          if (!muscOrder.includes(c)) muscOrder.push(c);
          if (exComplete) muscDone[c] = true;
        } else {
          if (!actOrder.includes(c)) actOrder.push(c);
          if (exComplete) actDone[c] = true;
        }
      });
    }
    const renderDots = (order, doneMap, maxDots) => order.slice(0, maxDots).map(c => {
      const col = getCatColor(c);
      return doneMap[c]
        ? `<span class="cal-dot" style="background:${col}" title="${esc(c)} (hecho)"></span>`
        : `<span class="cal-dot empty" style="--dot-col:${col}" title="${esc(c)} (pendiente)"></span>`;
    }).join('');

    cells += `
      <button class="cal-cell ${iso===today?'today':''} ${iso===calPreviewDate?'selected':''}" onclick="selectCalPreviewDate('${iso}')">
        <span>${d}</span>
        <div class="cal-dots-tiers">
          <div class="cal-dots-row">${renderDots(muscOrder, muscDone, 5)}</div>
          <div class="cal-dots-row">${renderDots(actOrder, actDone, 4)}</div>
        </div>
      </button>
    `;
  }

  const pvDate = calPreviewDate;
  const pvBlocks = state.workouts[pvDate] || [];
  const pvMeta = state.dayMeta?.[pvDate] || {};
  const pvRt = pvMeta.routineId ? state.routines.find(r => r.id === pvMeta.routineId) : null;
  const pvTime = buildDayDurationSummary(pvDate)
    || (pvMeta.sessionStartTs ? `Inicio ${formatClockHHMM(pvMeta.sessionStartTs)}` : '');

  const legendCats = getCategories().filter(c => !isCalendarExcludedCat(c.name));
  const muscLegend = legendCats.filter(c => c.countVolume);
  const actLegend = legendCats.filter(c => !c.countVolume);

  el.innerHTML = `
    <div class="card">
      <div class="cal-head">
        <button class="date-nav-btn" onclick="shiftCalMonth(-1)">‹</button>
        <div style="text-align:center">
          <div style="font-weight:800;font-size:15px">${mons[calMonth]} ${calYear}</div>
          <div style="font-size:11.5px;color:var(--muted)">${monthSessions} días</div>
        </div>
        <button class="date-nav-btn" onclick="shiftCalMonth(1)">›</button>
      </div>
      <div class="cal-grid">${cells}</div>
    </div>

    <div class="card">
      <div class="card-title" style="margin-bottom:6px;align-items:flex-start">
        <div style="min-width:0;flex:1">
          <div style="font-weight:800">${formatDateLong(pvDate)}</div>
          <div class="cal-pv-line2">${pvBlocks.length ? (pvRt ? esc(pvRt.name) : 'Sesión libre') : 'Sin ejercicios registrados'}</div>
          ${(pvBlocks.length && pvTime) ? `<div class="cal-pv-line3">${esc(pvTime)}</div>` : ''}
        </div>
        <button class="chip-btn blue" style="flex-shrink:0" onclick="selectDate('${pvDate}')">Ir al día ›</button>
      </div>
      ${pvMeta.note ? `<div class="ex-note-bar" style="margin-bottom:6px">${svgIcon('note', 13)}<span>${esc(pvMeta.note)}</span></div>` : ''}
      ${pvBlocks.length ? `
        <div style="display:flex;flex-direction:column;gap:4px">
          ${getOrderedDayBlocks(pvBlocks).map(({ block: b }) => {
            const c = (state.exercises[b.ex] || {}).cat;
            const col = getCatColor(c);
            const dCnt = b.sets.filter(s => s.done).length;
            const isComp = b.sets.length > 0 && dCnt === b.sets.length;
            const dotHtml = isComp
              ? `<span class="cat-dot" style="background:${col};margin-right:6px"></span>`
              : `<span class="cat-dot empty" style="--dot-col:${col};margin-right:6px"></span>`;
            return `<div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;padding:4px 0;border-bottom:1px solid var(--line-subtle)">
              <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${dotHtml}${esc(b.ex)}</span>
              <span style="font-size:11.5px;color:${isComp?'var(--green)':'var(--muted)'};font-weight:700;margin-left:8px">${dCnt}/${b.sets.length}</span>
            </div>`;
          }).join('')}
        </div>
      ` : ''}
    </div>

    <div class="card" style="padding:10px 12px">
      <button class="cal-legend-btn" onclick="calLegendOpen=!calLegendOpen;renderCalendarView()">
        <span>${calLegendOpen ? '▾' : '▸'} Colores por categoría</span>
      </button>
      ${calLegendOpen ? `
        <div style="margin-top:8px">
          <div style="font-size:11.5px;color:var(--dim);margin-bottom:4px;font-weight:700">Grupos musculares</div>
          <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px">
            ${muscLegend.map(c => `<span class="mini-tag"><span class="cat-dot" style="background:${c.color};margin-right:4px"></span>${esc(c.name)}</span>`).join('')}
          </div>
          ${actLegend.length ? `
            <div style="font-size:11.5px;color:var(--dim);margin-bottom:4px;font-weight:700">Actividades</div>
            <div style="display:flex;flex-wrap:wrap;gap:5px">
              ${actLegend.map(c => `<span class="mini-tag"><span class="cat-dot" style="background:${c.color};margin-right:4px"></span>${esc(c.name)}</span>`).join('')}
            </div>
          ` : ''}
        </div>
      ` : ''}
    </div>
  `;
  if (prevScrollY > 0 && Math.abs((window.scrollY || 0) - prevScrollY) > 2) window.scrollTo(0, prevScrollY);
}
function shiftCalMonth(delta) {
  calMonth += delta;
  if (calMonth < 0) { calMonth = 11; calYear--; }
  if (calMonth > 11) { calMonth = 0; calYear++; }
  renderCalendarView();
}

/* -------------------- VIEW 3: ANALYTICS & TOOLS (#5 Fractional Volume + Charts + Calcs) -------------------- */
/* -------------------- Femmto PDF & Body Metrics Importer (v2.8) -------------------- */
let pdfJsLoadingPromise = null;

function ensurePdfJsLoaded() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (pdfJsLoadingPromise) return pdfJsLoadingPromise;
  const cdns = [
    ['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'],
    ['https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js', 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js']
  ];
  pdfJsLoadingPromise = new Promise((resolve, reject) => {
    const tryIdx = (idx) => {
      if (idx >= cdns.length) {
        pdfJsLoadingPromise = null;
        return reject(new Error('No se pudo cargar el lector de PDF (revisá tu conexión a internet).'));
      }
      const [src, workerSrc] = cdns[idx];
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      const t = setTimeout(() => { s.remove(); tryIdx(idx + 1); }, 12000);
      s.onload = () => {
        clearTimeout(t);
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;
          resolve(window.pdfjsLib);
        } else {
          tryIdx(idx + 1);
        }
      };
      s.onerror = () => { clearTimeout(t); s.remove(); tryIdx(idx + 1); };
      document.head.appendChild(s);
    };
    tryIdx(0);
  });
  return pdfJsLoadingPromise;
}

function normalizeFemmtoChunk(str) {
  return String(str || '')
    .replace(/(\d)\s*\/\s*(\d)/g, '$1/$2')
    .replace(/(\d)\s*:\s*(\d)/g, '$1:$2')
    .replace(/(\d)\s*\.\s*(\d)/g, '$1.$2')
    .replace(/(\d{4})\s*-\s*(\d{2})\s*-\s*(\d{2})/g, '$1-$2-$3');
}

function parseFemmtoText(allPagesText, page1Text = '') {
  const full = normalizeFemmtoChunk(allPagesText);
  const p1 = normalizeFemmtoChunk(page1Text || full);
  const anchorM = p1.match(/(\d{4})-(\d{2})-(\d{2})/) || full.match(/(\d{4})-(\d{2})-(\d{2})/);
  const anchorYear = anchorM ? parseInt(anchorM[1], 10) : new Date().getFullYear();

  // Match Femmto page 2 table rows: DD/MM  HH:MM(:SS)  Weight  MME  MGC(%)
  const rowRe = /(\d{2})\/(\d{2})\s+(\d{2}:\d{2}(?::\d{2})?)\s+(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)/g;
  const rawRows = [];
  let m;
  while ((m = rowRe.exec(full)) !== null) {
    rawRows.push({
      dd: m[1], mm: m[2], time: m[3].slice(0, 5),
      weight: parseFloat(m[4].replace(',', '.')),
      mme: parseFloat(m[5].replace(',', '.')),
      fatPct: parseFloat(m[6].replace(',', '.'))
    });
  }

  // Also support YYYY-MM-DD rows (CSV / pasted lines)
  if (!rawRows.length) {
    const isoRe = /(\d{4}-\d{2}-\d{2})[,\s;]+(?:(\d{2}:\d{2})(?::\d{2})?[,\s;]+)?(\d+(?:[.,]\d+)?)(?:[,\s;]+(\d+(?:[.,]\d+)?))?(?:[,\s;]+(\d+(?:[.,]\d+)?))?/g;
    const out = [];
    while ((m = isoRe.exec(full)) !== null) {
      const w = parseFloat(m[3].replace(',', '.'));
      if (w >= 25 && w <= 250) {
        out.push({
          date: m[1],
          time: m[2] || '08:00',
          weight: w,
          mme: m[4] ? parseFloat(m[4].replace(',', '.')) : null,
          fatPct: m[5] ? parseFloat(m[5].replace(',', '.')) : null
        });
      }
    }
    if (out.length) return out;
  }

  if (rawRows.length) {
    // Walk backwards from most recent row to handle Dec -> Jan year transitions cleanly
    const entries = [];
    let curYear = anchorYear;
    let nextMonth = null;
    for (let i = rawRows.length - 1; i >= 0; i--) {
      const r = rawRows[i];
      const mInt = parseInt(r.mm, 10);
      if (nextMonth !== null && mInt > nextMonth) curYear--;
      nextMonth = mInt;
      if (r.weight >= 25 && r.weight <= 250) {
        entries.push({
          date: `${curYear}-${r.mm}-${r.dd}`,
          time: r.time,
          weight: r.weight,
          mme: isFinite(r.mme) ? r.mme : null,
          fatPct: isFinite(r.fatPct) ? r.fatPct : null
        });
      }
    }
    return entries.reverse();
  }

  // Fallback for 1-page Femmto PDF without table
  if (anchorM) {
    const wMatch = p1.match(/(\d{2,3}\.\d)\s*\(\d{2}\.\d\s*-\s*\d{2}\.\d\)/);
    if (wMatch) {
      return [{ date: anchorM[0], time: '08:00', weight: parseFloat(wMatch[1]), mme: null, fatPct: null }];
    }
  }
  return [];
}

function mergeBodyMetrics(newEntries) {
  if (!Array.isArray(state.bodyMetrics)) state.bodyMetrics = [];
  const byDate = {};
  state.bodyMetrics.forEach(x => { if (x && x.date) byDate[x.date] = x; });
  let added = 0, updated = 0, unchanged = 0;
  newEntries.forEach(e => {
    if (!e || !e.date || !isFinite(e.weight)) return;
    const prev = byDate[e.date];
    const nextRec = {
      date: e.date,
      time: e.time || (prev ? prev.time : '08:00'),
      weight: Math.round(e.weight * 10) / 10,
      mme: e.mme != null && isFinite(e.mme) ? Math.round(e.mme * 10) / 10 : (prev?.mme ?? null),
      fatPct: e.fatPct != null && isFinite(e.fatPct) ? Math.round(e.fatPct * 10) / 10 : (prev?.fatPct ?? null),
      updatedAt: Date.now()
    };
    clearDeletion('bodyMetrics', e.date);
    if (!prev) {
      added++;
    } else if (prev.weight !== nextRec.weight || prev.mme !== nextRec.mme || prev.fatPct !== nextRec.fatPct) {
      updated++;
    } else {
      unchanged++;
    }
    byDate[e.date] = nextRec;
  });
  state.bodyMetrics = Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));
  if (state.bodyMetrics.length) {
    state.settings.bodyweightKg = state.bodyMetrics[state.bodyMetrics.length - 1].weight;
    markSettingsUpdated();
  }
  invalidatePrevCache();
  persistState();
  renderAll();
  return { added, updated, unchanged, total: state.bodyMetrics.length };
}

function formatFemmtoMergeMsg(res) {
  const parts = [];
  if (res.added) parts.push(`${res.added} nuevo${res.added === 1 ? '' : 's'}`);
  if (res.updated) parts.push(`${res.updated} actualizado${res.updated === 1 ? '' : 's'}`);
  if (res.unchanged) parts.push(`${res.unchanged} ya cargado${res.unchanged === 1 ? '' : 's'}`);
  return `✓ Femmto: ${parts.join(' · ') || 'sin cambios'} (${res.total} total)`;
}

async function importFemmtoPDF(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  showToast('Leyendo reporte PDF de Femmto...');
  try {
    const pdfjs = await ensurePdfJsLoaded();
    const buf = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: buf }).promise;
    const pageTexts = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      const rowsMap = new Map();
      tc.items.forEach(it => {
        if (!it || !it.str) return;
        const y = Math.round((it.transform?.[5] || 0) / 3) * 3;
        const x = it.transform?.[4] || 0;
        const w = Math.abs(it.width || 0);
        if (!rowsMap.has(y)) rowsMap.set(y, []);
        rowsMap.get(y).push({ x, w, str: it.str });
      });
      const lines = Array.from(rowsMap.entries())
        .sort((a, b) => b[0] - a[0])
        .map(([, items]) => {
          items.sort((a, b) => a.x - b.x);
          let out = '';
          for (let i = 0; i < items.length; i++) {
            const cur = items[i];
            if (i > 0) {
              const prev = items[i - 1];
              const gap = cur.x - (prev.x + prev.w);
              if (gap > 2.2) out += ' ';
            }
            out += cur.str;
          }
          return out.replace(/\s+/g, ' ').trim();
        });
      pageTexts.push(lines.join('\n'));
    }
    const entries = parseFemmtoText(pageTexts.join('\n'), pageTexts[0] || '');
    if (!entries.length) {
      showToast('No se detectaron pesajes en ese PDF');
    } else {
      const res = mergeBodyMetrics(entries);
      showToast(formatFemmtoMergeMsg(res), null, 4200);
    }
  } catch (e) {
    showToast(e?.message || 'Error leyendo el PDF de Femmto');
  }
  input.value = '';
}

function openAddBodyMetricModal(editDate = null) {
  const existing = editDate ? (state.bodyMetrics || []).find(x => x.date === editDate) : null;
  const last = existing || (state.bodyMetrics || []).slice(-1)[0];
  const isEdit = !!existing;
  openModal(isEdit ? `Editar medición · ${formatDateDMY4(editDate)}` : '+ Registrar medición corporal', `
    <div class="field-row">
      <div class="field-lbl">Fecha</div>
      <input type="date" id="bmDate" value="${isEdit ? editDate : currentDate}" />
    </div>
    <div class="field-row">
      <div class="field-lbl">Peso (kg)</div>
      <input type="text" inputmode="decimal" id="bmWeight" class="num-in" value="${esc(fmtDec(last ? last.weight : state.settings.bodyweightKg, 1))}" />
    </div>
    <div class="field-row">
      <div class="field-lbl">MME · Masa muscular (kg, opcional)</div>
      <input type="text" inputmode="decimal" id="bmMme" class="num-in" value="${esc(last?.mme != null ? fmtDec(last.mme, 1) : '')}" placeholder="-" />
    </div>
    <div class="field-row">
      <div class="field-lbl">Grasa corporal (%, opcional)</div>
      <input type="text" inputmode="decimal" id="bmFat" class="num-in" value="${esc(last?.fatPct != null ? fmtDec(last.fatPct, 1) : '')}" placeholder="-" />
    </div>
    <div style="display:flex;gap:8px;margin-top:10px">
      ${isEdit ? `<button class="chip-btn red" onclick="deleteBodyMetric(${jsArg(editDate)})">${svgIcon('trash', 14)} Borrar</button>` : ''}
      <button class="chip-btn green" style="flex:1;justify-content:center;padding:10px" onclick="saveManualBodyMetric(${jsArg(editDate || '')})">Guardar medición ✓</button>
    </div>
    ${!isEdit ? `
      <details class="extra-metrics-det" style="margin-top:12px">
        <summary>Pegar tabla/texto de Femmto (offline)</summary>
        <div style="margin-top:8px">
          <textarea id="bmPasteTxt" rows="3" style="width:100%;font-size:11.5px" placeholder="Ej: 2026-01-15 70,0 32,0 16,0"></textarea>
          <button class="chip-btn blue" style="width:100%;justify-content:center;padding:8px;margin-top:6px" onclick="importBodyMetricPaste()">Importar texto</button>
        </div>
      </details>
    ` : ''}
  `, { icon: 'scale' });
}

function saveManualBodyMetric(origDate = '') {
  const date = document.getElementById('bmDate')?.value;
  const weight = parseDec(document.getElementById('bmWeight')?.value);
  const mme = parseDec(document.getElementById('bmMme')?.value);
  const fatPct = parseDec(document.getElementById('bmFat')?.value);
  if (!date || weight == null || weight < 25) { showToast('Ingresá fecha y peso válido'); return; }
  if (origDate && origDate !== date) {
    state.bodyMetrics = (state.bodyMetrics || []).filter(x => x.date !== origDate);
    recordDeletion('bodyMetrics', origDate);
  }
  mergeBodyMetrics([{ date, time: '08:00', weight, mme, fatPct }]);
  closeModal();
  showToast('Medición guardada ✓');
}

function importBodyMetricPaste() {
  const txt = document.getElementById('bmPasteTxt')?.value || '';
  const entries = parseFemmtoText(txt, txt);
  if (!entries.length) { showToast('No se reconocieron datos de peso'); return; }
  const res = mergeBodyMetrics(entries);
  closeModal();
  showToast(formatFemmtoMergeMsg(res), null, 4200);
}

function deleteBodyMetric(dt) {
  openConfirmModal({
    title: 'Borrar medición',
    icon: 'trash',
    message: `¿Borrar la medición corporal del ${formatDateDMY4(dt)}?`,
    confirmLabel: 'Borrar',
    danger: true,
    onConfirm: () => {
      state.bodyMetrics = (state.bodyMetrics || []).filter(x => x.date !== dt);
      recordDeletion('bodyMetrics', dt);
      if (state.bodyMetrics.length) {
        state.settings.bodyweightKg = state.bodyMetrics[state.bodyMetrics.length - 1].weight;
        markSettingsUpdated();
      }
      persistState();
      closeModal();
      renderAll();
      showToast('Medición borrada');
    }
  });
}

/* -------------------- Diagnostics Engine (v2.21 — Fixed Bugs & Month Window) -------------------- */
function computeDiagnosticsData(monthsBack = diagMonths) {
  const today = todayISO();
  const daysBack = Math.round((Number(monthsBack) || 3) * 30.4);
  const cutoff = addDaysISO(today, -daysBack);
  const todayClosed = !!(state.dayMeta?.[today]?.sessionEndTs);
  const allDates = Object.keys(state.workouts)
    .filter(d => d >= cutoff && (todayClosed ? d <= today : d < today))
    .sort();

  const dowLabels = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
  const dowStats = dowLabels.map(l => ({ label: l, sessions: 0, planned: 0, done: 0 }));
  const exAdh = {};
  let totalPlanned = 0, totalDone = 0, activeSessionDays = 0;
  const maxDiagDate = todayClosed ? today : addDaysISO(today, -1);
  const transferredInRange = getTransferredPendingMap(cutoff, maxDiagDate);
  const reschedStats = {};

  const exSessions = {};
  const uniStats = {};
  const climbDates = new Set();
  const swimDates = new Set();

  let imprevistoSets = 0;
  let imprevistoBlocks = 0;
  const imprevistoDates = new Set();

  const rtDurMap = {};
  const slotStats = {
    manana: { label: 'Mañana (<12h)', sessions: 0, done: 0, planned: 0 },
    tarde:  { label: 'Tarde (12–18h)', sessions: 0, done: 0, planned: 0 },
    noche:  { label: 'Noche (≥18h)', sessions: 0, done: 0, planned: 0 }
  };
  let timedSessionsCount = 0, totalTimedMin = 0, totalTimedWorkSets = 0;

  allDates.forEach(dt => {
    (state.workouts[dt] || []).forEach(b => {
      const cfg = state.exercises[b.ex] || {};
      const hasDone = b.sets.some(s => s.done);
      if (!hasDone) return;
      if (isClimbingEx(cfg, b)) climbDates.add(dt);
      if (isSwimmingEx(cfg, b)) swimDates.add(dt);
    });
  });

  let pullAfterClimbDone = 0, pullAfterClimbPlan = 0, pullNormalDone = 0, pullNormalPlan = 0;
  let swimDaySkipSets = 0, swimDayPlanSets = 0, gymOnlySkipSets = 0, gymOnlyPlanSets = 0;

  allDates.forEach(dt => {
    const blocks = state.workouts[dt] || [];
    if (!blocks.length) return;
    const dow = (parseISO(dt).getDay() + 6) % 7;
    const dayHasAnyDone = blocks.some(b => (b.sets || []).some(s => s.done));
    if (dayHasAnyDone) {
      dowStats[dow].sessions++;
      activeSessionDays++;
    }
    const yest = addDaysISO(dt, -1);
    const afterClimb = climbDates.has(yest);
    const hasSwimToday = swimDates.has(dt);

    const dm = state.dayMeta?.[dt] || {};
    let dayMainDone = 0, dayMainPlan = 0, dayMainWorkSets = 0;

    blocks.forEach(b => {
      const cfg = state.exercises[b.ex] || { cat: 'Espalda', type: 'wr' };
      const ph = getBlockPhase(b);
      const isImprevisto = b.skipReason === 'imprevisto';
      const countForAdh = ph !== 'cooldown' && (ph !== 'warmup' || isVolumeCategory(cfg.cat));
      if (countForAdh && !exAdh[b.ex]) exAdh[b.ex] = { planned: 0, done: 0, skipped: 0, dowSkip: [0,0,0,0,0,0,0], reasons: {} };

      if (b.fromDate && b.fromBlockId && countForAdh) {
        const rs = reschedStats[b.ex] || (reschedStats[b.ex] = { count: 0, doneSets: 0, totalSets: 0, fromDow: [0,0,0,0,0,0,0] });
        rs.count++;
        const fDow = (parseISO(b.fromDate).getDay() + 6) % 7;
        rs.fromDow[fDow]++;
        b.sets.forEach(s => {
          if ((s.st || 'E') === 'W') return;
          rs.totalSets++;
          if (s.done) rs.doneSets++;
        });
      }

      let transferredOutRem = (b.id && transferredInRange[`${dt}|${b.id}`]) ? transferredInRange[`${dt}|${b.id}`].effSets : 0;
      let workDoneSets = [];
      let blockSkipped = 0;
      b.sets.forEach(s => {
        const isWarmupSet = (s.st || 'E') === 'W';
        if (isWarmupSet) return;
        if (!s.done && transferredOutRem > 0) {
          transferredOutRem--;
          return;
        }
        if (countForAdh) {
          totalPlanned++;
          dowStats[dow].planned++;
          if (ph !== 'sport') dayMainPlan++;
        }
        if (isEffectiveWorkBlock(b, cfg)) {
          if (hasSwimToday) swimDayPlanSets++; else gymOnlyPlanSets++;
          if (['Espalda','Bíceps','Antebrazos'].includes(cfg.cat)) {
            if (afterClimb) pullAfterClimbPlan++; else pullNormalPlan++;
          }
        }
        if (s.done) {
          if (countForAdh) {
            totalDone++;
            dowStats[dow].done++;
            exAdh[b.ex].planned++;
            exAdh[b.ex].done++;
            if (ph !== 'sport') dayMainDone++;
          }
          workDoneSets.push(s);
          if (ph === 'main' || (ph === 'warmup' && isVolumeCategory(cfg.cat))) dayMainWorkSets++;
          if (isEffectiveWorkBlock(b, cfg) && ['Espalda','Bíceps','Antebrazos'].includes(cfg.cat)) {
            if (afterClimb) pullAfterClimbDone++; else pullNormalDone++;
          }
        } else {
          if (countForAdh) {
            blockSkipped++;
            if (isImprevisto) {
              imprevistoSets++;
            } else {
              exAdh[b.ex].planned++;
              exAdh[b.ex].skipped++;
              exAdh[b.ex].dowSkip[dow]++;
            }
          }
          if (isEffectiveWorkBlock(b, cfg) && !isImprevisto) {
            if (hasSwimToday) swimDaySkipSets++; else gymOnlySkipSets++;
          }
        }
      });

      if (countForAdh && blockSkipped > 0) {
        if (isImprevisto) {
          imprevistoBlocks++;
          imprevistoDates.add(dt);
        } else if (b.skipReason) {
          exAdh[b.ex].reasons[b.skipReason] = (exAdh[b.ex].reasons[b.skipReason] || 0) + 1;
        }
      }

      if (workDoneSets.length && isEffectiveWorkBlock(b, cfg)) {
        if (!exSessions[b.ex]) exSessions[b.ex] = [];
        let maxE1rm = 0, maxHighScore = 0, topSet = workDoneSets[0], topScore = -1, overCap = false;
        workDoneSets.forEach(s => {
          const load = getEffectiveLoad(s, cfg, dt);
          const reps = Number(s.r) || 0;
          const e1rm = calcEpley1RM(load, reps);
          const highScore = load > 0 ? (reps > 0 ? load * reps : load) : reps;
          if (reps > EPLEY_MAX_REPS || load <= 0) overCap = true;
          if (e1rm > maxE1rm) maxE1rm = e1rm;
          if (highScore > maxHighScore) maxHighScore = highScore;
          const rankScore = e1rm > 0 ? e1rm : highScore;
          if (rankScore >= topScore) { topScore = rankScore; topSet = s; }
        });
        exSessions[b.ex].push({ dt, phase: ph, e1rm: maxE1rm, highScore: maxHighScore, overCap, topSet, workSets: workDoneSets });

        if (cfg.uni) {
          workDoneSets.forEach(s => {
            if (s.rL != null && s.rR != null && (s.rL > 0 || s.rR > 0)) {
              if (!uniStats[b.ex]) uniStats[b.ex] = { kind: 'reps', sumL: 0, sumR: 0, n: 0 };
              uniStats[b.ex].sumL += Number(s.rL);
              uniStats[b.ex].sumR += Number(s.rR);
              uniStats[b.ex].n++;
            } else if (s.tL || s.tR) {
              const secL = parseTimeToSec(s.tL);
              const secR = parseTimeToSec(s.tR);
              if (secL > 0 || secR > 0) {
                const tKey = `${b.ex}__time`;
                if (!uniStats[tKey]) uniStats[tKey] = { exName: b.ex, kind: 'time', sumL: 0, sumR: 0, n: 0 };
                uniStats[tKey].sumL += secL;
                uniStats[tKey].sumR += secR;
                uniStats[tKey].n++;
              }
            }
          });
        }
      }
    });

    if (dm.sessionStartTs && dm.sessionEndTs && dm.sessionEndTs > dm.sessionStartTs) {
      const durMin = Math.round((dm.sessionEndTs - dm.sessionStartTs) / 60000);
      if (durMin >= 5 && durMin <= 360) {
        timedSessionsCount++;
        totalTimedMin += durMin;
        totalTimedWorkSets += dayMainWorkSets;
        const rtObj = dm.routineId ? state.routines.find(r => r.id === dm.routineId) : null;
        const rtKey = rtObj ? rtObj.id : '__free__';
        const rtName = rtObj ? (rtObj.name + (rtObj.archived ? ' (archivada)' : '')) : 'Sesión libre';
        if (!rtDurMap[rtKey]) rtDurMap[rtKey] = { id: rtKey, name: rtName, sumMin: 0, count: 0, workSets: 0 };
        rtDurMap[rtKey].sumMin += durMin;
        rtDurMap[rtKey].count++;
        rtDurMap[rtKey].workSets += dayMainWorkSets;

        const hr = new Date(dm.sessionStartTs).getHours();
        const slot = hr < 12 ? slotStats.manana : (hr < 18 ? slotStats.tarde : slotStats.noche);
        slot.sessions++;
        slot.done += dayMainDone;
        slot.planned += dayMainPlan;
      }
    }
  });

  const stagnant = [];
  const readyUp = [];
  const cutoff4w = addDaysISO(today, -28);
  Object.entries(exSessions).forEach(([exName, list]) => {
    const last = list[list.length - 1];
    if (!last || last.dt < cutoff4w) return;
    const cfg = state.exercises[exName] || { name: exName, type: 'wr' };
    if (list.length >= 3) {
      const recent = list.slice(-4);
      const useE1rm = recent.every(x => x.e1rm > 0 && !x.overCap);
      const metricOf = x => useE1rm ? x.e1rm : x.highScore;
      const first = metricOf(recent[0]);
      const bestRecent = Math.max(...recent.slice(1).map(metricOf));
      if (first > 0 && bestRecent <= first * 1.005) {
        stagnant.push({ ex: exName, count: recent.length, lastBrief: formatSetBrief(last.topSet, cfg, { date: last.dt }), lastDt: last.dt });
      }
    }
    const progEval = evaluateReadyToProgress(last.workSets, cfg, last.phase || 'main');
    if (progEval.ready) {
      readyUp.push({ ex: exName, effTxt: progEval.effTxt, lastBrief: formatSetBrief(last.topSet, cfg, { hideEffort: true, date: last.dt }), lastDt: last.dt });
    }
  });

  const asymmetries = [];
  const fmtAsymTime = (sec) => sec >= 60 ? formatSec(Math.round(sec)) : `${fmtDec(sec, 1)}s`;
  Object.entries(uniStats).forEach(([key, u]) => {
    if (u.n < 2) return;
    const exName = u.exName || key;
    const avgL = u.sumL / u.n;
    const avgR = u.sumR / u.n;
    const diff = Math.abs(avgL - avgR);
    const pct = (diff / Math.max(avgL, avgR, 1)) * 100;
    const isTime = u.kind === 'time';
    const hit = isTime ? (diff >= 3 || pct >= 15) : (diff >= 1.2 || pct >= 10);
    if (hit) {
      asymmetries.push({
        ex: exName,
        kind: isTime ? 'time' : 'reps',
        avgL: isTime ? fmtAsymTime(avgL) : fmtDec(avgL, 1),
        avgR: isTime ? fmtAsymTime(avgR) : fmtDec(avgR, 1),
        weak: avgL < avgR ? 'Izquierda' : 'Derecha',
        pct: Math.round(pct)
      });
    }
  });

  const sumCrossWindow = (startIso, endIso) => {
    let pSets = 0, psSets = 0, cMin = 0, sMin = 0, sM = 0, cUnt = 0, sUnt = 0;
    Object.keys(state.workouts).filter(d => d >= startIso && d <= endIso).forEach(dt => {
      (state.workouts[dt] || []).forEach(b => {
        const cfg = state.exercises[b.ex] || {};
        const ph = getBlockPhase(b);
        const doneS = b.sets.filter(s => s.done);
        if (!doneS.length) return;
        if (ph === 'sport' || isClimbingEx(cfg, b) || isSwimmingEx(cfg, b)) {
          const actMin = getBlockActivityMinutes(b, cfg);
          if (isClimbingEx(cfg, b)) {
            if (actMin > 0) cMin += actMin;
            else {
              let sumSetMin = 0;
              doneS.forEach(s => { sumSetMin += Math.round(parseTimeToSec(s.t) / 60); });
              if (sumSetMin > 0) cMin += sumSetMin;
              else cUnt++;
            }
          } else if (isSwimmingEx(cfg, b)) {
            doneS.forEach(s => { sM += (Number(s.d) || 0); });
            if (actMin > 0) sMin += actMin;
            else {
              let sumSetMin = 0;
              doneS.forEach(s => { sumSetMin += Math.round(parseTimeToSec(s.t) / 60); });
              if (sumSetMin > 0) sMin += sumSetMin;
              else sUnt++;
            }
          }
        } else if (isEffectiveWorkBlock(b, cfg)) {
          const workN = doneS.filter(s => (s.st || 'E') !== 'W').length;
          if (['Espalda','Bíceps','Antebrazos'].includes(cfg.cat)) pSets += workN;
          if (['Pecho','Hombros','Tríceps'].includes(cfg.cat)) psSets += workN;
        }
      });
    });
    return { pullGripSets: pSets, pushShoulderSets: psSets, climbMin: cMin, swimMin: sMin, swimM: sM, climbUntimed: cUnt, swimUntimed: sUnt };
  };

  const d7 = addDaysISO(today, -6);
  const cur7 = sumCrossWindow(d7, today);
  const { pullGripSets, pushShoulderSets, climbMin, swimMin, swimM, climbUntimed, swimUntimed } = cur7;

  const earliestWorkoutDate = Object.keys(state.workouts).sort()[0] || today;
  let baseWeeks = 0;
  let sumBasePull = 0, sumBasePush = 0, sumBaseClimb = 0, sumBaseSwim = 0;
  for (let w = 1; w <= 7; w++) {
    const wEnd = addDaysISO(d7, -(w - 1) * 7 - 1);
    const wStart = addDaysISO(wEnd, -6);
    if (wEnd < earliestWorkoutDate) break;
    const bw = sumCrossWindow(wStart, wEnd);
    baseWeeks++;
    sumBasePull += bw.pullGripSets;
    sumBasePush += bw.pushShoulderSets;
    sumBaseClimb += bw.climbMin;
    sumBaseSwim += bw.swimMin;
  }
  const calibrated = baseWeeks >= 3;
  const avgPullGripSets = baseWeeks ? Math.round((sumBasePull / baseWeeks) * 10) / 10 : 0;
  const avgPushShoulderSets = baseWeeks ? Math.round((sumBasePush / baseWeeks) * 10) / 10 : 0;
  const avgClimbMin = baseWeeks ? Math.round(sumBaseClimb / baseWeeks) : 0;
  const avgSwimMin = baseWeeks ? Math.round(sumBaseSwim / baseWeeks) : 0;

  let gripHigh = false;
  let shoulderHigh = false;
  if (calibrated) {
    const pullCombCur = pullGripSets + climbMin / 15;
    const pullCombAvg = avgPullGripSets + avgClimbMin / 15;
    gripHigh = (pullCombAvg > 0 && pullCombCur >= pullCombAvg * 1.30 && (pullGripSets >= 10 || climbMin >= 60))
      || (avgClimbMin > 0 && climbMin >= avgClimbMin * 1.40 && climbMin >= 90)
      || (avgClimbMin === 0 && climbMin >= 180);

    const pushCombCur = pushShoulderSets + swimMin / 15;
    const pushCombAvg = avgPushShoulderSets + avgSwimMin / 15;
    shoulderHigh = (pushCombAvg > 0 && pushCombCur >= pushCombAvg * 1.30 && (pushShoulderSets >= 10 || swimMin >= 45))
      || (avgSwimMin > 0 && swimMin >= avgSwimMin * 1.40 && swimMin >= 60)
      || (avgSwimMin === 0 && swimMin >= 120);
  } else {
    gripHigh = (pullGripSets >= 14 && climbMin >= 120) || climbMin >= 240;
    shoulderHigh = (pushShoulderSets >= 14 && swimMin >= 60) || swimMin >= 150;
  }
  const baseline = { weeks: baseWeeks, calibrated, avgPullGripSets, avgPushShoulderSets, avgClimbMin, avgSwimMin };

  const skippedRanking = Object.entries(exAdh)
    .filter(([, v]) => v.skipped > 0)
    .map(([ex, v]) => {
      let topDow = '';
      const maxD = Math.max(...v.dowSkip);
      if (maxD > 0) topDow = dowLabels[v.dowSkip.indexOf(maxD)];
      const reasonTxt = Object.entries(v.reasons).map(([k, n]) => `${getSkipReasonMeta(k)?.label || k}×${n}`).join(', ');
      return {
        ex,
        skipped: v.skipped,
        done: v.done,
        planned: v.planned,
        pct: v.planned ? Math.round((v.done / v.planned) * 100) : 0,
        topDow,
        reasonTxt
      };
    })
    .sort((a, b) => b.skipped - a.skipped || a.pct - b.pct)
    .slice(0, 10);

  const rescheduledFrequent = Object.entries(reschedStats)
    .filter(([, v]) => v.count >= 2)
    .map(([ex, v]) => {
      const maxD = Math.max(...v.fromDow);
      const topDow = maxD > 0 ? dowLabels[v.fromDow.indexOf(maxD)] : '';
      return {
        ex,
        count: v.count,
        doneSets: v.doneSets,
        totalSets: v.totalSets,
        pct: v.totalSets ? Math.round((v.doneSets / v.totalSets) * 100) : 0,
        topDow
      };
    })
    .sort((a, b) => b.count - a.count || a.pct - b.pct);

  const routineDurations = Object.values(rtDurMap)
    .map(r => ({ id: r.id, name: r.name, avgMin: Math.round(r.sumMin / r.count), count: r.count }))
    .sort((a, b) => b.count - a.count);
  const densitySetsPerHr = totalTimedMin >= 10 ? (totalTimedWorkSets / (totalTimedMin / 60)) : null;

  return {
    monthsBack: Number(monthsBack) || 3, cutoff, today, allDates, activeSessionDays,
    totalPlanned, totalDone,
    adhPct: totalPlanned ? Math.round((totalDone / totalPlanned) * 100) : 0,
    dowStats, skippedRanking, rescheduledFrequent, stagnant, readyUp, asymmetries,
    imprevisto: { sets: imprevistoSets, blocks: imprevistoBlocks, days: imprevistoDates.size },
    schedule: {
      timedSessionsCount,
      avgMin: timedSessionsCount ? Math.round(totalTimedMin / timedSessionsCount) : null,
      densitySetsPerHr,
      routineDurations,
      slots: Object.values(slotStats).filter(x => x.sessions > 0)
    },
    cross: { pullGripSets, pushShoulderSets, climbMin, swimMin, swimM, climbUntimed, swimUntimed, gripHigh, shoulderHigh, baseline },
    contextCross: {
      pullAfterClimbPlan,
      pullAfterClimbPct: pullAfterClimbPlan ? Math.round((pullAfterClimbDone / pullAfterClimbPlan) * 100) : null,
      pullNormalPct: pullNormalPlan ? Math.round((pullNormalDone / pullNormalPlan) * 100) : null,
      swimDayPlanSets,
      swimDaySkipPct: swimDayPlanSets ? Math.round((swimDaySkipSets / swimDayPlanSets) * 100) : null,
      gymOnlySkipPct: gymOnlyPlanSets ? Math.round((gymOnlySkipSets / gymOnlyPlanSets) * 100) : null
    }
  };
}

function copyDiagnosticSummary() {
  const diag = computeDiagnosticsData(diagMonths);
  const today = todayISO();
  const end28 = state.dayMeta?.[today]?.sessionEndTs ? today : addDaysISO(today, -1);
  const start28 = addDaysISO(end28, -27);
  const volMuscles = getVolumeMuscles();
  const { done: vol28 } = computeRangeFractionalVolume(start28, end28, volMuscles);

  const lastBm = (state.bodyMetrics || []).slice(-1)[0];
  const sc = diag.schedule;
  const lines = [
    `RESUMEN FITNOTES+ (Últimos ${diag.monthsBack} ${diag.monthsBack===1?'mes':'meses'}: ${formatDateDMY4(diag.cutoff)} a ${formatDateDMY4(diag.today)})`,
    `• Sesiones: ${diag.activeSessionDays} · Adherencia efectiva: ${diag.totalDone}/${diag.totalPlanned} (${diag.adhPct}%)`,
    `• Frecuencia L–D: ${diag.dowStats.map(d => `${d.label}:${d.sessions}`).join(' | ')}`,
    sc.timedSessionsCount ? `• Duración promedio: ${sc.avgMin} min (${sc.timedSessionsCount} ${sc.timedSessionsCount===1?'sesión':'sesiones'} con horario)${sc.densitySetsPerHr ? ` · Densidad ${fmtDec(sc.densitySetsPerHr, 1)} series/h` : ''}` : '',
    sc.routineDurations.length ? `• Por rutina: ${sc.routineDurations.map(r => `${r.name} ~${r.avgMin} min (${r.count})`).join('; ')}` : '',
    sc.slots.length > 1 ? `• Por franja horaria: ${sc.slots.map(s => `${s.label}: ${s.sessions} ${s.sessions===1?'sesión':'sesiones'} (${s.planned?Math.round(s.done/s.planned*100):0}%)`).join(' | ')}` : '',
    lastBm ? `• Composición corporal (${formatDateDMY4(lastBm.date)}): Peso ${fmtDec(lastBm.weight, 1)} kg${lastBm.mme!=null?` · MME ${fmtDec(lastBm.mme, 1)} kg`:''}${lastBm.fatPct!=null?` · Grasa ${fmtDec(lastBm.fatPct, 1)}%`:''}` : '',
    `• Promedio semanal (últimas 4 semanas) por músculo: ${volMuscles.map(m => `${m} ${fmtDec(vol28[m] / 4, 1)}`).join(', ')}`,
    `• Carga últimos 7 días · Tirón/Agarre ${diag.cross.pullGripSets} series${diag.cross.baseline.calibrated?` (promedio ${fmtDec(diag.cross.baseline.avgPullGripSets,1)})`:''} + Escalada ${diag.cross.climbMin} min${diag.cross.baseline.calibrated?` (promedio ${diag.cross.baseline.avgClimbMin})`:''}${diag.cross.climbUntimed?` (+${diag.cross.climbUntimed} sin tiempo)`:''} | Empuje/Hombros ${diag.cross.pushShoulderSets} series${diag.cross.baseline.calibrated?` (promedio ${fmtDec(diag.cross.baseline.avgPushShoulderSets,1)})`:''} + Natación ${diag.cross.swimMin} min${diag.cross.baseline.calibrated?` (promedio ${diag.cross.baseline.avgSwimMin})`:''} (${diag.cross.swimM} m)${diag.cross.swimUntimed?` (+${diag.cross.swimUntimed} sin tiempo)`:''}`,
    diag.skippedRanking.length ? `• Ejercicios más salteados (sin imprevistos): ${diag.skippedRanking.slice(0, 6).map(x => `${x.ex} (${x.skipped} pendientes · ${x.pct}% · máximo ${x.topDow}${x.reasonTxt?' · '+x.reasonTxt:''})`).join('; ')}` : `• Ejercicios salteados: ninguno`,
    diag.rescheduledFrequent?.length ? `• Ejercicios pasados de día (Pendientes): ${diag.rescheduledFrequent.map(x => `${x.ex} (${x.count} veces${x.topDow ? ` · desde ${x.topDow}` : ''} · ${x.pct}% cumplido después)`).join('; ')}` : '',
    diag.imprevisto.blocks ? `• Interrupciones por imprevisto (aparte): ${diag.imprevisto.days} día(s), ${diag.imprevisto.blocks} ${diag.imprevisto.blocks===1?'ejercicio':'ejercicios'} (${diag.imprevisto.sets} series)` : '',
    diag.readyUp.length ? `• Listos para subir carga: ${diag.readyUp.map(x => `${x.ex} (${x.lastBrief} · ${x.effTxt})`).join('; ')}` : '',
    diag.stagnant.length ? `• Estancados (≥3 sesiones): ${diag.stagnant.map(x => `${x.ex} (${x.lastBrief})`).join('; ')}` : '',
    diag.asymmetries.length ? `• Asimetrías Izquierda / Derecha: ${diag.asymmetries.map(x => `${x.ex} I:${x.avgL} vs D:${x.avgR} (menor ${x.weak})`).join('; ')}` : '',
  ].filter(Boolean);

  copyTextToClipboard(lines.join('\n'), 'Resumen copiado ✓', 'Resumen para diagnóstico');
}

const _chartRegistry = {};
let _chartSeq = 0;

function fmtChartTime(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }
  return formatSec(s);
}

function fmtChartValue(v, unit) {
  if (unit === 's') return fmtChartTime(v);
  return `${fmtDec(v, 1)}${unit}`;
}

function onChartScrub(ev, cid) {
  const info = _chartRegistry[cid];
  if (!info) return;
  const svg = ev.currentTarget;
  const rect = svg.getBoundingClientRect();
  const clientX = ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX;
  if (clientX == null || !rect.width) return;
  const relX = ((clientX - rect.left) / rect.width) * info.W;
  let best = 0, bestD = Infinity;
  info.pts.forEach((p, i) => {
    const d = Math.abs(p.cx - relX);
    if (d < bestD) { bestD = d; best = i; }
  });
  const pt = info.pts[best];
  const guide = document.getElementById('chGuide_' + cid);
  const hiDot = document.getElementById('chHi_' + cid);
  const hdr = document.getElementById('chHdr_' + cid);
  const noteEl = document.getElementById('chNote_' + cid);
  if (guide) { guide.setAttribute('x1', pt.cx); guide.setAttribute('x2', pt.cx); guide.style.display = 'block'; }
  if (hiDot) { hiDot.setAttribute('cx', pt.cx); hiDot.setAttribute('cy', pt.cy); hiDot.style.display = 'block'; }
  if (hdr) hdr.innerHTML = `<strong style="color:var(--text)">${formatDateDMY4(pt.dt)}</strong><strong style="color:${info.color}">${esc(fmtChartValue(pt.y, info.unit))}</strong>`;
  if (noteEl) {
    if (pt.note) { noteEl.innerHTML = `${svgIcon('note', 12)} ${esc(pt.note)}`; noteEl.style.display = 'block'; }
    else { noteEl.style.display = 'none'; }
  }
}

function fmtAxisNum(v, span, unit = '') {
  if (unit === 's') return fmtChartTime(v);
  if (Math.abs(v) >= 1000) return fmtDec(v / 1000, 1) + 'k';
  if (span < 5) return fmtDec(v, 1);
  return fmtDec(Math.round(v * 10) / 10, span < 15 && Math.abs(v % 1) > 0.05 ? 1 : 0);
}

function buildMiniTrendSvg(points, color, unit, emptyMsg = 'Necesitás al menos 2 registros para graficar') {
  if (points.length < 2) return `<div class="empty-state" style="padding:16px">${esc(emptyMsg)}</div>`;
  const cid = 'c' + (++_chartSeq);
  const isTime = unit === 's';
  const W = 360, H = 154, padL = isTime ? 52 : 44, padR = 12, padT = 18, padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const ys = points.map(p => p.y);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = (maxY - minY) || 1;
  const lo = Math.max(isTime ? 0 : -Infinity, minY - span * 0.14);
  const hi = maxY + span * 0.14;
  const mid = (lo + hi) / 2;
  const pts = points.map((p, i) => {
    const cx = padL + (i / (points.length - 1)) * plotW;
    const cy = padT + plotH - ((p.y - lo) / (hi - lo || 1)) * plotH;
    return { dt: p.dt, y: p.y, cx: +cx.toFixed(1), cy: +cy.toFixed(1), note: state.dayMeta?.[p.dt]?.note || '' };
  });
  _chartRegistry[cid] = { W, color, unit, pts };
  const poly = pts.map(p => `${p.cx},${p.cy}`).join(' ');
  const yTicks = [
    { v: hi, y: padT },
    { v: mid, y: padT + plotH / 2 },
    { v: lo, y: padT + plotH }
  ];
  const xTicks = pts.length >= 3
    ? [
        { cx: pts[0].cx, dt: pts[0].dt, anchor: 'start' },
        { cx: pts[Math.floor((pts.length - 1) / 2)].cx, dt: pts[Math.floor((pts.length - 1) / 2)].dt, anchor: 'middle' },
        { cx: pts[pts.length - 1].cx, dt: pts[pts.length - 1].dt, anchor: 'end' }
      ]
    : [
        { cx: pts[0].cx, dt: pts[0].dt, anchor: 'start' },
        { cx: pts[pts.length - 1].cx, dt: pts[pts.length - 1].dt, anchor: 'end' }
      ];
  const unitClean = isTime ? '' : (unit || '').trim();
  return `
    <div class="chart-hdr" id="chHdr_${cid}">
      <span>Máximo <strong>${esc(fmtChartValue(maxY, unit))}</strong></span>
      <span>Mínimo <strong>${esc(fmtChartValue(minY, unit))}</strong></span>
    </div>
    <div class="chart-note-line" id="chNote_${cid}"></div>
    <svg class="chart-svg" style="height:160px;touch-action:none" viewBox="0 0 ${W} ${H}"
      onpointerdown="onChartScrub(event,'${cid}')" onpointermove="if(event.buttons||event.pointerType==='touch')onChartScrub(event,'${cid}')"
      ontouchstart="onChartScrub(event,'${cid}')" ontouchmove="onChartScrub(event,'${cid}')">
      ${unitClean ? `<text x="${padL - 5}" y="10" text-anchor="end" fill="var(--chart-lbl)" font-size="8.5">${esc(unitClean)}</text>` : ''}
      ${yTicks.map((t, i) => `
        <line x1="${padL}" y1="${t.y.toFixed(1)}" x2="${W - padR}" y2="${t.y.toFixed(1)}" stroke="${i === 2 ? 'var(--chart-axis)' : 'var(--chart-grid)'}" ${i === 2 ? '' : 'stroke-dasharray="3"'}/>
        <text x="${padL - 5}" y="${(t.y + 3).toFixed(1)}" text-anchor="end" fill="var(--chart-lbl)" font-size="9">${esc(fmtAxisNum(t.v, hi - lo, unit))}</text>
      `).join('')}
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="var(--chart-axis)"/>
      <line id="chGuide_${cid}" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="var(--chart-lbl)" stroke-dasharray="3" style="display:none"/>
      <polyline fill="none" stroke="${color}" stroke-width="2.4" points="${poly}" />
      ${pts.map(p => `<circle cx="${p.cx}" cy="${p.cy}" r="${p.note ? 3.8 : 2.8}" fill="${color}" stroke="${p.note ? 'var(--ink-blue)' : 'none'}" stroke-width="1.4" />`).join('')}
      <circle id="chHi_${cid}" cx="0" cy="0" r="5.5" fill="${color}" stroke="var(--chart-hi-stroke)" stroke-width="2" style="display:none"/>
      ${xTicks.map(t => `<text x="${t.cx}" y="${H - 6}" text-anchor="${t.anchor}" fill="var(--chart-lbl)" font-size="8.5">${formatDateDMY4(t.dt)}</text>`).join('')}
    </svg>
  `;
}

function editMuscleVolumeTarget(muscleName) {
  const cur = state.settings.volumeTargets?.[muscleName] || '';
  openPromptModal({
    title: `Meta semanal · ${muscleName}`,
    label: 'Series efectivas semanales (dejá vacío o 0 para quitar)',
    defaultValue: cur ? String(cur) : '12',
    inputType: 'text',
    inputMode: 'decimal',
    confirmLabel: 'Guardar meta ✓',
    onConfirm: (raw) => {
      const val = parseDec(raw);
      if (!state.settings.volumeTargets) state.settings.volumeTargets = {};
      if (!val || val <= 0) delete state.settings.volumeTargets[muscleName];
      else state.settings.volumeTargets[muscleName] = Math.round(val * 10) / 10;
      markSettingsUpdated();
      persistState();
      renderAnalyticsView();
      showToast(val && val > 0 ? `Meta de ${muscleName}: ${fmtDec(val)} series/semana ✓` : `Meta de ${muscleName} quitada`);
    }
  });
}

function computeRangeFractionalVolume(startIso, endIso, muscles) {
  const done = {}, pend = {};
  muscles.forEach(m => { done[m] = 0; pend[m] = 0; });
  const transferred = getTransferredPendingMap(startIso, endIso);
  Object.keys(state.workouts || {}).forEach(iso => {
    if (iso < startIso || iso > endIso) return;
    (state.workouts[iso] || []).forEach(b => {
      const cfg = state.exercises[b.ex];
      if (!cfg || !isEffectiveWorkBlock(b, cfg) || !isVolumeCategory(cfg.cat)) return;
      let dCnt = 0, pCnt = 0;
      b.sets.forEach(s => {
        if ((s.st || 'E') === 'W') return;
        if (s.done) dCnt++; else pCnt++;
      });
      const trOut = (b.id && transferred[`${iso}|${b.id}`]) ? transferred[`${iso}|${b.id}`].effSets : 0;
      if (trOut > 0) pCnt = Math.max(0, pCnt - trOut);
      if (dCnt + pCnt === 0) return;
      if (done[cfg.cat] !== undefined) {
        done[cfg.cat] += dCnt * 1.0;
        pend[cfg.cat] += pCnt * 1.0;
      }
      (cfg.sec || []).forEach(sm => {
        if (done[sm] !== undefined) {
          done[sm] += dCnt * 0.5;
          pend[sm] += pCnt * 0.5;
        }
      });
    });
  });
  return { done, pend };
}

function computeWeekFractionalVolume(monIso, muscles) {
  const done = {}, pend = {}, details = {};
  const dows = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
  muscles.forEach(m => { done[m] = 0; pend[m] = 0; details[m] = []; });
  const sunIso = addDaysISO(monIso, 6);
  const transferred = getTransferredPendingMap(monIso, sunIso);
  for (let i = 0; i < 7; i++) {
    const iso = addDaysISO(monIso, i);
    const blocks = state.workouts[iso] || [];
    blocks.forEach(b => {
      const cfg = state.exercises[b.ex];
      if (!cfg || !isEffectiveWorkBlock(b, cfg) || !isVolumeCategory(cfg.cat)) return;
      let dCnt = 0, pCnt = 0;
      b.sets.forEach(s => {
        if ((s.st || 'E') === 'W') return;
        if (s.done) dCnt++; else pCnt++;
      });
      const trOut = (b.id && transferred[`${iso}|${b.id}`]) ? transferred[`${iso}|${b.id}`].effSets : 0;
      if (trOut > 0) pCnt = Math.max(0, pCnt - trOut);
      if (dCnt + pCnt === 0) return;
      if (done[cfg.cat] !== undefined) {
        done[cfg.cat] += dCnt * 1.0;
        pend[cfg.cat] += pCnt * 1.0;
        details[cfg.cat].push({ day: dows[i], ex: b.ex, done: dCnt, pend: pCnt, mult: 1.0 });
      }
      (cfg.sec || []).forEach(sm => {
        if (done[sm] !== undefined) {
          done[sm] += dCnt * 0.5;
          pend[sm] += pCnt * 0.5;
          details[sm].push({ day: dows[i], ex: b.ex, done: dCnt, pend: pCnt, mult: 0.5 });
        }
      });
    });
  }
  return { done, pend, details };
}

function pickDefaultChartEx() {
  const dates = Object.keys(state.workouts || {}).sort().reverse();
  for (const dt of dates) {
    for (const b of (state.workouts[dt] || [])) {
      if (state.exercises[b.ex] && b.sets.some(s => s.done && (s.st || 'E') !== 'W')) {
        return b.ex;
      }
    }
  }
  for (const dt of dates) {
    for (const b of (state.workouts[dt] || [])) {
      if (state.exercises[b.ex] && b.sets.some(s => s.done)) return b.ex;
    }
  }
  return Object.keys(state.exercises).sort()[0] || '';
}

function setProgressPickerCat(cat) {
  _progExCat = cat;
  _progShowAll = false;
  document.querySelectorAll('#progCatStrip .chip-btn').forEach(b => {
    b.classList.toggle('blue', b.dataset.pcat === cat);
  });
  renderProgressExPickerList();
}

function openProgressExPickerModal() {
  _progExCat = 'Todas';
  _progShowZero = false;
  _progShowAll = false;
  const cats = ['Todas', ...getCategoryNames()];
  openModal('Elegir ejercicio', `
    ${renderSearchInputHtml({
      id: 'progExSearch', clearId: 'progExClear', placeholder: 'Buscar ejercicio...',
      onInputExpr: "_progShowAll=false;debounceFn('progEx', renderProgressExPickerList, 180)",
      onClearExpr: "_progShowAll=false;renderProgressExPickerList();"
    })}
    <div id="progCatStrip" style="display:flex;gap:5px;overflow-x:auto;margin-bottom:10px;padding-bottom:2px">
      ${cats.map(c => `<button class="chip-btn ${c==='Todas'?'blue':''}" data-pcat="${esc(c)}" onclick="setProgressPickerCat(${jsArg(c)})">${esc(c)}</button>`).join('')}
    </div>
    <div id="progExList" style="max-height:46dvh;overflow-y:auto"></div>
  `, { icon: 'trend' });
  renderProgressExPickerList();
}

function renderProgressExPickerList() {
  const q = (document.getElementById('progExSearch')?.value || '').trim().toLowerCase();
  const cat = _progExCat || 'Todas';
  const counts = {};
  const lastDate = {};
  Object.keys(state.workouts || {}).sort().forEach(dt => {
    const seen = new Set();
    (state.workouts[dt] || []).forEach(b => {
      if (!seen.has(b.ex) && b.sets.some(s => s.done)) {
        seen.add(b.ex);
        counts[b.ex] = (counts[b.ex] || 0) + 1;
        lastDate[b.ex] = dt;
      }
    });
  });
  const matching = Object.values(state.exercises)
    .filter(e => (cat === 'Todas' || e.cat === cat) && e.name.toLowerCase().includes(q))
    .sort((a, b) => (counts[b.name] || 0) - (counts[a.name] || 0) || (lastDate[b.name] || '').localeCompare(lastDate[a.name] || '') || a.name.localeCompare(b.name));
  const trained = matching.filter(e => (counts[e.name] || 0) > 0);
  const untrained = matching.filter(e => !(counts[e.name] || 0));
  const showAll = !!q || _progShowZero || trained.length === 0;
  const visible = showAll ? matching : trained;
  const limit = _progShowAll ? visible.length : 80;

  const el = document.getElementById('progExList');
  if (!el) return;
  let html = visible.slice(0, limit).map(e => {
    const cnt = counts[e.name] || 0;
    const isSel = e.name === selectedChartEx;
    const lastTxt = lastDate[e.name] ? ` · Última ${formatDateSmartYear(lastDate[e.name])}` : '';
    return `
      <button class="list-item" style="width:100%;text-align:left;${isSel?'border-color:var(--green);background:var(--green-bg)':''}" onclick="selectedChartEx=${jsArg(e.name)};progressChartMetric='auto';progressShowAllHist=false;closeModal();renderAnalyticsView();">
        <div style="min-width:0;flex:1">
          <div style="font-weight:700;font-size:13px"><span class="cat-dot" style="background:${getCatColor(e.cat)};margin-right:6px"></span>${esc(e.name)}</div>
          <div style="font-size:11.5px;color:var(--muted)">${esc(e.cat)}${lastTxt}</div>
        </div>
        <span class="mini-tag" style="${cnt?'color:var(--blue)':''}">${cnt} ${cnt===1?'sesión':'sesiones'}</span>
      </button>
    `;
  }).join('');

  if (!_progShowAll && visible.length > 80) {
    html += `<button class="chip-btn blue" style="width:100%;justify-content:center;margin-top:6px;padding:8px" onclick="_progShowAll=true;renderProgressExPickerList()">Mostrar todos (${visible.length})</button>`;
  }
  if (!showAll && untrained.length > 0) {
    html += `<button class="chip-btn" style="width:100%;justify-content:center;margin-top:6px;padding:8px" onclick="_progShowZero=true;renderProgressExPickerList()">Mostrar sin registros (${untrained.length})</button>`;
  }
  el.innerHTML = html || '<div class="empty-state">Sin coincidencias</div>';
}

function getAvailableProgressMetrics(cfg) {
  const m = getExMetrics(cfg);
  const bwMode = getExBwMode(cfg);
  const isBwEx = bwMode === 'weighted' || bwMode === 'assisted';
  const du = getExDistUnit(cfg);
  const opts = [];
  if (m.w) {
    opts.push({ key: 'e1rm', label: '1RM estimado', unit: ' kg', color: '#10b981' });
    opts.push({ key: 'maxW', label: 'Peso máximo', unit: ' kg', color: '#3b82f6' });
    if (m.r) {
      opts.push({ key: 'volume', label: 'Tonelaje', unit: ' kg', color: '#a855f7' });
      opts.push({ key: 'maxR', label: 'Reps máximas', unit: ' reps', color: '#f59e0b' });
      opts.push({ key: 'totR', label: 'Reps totales', unit: ' reps', color: '#06b6d4' });
    }
    if (isBwEx) opts.push({ key: 'rel', label: 'Fuerza relativa', unit: '×', color: '#22d3ee' });
  } else if (m.r) {
    opts.push({ key: 'maxR', label: 'Reps máximas', unit: ' reps', color: '#10b981' });
    opts.push({ key: 'totR', label: 'Reps totales', unit: ' reps', color: '#3b82f6' });
  }
  if (m.d) {
    opts.push({ key: 'totD', label: `Distancia (${du})`, unit: ' ' + du, color: '#38bdf8' });
  }
  if (m.t) {
    opts.push({ key: 'maxT', label: 'Tiempo máximo', unit: 's', color: '#10b981' });
    opts.push({ key: 'totT', label: 'Tiempo total', unit: 's', color: '#3b82f6' });
  }
  if ((m.d && m.t) || m.spd) {
    opts.push({ key: 'spd', label: 'Velocidad', unit: ' km/h', color: '#f59e0b' });
  }
  if (!opts.length) opts.push({ key: 'e1rm', label: '1RM estimado', unit: ' kg', color: '#10b981' });
  return opts;
}

function onVolChartScrub(ev, cid) {
  const info = _chartRegistry[cid];
  if (!info) return;
  const svg = ev.currentTarget;
  const rect = svg.getBoundingClientRect();
  const clientX = ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX;
  if (clientX == null || !rect.width) return;
  const relX = ((clientX - rect.left) / rect.width) * info.W;
  let best = 0, bestD = Infinity;
  info.pts.forEach((p, i) => {
    const d = Math.abs(p.cx - relX);
    if (d < bestD) { bestD = d; best = i; }
  });
  const pt = info.pts[best];
  const guide = document.getElementById('vchGuide_' + cid);
  const hiDot = document.getElementById('vchHi_' + cid);
  const hdr = document.getElementById('vchHdr_' + cid);
  if (guide) { guide.setAttribute('x1', pt.cx); guide.setAttribute('x2', pt.cx); guide.style.display = 'block'; }
  if (hiDot) { hiDot.setAttribute('cx', pt.cx); hiDot.setAttribute('cy', pt.cy); hiDot.style.display = 'block'; }
  if (hdr) {
    const tgtPart = info.target > 0 ? ` · ${Math.round((pt.y / info.target) * 100)}% meta` : '';
    hdr.innerHTML = `<strong style="color:var(--text)">Semana ${formatDateDM(pt.mon)}–${formatDateDM(pt.sun)}</strong><strong style="color:${info.color}">${fmtDec(pt.y, 1)} series${tgtPart}</strong>`;
  }
}

function buildWeeklyVolumeSvg(weeks, color, targetVal = 0) {
  const cid = 'v' + (++_chartSeq);
  const W = 360, H = 158, padL = 36, padR = 14, padT = 18, padB = 24;
  const rawMax = Math.max(8, targetVal * 1.15, ...weeks.map(w => w.y));
  const maxVal = Math.ceil((rawMax * 1.08) / 2) * 2;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const barW = Math.min(24, Math.max(12, Math.floor((plotW / weeks.length) * 0.54)));
  const innerSpan = plotW - barW;
  const stepX = weeks.length > 1 ? innerSpan / (weeks.length - 1) : 0;
  const avgY = weeks.reduce((a, w) => a + w.y, 0) / (weeks.length || 1);

  const pts = weeks.map((w, i) => {
    const cx = padL + barW / 2 + i * stepX;
    const cy = padT + plotH - (w.y / maxVal) * plotH;
    const bh = Math.max(2, (w.y / maxVal) * plotH);
    return { ...w, cx: +cx.toFixed(1), cy: +cy.toFixed(1), bh: +bh.toFixed(1) };
  });
  _chartRegistry[cid] = { W, color, target: targetVal, pts };
  const poly = pts.map(p => `${p.cx},${p.cy}`).join(' ');
  const tgtY = targetVal > 0 ? +(padT + plotH - (targetVal / maxVal) * plotH).toFixed(1) : null;
  const yTicks = [
    { v: maxVal, y: padT },
    { v: maxVal / 2, y: padT + plotH / 2 },
    { v: 0, y: padT + plotH }
  ];

  return `
    <div class="chart-hdr" id="vchHdr_${cid}">
      <span>Promedio <strong>${fmtDec(avgY, 1)}</strong> series/semana</span>
      <span>${targetVal > 0 ? `Meta <strong>${fmtDec(targetVal)}</strong>` : ''}</span>
    </div>
    <svg class="chart-svg" style="height:164px;touch-action:none" viewBox="0 0 ${W} ${H}"
      onpointerdown="onVolChartScrub(event,'${cid}')" onpointermove="if(event.buttons||event.pointerType==='touch')onVolChartScrub(event,'${cid}')"
      ontouchstart="onVolChartScrub(event,'${cid}')" ontouchmove="onVolChartScrub(event,'${cid}')">
      <text x="${padL - 5}" y="10" text-anchor="end" fill="var(--chart-lbl)" font-size="8.5">series</text>
      ${yTicks.map((t, i) => `
        <line x1="${padL}" y1="${t.y.toFixed(1)}" x2="${W - padR}" y2="${t.y.toFixed(1)}" stroke="${i === 2 ? 'var(--chart-axis)' : 'var(--chart-grid)'}" ${i === 2 ? '' : 'stroke-dasharray="3"'}/>
        <text x="${padL - 5}" y="${(t.y + 3).toFixed(1)}" text-anchor="end" fill="var(--chart-lbl)" font-size="9">${fmtAxisNum(t.v, maxVal)}</text>
      `).join('')}
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="var(--chart-axis)"/>
      ${tgtY != null ? `<line x1="${padL}" y1="${tgtY}" x2="${W - padR}" y2="${tgtY}" stroke="#f59e0b" stroke-width="1.3" stroke-dasharray="4,3"/>` : ''}
      ${pts.map((p, idx) => `<rect x="${(p.cx - barW / 2).toFixed(1)}" y="${p.cy}" width="${barW}" height="${p.bh}" rx="4" fill="${color}" fill-opacity="${idx === pts.length - 1 ? '0.36' : '0.18'}" />`).join('')}
      <line id="vchGuide_${cid}" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="var(--chart-lbl)" stroke-dasharray="3" style="display:none"/>
      <polyline fill="none" stroke="${color}" stroke-width="2.2" points="${poly}" />
      ${pts.map(p => `<circle cx="${p.cx}" cy="${p.cy}" r="3" fill="${color}" />`).join('')}
      <circle id="vchHi_${cid}" cx="0" cy="0" r="5.5" fill="${color}" stroke="var(--chart-hi-stroke)" stroke-width="2" style="display:none"/>
      ${pts.map((p, idx) => (idx === 0 || idx === pts.length - 1 || idx % 2 === 1) ? `<text x="${p.cx}" y="${H - 6}" text-anchor="middle" fill="var(--chart-lbl)" font-size="9">${formatDateDM(p.mon)}</text>` : '').join('')}
    </svg>
  `;
}

function computeWeekTotalEffectiveSets(monIso) {
  let tot = 0;
  for (let i = 0; i < 7; i++) {
    const iso = addDaysISO(monIso, i);
    (state.workouts[iso] || []).forEach(b => {
      const cfg = state.exercises[b.ex];
      if (!cfg || !isEffectiveWorkBlock(b, cfg) || !isVolumeCategory(cfg.cat)) return;
      b.sets.forEach(s => { if (s.done && (s.st || 'E') !== 'W') tot++; });
    });
  }
  return tot;
}

function openAnalyticsForEx(exName, metric = 'auto') {
  selectedChartEx = exName;
  progressChartMetric = metric;
  progressShowAllHist = false;
  analyticsSub = 'progress';
  renderAnalyticsView();
}

function jumpToVolumeMuscle(muscleName) {
  const muscles = getVolumeMuscles();
  if (muscles.includes(muscleName)) {
    expandedVolMuscle = muscleName;
    volumeChartMuscle = muscleName;
  }
  analyticsWeekOffset = 0;
  analyticsSub = 'volume';
  renderAnalyticsView();
}

function renderAnalyticsVolumeTab() {
  const muscles = getVolumeMuscles();
  const today = todayISO();
  const baseMon = getMondayOfWeek(today);
  const mon = addDaysISO(baseMon, analyticsWeekOffset * 7);
  const sun = addDaysISO(mon, 6);
  const { done: volDone, pend: volPend, details: volDetails } = computeWeekFractionalVolume(mon, muscles);
  const weekTotalEff = computeWeekTotalEffectiveSets(mon);

  const end28 = analyticsWeekOffset === 0
    ? (state.dayMeta?.[today]?.sessionEndTs ? today : addDaysISO(today, -1))
    : (sun < today ? sun : today);
  const start28 = addDaysISO(end28, -27);
  const { done: sum28 } = computeRangeFractionalVolume(start28, end28, muscles);
  const avg4w = {};
  muscles.forEach(m => { avg4w[m] = (sum28[m] || 0) / 4; });

  const targets = state.settings.volumeTargets || {};
  const maxV = Math.max(
    16,
    ...muscles.map(m => Math.max(volDone[m] + volPend[m], Number(targets[m]) || 0, avg4w[m]))
  );

  if (volumeChartMuscle !== 'ALL' && !muscles.includes(volumeChartMuscle)) volumeChartMuscle = 'ALL';
  const trendWeeks = [];
  for (let w = 7; w >= 0; w--) {
    const wMon = addDaysISO(mon, -w * 7);
    const wSun = addDaysISO(wMon, 6);
    let yVal = 0;
    if (volumeChartMuscle === 'ALL') {
      yVal = computeWeekTotalEffectiveSets(wMon);
    } else {
      const { done: wDone } = computeWeekFractionalVolume(wMon, [volumeChartMuscle]);
      yVal = wDone[volumeChartMuscle] || 0;
    }
    trendWeeks.push({ mon: wMon, sun: wSun, y: yVal });
  }
  const chartColor = volumeChartMuscle === 'ALL' ? '#10b981' : getCatColor(volumeChartMuscle);
  const chartTarget = volumeChartMuscle === 'ALL' ? 0 : (Number(targets[volumeChartMuscle]) || 0);
  const trendSvg = buildWeeklyVolumeSvg(trendWeeks, chartColor, chartTarget);

  return `
    <div class="card">
      <div class="cal-head">
        <button class="date-nav-btn" onclick="analyticsWeekOffset--;renderAnalyticsView()">‹</button>
        <div style="text-align:center;flex:1;min-width:0">
          <div style="font-weight:800">Series por grupo muscular (L–D)</div>
          <div style="font-size:11.5px;color:var(--muted)">${formatDateDMY4(mon)} al ${formatDateDMY4(sun)} · ${weekTotalEff} series efectivas</div>
        </div>
        ${analyticsWeekOffset !== 0 ? `<button class="today-jump-btn" style="height:32px;padding:0 8px;margin-right:4px" onclick="analyticsWeekOffset=0;renderAnalyticsView()">Hoy</button>` : ''}
        <button class="date-nav-btn" onclick="analyticsWeekOffset++;renderAnalyticsView()">›</button>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;font-size:11.5px;color:var(--muted);margin-bottom:10px">
        <span><span class="cat-dot" style="background:var(--green)"></span> Hechas</span>
        <span><span class="cat-dot" style="background:rgba(245,158,11,.7)"></span> Pendientes</span>
        <span>│ Meta</span>
      </div>
      ${muscles.map(m => {
        const d = volDone[m], p = volPend[m], tot = d + p;
        const a4 = avg4w[m];
        const tgt = Number(targets[m]) || 0;
        const tgtPct = tgt > 0 ? Math.min(100, (tgt / maxV) * 100) : 0;
        const tgtCls = tgt > 0 ? (d >= tgt ? 'ok' : (d < tgt * 0.6 ? 'low' : '')) : '';
        const isOpen = expandedVolMuscle === m;
        const dets = volDetails[m] || [];
        const pctTgt = tgt > 0 ? Math.round((d / tgt) * 100) : null;
        return `
          <div class="vol-row">
            <button class="vol-acc-btn" onclick="expandedVolMuscle=(expandedVolMuscle===${jsArg(m)}?null:${jsArg(m)});renderAnalyticsView();">
              <div class="vol-head">
                <span><span style="color:var(--dim);margin-right:4px">${isOpen ? '▾' : '▸'}</span><span class="cat-dot" style="background:${getCatColor(m)};margin-right:6px"></span><strong>${esc(m)}</strong></span>
                <span><strong style="color:var(--green)">${fmtDec(d, 1)}</strong> ${p>0?`+ <span style="color:var(--amber)">${fmtDec(p, 1)}</span> = <strong>${fmtDec(tot, 1)}</strong>`:''}${pctTgt!=null?` <span style="font-size:11.5px;color:var(--muted)">(${pctTgt}%)</span>`:''}</span>
              </div>
              <div class="vol-track">
                <div class="vol-track-inner">
                  <div class="vol-done" style="width:${(d/maxV)*100}%"></div>
                  <div class="vol-pend" style="width:${(p/maxV)*100}%"></div>
                </div>
                ${tgt > 0 ? `<div class="vol-target-mark" style="left:${tgtPct}%" title="Meta: ${fmtDec(tgt)} series"></div>` : ''}
              </div>
            </button>
            ${isOpen ? `
              <div class="vol-meta-sub">
                <span>Promedio 4 semanas: <strong style="color:var(--text)">${fmtDec(a4, 1)}</strong>/semana</span>
                <button class="vol-target-chip ${tgtCls}" onclick="editMuscleVolumeTarget(${jsArg(m)})">${tgt > 0 ? `Meta: ${fmtDec(tgt)}` : '+ Meta'}</button>
              </div>
              <div class="vol-acc-detail">
                ${dets.length ? dets.map(it => `
                  <div class="vol-acc-item">
                    <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                      <strong style="color:var(--muted)">${it.day}</strong> · ${esc(it.ex)} <span style="color:var(--dim)">(×${fmtDec(it.mult, 1)})</span>
                    </span>
                    <span style="white-space:nowrap;font-weight:700">
                      ${it.done ? `<span style="color:var(--green)">✓${it.done}</span>` : ''}
                      ${it.pend ? `<span style="color:var(--amber);margin-left:4px">○${it.pend}</span>` : ''}
                    </span>
                  </div>
                `).join('') : '<div style="color:var(--dim)">Sin series efectivas esta semana</div>'}
              </div>
            ` : ''}
          </div>
        `;
      }).join('') || '<div class="empty-state">No hay grupos musculares activos. Configuralos en Rutinas → Categorías.</div>'}
    </div>
    <div class="card">
      <div class="card-title">
        <span class="card-title-l">${svgIcon('volume_bar', 16)} Tendencia semanal (8 semanas)</span>
        <span style="font-size:11.5px;color:var(--muted)">${volumeChartMuscle === 'ALL' ? 'Series efectivas totales' : esc(volumeChartMuscle)}</span>
      </div>
      <div class="vol-chart-chips" data-keep-hscroll="volChips">
        <button class="chip-btn ${volumeChartMuscle==='ALL'?'green':''}" onclick="volumeChartMuscle='ALL';renderAnalyticsView()">Total</button>
        ${muscles.map(m => `<button class="chip-btn ${volumeChartMuscle===m?'blue':''}" onclick="volumeChartMuscle=${jsArg(m)};renderAnalyticsView()">${esc(m)}</button>`).join('')}
      </div>
      ${trendSvg}
    </div>
  `;
}

function renderAnalyticsProgressTab() {
  if (!selectedChartEx || !state.exercises[selectedChartEx]) selectedChartEx = pickDefaultChartEx();
  const cfg = state.exercises[selectedChartEx] || { name: selectedChartEx, cat: 'Espalda', type: 'wr' };
  const m = getExMetrics(cfg);
  const bwMode = getExBwMode(cfg);
  const isBwEx = bwMode === 'weighted' || bwMode === 'assisted';
  const du = getExDistUnit(cfg);
  const metricOpts = getAvailableProgressMetrics(cfg);
  if (progressChartMetric === 'auto' || !metricOpts.some(o => o.key === progressChartMetric)) {
    progressChartMetric = metricOpts[0].key;
  }
  const activeMetric = metricOpts.find(o => o.key === progressChartMetric) || metricOpts[0];

  const allSessions = [];
  Object.keys(state.workouts).sort().forEach(dt => {
    const bwKg = getBodyweightForDate(dt);
    state.workouts[dt].forEach(b => {
      if (b.ex !== selectedChartEx) return;
      const done = b.sets.filter(s => s.done && (s.st||'E') !== 'W');
      if (!done.length) return;
      let maxE1rm = 0, maxW = 0, volume = 0, maxR = 0, totR = 0, maxT = 0, totT = 0, totD = 0, maxSpd = 0;
      done.forEach(s => {
        const load = getEffectiveLoad(s, cfg, dt);
        const reps = Number(s.r) || 0;
        const e1rm = calcEpley1RM(load, reps);
        if (e1rm > maxE1rm) maxE1rm = e1rm;
        if (load > maxW) maxW = load;
        volume += load * reps;
        if (reps > maxR) maxR = reps;
        totR += reps;
        const secL = parseTimeToSec(s.tL);
        const secR = parseTimeToSec(s.tR);
        const secSingle = parseTimeToSec(s.t);
        const setMaxSec = cfg.uni ? Math.max(secL, secR, secSingle) : secSingle;
        const setTotSec = cfg.uni ? ((secL > 0 || secR > 0) ? (secL + secR) : secSingle) : secSingle;
        if (setMaxSec > maxT) maxT = setMaxSec;
        totT += setTotSec;
        const distVal = Number(s.d) || 0;
        totD += distVal;
        let spdVal = Number(s.spd) || 0;
        if (!spdVal && distVal > 0 && setMaxSec > 0) {
          const distKm = du === 'km' ? distVal : distVal / 1000;
          const calc = distKm / (setMaxSec / 3600);
          if (isFinite(calc) && calc < 100) spdVal = calc;
        }
        if (spdVal > maxSpd) maxSpd = spdVal;
      });
      const rel = bwKg > 0 ? maxE1rm / bwKg : 0;
      allSessions.push({ dt, e1rm: maxE1rm, maxW, volume, maxR, totR, rel, maxT, totT, totD, spd: maxSpd });
    });
  });

  const ranges = CHART_RANGES;
  const rSpec = ranges.find(r => r[0] === progressRange) || ranges[5];
  const cutoffDt = rSpec[2] > 0 ? addDaysISO(todayISO(), -rSpec[2]) : '';
  const filtered = cutoffDt ? allSessions.filter(p => p.dt >= cutoffDt) : allSessions;
  const kpiSrc = filtered.length ? filtered : allSessions;
  const kpiTag = filtered.length && progressRange !== 'ALL' ? rSpec[1] : '';
  const pts = filtered.map(p => ({ dt: p.dt, y: p[activeMetric.key] ?? 0 }));
  const svg = buildMiniTrendSvg(pts, activeMetric.color, activeMetric.unit, allSessions.length >= 2 ? 'Menos de 2 registros en este período · probá ampliar a 6M, 1A o Todo' : 'Necesitás al menos 2 registros para graficar');

  const kpis = [];
  if (m.w) {
    const b1 = Math.max(0, ...kpiSrc.map(x => x.e1rm));
    const bW = Math.max(0, ...kpiSrc.map(x => x.maxW));
    kpis.push({ lbl: kpiTag ? `1RM (${kpiTag})` : '1RM', val: `${fmtDec(b1, 1)} kg`, col: 'var(--green)' });
    kpis.push({ lbl: 'Carga máxima', val: `${fmtDec(bW, 1)} kg`, col: 'var(--text)' });
    if (isBwEx) {
      const bRel = Math.max(0, ...kpiSrc.map(x => x.rel));
      kpis.push({ lbl: 'Fuerza relativa', val: `${fmtDec(bRel, 2)}×`, col: 'var(--cyan)' });
    }
  } else if (m.d) {
    const bD = Math.max(0, ...kpiSrc.map(x => x.totD));
    const sD = kpiSrc.reduce((a, x) => a + x.totD, 0);
    kpis.push({ lbl: kpiTag ? `Máximo (${kpiTag})` : 'Máximo', val: `${fmtDec(bD, du==='km'?1:0)} ${du}`, col: 'var(--blue)' });
    kpis.push({ lbl: kpiTag ? `Total (${kpiTag})` : 'Total', val: `${fmtDec(sD, du==='km'?1:0)} ${du}`, col: 'var(--green)' });
  } else if (m.t) {
    const bT = Math.max(0, ...kpiSrc.map(x => x.maxT));
    const bTotT = Math.max(0, ...kpiSrc.map(x => x.totT));
    kpis.push({ lbl: kpiTag ? `Máximo (${kpiTag})` : 'Máximo', val: fmtChartTime(bT), col: 'var(--green)' });
    kpis.push({ lbl: 'Sesión máxima', val: fmtChartTime(bTotT), col: 'var(--text)' });
  } else if (m.r) {
    const bR = Math.max(0, ...kpiSrc.map(x => x.maxR));
    const bTotR = Math.max(0, ...kpiSrc.map(x => x.totR));
    kpis.push({ lbl: kpiTag ? `Reps máximas (${kpiTag})` : 'Reps máximas', val: `${bR}`, col: 'var(--green)' });
    kpis.push({ lbl: 'Total máximo', val: `${bTotR}`, col: 'var(--text)' });
  }
  kpis.push({ lbl: kpiTag ? `Sesiones (${kpiTag})` : 'Sesiones', val: `${kpiSrc.length}`, col: 'var(--blue)' });

  return `
    <div class="card">
      <div class="card-title" style="margin-bottom:8px">
        <span>Progreso (${allSessions.length} sesiones)</span>
      </div>
      <button class="list-item" style="width:100%;text-align:left;margin-bottom:10px;border-color:rgba(59,130,246,.45)" onclick="openProgressExPickerModal()">
        <div style="min-width:0;flex:1">
          <div style="font-weight:800;font-size:13.5px"><span class="cat-dot" style="background:${getCatColor(cfg.cat)};margin-right:6px"></span>${esc(selectedChartEx)}</div>
          <div style="font-size:11.5px;color:var(--muted)">${esc(cfg.cat)}</div>
        </div>
        <span style="color:var(--ink-blue);font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:4px">${svgIcon('search', 13)} Cambiar</span>
      </button>

      ${kpis.length ? `
        <div style="display:grid;grid-template-columns:repeat(${kpis.length},1fr);gap:6px;margin-bottom:10px;text-align:center">
          ${kpis.map(k => `
            <div style="background:var(--surface2);padding:8px 4px;border-radius:10px">
              <div style="font-size:11.5px;color:var(--muted)">${esc(k.lbl)}</div>
              <div style="font-weight:800;color:${k.col}">${esc(k.val)}</div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div class="range-bar">
        ${ranges.map(([k, lbl]) => `<button class="range-btn ${progressRange===k?'active':''}" onclick="progressRange='${k}';renderAnalyticsView()">${lbl}</button>`).join('')}
      </div>

      <div class="metric-pill-bar" data-keep-hscroll="progMetrics">
        ${metricOpts.map(o => `<button class="chip-btn ${activeMetric.key===o.key?'green':''}" style="padding:5px 9px;font-size:11.5px;white-space:nowrap" onclick="progressChartMetric='${o.key}';renderAnalyticsView()">${o.label}</button>`).join('')}
      </div>

      ${svg}
    </div>

    <div class="card">
      <div class="card-title">Historial de sesiones</div>
      ${renderExerciseHistoryListHtml(selectedChartEx, progressShowAllHist, `progressShowAllHist=true;renderAnalyticsView();`)}
    </div>
  `;
}

function renderAnalyticsBodyTab() {
  const bms = (state.bodyMetrics || []).slice().sort((a, b) => a.date.localeCompare(b.date));
  const latest = bms[bms.length - 1];
  const ranges = CHART_RANGES;
  const rSpec = ranges.find(r => r[0] === bodyRange) || ranges[2];
  const cutoffDt = rSpec[2] > 0 ? addDaysISO(todayISO(), -rSpec[2]) : '';
  const bmsRange = cutoffDt ? bms.filter(x => x.date >= cutoffDt) : bms;

  const deltaOf = (arr, getter) => {
    const valid = arr.map(getter).filter(v => v != null && isFinite(v));
    if (valid.length < 2) return null;
    return valid[valid.length - 1] - valid[0];
  };
  const dWeight = deltaOf(bmsRange, x => x.weight);
  const dMme = deltaOf(bmsRange, x => x.mme);
  const dFat = deltaOf(bmsRange, x => x.fatPct);
  const fmtDelta = (d, unit) => d == null ? '' : `${d >= 0 ? '+' : ''}${fmtDec(d, 1)}${unit}`;

  const chartDefs = [
    { key: 'weight', label: 'Peso', color: '#3b82f6', unit: ' kg', pts: bmsRange.filter(x => x.weight != null).map(x => ({ dt: x.date, y: x.weight })), avail: bms.filter(x => x.weight != null).length >= 2 },
    { key: 'mme',    label: 'MME',  color: '#10b981', unit: ' kg', pts: bmsRange.filter(x => x.mme != null).map(x => ({ dt: x.date, y: x.mme })), avail: bms.filter(x => x.mme != null).length >= 2 },
    { key: 'fatPct', label: '% Grasa', color: '#f59e0b', unit: '%', pts: bmsRange.filter(x => x.fatPct != null).map(x => ({ dt: x.date, y: x.fatPct })), avail: bms.filter(x => x.fatPct != null).length >= 2 },
    { key: 'fatKg',  label: 'MGC kg',  color: '#a855f7', unit: ' kg', pts: bmsRange.filter(x => x.weight != null && x.fatPct != null).map(x => ({ dt: x.date, y: Math.round(x.weight * (x.fatPct / 100) * 100) / 100 })), avail: bms.filter(x => x.weight != null && x.fatPct != null).length >= 2 }
  ];
  const availCharts = chartDefs.filter(c => c.avail);
  if (availCharts.length && !availCharts.some(c => c.key === bodyChartMetric)) {
    bodyChartMetric = availCharts[0].key;
  }
  const activeChart = availCharts.find(c => c.key === bodyChartMetric) || availCharts[0] || null;
  const rangeEmptyMsg = 'Menos de 2 registros en este período · probá ampliar a 6M, 1A o Todo';
  const visibleBms = bodyShowAllList ? bms.slice().reverse() : bms.slice().reverse().slice(0, 25);

  return `
    <div class="desktop-grid">
      <div class="card span-2">
        <div class="card-title">
          <span class="card-title-l">${svgIcon('scale', 16)} Composición corporal (${bms.length})</span>
          <div style="display:flex;gap:5px">
            <label class="chip-btn green" style="cursor:pointer">
              ${svgIcon('upload', 14)} PDF Femmto
              <input type="file" accept=".pdf,application/pdf" style="display:none" onchange="importFemmtoPDF(this)" />
            </label>
            <button class="chip-btn blue" onclick="openAddBodyMetricModal()">+ Manual</button>
          </div>
        </div>
        <div class="field-row" style="padding-top:2px;margin-bottom:8px">
          <div class="field-lbl">Peso corporal base (kg)</div>
          <input type="text" inputmode="decimal" class="num-in" value="${esc(fmtDec(state.settings.bodyweightKg, 1))}" onchange="const v=parseDec(this.value);if(v&&v>20){state.settings.bodyweightKg=v;markSettingsUpdated();this.value=fmtDec(v,1);persistState();renderWorkoutView();showToast('Peso base guardado ✓');}" />
        </div>
        ${latest ? `
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center">
            <div style="background:var(--surface2);padding:8px;border-radius:10px">
              <div style="font-size:11.5px;color:var(--muted)">Peso (${formatDateDM(latest.date)})</div>
              <div style="font-weight:800;font-size:15px;color:var(--blue)">${fmtDec(latest.weight, 1)} kg</div>
              ${dWeight != null ? `<div style="font-size:11.5px;color:var(--muted)">${fmtDelta(dWeight, ' kg')} (${rSpec[1]})</div>` : ''}
            </div>
            <div style="background:var(--surface2);padding:8px;border-radius:10px">
              <div style="font-size:11.5px;color:var(--muted)">MME</div>
              <div style="font-weight:800;font-size:15px;color:var(--green)">${latest.mme != null ? fmtDec(latest.mme, 1) + ' kg' : '—'}</div>
              ${dMme != null ? `<div style="font-size:11.5px;color:var(--muted)">${fmtDelta(dMme, ' kg')} (${rSpec[1]})</div>` : ''}
            </div>
            <div style="background:var(--surface2);padding:8px;border-radius:10px">
              <div style="font-size:11.5px;color:var(--muted)">Grasa (%)</div>
              <div style="font-weight:800;font-size:15px;color:var(--amber)">${latest.fatPct != null ? fmtDec(latest.fatPct, 1) + '%' : '—'}</div>
              ${dFat != null ? `<div style="font-size:11.5px;color:var(--muted)">${fmtDelta(dFat, '%')} (${rSpec[1]})</div>` : ((latest.fatPct != null && latest.weight != null) ? `<div style="font-size:11.5px;color:var(--muted)">${fmtDec(latest.weight * latest.fatPct / 100, 1)} kg</div>` : '')}
            </div>
          </div>
          ${activeChart ? `
            <div class="range-bar" style="margin-top:10px;margin-bottom:8px">
              ${ranges.map(([k, lbl]) => `<button class="range-btn ${bodyRange===k?'active':''}" onclick="bodyRange='${k}';renderAnalyticsView()">${lbl}</button>`).join('')}
            </div>
            <div class="metric-pill-bar" data-keep-hscroll="bodyMetrics">
              ${availCharts.map(c => `<button class="chip-btn ${activeChart.key===c.key?'green':''}" style="padding:5px 9px;font-size:11.5px;white-space:nowrap" onclick="bodyChartMetric='${c.key}';renderAnalyticsView()">${c.label}</button>`).join('')}
            </div>
            ${buildMiniTrendSvg(activeChart.pts, activeChart.color, activeChart.unit, rangeEmptyMsg)}
          ` : ''}
        ` : '<div class="empty-state" style="padding:20px">Importá tu reporte PDF de Femmto para graficar peso, MME y % grasa y recalcular tus dominadas/fondos por fecha.</div>'}
      </div>

      ${bms.length ? `
        <div class="card span-2">
          <div class="card-title">Últimas mediciones</div>
          <div style="max-height:260px;overflow-y:auto">
            ${visibleBms.map(x => `
              <div class="list-item tap-row" style="padding:7px 9px">
                <button class="list-item-main" style="font-size:12px" onclick="openAddBodyMetricModal(${jsArg(x.date)})">
                  <strong>${formatDateDMY4(x.date)}</strong> · <span style="color:var(--blue);font-weight:700">${fmtDec(x.weight, 1)} kg</span>
                  ${x.mme != null ? ` · MME ${fmtDec(x.mme, 1)}` : ''}
                  ${x.fatPct != null ? ` · ${fmtDec(x.fatPct, 1)}%${x.weight != null ? ` (${fmtDec(x.weight * x.fatPct / 100, 1)} kg)` : ''}` : ''}
                </button>
                <button class="ex-tbtn" style="width:26px;height:26px;font-size:11.5px" onclick="deleteBodyMetric('${x.date}')" title="Borrar">✕</button>
              </div>
            `).join('')}
          </div>
          ${(!bodyShowAllList && bms.length > 25) ? `<button class="chip-btn blue" style="width:100%;justify-content:center;padding:8px;margin-top:8px" onclick="bodyShowAllList=true;renderAnalyticsView()">Ver todas (${bms.length})</button>` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

function renderAnalyticsDiagnosticsTab() {
  const diag = computeDiagnosticsData(diagMonths);
  const { gripHigh, shoulderHigh, baseline } = diag.cross;
  const cc = diag.contextCross;
  const basePullLbl = baseline.calibrated ? ` (promedio ${fmtDec(baseline.avgPullGripSets, 1)})` : '';
  const baseClimbLbl = baseline.calibrated ? ` (promedio ${baseline.avgClimbMin})` : '';
  const basePushLbl = baseline.calibrated ? ` (promedio ${fmtDec(baseline.avgPushShoulderSets, 1)})` : '';
  const baseSwimLbl = baseline.calibrated ? ` (promedio ${baseline.avgSwimMin})` : '';
  const monthOpts = [1, 2, 3, 6];

  return `
    <div class="desktop-grid">
      <div class="card span-2">
        <div class="card-title" style="margin-bottom:8px">
          <span class="card-title-l">${svgIcon('diag', 16)} Resumen (${diag.monthsBack}M)</span>
          <button class="chip-btn blue" style="padding:5px 9px;font-size:11.5px" onclick="copyDiagnosticSummary()">${svgIcon('copy', 13)} Copiar resumen</button>
        </div>
        <div class="range-bar" style="margin-bottom:10px">
          ${monthOpts.map(m => `<button class="range-btn ${diagMonths===m?'active':''}" onclick="diagMonths=${m};renderAnalyticsView()">${m}M</button>`).join('')}
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px;text-align:center">
          <div style="background:var(--surface2);padding:8px 4px;border-radius:10px">
            <div style="font-size:11.5px;color:var(--muted)">Adherencia</div>
            <div style="font-weight:800;color:var(--green)">${diag.adhPct}%</div>
            <div style="font-size:11.5px;color:var(--dim)">${diag.totalDone}/${diag.totalPlanned}</div>
          </div>
          <div style="background:var(--surface2);padding:8px 4px;border-radius:10px">
            <div style="font-size:11.5px;color:var(--muted)">Sesiones</div>
            <div style="font-weight:800;color:var(--blue)">${diag.activeSessionDays}</div>
            <div style="font-size:11.5px;color:var(--dim)">${diag.schedule.avgMin ? `~${diag.schedule.avgMin} min` : 'sin horario'}</div>
          </div>
          <div style="background:var(--surface2);padding:8px 4px;border-radius:10px">
            <div style="font-size:11.5px;color:var(--muted)">Densidad</div>
            <div style="font-weight:800;color:var(--text)">${diag.schedule.densitySetsPerHr ? fmtDec(diag.schedule.densitySetsPerHr, 1) : '—'}</div>
            <div style="font-size:11.5px;color:var(--dim)">series/hora</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center">
          ${diag.dowStats.map(d => `
            <div style="background:var(--surface2);padding:6px 2px;border-radius:8px">
              <div style="font-size:11.5px;color:var(--muted)">${d.label}</div>
              <div style="font-weight:800;font-size:12px;color:${d.sessions?'var(--green)':'var(--dim)'}">${d.sessions}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-title"><span class="card-title-l">${svgIcon('cross_context', 16)} Fatiga y Cruces de Contexto</span></div>
        <div style="font-size:12px;line-height:1.55">
          <div>• <strong>Últimos 7 días · Tirón/Agarre:</strong> ${diag.cross.pullGripSets} series<span style="color:var(--muted)">${basePullLbl}</span> + <strong>${diag.cross.climbMin} min</strong><span style="color:var(--muted)">${baseClimbLbl}</span> escalada${diag.cross.climbUntimed ? ` <span style="color:var(--muted)">(+${diag.cross.climbUntimed} sin tiempo)</span>` : ''} ${gripHigh ? '<span class="mini-tag" style="color:var(--amber);border-color:var(--amber)">Carga alta</span>' : '<span class="mini-tag" style="color:var(--green)">OK</span>'}</div>
          ${gripHigh ? `<div style="margin-top:5px"><button class="chip-btn" style="padding:4px 8px;font-size:11.5px" onclick="jumpToVolumeMuscle('Espalda')">${svgIcon('volume_bar', 12)} Ver Músculos · Espalda</button></div>` : ''}
          <div style="margin-top:6px">• <strong>Últimos 7 días · Empuje/Hombros:</strong> ${diag.cross.pushShoulderSets} series<span style="color:var(--muted)">${basePushLbl}</span> + <strong>${diag.cross.swimMin} min</strong><span style="color:var(--muted)">${baseSwimLbl}</span> natación (${diag.cross.swimM} m)${diag.cross.swimUntimed ? ` <span style="color:var(--muted)">(+${diag.cross.swimUntimed} sin tiempo)</span>` : ''} ${shoulderHigh ? '<span class="mini-tag" style="color:var(--amber);border-color:var(--amber)">Carga alta</span>' : '<span class="mini-tag" style="color:var(--green)">OK</span>'}</div>
          ${shoulderHigh ? `<div style="margin-top:5px"><button class="chip-btn" style="padding:4px 8px;font-size:11.5px" onclick="jumpToVolumeMuscle('Hombros')">${svgIcon('volume_bar', 12)} Ver Músculos · Hombros</button></div>` : ''}
          ${baseline.calibrated ? `<div style="margin-top:6px;font-size:11.5px;color:var(--muted)">Calibrado contra tu promedio de ${baseline.weeks} semanas.</div>` : ''}
          ${cc.pullAfterClimbPlan >= 3 ? `<div style="margin-top:6px;color:var(--muted)">• <strong>Tirón al día siguiente de escalar:</strong> ${cc.pullAfterClimbPct}% cumplido vs ${cc.pullNormalPct ?? '—'}% días normales.</div>` : ''}
          ${cc.swimDayPlanSets >= 4 ? `<div style="margin-top:4px;color:var(--muted)">• <strong>Series salteadas en días con natación:</strong> ${cc.swimDaySkipPct}% vs ${cc.gymOnlySkipPct ?? '—'}% días solo gym.</div>` : ''}
        </div>
      </div>

      <div class="card">
        <div class="card-title"><span class="card-title-l">${svgIcon('trend', 16)} Progresión y Estancamientos</span></div>
        ${diag.readyUp.length ? `
          <div style="font-size:11.5px;font-weight:700;color:var(--green);margin-bottom:4px">Listos para subir carga:</div>
          ${diag.readyUp.map(x => `
            <div class="diag-row-act">
              <div style="font-size:12px;color:var(--muted);min-width:0"><strong>${esc(x.ex)}</strong>: ${esc(x.lastBrief)} · ${esc(x.effTxt)}</div>
              <button class="ex-tbtn" onclick="openAnalyticsForEx(${jsArg(x.ex)})" title="Ver progreso">${svgIcon('trend', 13)}</button>
            </div>
          `).join('')}
        ` : '<div style="font-size:12px;color:var(--muted);margin-bottom:6px">Ningún ejercicio marcado con margen alto reciente.</div>'}
        ${diag.stagnant.length ? `
          <div style="font-size:11.5px;font-weight:700;color:var(--amber);margin:8px 0 4px">Sin progresión en ≥3 sesiones (últimas 4 semanas):</div>
          ${diag.stagnant.map(x => `
            <div class="diag-row-act">
              <div style="font-size:12px;color:var(--muted);min-width:0"><strong>${esc(x.ex)}</strong> (${x.count} sesiones · ${esc(x.lastBrief)})</div>
              <div style="display:flex;gap:4px">
                <button class="ex-tbtn" onclick="openAnalyticsForEx(${jsArg(x.ex)})" title="Ver progreso">${svgIcon('trend', 13)}</button>
                <button class="ex-tbtn" onclick="openExerciseFormModal(${jsArg(x.ex)})" title="Editar ejercicio">${svgIcon('edit', 13)}</button>
              </div>
            </div>
          `).join('')}
        ` : '<div style="font-size:12px;color:var(--muted);margin-top:6px">✓ Sin estancamientos recientes.</div>'}
      </div>

      <div class="card">
        <div class="card-title"><span class="card-title-l">${svgIcon('skip_rank', 16)} Ejercicios más salteados</span></div>
        ${diag.skippedRanking.length ? diag.skippedRanking.map((x, idx) => `
          <div class="list-item" style="padding:8px 10px">
            <div style="min-width:0;flex:1">
              <div style="font-weight:700;font-size:12.5px">${idx + 1}. ${esc(x.ex)}</div>
              <div style="font-size:11.5px;color:var(--muted)">
                ${x.skipped} series sin marcar · ${x.pct}% cumplido${x.topDow ? ` · más los ${x.topDow}` : ''}${x.reasonTxt ? ` · ${esc(x.reasonTxt)}` : ''}
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="mini-tag" style="color:${x.pct < 50 ? 'var(--red)' : 'var(--amber)'}">${x.done}/${x.planned}</span>
              <button class="ex-tbtn" onclick="openAnalyticsForEx(${jsArg(x.ex)})" title="Ver progreso">${svgIcon('trend', 13)}</button>
              <button class="ex-tbtn" onclick="openExerciseFormModal(${jsArg(x.ex)})" title="Editar">${svgIcon('edit', 13)}</button>
            </div>
          </div>
        `).join('') : '<div style="font-size:12px;color:var(--muted)">✓ Sin series salteadas en este período.</div>'}
        ${diag.rescheduledFrequent?.length ? `
          <div style="margin-top:10px;padding-top:9px;border-top:1px solid var(--line-hair)">
            <div style="font-size:11.5px;font-weight:800;color:var(--ink-amber);text-transform:uppercase;letter-spacing:.35px;margin-bottom:6px">Pasados de día con frecuencia (≥2)</div>
            ${diag.rescheduledFrequent.map(x => `
              <div class="list-item" style="padding:8px 10px">
                <div style="min-width:0;flex:1">
                  <div style="font-weight:700;font-size:12.5px">${esc(x.ex)}</div>
                  <div style="font-size:11.5px;color:var(--muted)">
                    Pasado ${x.count} veces${x.topDow ? ` · desde ${x.topDow}` : ''} · ${x.pct}% cumplido después
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:4px">
                  <span class="mini-tag" style="color:var(--ink-amber)">${x.doneSets}/${x.totalSets}</span>
                  <button class="ex-tbtn" onclick="openAnalyticsForEx(${jsArg(x.ex)})" title="Ver progreso">${svgIcon('trend', 13)}</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
        ${diag.imprevisto.blocks ? `
          <div style="margin-top:8px;padding:7px 9px;border-radius:8px;background:var(--surface2);font-size:11.5px;color:var(--muted);display:flex;align-items:flex-start;gap:6px">
            <span style="margin-top:1px">${svgIcon('skip_unexpected', 14)}</span>
            <span><strong>Aparte · Imprevistos:</strong> ${diag.imprevisto.blocks} ${diag.imprevisto.blocks===1?'ejercicio':'ejercicios'} (${diag.imprevisto.sets} series) en ${diag.imprevisto.days} día${diag.imprevisto.days===1?'':'s'} — excluidos del ranking.</span>
          </div>
        ` : ''}
      </div>

      <div class="card">
        <div class="card-title"><span class="card-title-l">${svgIcon('clock', 16)} Duración por rutina</span></div>
        ${diag.schedule.timedSessionsCount ? `
          ${diag.schedule.routineDurations.map(r => `
            <div style="display:flex;justify-content:space-between;font-size:12px;padding:5px 0;border-bottom:1px solid var(--line-subtle)">
              <span>${esc(r.name)} <span style="color:var(--dim)">(${r.count})</span></span>
              <strong>${r.avgMin} min</strong>
            </div>
          `).join('')}
          ${diag.schedule.slots.length > 1 ? `
            <div style="margin-top:8px;font-size:11.5px;color:var(--muted)">
              ${diag.schedule.slots.map(s => `• <strong>${s.label}:</strong> ${s.sessions} ${s.sessions===1?'sesión':'sesiones'} (${s.planned ? Math.round(s.done/s.planned*100) : 0}% cumplido)`).join('<br/>')}
            </div>
          ` : ''}
        ` : '<div style="font-size:12px;color:var(--muted)">Usá <strong>▶ Empezar</strong> y <strong>⏹ Finalizar</strong> en tus sesiones para ver promedios de duración por rutina.</div>'}
      </div>

      ${diag.asymmetries.length ? `
        <div class="card">
          <div class="card-title"><span class="card-title-l">${svgIcon('asymmetry', 16)} Asimetrías Izquierda / Derecha</span></div>
          ${diag.asymmetries.map(x => `
            <div class="diag-row-act">
              <div style="font-size:12px;color:var(--muted);min-width:0"><strong>${esc(x.ex)}</strong>: I <strong>${x.avgL}</strong> vs D <strong>${x.avgR}</strong> (−${x.pct}% ${x.weak})</div>
              <button class="ex-tbtn" onclick="openAnalyticsForEx(${jsArg(x.ex)})" title="Ver progreso">${svgIcon('trend', 13)}</button>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function setAnalyticsSub(sub) {
  analyticsSub = sub;
  renderAnalyticsView();
  scrollToTopInstant();
}

function renderAnalyticsView() {
  const el = document.getElementById('view-analytics');
  const prevScrollY = window.scrollY || 0;
  const savedHScroll = captureHScrolls(el);
  Object.keys(_chartRegistry).forEach(k => delete _chartRegistry[k]);
  if (!['volume','progress','body','diagnostics'].includes(analyticsSub)) analyticsSub = 'volume';
  const body = analyticsSub === 'volume'
    ? renderAnalyticsVolumeTab()
    : (analyticsSub === 'progress'
        ? renderAnalyticsProgressTab()
        : (analyticsSub === 'body' ? renderAnalyticsBodyTab() : renderAnalyticsDiagnosticsTab()));
  el.innerHTML = `
    <div class="seg-tabs four">
      <button class="seg-btn ${analyticsSub==='volume'?'active':''}" onclick="setAnalyticsSub('volume')">Músculos</button>
      <button class="seg-btn ${analyticsSub==='progress'?'active':''}" onclick="setAnalyticsSub('progress')">Progreso</button>
      <button class="seg-btn ${analyticsSub==='body'?'active':''}" onclick="setAnalyticsSub('body')">Corporal</button>
      <button class="seg-btn ${analyticsSub==='diagnostics'?'active':''}" onclick="setAnalyticsSub('diagnostics')">Diagnóstico</button>
    </div>
    ${body}
  `;
  restoreHScrolls(el, savedHScroll);
  if (prevScrollY > 0 && Math.abs((window.scrollY || 0) - prevScrollY) > 2) window.scrollTo(0, prevScrollY);
}
