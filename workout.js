/* FitNotes+ v2.32.0 — workout.js (Session View, Sections, Cards, Supersets, Mutations & Drag-Drop) */
/* -------------------- Rendering: Date Strip & Workout View -------------------- */
function isPhaseCollapsed(pKey, tot, dn) {
  const ov = sectionOverridesByDate[currentDate];
  if (ov && ov[pKey] !== undefined) return !!ov[pKey];
  return tot > 0 && dn === tot;
}
function togglePhaseCollapse(pKey, curIsCol) {
  if (!sectionOverridesByDate[currentDate]) sectionOverridesByDate[currentDate] = {};
  sectionOverridesByDate[currentDate][pKey] = !curIsCol;
  renderWorkoutView();
}
function resetPhaseOverrideForDate(iso, pKey = null) {
  if (!sectionOverridesByDate[iso]) return;
  if (pKey) delete sectionOverridesByDate[iso][pKey];
  else delete sectionOverridesByDate[iso];
}
function openPhaseForDate(iso, pKey) {
  if (!pKey) return;
  if (!sectionOverridesByDate[iso]) sectionOverridesByDate[iso] = {};
  sectionOverridesByDate[iso][pKey] = false;
}
function checkAutoCollapsePhase(iso, pKey) {
  const blocks = state.workouts[iso] || [];
  let tot = 0, dn = 0;
  blocks.forEach(b => {
    if (getBlockPhase(b) !== pKey) return;
    b.sets.forEach(s => { tot++; if (s.done) dn++; });
  });
  if (tot > 0 && dn === tot) {
    resetPhaseOverrideForDate(iso, pKey);
  }
}

function resetDayTransientViewState(iso) {
  _inlineCardPanel = null;
  if (!iso) return;
  resetPhaseOverrideForDate(iso);
  const blocks = state?.workouts?.[iso];
  if (Array.isArray(blocks)) {
    blocks.forEach(b => {
      if (b) {
        delete b._expanded;
        delete b._collapsed;
      }
    });
  }
}

function shiftDate(delta) {
  hideQuickStepper();
  const prevDate = currentDate;
  unlockedPastDates = {};
  resetDayTransientViewState(prevDate);
  currentDate = addDaysISO(currentDate, delta);
  resetDayTransientViewState(currentDate);
  const d = parseISO(currentDate);
  calYear = d.getFullYear(); calMonth = d.getMonth();
  scrollToTopInstant();
  renderAll();
  scrollToTopInstant();
}

function selectDate(iso) {
  hideQuickStepper();
  const prevDate = currentDate;
  const dateChanged = iso !== prevDate;
  if (dateChanged) {
    unlockedPastDates = {};
    resetDayTransientViewState(prevDate);
    resetDayTransientViewState(iso);
  }
  currentDate = iso;
  const d = parseISO(iso);
  calYear = d.getFullYear(); calMonth = d.getMonth();
  if (currentTab !== 'workout') {
    switchTab('workout');
  } else {
    if (dateChanged) scrollToTopInstant();
    renderAll();
    if (dateChanged) scrollToTopInstant();
  }
}

function renderWeekStrip() {
  document.getElementById('dateLabel').textContent = formatDateLong(currentDate);
  const tj = document.getElementById('btnTodayJump');
  if (tj) tj.style.display = (currentDate === todayISO()) ? 'none' : 'inline-flex';
  renderSessionBar();
  tickSessionClock();
}

function renderWorkoutView() {
  const container = document.getElementById('view-workout');
  const prevScrollY = window.scrollY || 0;
  const locked = isCurrentDateLocked();
  const isPast = currentDate < todayISO();
  container.classList.toggle('workout-locked', locked);
  const blocks = state.workouts[currentDate] || [];

  let html = '';

  if (!blocks.length && Object.keys(state.workouts).length === 0) {
    html += `
      <div class="card card-welcome">
        <div style="font-size:14px;font-weight:800;margin-bottom:8px;">FitNotes+ · Datos locales</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label class="chip-btn green" style="cursor:pointer;padding:9px 12px">
            Cargar mi historial (.json)
            <input type="file" accept=".json,application/json" style="display:none" onchange="restoreBackupJSON(this)" />
          </label>
          <button class="chip-btn blue" style="padding:9px 12px" onclick="openAddExerciseModal('auto')">+ Iniciar desde cero</button>
        </div>
      </div>
    `;
  }

  html += `<div id="dayTopSummarySlot">${renderDayTopSummaryHtml(currentDate)}</div>`;

  if (!blocks.length) {
    if (isPast) {
      if (locked) {
        html += `<div class="empty-state" style="padding:28px 16px">Sin actividad registrada</div>`;
      } else {
        html += `
          <div class="card" style="padding:14px">
            <div class="card-title" style="margin-bottom:8px">
              <span>Sin actividad registrada</span>
            </div>
            <div class="ds-foot-bar" style="margin-top:0">
              <button class="chip-btn blue ds-foot-btn" onclick="openSessionMenu()">Agregar / Rutinas</button>
              ${!String(state.dayMeta?.[currentDate]?.note || '').trim() ? `<button class="chip-btn ds-foot-btn" onclick="openDayNoteModal('${currentDate}')">Nota del día</button>` : ''}
            </div>
          </div>
        `;
      }
      container.innerHTML = html;
      syncTopbarTimerClass();
      if (timer.mode !== 'idle') tickTimer(false);
      return;
    }

    const activeRts = (state.routines || []).filter(r => !r.archived);
    const hasPastWorkouts = Object.keys(state.workouts).some(d => d !== currentDate && (state.workouts[d] || []).length > 0);

    html += `
      <div class="card lock-guard" style="padding:14px">
        <div class="card-title" style="margin-bottom:6px">
          <span>Elegir rutina</span>
        </div>
        ${activeRts.length ? `
          <div style="font-size:11.5px;color:var(--muted);margin-bottom:6px">Cargá una rutina en 1 toque:</div>
          <div class="quick-rt-list">
            ${activeRts.map(r => {
              const totSets = r.items.reduce((a, x) => a + (x.sets ? x.sets.length : (x.count || 3)), 0);
              const exCnt = r.items.length;
              return `
                <button class="list-item" style="width:100%;margin-bottom:0;text-align:left" onclick="openRoutineSelectModal(${jsArg(r.id)})">
                  <div style="min-width:0;flex:1">
                    <div style="font-weight:700;font-size:13px">${esc(r.name)}</div>
                    <div style="font-size:11.5px;color:var(--muted)">${exCnt} ${exCnt===1?'ejercicio':'ejercicios'} · ${totSets} ${totSets===1?'serie':'series'}</div>
                  </div>
                  <span class="chip-btn green" style="padding:5px 9px;font-size:11.5px">Cargar ›</span>
                </button>
              `;
            }).join('')}
          </div>
        ` : `<div style="font-size:12px;color:var(--muted);margin-bottom:8px">No tenés rutinas activas todavía. Podés crear una en Rutinas o empezar con ejercicios sueltos.</div>`}
        ${hasPastWorkouts ? `
          <button class="chip-btn" style="width:100%;justify-content:center;margin-top:8px" onclick="openCopyDayModal()">Copiar un día anterior</button>
        ` : ''}
        <div class="ds-foot-bar" style="margin-top:10px">
          <button class="chip-btn blue ds-foot-btn" onclick="openSessionMenu()">Agregar / Rutinas</button>
          ${!String(state.dayMeta?.[currentDate]?.note || '').trim() ? `<button class="chip-btn ds-foot-btn" onclick="openDayNoteModal('${currentDate}')">Nota del día</button>` : ''}
        </div>
      </div>
    `;
    container.innerHTML = html;
    syncTopbarTimerClass();
    if (timer.mode !== 'idle') tickTimer(false);
    if (prevScrollY > 0) window.scrollTo(0, prevScrollY);
    return;
  }

  if (state.settings.groupWarmupStretch) {
    const byPhase = { warmup: [], main: [], extras: [], cardio: [], cooldown: [], sport: [] };
    blocks.forEach((b, idx) => {
      const ph = getBlockPhase(b);
      if (byPhase[ph]) byPhase[ph].push(idx);
      else byPhase.main.push(idx);
    });
    PHASE_LIST.forEach(pKey => {
      if (!byPhase[pKey].length) return;
      html += renderPhaseSection(pKey, byPhase[pKey], blocks);
    });
  } else {
    html += '<div class="phase-cards-grid">' + renderBlocksWithUnifiedSupersets(blocks.map((_, i) => i), blocks) + '</div>';
  }

  if (!locked) {
    html += `
      <div class="day-summary bottom-summary bottom-actions-only lock-guard">
        <div class="ds-foot-bar" style="margin-top:0">
          <button class="chip-btn blue ds-foot-btn" onclick="openSessionMenu()">Editar sesión</button>
          ${!String(state.dayMeta?.[currentDate]?.note || '').trim() ? `<button class="chip-btn ds-foot-btn" onclick="openDayNoteModal('${currentDate}')">Nota del día</button>` : ''}
        </div>
      </div>
    `;
  }

  container.innerHTML = html;
  syncTopbarTimerClass();
  if (timer.mode !== 'idle') tickTimer(false);

  if (pendingScrollBlockIdx == null && prevScrollY > 0 && Math.abs((window.scrollY || 0) - prevScrollY) > 2) {
    window.scrollTo(0, prevScrollY);
  }
  if (pendingScrollBlockIdx != null) {
    const targetBIdx = pendingScrollBlockIdx;
    const scrollMode = pendingScrollMode || 'row';
    pendingScrollBlockIdx = null;
    pendingScrollMode = 'row';
    const doFocusTarget = (behavior) => {
      const cardEl = container.querySelector(`.ex-card[data-bidx="${targetBIdx}"]`);
      const rowEl = container.querySelector(`.set-row[data-bidx="${targetBIdx}"]:not(.done)`)
        || container.querySelector(`.set-row[data-bidx="${targetBIdx}"]`);
      const targetEl = scrollMode === 'card' ? (cardEl || rowEl) : (rowEl || cardEl);
      if (targetEl) {
        const topbar = document.querySelector('.topbar');
        const headerH = topbar ? Math.ceil(topbar.getBoundingClientRect().height) : 0;
        const rect = targetEl.getBoundingClientRect();
        const desiredTop = Math.max(0, window.scrollY + rect.top - headerH - 10);
        window.scrollTo({ top: desiredTop, behavior });
        targetEl.classList.add('ss-jump-target');
        setTimeout(() => targetEl.classList.remove('ss-jump-target'), 1600);
      }
    };
    if (scrollMode === 'card') {
      doFocusTarget('auto');
    } else {
      requestAnimationFrame(() => requestAnimationFrame(() => doFocusTarget('smooth')));
    }
  }
}

function openSessionMenu() {
  const blocks = state.workouts[currentDate] || [];
  const hasBlocks = blocks.length > 0;
  const isPast = currentDate < todayISO();
  let totalSets = 0;
  blocks.forEach(b => totalSets += (b.sets || []).length);
  const linkedRtId = state.dayMeta?.[currentDate]?.routineId;
  const linkedRt = linkedRtId ? state.routines.find(r => r.id === linkedRtId) : null;
  const activeRts = (state.routines || []).filter(r => !r.archived);
  const archivedRts = (state.routines || []).filter(r => !!r.archived);
  const hasUpdatableRt = !!linkedRt || activeRts.length > 0;
  const hasPastDays = Object.keys(state.workouts).some(d => d !== currentDate && (state.workouts[d] || []).length > 0);
  const hasPending = !!findLastSessionWithPending(currentDate);
  const showCopyDayInside = hasPastDays && (hasBlocks || isPast);

  const routineBtns = [];
  if (hasBlocks) {
    routineBtns.push(`
      <button class="menu-sheet-btn" onclick="closeModal();openLoadRoutineModal();">
        <span>Cargar otra rutina en este día</span>
        <span style="color:var(--muted)">›</span>
      </button>
    `);
    if (totalSets && hasUpdatableRt) {
      routineBtns.push(`
        <button class="menu-sheet-btn" onclick="closeModal();openUpdateTemplateModal();">
          <span>Actualizar rutina${linkedRt ? ` (${esc(linkedRt.name)})` : ' existente'}</span>
          <span style="color:var(--muted)">›</span>
        </button>
      `);
    }
    if (totalSets) {
      routineBtns.push(`
        <button class="menu-sheet-btn" onclick="closeModal();saveDayAsRoutine();">
          <span>Guardar sesión como nueva rutina</span>
          <span style="color:var(--muted)">›</span>
        </button>
      `);
    }
  } else if (isPast && (activeRts.length || archivedRts.length)) {
    routineBtns.push(`
      <button class="menu-sheet-btn" onclick="closeModal();openLoadRoutineModal();">
        <span>Cargar una rutina</span>
        <span style="color:var(--muted)">›</span>
      </button>
    `);
  } else if (!isPast && archivedRts.length > 0) {
    routineBtns.push(`
      <button class="menu-sheet-btn" onclick="closeModal();openLoadRoutineModal();">
        <span>Cargar rutina archivada</span>
        <span style="color:var(--muted)">›</span>
      </button>
    `);
  }

  openModal(hasBlocks ? 'Editar sesión' : 'Agregar / Rutinas', `
    <div class="sec-sub-hdr" style="margin-top:0">Ejercicios</div>
    <button class="menu-sheet-btn" onclick="closeModal();openAddExerciseModal('auto');">
      <span>+ Agregar ejercicio</span>
      <span style="color:var(--muted)">›</span>
    </button>
    ${hasPending ? `
      <button class="menu-sheet-btn" onclick="closeModal();openPendingToExtrasModal();">
        <span>Traer pendientes</span>
        <span style="color:var(--muted)">›</span>
      </button>
    ` : ''}
    ${showCopyDayInside ? `
      <button class="menu-sheet-btn" onclick="closeModal();openCopyDayModal();">
        <span>Copiar un día anterior</span>
        <span style="color:var(--muted)">›</span>
      </button>
    ` : ''}
    ${routineBtns.length ? `
      <div class="sec-sub-hdr">Rutinas</div>
      ${routineBtns.join('')}
    ` : ''}
    ${hasBlocks ? `
      <div class="menu-sheet-sep"></div>
      <button class="menu-sheet-btn danger" onclick="confirmClearDayWorkouts('${currentDate}')">
        <span>Eliminar ejercicios del día</span>
        <span>✕</span>
      </button>
    ` : ''}
  `);
}

function confirmClearDayWorkouts(iso = currentDate) {
  const blocks = state.workouts[iso] || [];
  if (!blocks.length) { closeModal(); return; }
  let totalSets = 0;
  blocks.forEach(b => totalSets += (b.sets || []).length);
  openConfirmModal({
    title: 'Eliminar ejercicios del día',
    message: `¿Eliminar todo lo registrado el ${formatDateDMY4(iso)} (${blocks.length} ${blocks.length === 1 ? 'ejercicio' : 'ejercicios'}, ${totalSets} ${totalSets === 1 ? 'serie' : 'series'}, vínculo de rutina, horarios y nota del día)?`,
    confirmLabel: 'Eliminar ejercicios del día',
    danger: true,
    onConfirm: () => clearDayWorkouts(iso)
  });
}

function clearDayWorkouts(iso = currentDate) {
  const blocks = state.workouts[iso] || [];
  if (!blocks.length && !state.dayMeta?.[iso]) return;
  saveUndoSnapshot('Día eliminado', iso);
  const affectedEx = new Set();
  blocks.forEach(b => {
    if (b?.ex) affectedEx.add(b.ex);
    if (b?.id) recordDeletion('blocks', `${iso}|${b.id}`);
  });
  if (typeof timer !== 'undefined' && timer.mode !== 'idle' && (timer.date || currentDate) === iso) {
    stopTimer();
  }
  if (typeof oledActiveSet !== 'undefined' && oledActiveSet && iso === currentDate) {
    oledActiveSet = null;
  }
  _inlineCardPanel = null;
  delete state.workouts[iso];
  if (state.dayMeta && state.dayMeta[iso]) delete state.dayMeta[iso];
  recordDeletion('workouts', iso);
  markWorkoutDateDirty(iso);
  affectedEx.forEach(ex => recalculateExercisePRs(ex));
  invalidatePrevCache();
  persistState();
  renderAll();
  showToast(`Día ${formatDateDMY4(iso)} eliminado`, { label: 'Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
}

function renderPhaseSection(pKey, indices, blocks) {
  const pm = PHASE_META[pKey];
  let tot = 0, dn = 0, hasPendingHandsFree = false;
  indices.forEach(i => {
    const blk = blocks[i];
    const cfg = state.exercises[blk.ex] || {};
    const hf = pKey === 'cooldown' ? isTimedExercise(cfg, 'cooldown') : isBlockContinuousTimed(blk, cfg);
    blk.sets.forEach(s => {
      tot++;
      if (s.done) dn++;
      else if (hf) hasPendingHandsFree = true;
    });
  });
  const isCol = isPhaseCollapsed(pKey, tot, dn);
  const allSecDone = tot > 0 && dn === tot;
  let out = `
    <div class="phase-sec" data-phase="${pKey}">
      <div class="phase-head" data-phase="${pKey}" style="--phase-color:${pm.color}">
        <button class="phase-head-btn" onclick="togglePhaseCollapse('${pKey}', ${isCol ? 'true' : 'false'})">
          <span>${isCol ? '▸' : '▾'}</span>
          <span>${pm.label}</span>
          <span class="phase-badge" style="color:${allSecDone ? 'var(--ink-green)' : 'var(--muted)'}">${indices.length ? `${dn}/${tot}${allSecDone ? ' ✓' : ''}` : '0'}</span>
        </button>
        ${hasPendingHandsFree ? `
          <div style="display:flex;gap:5px;align-items:center" class="lock-guard">
            <button class="phase-add-btn accent-green" onclick="startPhaseHandsFreeSequence('${pKey}', true, { standby: ${pKey === 'cooldown' ? 'true' : 'false'} })" title="Correr ejercicios con temporizador pendientes de esta sección">${svgIcon('play', 12, 'current')}<span>Temporizador</span></button>
          </div>
        ` : ''}
      </div>
  `;
  if (!isCol) {
    out += '<div class="phase-cards-grid">' + renderBlocksWithUnifiedSupersets(indices, blocks) + '</div>';
  }
  out += `</div>`;
  return out;
}

function renderInlinePhaseChips(curPhase, mode, targetVal) {
  return `
    <div class="phase-chips-box">
      <div class="phase-chips-lbl">Sección</div>
      <div class="phase-chips-inline">
        ${PHASE_LIST.map(p => {
          const pm = PHASE_META[p];
          const active = curPhase === p;
          const attr = mode === 'ss'
            ? `onclick="setSupersetPhase(${jsArg(targetVal)},'${p}')"`
            : `onclick="setBlockPhase(${Number(targetVal)},'${p}')"`;
          return `<button class="phase-chip-btn ${active ? 'active' : ''}" style="--ph-col:${pm.color}" ${attr}><span>${pm.label}</span></button>`;
        }).join('')}
      </div>
    </div>
  `;
}
function setBlockPhase(bIdx, phase) {
  const block = (state.workouts[currentDate] || [])[bIdx];
  if (!block) return;
  block.phase = phase;
  openPhaseForDate(currentDate, phase);
  markDayUpdated(currentDate, bIdx);
  persistState();
  closeModal();
  renderWorkoutView();
  showToast(`Movido a ${PHASE_META[phase].label} ✓`);
}

function openSetTypesHelpModal() {
  openModal('Tipos de serie (W · E · D · M · F)', `
    <div style="font-size:12.5px;color:var(--muted);line-height:1.45">
      ${SET_TYPES.map(t => `
        <div class="list-item" style="padding:8px 10px">
          <div style="display:flex;align-items:flex-start;gap:8px">
            <span class="stype-btn ${t}" style="display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;height:28px">${t}</span>
            <div>
              <div style="font-weight:700;color:var(--text);font-size:12.5px">${SET_TYPE_INFO[t].label}</div>
              <div style="font-size:11.5px;color:var(--muted)">${SET_TYPE_INFO[t].desc}</div>
            </div>
          </div>
        </div>
      `).join('')}
      <button class="chip-btn blue" style="width:100%;justify-content:center;padding:9px;margin-top:8px" onclick="closeModal()">Entendido</button>
    </div>
  `);
}

function openEffortHelpModal() {
  openModal('Escala de esfuerzo · RIR vs RPE', `
    <div style="font-size:12.5px;color:var(--muted);line-height:1.48">
      <div class="card" style="padding:10px;background:var(--surface2);margin-bottom:8px">
        <div style="font-weight:800;color:var(--text);margin-bottom:4px">RIR (repeticiones en reserva)</div>
        Cuántas repeticiones limpias más podrías haber hecho antes de fallar. Más concreto para hipertrofia y fuerza.
      </div>
      <div class="card" style="padding:10px;background:var(--surface2);margin-bottom:8px">
        <div style="font-weight:800;color:var(--text);margin-bottom:4px">RPE (esfuerzo percibido · 1–10)</div>
        Qué tan dura se sintió la serie. Útil también en esfuerzos sin repeticiones o cargas muy altas.
      </div>
      <div class="card" style="padding:10px;background:var(--surface2);margin-bottom:10px;font-size:12px">
        <div style="font-weight:800;color:var(--text);margin-bottom:4px">Equivalencia directa</div>
        • <strong>RIR 0 = RPE 10:</strong> al límite, no entraba otra.<br/>
        • <strong>RIR 1 = RPE 9:</strong> quedaba 1 rep limpia.<br/>
        • <strong>RIR 2 = RPE 8:</strong> zona ideal de trabajo efectivo.<br/>
        • <strong>RIR 3 = RPE 7:</strong> cómodo → señal para subir carga.<br/>
        • <strong>RIR 4+ = RPE 6:</strong> liviano / margen amplio.
      </div>
      <div style="font-size:11.5px;color:var(--muted);margin-bottom:10px">
        Cada serie guarda la escala con la que la registraste (columna <code>EffortScale</code> en el CSV), así podés cambiar entre RIR y RPE cuando quieras sin mezclar datos viejos.
      </div>
      <button class="chip-btn blue" style="width:100%;justify-content:center;padding:9px" onclick="closeModal()">Entendido</button>
    </div>
  `);
}

/* -------------------- Superset Helpers -------------------- */
function getSupersetColor(ss) {
  return SS_COLORS[ss] || '#06b6d4';
}
function buildSupersetSchedule(groupIdxs, blocks) {
  const wLists = groupIdxs.map(bIdx => {
    const b = blocks[bIdx];
    const out = [];
    (b?.sets || []).forEach((s, sIdx) => { if ((s.st || 'E') === 'W') out.push(sIdx); });
    return out;
  });
  const eLists = groupIdxs.map(bIdx => {
    const b = blocks[bIdx];
    const out = [];
    (b?.sets || []).forEach((s, sIdx) => { if ((s.st || 'E') !== 'W') out.push(sIdx); });
    return out;
  });
  const rounds = [];
  const maxW = Math.max(0, ...wLists.map(l => l.length));
  for (let r = 0; r < maxW; r++) {
    const items = [];
    groupIdxs.forEach((bIdx, k) => {
      const offset = maxW - wLists[k].length;
      if (r >= offset) items.push({ bIdx, sIdx: wLists[k][r - offset] });
    });
    if (items.length) rounds.push({ stage: 'W', num: r + 1, items });
  }
  const maxE = Math.max(0, ...eLists.map(l => l.length));
  for (let r = 0; r < maxE; r++) {
    const items = [];
    groupIdxs.forEach((bIdx, k) => {
      const offset = maxE - eLists[k].length;
      if (r >= offset) items.push({ bIdx, sIdx: eLists[k][r - offset] });
    });
    if (items.length) rounds.push({ stage: 'E', num: r + 1, items });
  }
  return rounds;
}
function isLastInSupersetRound(dayBlocks, bIdx, sIdx) {
  const ssMeta = getDaySupersetMeta(dayBlocks).byIdx[bIdx];
  if (!ssMeta || ssMeta.size < 2) return true;
  const sched = buildSupersetSchedule(ssMeta.idxs, dayBlocks);
  for (const rnd of sched) {
    const pos = rnd.items.findIndex(it => it.bIdx === bIdx && it.sIdx === sIdx);
    if (pos >= 0) return pos === rnd.items.length - 1;
  }
  return true;
}
function getDaySupersetMeta(blocks) {
  const groups = {};
  blocks.forEach((b, idx) => {
    if (b.ss) {
      if (!groups[b.ss]) groups[b.ss] = [];
      groups[b.ss].push(idx);
    }
  });
  const byIdx = {};
  Object.entries(groups).forEach(([ss, idxs]) => {
    idxs.forEach((bIdx, pos) => {
      byIdx[bIdx] = {
        ss,
        pos,
        size: idxs.length,
        idxs,
        color: getSupersetColor(ss),
        label: 'Superserie'
      };
    });
  });
  return { groups, byIdx };
}
function normalizeSupersets(blocks) {
  if (!blocks || !blocks.length) return;
  const counts = {};
  blocks.forEach(b => { if (b.ss) counts[b.ss] = (counts[b.ss] || 0) + 1; });
  blocks.forEach(b => {
    if (b.ss && counts[b.ss] < 2) b.ss = null;
  });
}
function nextFreeSupersetLetter(blocks) {
  const used = new Set((blocks || []).map(b => b.ss).filter(Boolean));
  for (const L of SS_LETTERS) {
    if (!used.has(L)) return L;
  }
  return 'S' + (used.size + 1);
}
function bringSupersetTogether(blocks, ss) {
  const firstIdx = blocks.findIndex(b => b.ss === ss);
  if (firstIdx < 0) return;
  const members = blocks.filter(b => b.ss === ss);
  const before = blocks.slice(0, firstIdx).filter(b => b.ss !== ss);
  const after = blocks.slice(firstIdx).filter(b => b.ss !== ss);
  const reordered = [...before, ...members, ...after];
  blocks.splice(0, blocks.length, ...reordered);
}

function isBlockCollapsed(block) {
  const allDone = block.sets.length > 0 && block.sets.every(s => s.done);
  return allDone ? !block._expanded : !!block._collapsed;
}

function toggleBlockCollapse(bIdx) {
  const block = (state.workouts[currentDate] || [])[bIdx];
  if (!block) return;
  const allDone = block.sets.length > 0 && block.sets.every(s => s.done);
  if (allDone) block._expanded = !block._expanded;
  else block._collapsed = !block._collapsed;
  renderWorkoutView();
}

function openCardActionsModal(bIdx) {
  const blocks = state.workouts[currentDate] || [];
  const block = blocks[bIdx];
  if (!block) return;
  const ssMeta = getDaySupersetMeta(blocks).byIdx[bIdx] || null;
  const inSS = !!(ssMeta && ssMeta.size >= 2);
  const ph = getBlockPhase(block);
  const pm = PHASE_META[ph];
  const cfg = state.exercises[block.ex] || { type: 'wr', cat: '' };
  const allDone = block.sets.length > 0 && block.sets.every(s => s.done);
  const isMuscle = isVolumeCategory(cfg.cat);
  const secList = (isMuscle && Array.isArray(cfg.sec) && cfg.sec.length) ? cfg.sec : [];
  const exMetaHtml = cfg.cat ? `
    <div class="modal-ex-meta">
      <div>${isMuscle ? 'Primario' : 'Categoría'}: <strong>${esc(cfg.cat)}</strong></div>
      ${secList.length ? `<div>${secList.length === 1 ? 'Secundario' : 'Secundarios'}: <strong>${esc(secList.join(', '))}</strong></div>` : ''}
    </div>
  ` : '';
  openModal(block.ex, `
    ${exMetaHtml}
    ${inSS ? `
      <button class="menu-sheet-btn" onclick="closeModal();addSetToBlock(${bIdx});">
        <span>+ 1 serie solo a este ejercicio</span>
        <span style="color:var(--ink-blue)">+</span>
      </button>
    ` : ''}
    ${isEffectiveWorkBlock(block, cfg) ? `
      <button class="menu-sheet-btn" onclick="closeModal();addWarmupSetsToBlock(${bIdx});">
        <span>+ Aproximación (1 serie W al inicio)</span>
        <span style="color:var(--ink-amber)">+</span>
      </button>
    ` : ''}
    ${!allDone ? `
      <button class="menu-sheet-btn" onclick="closeModal();toggleInlineCardPanel('skip',${bIdx});">
        <span>${block.skipReason ? 'Cambiar motivo pendiente' : 'Motivo pendiente'}</span>
        <span style="color:var(--muted)">›</span>
      </button>
    ` : ''}
    <button class="menu-sheet-btn" onclick="openSmartSwapModal(${bIdx})">
      <span>Reemplazar ejercicio</span>
      <span style="color:var(--muted)">›</span>
    </button>
    ${inSS ? `
      <button class="menu-sheet-btn" onclick="unlinkFromSuperset(${bIdx})">
        <span>Quitar de la superserie (dejar suelto)</span>
        <span style="color:var(--muted)">›</span>
      </button>
    ` : `
      <button class="menu-sheet-btn" onclick="openSupersetModal(${bIdx})">
        <span>Armar superserie</span>
        <span style="color:var(--muted)">›</span>
      </button>
      ${renderInlinePhaseChips(ph, 'block', bIdx)}
    `}
    ${(!cfg.note || isBlockCollapsed(block)) ? `
      <button class="menu-sheet-btn" onclick="openExerciseNoteModal(${jsArg(block.ex)})">
        <span>${cfg.note ? 'Editar ajuste de máquina / nota' : 'Agregar ajuste de máquina / nota'}</span>
        <span style="color:var(--muted)">›</span>
      </button>
    ` : ''}
    <button class="menu-sheet-btn" onclick="openExerciseFormModal(${jsArg(block.ex)})">
      <span>Editar ejercicio en catálogo</span>
      <span style="color:var(--muted)">›</span>
    </button>
    <button class="menu-sheet-btn danger" onclick="closeModal();removeBlock(${bIdx});">
      <span>Quitar del día</span>
      <span>✕</span>
    </button>
  `, { key: `cardAct_${bIdx}`, reopen: () => openCardActionsModal(bIdx) });
}


function openExerciseNoteModal(exName) {
  const cfg = state.exercises[exName];
  if (!cfg) return;
  openModal(`Ajuste · ${exName}`, `
    <form onsubmit="event.preventDefault();saveExerciseNote(${jsArg(exName)}, document.getElementById('exQuickNoteIn').value);">
      <input type="text" id="exQuickNoteIn" enterkeyhint="done" style="width:100%" value="${esc(cfg.note || '')}" placeholder="Ej: Banco 30°, asiento en 5, polea altura 13" />
      <div id="exQuickNoteActions" class="modal-foot">
        ${cfg.note ? `<button type="button" class="chip-btn red" onclick="saveExerciseNote(${jsArg(exName)}, '')">Eliminar</button>` : `<button type="button" class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>`}
        <button type="submit" class="chip-btn green" style="flex:2;justify-content:center;padding:10px">Guardar ajuste</button>
      </div>
    </form>
  `);
  setTimeout(() => {
    const inp = document.getElementById('exQuickNoteIn');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
      positionModalForViewport();
      setTimeout(() => {
        positionModalForViewport();
        document.getElementById('exQuickNoteActions')?.scrollIntoView({ block: 'nearest' });
      }, 220);
    }
  }, 60);
}

function saveExerciseNote(exName, text) {
  const cfg = state.exercises[exName];
  if (!cfg) return;
  const clean = String(text || '').trim();
  cfg.note = clean;
  cfg.updatedAt = Date.now();
  persistState();
  closeModal();
  renderAll();
  showToast(clean ? 'Ajuste guardado ✓' : 'Ajuste eliminado');
}

function renderBlocksWithUnifiedSupersets(indices, blocks) {
  let out = '';
  const renderedSS = new Set();
  const ssGroups = getDaySupersetMeta(blocks).groups;
  indices.forEach(idx => {
    const b = blocks[idx];
    if (b.ss && ssGroups[b.ss] && ssGroups[b.ss].length >= 2) {
      if (renderedSS.has(b.ss)) return;
      renderedSS.add(b.ss);
      const grpInView = ssGroups[b.ss].filter(i => indices.includes(i));
      if (grpInView.length >= 2) {
        out += renderSupersetCard(b.ss, grpInView, blocks);
      } else {
        out += renderExerciseCard(b, idx, blocks.length);
      }
    } else {
      out += renderExerciseCard(b, idx, blocks.length);
    }
  });
  return out;
}

function toggleSupersetCollapse(ssKey) {
  const blocks = state.workouts[currentDate] || [];
  const members = blocks.filter(b => b.ss === ssKey);
  if (!members.length) return;
  const allDone = members.every(b => b.sets.length > 0 && b.sets.every(s => s.done));
  const curCol = allDone ? members.every(b => !b._expanded) : members.every(b => !!b._collapsed);
  members.forEach(b => {
    if (allDone) b._expanded = curCol;
    else b._collapsed = !curCol;
  });
  renderWorkoutView();
}

function addRoundToSuperset(ssKey) {
  const blocks = state.workouts[currentDate] || [];
  blocks.forEach((b, bIdx) => {
    if (b.ss === ssKey) {
      const last = b.sets[b.sets.length - 1];
      const clone = last
        ? { ...last, done: false, rir: '', effScale: '', pr: '' }
        : makeDefaultSetForType(state.exercises[b.ex] || { type: 'wr' });
      b.sets.push(clone);
      b._expanded = true;
      openPhaseForDate(currentDate, getBlockPhase(b));
    }
  });
  markDayUpdated(currentDate);
  persistState();
  renderWeekStrip();
  renderWorkoutView();
  showToast(`+1 ronda agregada a la superserie ${ssKey} ✓`);
}

function openSupersetGroupMenu(ssKey) {
  const blocks = state.workouts[currentDate] || [];
  const idxs = blocks.map((b, i) => b.ss === ssKey ? i : -1).filter(i => i >= 0);
  if (!idxs.length) return;
  const col = getSupersetColor(ssKey);
  const ph = getBlockPhase(blocks[idxs[0]]);
  openModal(`Superserie ${ssKey}`, `
    <div style="margin-bottom:10px">
      <div class="sec-sub-hdr" style="margin-top:0">Integrantes y orden</div>
      ${idxs.map((bIdx, pos) => `
        <div class="list-item ss-ord-item" data-sspos="${pos}" style="border-left:3px solid ${col};padding:8px 10px;gap:8px">
          <div style="min-width:0;flex:1">
            <div style="font-weight:700;font-size:13px">${esc(ssKey)}${pos + 1} · ${esc(blocks[bIdx].ex)}</div>
            <div style="font-size:11.5px;color:var(--muted)">${blocks[bIdx].sets.length} series</div>
          </div>
          <button class="drag-handle" onpointerdown="startSupersetMemberDrag(event, ${jsArg(ssKey)}, ${pos})" title="Arrastrar para reordenar">≡</button>
        </div>
      `).join('')}
    </div>
    ${renderInlinePhaseChips(ph, 'ss', ssKey)}
    <button class="menu-sheet-btn" onclick="openSupersetAddMemberModal(${jsArg(ssKey)})">
      <span>+ Agregar ejercicio (del catálogo o del día)</span>
      <span style="color:var(--muted)">›</span>
    </button>
    <button class="menu-sheet-btn" onclick="dissolveSuperset(${jsArg(ssKey)})">
      <span>Desarmar superserie (dejar sueltos)</span>
      <span style="color:var(--muted)">›</span>
    </button>
    <button class="menu-sheet-btn danger" onclick="removeSupersetGroup(${jsArg(ssKey)})">
      <span>Quitar superserie completa</span>
      <span>✕</span>
    </button>
  `, { key: `ssGroup_${ssKey}`, reopen: () => openSupersetGroupMenu(ssKey) });
}

let _ssAddShowAll = false;
function openSupersetAddMemberModal(ssKey) {
  const blocks = state.workouts[currentDate] || [];
  const looseToday = blocks.map((b, i) => ({ b, i })).filter(x => x.b.ss !== ssKey);
  _ssAddTarget = ssKey;
  _ssAddShowAll = false;
  openModal(`Agregar a superserie ${ssKey}`, `
    ${looseToday.length ? `
      <div class="card" style="padding:10px;background:var(--surface2);margin-bottom:10px">
        <div class="sec-sub-hdr" style="margin-top:0">Ejercicios ya cargados hoy</div>
        <div style="max-height:150px;overflow-y:auto">
          ${looseToday.map(({ b, i }) => `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 2px;border-bottom:1px solid var(--line-hair)">
              <span style="font-size:12.5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(b.ex)} ${b.ss ? `<span class="mini-tag">Superserie ${esc(b.ss)}</span>` : ''}</span>
              <button class="chip-btn blue" style="padding:4px 9px;font-size:11.5px;flex-shrink:0" onclick="addIdxToSuperset(${i},${jsArg(ssKey)})">+ Agregar</button>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px">
      <div class="sec-sub-hdr" style="margin:0">O elegir directo desde tu catálogo</div>
      <button class="chip-btn blue" style="padding:4px 8px;font-size:11.5px" onclick="openExerciseFormModal(null, null, document.getElementById('ssAddCatSearch')?.value || '', { addToSupersetKey: ${jsArg(ssKey)} })">+ Crear ejercicio</button>
    </div>
    ${renderSearchInputHtml({
      id: 'ssAddCatSearch', clearId: 'ssAddCatClear', placeholder: 'Buscar ejercicio del catálogo...', wrapStyle: 'margin-bottom:8px',
      onInputExpr: "_ssAddShowAll=false;debounceFn('ssCat', renderSupersetCatalogList, 200)",
      onClearExpr: "_ssAddShowAll=false;renderSupersetCatalogList();"
    })}
    <div id="ssAddCatList" style="max-height:34dvh;overflow-y:auto"></div>
  `, { key: `ssAdd_${ssKey}`, reopen: () => openSupersetAddMemberModal(ssKey) });
  renderSupersetCatalogList();
}

function renderSupersetCatalogList() {
  const ssKey = _ssAddTarget;
  const rawQ = (document.getElementById('ssAddCatSearch')?.value || '').trim();
  const q = rawQ.toLowerCase();
  const el = document.getElementById('ssAddCatList');
  if (!el || !ssKey) return;
  const list = Object.values(state.exercises)
    .filter(e => e.name.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));
  const limit = _ssAddShowAll ? list.length : 25;
  const exactExists = rawQ && Object.keys(state.exercises).some(k => k.toLowerCase() === q);
  const createRow = (rawQ && !exactExists) ? `
    <div class="list-item accent-blue" style="padding:8px 10px">
      <div style="min-width:0;flex:1">
        <div style="font-weight:700;font-size:12.5px;color:var(--ink-blue)">Crear "${esc(rawQ)}"</div>
      </div>
      <button class="chip-btn blue" style="padding:4px 9px;font-size:11.5px" onclick="openExerciseFormModal(null, null, ${jsArg(rawQ)}, { addToSupersetKey: ${jsArg(ssKey)} })">+ Crear</button>
    </div>
  ` : '';
  const moreBtn = (!_ssAddShowAll && list.length > 25)
    ? `<button class="chip-btn blue" style="width:100%;justify-content:center;padding:8px;margin-top:6px" onclick="_ssAddShowAll=true;renderSupersetCatalogList();">Mostrar todos (${list.length})</button>`
    : '';
  el.innerHTML = createRow + (list.slice(0, limit).map(e => `
    <div class="list-item" style="padding:8px 10px">
      <div style="min-width:0;flex:1">
        <div style="font-weight:700;font-size:12.5px"><span class="cat-dot" style="background:${getCatColor(e.cat)};margin-right:6px"></span>${esc(e.name)}</div>
        <div style="font-size:11.5px;color:var(--muted)">${esc(e.cat)} · ${formatSec(resolveRestSec(e.rest, 90))}</div>
      </div>
      <button class="chip-btn blue" style="padding:4px 9px;font-size:11.5px" onclick="addCatalogExToSuperset(${jsArg(e.name)},${jsArg(ssKey)})">+ Agregar</button>
    </div>
  `).join('') || (!createRow ? '<div class="empty-state">Sin coincidencias</div>' : '')) + moreBtn;
}

function addCatalogExToSuperset(exName, ssKey) {
  const arr = ensureDay(currentDate);
  const firstMember = arr.find(b => b.ss === ssKey);
  const targetPhase = firstMember ? getBlockPhase(firstMember) : getBlockPhase({ ex: exName });
  const prev = getPreviousCompleted(exName, currentDate);
  const cfg = state.exercises[exName] || { type: 'wr', cat: 'Espalda' };
  const targetCount = firstMember ? Math.max(1, firstMember.sets.length) : 3;
  const sets = prev && prev.sets.length
    ? prev.sets.map(s => ({ ...s, done: false, rir: '', effScale: '', pr: '' }))
    : Array.from({ length: targetCount }, () => makeDefaultSetForType(cfg));
  arr.push({ id: makeBlockId(), updatedAt: Date.now(), ex: exName, phase: targetPhase, rest: resolveRestSec(cfg.rest, 90), ss: ssKey, sets });
  bringSupersetTogether(arr, ssKey);
  normalizeSupersets(arr);
  openPhaseForDate(currentDate, targetPhase);
  markDayUpdated(currentDate);
  persistState();
  closeModal();
  renderAll();
  showToast(`"${exName}" agregado a la superserie ${ssKey} ✓`);
}

function setSupersetPhase(ssKey, phase) {
  const blocks = state.workouts[currentDate] || [];
  blocks.forEach(b => { if (b.ss === ssKey) b.phase = phase; });
  openPhaseForDate(currentDate, phase);
  markDayUpdated(currentDate);
  persistState();
  closeModal();
  renderWorkoutView();
  showToast(`Superserie ${ssKey} movida a ${PHASE_META[phase].label} ✓`);
}

function removeSupersetGroup(ssKey) {
  const blocks = state.workouts[currentDate] || [];
  const members = blocks.filter(b => b.ss === ssKey);
  if (!members.length) return;
  const hasDone = members.some(b => b.sets.some(s => s.done));
  const doRemove = () => {
    saveUndoSnapshot(`Superserie ${ssKey}`);
    const removedEx = new Set();
    members.forEach(b => { recordBlockDeletion(currentDate, b); removedEx.add(b.ex); });
    state.workouts[currentDate] = (state.workouts[currentDate] || []).filter(b => b.ss !== ssKey);
    normalizeSupersets(state.workouts[currentDate]);
    if (state.workouts[currentDate].length === 0) {
      delete state.workouts[currentDate];
      recordDeletion('workouts', currentDate);
    }
    removedEx.forEach(ex => recalculateExercisePRs(ex));
    markDayUpdated(currentDate);
    invalidatePrevCache();
    persistState();
    closeModal();
    renderAll();
    if (!hasDone) {
      showToast(`Superserie ${ssKey} quitada`, { label: 'Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
    } else {
      showToast(`Superserie ${ssKey} quitada`);
    }
  };
  if (!hasDone) {
    doRemove();
  } else {
    openConfirmModal({
      title: `Quitar superserie ${ssKey}`,
      message: `¿Quitar los ${members.length} ejercicios de la superserie ${ssKey} del ${formatDateDMY4(currentDate)}? Tiene series ya marcadas como completadas.`,
      confirmLabel: 'Quitar superserie',
      danger: true,
      onConfirm: doRemove
    });
  }
}

function renderSingleSetRowHtml(block, bIdx, s, sIdx, cfg, opts = {}) {
  const m = getExMetrics(cfg);
  const effMode = state.settings.effortMode || 'RIR';
  const wu = 'kg';
  const du = getExDistUnit(cfg);
  const st = s.st || 'E';
  const showRir = shouldShowRir(block, cfg) && st !== 'W';
  let extraInputsHtml = '';
  const rowParts = [];

  const uniVal = (side) => (s[side] !== undefined && s[side] !== null) ? s[side] : (s.r ?? '');
  const uniTimeVal = (side) => {
    if (s[side] === '') return '';
    if (s[side] != null) return formatTimeForInput(s[side]);
    return formatTimeForInput(s.t || '0:00:30');
  };

  const styleInline = !!(m.style && !(m.w && m.r) && !cfg.uni);
  let swimPaceSubTxt = '';

  if (m.w && m.r) {
    if (cfg.uni) {
      rowParts.push(`
        <input class="num-in sm" type="text" inputmode="decimal" value="${esc(fmtDec(s.w ?? (st === 'W' ? '' : 0)))}" placeholder="${wu}"
          onfocus="openQuickStepper(this,'w',${bIdx},${sIdx},'w')" onblur="blurSetNumField(${bIdx},${sIdx},'w',this);scheduleHideQuickStepper()"
          oninput="liveUpdateSetField(${bIdx},${sIdx},'w',this.value)"
          onchange="commitSetField(${bIdx},${sIdx},'w',this.value)" />
        <span class="unit-lbl">${wu} ·</span>
        <span class="unit-lbl">I</span>
        <input class="num-in sm" type="number" inputmode="numeric" value="${uniVal('rL')}" placeholder="I"
          onfocus="openQuickStepper(this,'r',${bIdx},${sIdx},'rL')" onblur="blurUniRepsField(${bIdx},${sIdx},'rL',this);scheduleHideQuickStepper()"
          oninput="liveUpdateUniReps(${bIdx},${sIdx},'rL',this.value)"
          onchange="commitUniReps(${bIdx},${sIdx},'rL',this.value)" />
        <span class="unit-lbl">D</span>
        <input class="num-in sm" type="number" inputmode="numeric" value="${uniVal('rR')}" placeholder="D"
          onfocus="openQuickStepper(this,'r',${bIdx},${sIdx},'rR')" onblur="blurUniRepsField(${bIdx},${sIdx},'rR',this);scheduleHideQuickStepper()"
          oninput="liveUpdateUniReps(${bIdx},${sIdx},'rR',this.value)"
          onchange="commitUniReps(${bIdx},${sIdx},'rR',this.value)" />
      `);
    } else {
      rowParts.push(`
        <input class="num-in" type="text" inputmode="decimal" value="${esc(fmtDec(s.w ?? (st === 'W' ? '' : 0)))}" placeholder="${wu}"
          onfocus="openQuickStepper(this,'w',${bIdx},${sIdx},'w')" onblur="blurSetNumField(${bIdx},${sIdx},'w',this);scheduleHideQuickStepper()"
          oninput="liveUpdateSetField(${bIdx},${sIdx},'w',this.value)"
          onchange="commitSetField(${bIdx},${sIdx},'w',this.value)" />
        <span class="unit-lbl">${wu} ×</span>
        <input class="num-in sm" type="number" inputmode="numeric" value="${s.r ?? ''}" placeholder="reps"
          onfocus="openQuickStepper(this,'r',${bIdx},${sIdx},'r')" onblur="blurSetNumField(${bIdx},${sIdx},'r',this);scheduleHideQuickStepper()"
          oninput="liveUpdateSetField(${bIdx},${sIdx},'r',this.value)"
          onchange="commitSetField(${bIdx},${sIdx},'r',this.value)" />
        <span class="unit-lbl">reps</span>
      `);
    }
    if (s.p) rowParts.push(`<span class="mini-tag" style="color:var(--ink-amber)">+${s.p}p</span>`);
  } else {
    if (m.w) {
      rowParts.push(`
        <input class="num-in sm" type="text" inputmode="decimal" value="${esc(fmtDec(s.w ?? (st === 'W' ? '' : 0)))}" placeholder="${wu}"
          onfocus="openQuickStepper(this,'w',${bIdx},${sIdx},'w')" onblur="blurSetNumField(${bIdx},${sIdx},'w',this);scheduleHideQuickStepper()"
          oninput="liveUpdateSetField(${bIdx},${sIdx},'w',this.value)"
          onchange="commitSetField(${bIdx},${sIdx},'w',this.value)" />
        <span class="unit-lbl">${wu}</span>
      `);
    }
    if (m.r) {
      if (cfg.uni) {
        rowParts.push(`
          <span class="unit-lbl">I</span>
          <input class="num-in sm" type="number" inputmode="numeric" value="${uniVal('rL')}" placeholder="I"
            onfocus="openQuickStepper(this,'r',${bIdx},${sIdx},'rL')" onblur="blurUniRepsField(${bIdx},${sIdx},'rL',this);scheduleHideQuickStepper()"
            oninput="liveUpdateUniReps(${bIdx},${sIdx},'rL',this.value)"
            onchange="commitUniReps(${bIdx},${sIdx},'rL',this.value)" />
          <span class="unit-lbl">D</span>
          <input class="num-in sm" type="number" inputmode="numeric" value="${uniVal('rR')}" placeholder="D"
            onfocus="openQuickStepper(this,'r',${bIdx},${sIdx},'rR')" onblur="blurUniRepsField(${bIdx},${sIdx},'rR',this);scheduleHideQuickStepper()"
            oninput="liveUpdateUniReps(${bIdx},${sIdx},'rR',this.value)"
            onchange="commitUniReps(${bIdx},${sIdx},'rR',this.value)" />
          <span class="unit-lbl">reps</span>
        `);
      } else {
        rowParts.push(`
          <input class="num-in sm" type="number" inputmode="numeric" value="${s.r ?? ''}" placeholder="reps"
            onfocus="openQuickStepper(this,'r',${bIdx},${sIdx},'r')" onblur="blurSetNumField(${bIdx},${sIdx},'r',this);scheduleHideQuickStepper()"
            oninput="liveUpdateSetField(${bIdx},${sIdx},'r',this.value)"
            onchange="commitSetField(${bIdx},${sIdx},'r',this.value)" />
          <span class="unit-lbl">reps</span>
        `);
      }
      if (s.p) rowParts.push(`<span class="mini-tag" style="color:var(--ink-amber)">+${s.p}p</span>`);
    }
  }

  if (m.d) {
    rowParts.push(`
      <input class="num-in sm" type="text" inputmode="decimal" value="${esc(fmtDec(s.d))}" placeholder="${du}"
        oninput="updateCardioField(${bIdx},${sIdx},'d',this.value)"
        onchange="updateCardioField(${bIdx},${sIdx},'d',this.value)"
        onblur="blurCardioField(${bIdx},${sIdx},'d',this)" />
      <span class="unit-lbl">${du}</span>
    `);
  }

  if (m.t) {
    let timeInputHtml = '';
    if (cfg.uni) {
      timeInputHtml = `
        <span class="unit-lbl">I</span>
        <input class="num-in sm" type="text" inputmode="decimal" value="${esc(uniTimeVal('tL'))}" placeholder="0:30"
          oninput="liveUpdateUniTime(${bIdx},${sIdx},'tL',this.value)"
          onchange="updateUniTime(${bIdx},${sIdx},'tL',this.value,this)"
          onblur="blurUniTimeField(${bIdx},${sIdx},'tL',this)" />
        <span class="unit-lbl">D</span>
        <input class="num-in sm" type="text" inputmode="decimal" value="${esc(uniTimeVal('tR'))}" placeholder="0:30"
          oninput="liveUpdateUniTime(${bIdx},${sIdx},'tR',this.value)"
          onchange="updateUniTime(${bIdx},${sIdx},'tR',this.value,this)"
          onblur="blurUniTimeField(${bIdx},${sIdx},'tR',this)" />
      `;
    } else {
      const tSecVal = parseTimeToSec(s.t || '0:00:30');
      const tUnitLbl = tSecVal >= 3600 ? 'h:mm:ss' : 'm:ss';
      const tCls = styleInline ? 'num-in time-in compact' : 'num-in time-in';
      timeInputHtml = `
        <input class="${tCls}" type="text" inputmode="decimal" value="${esc(s.t===''?'':formatTimeForInput(s.t||'0:00:30'))}" placeholder="0:30"
          oninput="liveUpdateSetTime(${bIdx},${sIdx},this.value)"
          onchange="updateSetTime(${bIdx},${sIdx},this.value,this)"
          onblur="blurSetTimeField(${bIdx},${sIdx},this)" />
        ${styleInline ? '' : `<span class="unit-lbl" data-tunit="${bIdx}_${sIdx}">${tUnitLbl}</span>`}
      `;
    }
    if (m.w && m.r) extraInputsHtml += `<div class="cardio-sub-inputs">${timeInputHtml}</div>`;
    else rowParts.push(timeInputHtml);
  }

  if (styleInline) {
    rowParts.push(`
      <select class="style-in" onchange="updateSetField(${bIdx},${sIdx},'style',this.value)">
        ${['','Crol / libre','Espalda','Pecho','Mariposa','Mixto'].map(opt => `<option value="${opt}" ${(s.style||'')===opt?'selected':''}>${opt||'Estilo'}</option>`).join('')}
      </select>
    `);
    if (m.d && m.t) {
      const secVal = parseTimeToSec(s.t);
      const distM = du === 'km' ? (Number(s.d)||0)*1000 : (Number(s.d)||0);
      if (distM > 0 && secVal > 0) swimPaceSubTxt = `Ritmo ${formatSec(secVal / (distM / 100))}/100m`;
    }
  }

  if (m.inc || m.spd) {
    const su = getExSpeedUnit(cfg);
    let spdCalcHint = '';
    const secVal = parseTimeToSec(s.t);
    if (m.spd && su === 'km/h' && (s.spd == null || s.spd === '') && s.d > 0 && secVal > 0) {
      const distKm = du === 'km' ? Number(s.d) : Number(s.d) / 1000;
      const calcSpd = distKm / (secVal / 3600);
      if (isFinite(calcSpd) && calcSpd > 0 && calcSpd < 100) spdCalcHint = `~${fmtDec(calcSpd, 1)}`;
    }
    if (m.inc) {
      extraInputsHtml += `
        <div class="cardio-sub-inputs cardio-sub-row">
          <span class="unit-lbl">Pendiente</span>
          <input class="num-in xs" type="text" inputmode="decimal" value="${esc(fmtDec(s.inc))}" placeholder="0" oninput="updateCardioField(${bIdx},${sIdx},'inc',this.value)" onchange="updateCardioField(${bIdx},${sIdx},'inc',this.value)" onblur="blurCardioField(${bIdx},${sIdx},'inc',this)" />
          <span class="unit-lbl">%</span>
        </div>
      `;
    }
    if (m.spd) {
      extraInputsHtml += `
        <div class="cardio-sub-inputs cardio-sub-row">
          <span class="unit-lbl">Velocidad</span>
          <input class="num-in xs" type="text" inputmode="decimal" value="${esc(fmtDec(s.spd))}" placeholder="${spdCalcHint || (su === 'km/h' ? '0,0' : '0')}" oninput="updateCardioField(${bIdx},${sIdx},'spd',this.value)" onchange="updateCardioField(${bIdx},${sIdx},'spd',this.value)" onblur="blurCardioField(${bIdx},${sIdx},'spd',this)" />
          <span class="unit-lbl">${esc(su)}</span>
        </div>
      `;
    }
  }

  if (m.grade || (m.style && !styleInline)) {
    let paceTxt = '';
    if (m.style && !styleInline && m.d && m.t) {
      const secVal = parseTimeToSec(s.t);
      const distM = du === 'km' ? (Number(s.d)||0)*1000 : (Number(s.d)||0);
      if (distM > 0 && secVal > 0) paceTxt = `Ritmo ${formatSec(secVal / (distM / 100))}/100m`;
    }
    extraInputsHtml += `
      <div class="cardio-sub-inputs">
        ${m.grade ? `<span class="unit-lbl">Grado</span><input class="num-in xs" type="text" value="${esc(s.grade || '')}" placeholder="V4" oninput="liveUpdateSetField(${bIdx},${sIdx},'grade',this.value)" onchange="commitSetField(${bIdx},${sIdx},'grade',this.value)" />` : ''}
        ${(m.style && !styleInline) ? `<select style="height:28px;padding:0 4px;font-size:11.5px" onchange="updateSetField(${bIdx},${sIdx},'style',this.value)">${['','Crol / libre','Espalda','Pecho','Mariposa','Mixto'].map(opt => `<option value="${opt}" ${(s.style||'')===opt?'selected':''}>${opt||'Estilo'}</option>`).join('')}</select>` : ''}
        ${paceTxt ? `<span class="bw-tot">${paceTxt}</span>` : ''}
      </div>
    `;
  }

  const rowScale = (s.rir !== '' && s.rir != null) ? (getSetEffortScale(s) || effMode) : effMode;
  const rirOptions = rowScale === 'RIR' ? ['', '0', '1', '2', '3', '4+'] : ['', '6', '7', '8', '9', '10'];

  const isSSRow = !!opts.showExLabel;
  const hasSubContent = !!(swimPaceSubTxt || s.com || (s.done && s.pr));
  const hasRirVal = s.rir !== '' && s.rir != null;

  return `
    <div class="set-row ${isSSRow ? 'ss-set-row' : ''} ${showRir ? '' : 'no-rir'} ${s.done ? 'done' : ''} ${st === 'W' ? 'warmup' : ''}" data-bidx="${bIdx}" data-sidx="${sIdx}">
      ${isSSRow ? `
        <div class="ss-ex-top">
          <div class="ss-ex-mini"><span class="cat-dot" style="background:${getCatColor(cfg.cat)}"></span><span>${esc(block.ex)}</span></div>
          <button class="set-detail-btn ss-top-detail" onclick="openSetDetailModal(${bIdx},${sIdx})" title="Detalles / eliminar serie">•••</button>
        </div>
      ` : ''}
      <button class="stype-btn ${st}" onclick="cycleSetType(${bIdx},${sIdx})" title="${SET_TYPE_INFO[st].label}">${st === 'E' ? getEffectiveSetDisplayNum(block.sets, sIdx) : st}</button>
      <div class="set-main">
        <div class="set-inputs">${rowParts.join('')}</div>
        ${extraInputsHtml}
      </div>
      ${showRir ? `
        <select class="rir-select ${hasRirVal ? 'has-val' : ''}" onchange="updateSetField(${bIdx},${sIdx},'rir',this.value,this)" title="${rowScale}">
          ${rirOptions.map(v => `<option value="${v}" ${String(s.rir ?? '')===v?'selected':''}>${v==='' ? rowScale : v}</option>`).join('')}
        </select>
      ` : ''}
      <button class="check-btn ${s.done ? 'done' : ''}" onclick="toggleSetDone(${bIdx},${sIdx})" title="Marcar completada">${s.done ? '✓' : '○'}</button>
      <div class="set-sub ${isSSRow ? 'ss-sub' : ''} ${(isSSRow && !hasSubContent) ? 'ss-sub-empty' : ''}">
        <div class="set-sub-tags">
          ${swimPaceSubTxt ? `<span class="bw-tot">${swimPaceSubTxt}</span>` : ''}
          ${s.com ? `<span class="comment-chip" onclick="openSetDetailModal(${bIdx},${sIdx})">${svgIcon('comment', 12)} <span>${esc(s.com)}</span></span>` : ''}
          ${s.done && s.pr ? `<span class="pr-badge">${svgIcon('trophy', 11)} PR ${esc(s.pr)}</span>` : ''}
        </div>
        ${isSSRow ? '' : `<button class="set-detail-btn" onclick="openSetDetailModal(${bIdx},${sIdx})" title="Detalles / eliminar serie">•••</button>`}
      </div>
    </div>
  `;
}

function renderExHistoryFooterHtml(exName, cfg, blockPhase = 'main') {
  const minimal = blockPhase === 'cooldown' || (blockPhase === 'warmup' && !isVolumeCategory(cfg?.cat));
  if (minimal) {
    return `
      <button class="ex-hist-foot ex-hist-btn" onclick="openExerciseHistoryModal(${jsArg(exName)})" title="Ver historial y progreso">
        <span class="ex-hist-min">Historial</span>
        <span class="ex-hist-chev">›</span>
      </button>
    `;
  }
  const prevBest = getPreviousBestEffective(exName, currentDate);
  const allMax = getAllTimeMaxEffective(exName);
  const bodyHtml = (!prevBest && !allMax)
    ? `<span style="color:var(--dim)">Sin historial previo</span>`
    : `${prevBest ? `<div class="ex-hist-row"><span class="ex-hist-lbl">Última (${formatDateSmartYear(prevBest.date)}):</span><span class="ex-hist-val">${esc(formatSetBrief(prevBest.set, cfg, { date: prevBest.date }))}</span></div>` : ''}
       ${allMax ? `<div class="ex-hist-row"><span class="ex-hist-lbl">Máxima (${formatDateSmartYear(allMax.date)}):</span><span class="ex-hist-val">${esc(formatSetBrief(allMax.set, cfg, { date: allMax.date }))}</span></div>` : ''}`;
  return `
    <button class="ex-hist-foot ex-hist-btn" onclick="openExerciseHistoryModal(${jsArg(exName)})" title="Ver historial y progreso">
      <div class="ex-hist-btn-body">${bodyHtml}</div>
      <span class="ex-hist-chev">›</span>
    </button>
  `;
}


function toggleInlineCardPanel(kind, bIdx) {
  if (_inlineCardPanel && _inlineCardPanel.kind === kind && _inlineCardPanel.bIdx === bIdx) {
    _inlineCardPanel = null;
  } else {
    _inlineCardPanel = { kind, bIdx };
  }
  renderWorkoutView();
}

function renderInlineCardPanelHtml(bIdx, onlyKind = null) {
  if (!_inlineCardPanel || _inlineCardPanel.bIdx !== bIdx) return '';
  if (onlyKind && _inlineCardPanel.kind !== onlyKind) return '';
  const block = (state.workouts[currentDate] || [])[bIdx];
  if (!block) return '';
  if (_inlineCardPanel.kind === 'rest') {
    const curRest = getBlockRestSec(block);
    const presets = REST_PRESET_SECS;
    return `
      <div class="inline-pop-strip inline-pop-foot lock-guard" onclick="event.stopPropagation()">
        <div class="inline-pop-head">
          <span>Descanso de hoy</span>
          <div style="display:flex;align-items:center;gap:6px">
            <div class="unit-in-wrap compact">
              <input type="number" min="0" value="${curRest}" onchange="setDayBlockRest(${bIdx}, this.value)" />
              <span class="unit-in-sfx">s</span>
            </div>
            ${curRest > 0 ? `<button class="chip-btn green" style="padding:4px 9px;font-size:11.5px" onclick="toggleInlineCardPanel('rest',${bIdx});startRestTimer(${curRest},${jsArg(block.ex)},${bIdx},false)">${svgIcon('play', 11, 'current')} Iniciar</button>` : ''}
            <button class="ex-tbtn" style="width:24px;height:24px;font-size:11.5px" onclick="toggleInlineCardPanel('rest',${bIdx})">✕</button>
          </div>
        </div>
        <div class="inline-pop-chips">
          ${presets.map(s => `<button class="chip-btn ${curRest===s?'green':''}" onclick="setDayBlockRest(${bIdx},${s})">${s===0?'0 s':formatSec(s)}</button>`).join('')}
        </div>
      </div>
    `;
  }
  if (_inlineCardPanel.kind === 'skip') {
    const cur = block.skipReason || '';
    return `
      <div class="inline-pop-strip lock-guard" onclick="event.stopPropagation()">
        <div class="inline-pop-head">
          <span>Motivo pendiente</span>
          <button class="ex-tbtn" style="width:24px;height:24px;font-size:11.5px" onclick="toggleInlineCardPanel('skip',${bIdx})">✕</button>
        </div>
        <div class="inline-pop-chips">
          ${SKIP_REASONS.map(r => `<button class="chip-btn" style="${cur===r.key?`border-color:${r.bd};background:${r.bg};color:${r.color}`:''}" onclick="setBlockSkipReason(${bIdx},'${r.key}')">${esc(r.label)}</button>`).join('')}
          ${cur ? `<button class="chip-btn red" onclick="setBlockSkipReason(${bIdx},'')">✕ Quitar</button>` : ''}
        </div>
      </div>
    `;
  }
  return '';
}

function renderSupersetCard(ssKey, groupIdxs, dayBlocks) {
  const col = getSupersetColor(ssKey);
  const members = groupIdxs.map(i => ({ bIdx: i, block: dayBlocks[i], cfg: state.exercises[dayBlocks[i].ex] || { name: dayBlocks[i].ex, cat: 'Espalda', type: 'wr' } }));
  let tot = 0, dn = 0;
  members.forEach(m => {
    m.block.sets.forEach(s => { tot++; if (s.done) dn++; });
  });
  const allDone = tot > 0 && dn === tot;
  const isCollapsed = allDone ? members.every(m => !m.block._expanded) : members.every(m => !!m.block._collapsed);
  const firstIdx = groupIdxs[0];
  const lastIdx = groupIdxs[groupIdxs.length - 1];
  const blockPhase = getBlockPhase(dayBlocks[firstIdx]);
  const titleNames = members.map(m => m.block.ex).join(' + ');

  if (isCollapsed) {
    return `
      <div data-bidx="${firstIdx}" data-phase="${blockPhase}" class="ex-card ss-card ${allDone ? 'all-done' : ''} collapsed" style="--ss-color:${col}">
        <div class="ex-collapsed-wrap">
          <button class="ex-collapsed-bar" onclick="toggleSupersetCollapse(${jsArg(ssKey)})" title="Tocá para desplegar">
            <div class="ex-collapsed-left">
              ${allDone ? '<span style="color:var(--ink-green);font-weight:900">✓</span>' : '<span class="ex-chev">▸</span>'}
              <span class="mini-tag ss-tag" style="--ss-color:${col}">Superserie ${esc(ssKey)}</span>
              <span class="ex-collapsed-title">${esc(titleNames)}</span>
            </div>
            <span class="ex-collapsed-meta">${allDone ? '✓ ' : ''}${dn}/${tot}</span>
          </button>
          <div class="ex-tools lock-guard">
            <button class="ex-tbtn ss-active" style="--ss-color:${col}" onclick="openSupersetGroupMenu(${jsArg(ssKey)})" title="Opciones de superserie">${svgIcon('link', 14, col)}</button>
            <button class="drag-handle" onpointerdown="startCardDrag(event, ${firstIdx})" title="Arrastrar para reordenar">≡</button>
          </div>
        </div>
      </div>
    `;
  }

  const sched = buildSupersetSchedule(groupIdxs, dayBlocks);
  const restSec = getBlockRestSec(dayBlocks[lastIdx]);

  let roundsHtml = '';
  sched.forEach(rnd => {
    const lbl = rnd.stage === 'W' ? `Aproximación ${rnd.num}` : `Ronda ${rnd.num}`;
    roundsHtml += `<div class="ss-round-hdr">${lbl}</div>`;
    rnd.items.forEach(it => {
      const mObj = members.find(x => x.bIdx === it.bIdx);
      roundsHtml += renderSingleSetRowHtml(mObj.block, it.bIdx, mObj.block.sets[it.sIdx], it.sIdx, mObj.cfg, { showExLabel: true });
    });
  });

  const membersHeaderHtml = members.map(m => {
    const mDone = m.block.sets.filter(s => s.done).length;
    const mAllDone = m.block.sets.length > 0 && mDone === m.block.sets.length;
    const mSkip = (!mAllDone && m.block.skipReason) ? getSkipReasonMeta(m.block.skipReason) : null;
    const mSkipPanel = (_inlineCardPanel && _inlineCardPanel.kind === 'skip' && _inlineCardPanel.bIdx === m.bIdx) ? renderInlineCardPanelHtml(m.bIdx) : '';
    return `
      <div class="ss-member-item">
        <div class="ss-member-row">
          <span class="cat-dot" style="background:${getCatColor(m.cfg.cat)}"></span>
          <span class="ss-member-name">${esc(m.block.ex)}</span>
          <span class="ss-member-cnt">${mDone}/${m.block.sets.length}</span>
          <button class="ss-member-menu-btn lock-guard" onclick="openCardActionsModal(${m.bIdx})" title="Opciones de ${esc(m.block.ex)}">⋮</button>
        </div>
        ${m.cfg.note ? `<button class="ex-note-bar ex-note-btn ss-member-note lock-guard" onclick="openExerciseNoteModal(${jsArg(m.block.ex)})" title="Tocá para editar ajuste"><span>${esc(m.cfg.note)}</span></button>` : ''}
        ${mSkip ? `<div class="ss-member-skip-row">${renderSkipTagHtml(mSkip, { compact: true, size: 12, onclick: `toggleInlineCardPanel('skip',${m.bIdx})` })}</div>` : ''}
        ${mSkipPanel}
      </div>
    `;
  }).join('');

  const ssMinimalHist = blockPhase === 'cooldown' || (blockPhase === 'warmup' && !members.some(m => isVolumeCategory(m.cfg.cat)));
  const ssHistGroupsHtml = members.map(m => {
    if (ssMinimalHist) {
      return `
        <button class="ss-hist-group ss-hist-btn ss-hist-btn-min" onclick="openExerciseHistoryModal(${jsArg(m.block.ex)})" title="Ver historial de ${esc(m.block.ex)}">
          <div class="ss-hist-ex" style="margin-bottom:0;flex:1;min-width:0"><span class="cat-dot" style="background:${getCatColor(m.cfg.cat)}"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.block.ex)}</span><span class="ss-hist-min-lbl">Historial</span></div>
          <span class="ex-hist-chev">›</span>
        </button>
      `;
    }
    const pb = getPreviousBestEffective(m.block.ex, currentDate);
    const am = getAllTimeMaxEffective(m.block.ex);
    return `
      <button class="ss-hist-group ss-hist-btn" onclick="openExerciseHistoryModal(${jsArg(m.block.ex)})" title="Ver historial y progreso de ${esc(m.block.ex)}">
        <div class="ss-hist-btn-body">
          <div class="ss-hist-ex"><span class="cat-dot" style="background:${getCatColor(m.cfg.cat)}"></span><span>${esc(m.block.ex)}</span></div>
          ${(!pb && !am)
            ? '<div style="color:var(--dim);padding-left:14px">Sin historial previo</div>'
            : `${pb ? `<div class="ex-hist-row" style="padding-left:14px"><span class="ex-hist-lbl">Última (${formatDateSmartYear(pb.date)}):</span><span class="ex-hist-val">${esc(formatSetBrief(pb.set, m.cfg, { date: pb.date }))}</span></div>` : ''}
               ${am ? `<div class="ex-hist-row" style="padding-left:14px"><span class="ex-hist-lbl">Máxima (${formatDateSmartYear(am.date)}):</span><span class="ex-hist-val">${esc(formatSetBrief(am.set, m.cfg, { date: am.date }))}</span></div>` : ''}`
          }
        </div>
        <span class="ex-hist-chev">›</span>
      </button>
    `;
  }).join('');

  return `
    <div data-bidx="${firstIdx}" data-phase="${blockPhase}" class="ex-card ss-card ${allDone ? 'all-done' : ''}" style="--ss-color:${col}">
      <div class="ex-head">
        <div class="ex-head-top">
          <div class="ex-title-wrap">
            <button class="ex-head-toggle" onclick="toggleSupersetCollapse(${jsArg(ssKey)})" title="Tocá para colapsar">
              <div class="ex-title">
                <span class="mini-tag ss-tag" style="--ss-color:${col}">Superserie ${esc(ssKey)}</span>
                <span class="ex-chev">▾</span>
                <span class="mini-tag">${dn}/${tot} ✓</span>
              </div>
            </button>
          </div>
          <div class="ex-tools lock-guard">
            <button class="ex-tbtn ss-active" style="--ss-color:${col}" onclick="openSupersetGroupMenu(${jsArg(ssKey)})" title="Opciones de la superserie">${svgIcon('link', 14, col)}</button>
            <button class="drag-handle" onpointerdown="startCardDrag(event, ${firstIdx})" title="Arrastrar para reordenar">≡</button>
          </div>
        </div>
        <div class="ss-members-list">${membersHeaderHtml}</div>
      </div>
      <div class="sets-wrap lock-guard">${roundsHtml}</div>
      <div class="ex-foot">
        <div style="display:flex;gap:5px;align-items:center" class="lock-guard">
          <button class="add-set-btn" onclick="addRoundToSuperset(${jsArg(ssKey)})">+ Ronda</button>
        </div>
        <div class="ex-foot-right">
          ${(blockPhase !== 'sport' && blockPhase !== 'cooldown') ? `<button class="sm-link rest-foot-btn lock-guard" onclick="toggleInlineCardPanel('rest',${lastIdx})" title="Descanso al final de cada ronda">${svgIcon('stopwatch', 13)} ${restSec === 0 ? '0 s' : formatSec(restSec)}</button>` : ''}
        </div>
      </div>
      ${renderInlineCardPanelHtml(lastIdx, 'rest')}
      <div class="ex-hist-foot">${ssHistGroupsHtml}</div>
    </div>
  `;
}

function renderExerciseCard(block, bIdx, totalBlocks) {
  const dayBlocks = state.workouts[currentDate] || [];
  const ssMeta = getDaySupersetMeta(dayBlocks).byIdx[bIdx] || null;
  const cfg = state.exercises[block.ex] || { name: block.ex, cat: 'Espalda', type: 'wr', bw: false, uni: false, sec: [], rest: 90 };
  const m = getExMetrics(cfg);
  const color = getCatColor(cfg.cat);
  const prev = getPreviousCompleted(block.ex, currentDate);
  const allDone = block.sets.length > 0 && block.sets.every(s => s.done);
  const isCollapsed = isBlockCollapsed(block);
  const bwKg = getBodyweightForDate(currentDate);
  const bwMode = getExBwMode(cfg);
  const blockPhase = getBlockPhase(block);
  const blockRest = getBlockRestSec(block);
  const hideRestInSS = !!(ssMeta && ssMeta.size >= 2 && ssMeta.pos < ssMeta.size - 1);
  const readyUp = isReadyToProgress(block, cfg, prev);
  const skipMeta = block.skipReason ? getSkipReasonMeta(block.skipReason) : null;
  const isSport = blockPhase === 'sport';
  const hasPrInBlock = block.sets.some(s => s.done && s.pr);


  if (isCollapsed) {
    const doneCnt = block.sets.filter(s => s.done).length;
    const spTimeTxt = isSport && block.startTs && block.endTs ? ` · ${formatClockHHMM(block.startTs)}–${formatClockHHMM(block.endTs)}` : '';
    return `
      <div data-bidx="${bIdx}" data-phase="${blockPhase}" class="ex-card ${allDone ? 'all-done' : ''} collapsed ${ssMeta ? 'in-ss' : ''}" style="${ssMeta ? `--ss-color:${ssMeta.color}` : ''}">
        <div class="ex-collapsed-wrap">
          <button class="ex-collapsed-bar" onclick="toggleBlockCollapse(${bIdx})" title="Tocá para desplegar">
            <div class="ex-collapsed-left">
              ${allDone ? '<span style="color:var(--ink-green);font-weight:900">✓</span>' : '<span class="ex-chev">▸</span>'}
              <span class="cat-dot" style="background:${color}"></span>
              <span class="ex-collapsed-title">${esc(block.ex)}</span>
              ${hasPrInBlock ? `<span class="pr-badge">${svgIcon('trophy', 11)} PR</span>` : ''}
            </div>
            <span class="ex-collapsed-meta">${allDone ? '✓ ' : ''}${doneCnt}/${block.sets.length}${spTimeTxt}</span>
          </button>
          <div class="ex-tools lock-guard">
            <button class="ex-tbtn" onclick="openCardActionsModal(${bIdx})" title="Más opciones">⋮</button>
            <button class="drag-handle" onpointerdown="startCardDrag(event, ${bIdx})" title="Arrastrar para reordenar">≡</button>
          </div>
        </div>
      </div>
    `;
  }

  let sportTurnHtml = '';
  if (isActivityTotalTimeBlock(cfg, block)) {
    const curTotStr = getBlockActivityTotalTimeStr(block, cfg);
    sportTurnHtml = `
      <div class="sport-turn-bar activity-total-bar lock-guard">
        <span style="color:var(--muted);font-weight:700">Tiempo total</span>
        <div style="display:flex;align-items:center;gap:5px">
          <input class="num-in time-in compact" style="height:30px;width:68px" type="text" inputmode="decimal" value="${esc(curTotStr)}" placeholder="0:55"
            oninput="liveUpdateBlockTotalTime(${bIdx}, this.value)"
            onchange="commitBlockTotalTime(${bIdx}, this.value, this)"
            onblur="commitBlockTotalTime(${bIdx}, this.value, this)" />
          <span class="unit-lbl">H:mm</span>
        </div>
      </div>
    `;
  } else if (isSport) {
    if (!block.startTs) {
      sportTurnHtml = `
        <div class="sport-turn-bar lock-guard">
          <span style="color:var(--muted)">Turno independiente</span>
          <button class="sb-btn start" onclick="startSportTurn(${bIdx})">${svgIcon('play', 12, 'current')}<span>Iniciar</span></button>
        </div>
      `;
    } else if (!block.endTs) {
      const cTxt = formatElapsedClock((Date.now() - block.startTs) / 1000);
      sportTurnHtml = `
        <div class="sport-turn-bar running lock-guard">
          <button style="display:flex;align-items:center;gap:6px;text-align:left" onclick="openEditSportTimesModal(${bIdx})">
            <span style="display:inline-flex;align-items:center;gap:4px;color:var(--ink-green);font-weight:800;font-variant-numeric:tabular-nums">${svgIcon('clock', 13, 'var(--ink-green)')}<strong id="sportClock_${bIdx}">${cTxt}</strong></span>
            <span style="color:var(--muted);font-size:11.5px">Inicio ${formatClockHHMM(block.startTs)}</span>
          </button>
          <button class="sb-btn finish" onclick="finishSportTurn(${bIdx})">${svgIcon('stop', 12, 'current')}<span>Finalizar</span></button>
        </div>
      `;
    } else {
      const durMin = Math.max(1, Math.round((block.endTs - block.startTs) / 60000));
      sportTurnHtml = `
        <div class="sport-turn-bar">
          <span>✓ <strong>${formatClockHHMM(block.startTs)} – ${formatClockHHMM(block.endTs)}</strong> (${durMin} min)</span>
          <button class="sb-btn lock-guard" onclick="openEditSportTimesModal(${bIdx})" title="Editar horario">${svgIcon('edit', 13)}</button>
        </div>
      `;
    }
  }

  const setsHtml = block.sets.map((s, sIdx) => renderSingleSetRowHtml(block, bIdx, s, sIdx, cfg, { showExLabel: false })).join('');

  const isTimedCard = isTimedExercise(cfg, blockPhase);
  const openOledOnTimer = isTimedCard;
  const badgeItems = [];
  if (ssMeta) badgeItems.push(`<button class="mini-tag ss-tag lock-guard" style="--ss-color:${ssMeta.color}" onclick="openSupersetModal(${bIdx})">${ssMeta.label} ${esc(ssMeta.ss)} · ${ssMeta.pos + 1}/${ssMeta.size}</button>`);
  if (bwMode === 'weighted') badgeItems.push(`<span class="mini-tag bw">Lastre · ${fmtDec(bwKg)}kg</span>`);
  if (bwMode === 'assisted') badgeItems.push(`<span class="mini-tag bw">Asistido · ${fmtDec(bwKg)}kg</span>`);
  getExerciseGoalLabels(cfg).forEach(lbl => badgeItems.push(`<span class="mini-tag">${esc(lbl)}</span>`));
  if (!allDone && skipMeta) badgeItems.push(renderSkipTagHtml(skipMeta, { onclick: `toggleInlineCardPanel('skip',${bIdx})` }));

  return `
    <div data-bidx="${bIdx}" data-phase="${blockPhase}" class="ex-card ${allDone ? 'all-done' : ''} ${ssMeta ? 'in-ss' : ''}" style="${ssMeta ? `--ss-color:${ssMeta.color}` : ''}">
      <div class="ex-head">
        <div class="ex-head-top">
          <div class="ex-title-wrap">
            <button class="ex-head-toggle" onclick="toggleBlockCollapse(${bIdx})" title="Tocá para colapsar">
              <div class="ex-title">
                <span class="cat-dot" style="background:${color}"></span>
                <span>${esc(block.ex)}</span>
                <span class="ex-chev">▾</span>
                ${readyUp ? `<span class="prog-up" title="Cumpliste la meta con margen: listo para subir carga">${svgIcon('arrow_up', 12, 'current')}</span>` : ''}
              </div>
            </button>
            ${badgeItems.length ? `<div class="ex-badges">${badgeItems.join('')}</div>` : ''}
          </div>
          <div class="ex-tools lock-guard">
            <button class="ex-tbtn" onclick="openCardActionsModal(${bIdx})" title="Más opciones">⋮</button>
            <button class="drag-handle" onpointerdown="startCardDrag(event, ${bIdx})" title="Arrastrar para reordenar">≡</button>
          </div>
        </div>
        ${sportTurnHtml}
        ${renderInlineCardPanelHtml(bIdx, 'skip')}
        ${cfg.note ? `<button class="ex-note-bar ex-note-btn lock-guard" onclick="openExerciseNoteModal(${jsArg(block.ex)})" title="Tocá para editar ajuste"><span>${esc(cfg.note)}</span></button>` : ''}
      </div>
      <div class="sets-wrap lock-guard">${setsHtml}</div>
      <div class="ex-foot">
        <div style="display:flex;gap:5px;align-items:center" class="lock-guard">
          <button class="add-set-btn" onclick="addSetToBlock(${bIdx})">+ Serie</button>
        </div>
        <div class="ex-foot-right">
          ${(isTimedCard && blockPhase !== 'cooldown') ? `<button class="chip-btn green lock-guard" style="padding:5px 8px;font-size:11.5px" onclick="startExerciseTimer(${bIdx}, {openTrainingMode: ${openOledOnTimer ? 'true' : 'false'}})">${svgIcon('play', 11, 'current')} Temporizador</button>` : ''}
          ${(!hideRestInSS && !isSport && blockPhase !== 'cooldown') ? `<button class="sm-link rest-foot-btn lock-guard" onclick="toggleInlineCardPanel('rest',${bIdx})" title="Descanso entre series">${svgIcon('stopwatch', 13)} ${blockRest === 0 ? '0 s' : formatSec(blockRest)}</button>` : ''}
        </div>
      </div>
      ${renderInlineCardPanelHtml(bIdx, 'rest')}
      ${renderExHistoryFooterHtml(block.ex, cfg, blockPhase)}
    </div>
  `;
}

function setBlockSkipReason(bIdx, reasonKey) {
  const block = (state.workouts[currentDate] || [])[bIdx];
  if (!block) return;
  block.skipReason = reasonKey || undefined;
  _inlineCardPanel = null;
  markDayUpdated(currentDate, bIdx);
  persistState();
  renderWorkoutView();
  const meta = getSkipReasonMeta(reasonKey);
  showToast(meta ? `Motivo: ${meta.label}` : 'Motivo quitado');
}
function updateInlineTimeUnit(bIdx, sIdx, sec) {
  const el = document.querySelector(`[data-tunit="${bIdx}_${sIdx}"]`);
  if (el) el.textContent = sec >= 3600 ? 'h:mm:ss' : 'm:ss';
}
function liveUpdateBlockTotalTime(bIdx, rawVal) {
  const b = (state.workouts[currentDate] || [])[bIdx];
  if (!b) return;
  const trimmed = String(rawVal || '').trim();
  if (!trimmed) {
    delete b.totalTime;
  } else {
    const mins = parseHHMMDurationMin(trimmed);
    if (mins > 0) b.totalTime = formatMinAsHHMM(mins);
  }
  delete b.startTs;
  delete b.endTs;
  markDayUpdated(currentDate, bIdx);
  persistState();
}
function commitBlockTotalTime(bIdx, rawVal, inputEl = null) {
  const b = (state.workouts[currentDate] || [])[bIdx];
  if (!b) return;
  const trimmed = String(rawVal || '').trim();
  if (!trimmed) {
    delete b.totalTime;
    if (inputEl) inputEl.value = '';
  } else {
    const mins = parseHHMMDurationMin(trimmed);
    if (mins > 0) {
      const fmt = formatMinAsHHMM(mins);
      b.totalTime = fmt;
      if (inputEl) inputEl.value = fmt;
    } else {
      delete b.totalTime;
      if (inputEl) inputEl.value = '';
    }
  }
  delete b.startTs;
  delete b.endTs;
  markDayUpdated(currentDate, bIdx);
  persistState();
  renderSessionBar();
}
function syncBlockPrBadgesDom(bIdx) {
  const blk = (state.workouts[currentDate] || [])[bIdx];
  if (!blk) return;
  blk.sets.forEach((st, idx) => {
    const row = document.querySelector(`.set-row[data-bidx="${bIdx}"][data-sidx="${idx}"]`);
    if (!row) return;
    const tags = row.querySelector('.set-sub-tags');
    if (!tags) return;
    const oldBadge = tags.querySelector('.pr-badge');
    if (st.done && st.pr) {
      const html = `${svgIcon('trophy', 11)} PR ${esc(st.pr)}`;
      if (oldBadge) oldBadge.innerHTML = html;
      else {
        const sp = document.createElement('span');
        sp.className = 'pr-badge';
        sp.innerHTML = html;
        tags.append(sp);
      }
    } else if (oldBadge) {
      oldBadge.remove();
    }
    const sub = row.querySelector('.set-sub.ss-sub');
    if (sub) sub.classList.toggle('ss-sub-empty', tags.children.length === 0);
  });
}
function blurSetNumField(bIdx, sIdx, field, inputEl) {
  if (!inputEl || String(inputEl.value || '').trim() !== '') return;
  const blk = state.workouts[currentDate]?.[bIdx];
  const s = blk?.sets?.[sIdx];
  if (!s) return;
  s[field] = 0;
  inputEl.value = '0';
  if (s.done) { recalculateExercisePRs(blk.ex); syncBlockPrBadgesDom(bIdx); invalidatePrevCache(); }
  markDayUpdated(currentDate, bIdx);
  persistState();
}
function blurUniRepsField(bIdx, sIdx, side, inputEl) {
  if (!inputEl || String(inputEl.value || '').trim() !== '') return;
  const blk = state.workouts[currentDate]?.[bIdx];
  const s = blk?.sets?.[sIdx];
  if (!s) return;
  const other = side === 'rL' ? 'rR' : 'rL';
  if (s[other] == null && s.r != null) s[other] = s.r;
  s[side] = 0;
  s.r = (s.rL != null && s.rR != null) ? Math.round((s.rL + s.rR) / 2) : (s.rL ?? s.rR ?? 0);
  inputEl.value = '0';
  if (s.done) { recalculateExercisePRs(blk.ex); syncBlockPrBadgesDom(bIdx); invalidatePrevCache(); }
  markDayUpdated(currentDate, bIdx);
  persistState();
}
function blurCardioField(bIdx, sIdx, field, inputEl) {
  if (!inputEl || String(inputEl.value || '').trim() !== '') return;
  const s = state.workouts[currentDate]?.[bIdx]?.sets?.[sIdx];
  if (!s) return;
  s[field] = 0;
  inputEl.value = '0';
  markDayUpdated(currentDate, bIdx);
  persistState();
}
function updateCardioField(bIdx, sIdx, field, val) {
  const s = state.workouts[currentDate]?.[bIdx]?.sets?.[sIdx];
  if (!s) return;
  s[field] = parseDec(val);
  markDayUpdated(currentDate, bIdx);
  persistState();
}

/* -------------------- Quick +/- Stepper Bar Floating Above Soft Keyboard (v2.10) -------------------- */
let _stepperHideTimer = null;

function positionQuickStepper() {
  const bar = document.getElementById('quickStepperBar');
  if (!bar || !bar.classList.contains('open')) return;
  const vv = window.visualViewport;
  if (vv) {
    const kbOpen = (window.innerHeight - vv.height) > 90;
    const h = bar.offsetHeight || 48;
    const topPx = Math.max(8, Math.round(vv.offsetTop + vv.height - h - (kbOpen ? 8 : 70)));
    bar.style.top = topPx + 'px';
    bar.style.bottom = 'auto';
  } else {
    bar.style.top = 'auto';
    bar.style.bottom = 'calc(64px + var(--safe-b))';
  }
}

function openQuickStepper(inputEl, kind, bIdx, sIdx, field) {
  if (isCurrentDateLocked()) return;
  clearTimeout(_stepperHideTimer);
  activeStepperCtx = { inputEl, kind, bIdx, sIdx, field, date: currentDate };
  const bar = document.getElementById('quickStepperBar');
  if (!bar) return;
  const steps = kind === 'w' ? [-5, -2.5, -1.25, 1.25, 2.5, 5] : [-2, -1, 1, 2];
  bar.innerHTML = steps.map(d => {
    const lbl = (d > 0 ? '+' : '−') + String(Math.abs(d)).replace('.', ',');
    return `<button class="qs-btn ${d>0?'pos':'neg'}" onmousedown="event.preventDefault()" ontouchstart="event.preventDefault();applyQuickStep(${d})" onclick="applyQuickStep(${d})">${lbl}</button>`;
  }).join('');
  bar.classList.add('open');
  positionQuickStepper();
  setTimeout(positionQuickStepper, 120);
  setTimeout(positionQuickStepper, 320);
}

function scheduleHideQuickStepper() {
  clearTimeout(_stepperHideTimer);
  _stepperHideTimer = setTimeout(() => hideQuickStepper(), 220);
}

function hideQuickStepper() {
  clearTimeout(_stepperHideTimer);
  activeStepperCtx = null;
  const bar = document.getElementById('quickStepperBar');
  if (bar) {
    bar.classList.remove('open');
    bar.style.top = '';
    bar.style.bottom = '';
  }
}

let _lastStepTs = 0;
function applyQuickStep(delta) {
  const now = Date.now();
  if (now - _lastStepTs < 60) return;
  _lastStepTs = now;
  const ctx = activeStepperCtx;
  if (!ctx || ctx.date !== currentDate) return;
  const blk = state.workouts[currentDate]?.[ctx.bIdx];
  const s = blk?.sets?.[ctx.sIdx];
  if (!s) return;

  if (ctx.kind === 'w') {
    const cur = parseDec(ctx.inputEl.value) || 0;
    const next = Math.max(0, Math.round((cur + delta) * 100) / 100);
    ctx.inputEl.value = fmtDec(next);
    s.w = next;
    if (s.done) { recalculateExercisePRs(blk.ex); syncBlockPrBadgesDom(ctx.bIdx); invalidatePrevCache(); }
    markDayUpdated(currentDate, ctx.bIdx);
    persistState();
    offerPropagateIfRemaining(ctx.bIdx, ctx.sIdx, 'w', next);
  } else {
    const cur = parseInt(ctx.inputEl.value, 10) || 0;
    const next = Math.max(0, cur + delta);
    ctx.inputEl.value = next;
    if (ctx.field === 'rL' || ctx.field === 'rR') {
      const other = ctx.field === 'rL' ? 'rR' : 'rL';
      if (s[other] == null && s.r != null) s[other] = s.r;
      s[ctx.field] = next;
      const L = s.rL ?? next, R = s.rR ?? next;
      s.r = Math.round((L + R) / 2);
      if (s.done) { recalculateExercisePRs(blk.ex); syncBlockPrBadgesDom(ctx.bIdx); invalidatePrevCache(); }
      markDayUpdated(currentDate, ctx.bIdx);
      persistState();
      offerPropagateIfRemaining(ctx.bIdx, ctx.sIdx, ctx.field, next);
    } else {
      s.r = next;
      if (s.done) { recalculateExercisePRs(blk.ex); syncBlockPrBadgesDom(ctx.bIdx); invalidatePrevCache(); }
      markDayUpdated(currentDate, ctx.bIdx);
      persistState();
      offerPropagateIfRemaining(ctx.bIdx, ctx.sIdx, 'r', next);
    }
  }
}

/* -------------------- Workout Mutations & 5s Undo (v2.10: Undo on Set delete, Confirm on Exercise delete) -------------------- */
function ensureDay(dt) {
  if (!state.workouts[dt]) state.workouts[dt] = [];
  clearDeletion('workouts', dt);
  return state.workouts[dt];
}
function saveUndoSnapshot(label, iso = currentDate) {
  undoStack.push({
    date: iso,
    blocks: JSON.parse(JSON.stringify(state.workouts[iso] || [])),
    dayMeta: state.dayMeta?.[iso] ? JSON.parse(JSON.stringify(state.dayMeta[iso])) : null,
    label
  });
  if (undoStack.length > MAX_UNDO_STACK) undoStack.shift();
}
function restoreUndoSnapshot() {
  if (!undoStack.length) return;
  const snap = undoStack.pop();
  const affectedEx = new Set();
  (state.workouts[snap.date] || []).forEach(b => { if (b?.ex) affectedEx.add(b.ex); });
  snap.blocks.forEach(b => { if (b?.ex) affectedEx.add(b.ex); });
  if (snap.blocks.length) {
    state.workouts[snap.date] = snap.blocks;
    clearDeletion('workouts', snap.date);
    snap.blocks.forEach(b => { if (b?.id) clearDeletion('blocks', `${snap.date}|${b.id}`); });
  } else {
    delete state.workouts[snap.date];
    recordDeletion('workouts', snap.date);
  }
  if (!state.dayMeta) state.dayMeta = {};
  if (snap.dayMeta) {
    state.dayMeta[snap.date] = snap.dayMeta;
  } else {
    delete state.dayMeta[snap.date];
  }
  if (snap.blocks.length) markDayUpdated(snap.date, 'all');
  else {
    markWorkoutDateDirty(snap.date);
    if (state.dayMeta[snap.date]) state.dayMeta[snap.date].updatedAt = Date.now();
  }
  affectedEx.forEach(ex => recalculateExercisePRs(ex));
  invalidatePrevCache();
  persistState();
  renderAll();
  if (undoStack.length > 0) {
    const prevLbl = undoStack[undoStack.length - 1]?.label;
    showToast(`Restaurado (${snap.label || 'cambio'}) ✓`, { label: 'Deshacer anterior', onClick: () => restoreUndoSnapshot() }, 6000);
  } else {
    showToast(`Restaurado (${snap.label || 'cambio'}) ✓`);
  }
}
function buildPropagateActionForSet(dt, bIdx, sIdx) {
  if (!pendingPropagate || pendingPropagate.date !== dt || pendingPropagate.bIdx !== bIdx || pendingPropagate.sIdx !== sIdx) return null;
  const block = (state.workouts[dt] || [])[bIdx];
  const srcSet = block?.sets?.[sIdx];
  if (!block || !srcSet) return null;
  const srcIsW = (srcSet.st || 'E') === 'W';
  const fieldsSnap = { ...pendingPropagate.fields };
  const keys = Object.keys(fieldsSnap);
  if (!keys.length) return null;
  const hasRem = block.sets.some((ns, i) => i > sIdx && !ns.done && ((ns.st || 'E') === 'W') === srcIsW && keys.some(k => ns[k] !== fieldsSnap[k]));
  if (!hasRem) return null;
  const lblMap = { w: 'peso', r: 'reps', rL: 'reps izq', rR: 'reps der', t: 'tiempo', tL: 'tiempo izq', tR: 'tiempo der' };
  const names = [...new Set(keys.map(k => lblMap[k] || k))];
  const btnLbl = names.length <= 2 ? `Aplicar (${names.join(' y ')})` : 'Aplicar cambios';
  return {
    label: btnLbl,
    onClick: () => propagateSetFields(dt, bIdx, sIdx, fieldsSnap)
  };
}
function offerPropagateIfRemaining(bIdx, sIdx, field, val) {
  const block = (state.workouts[currentDate] || [])[bIdx];
  if (!block) return;
  if (!pendingPropagate || pendingPropagate.date !== currentDate || pendingPropagate.bIdx !== bIdx || pendingPropagate.sIdx !== sIdx) {
    pendingPropagate = { date: currentDate, bIdx, sIdx, fields: {} };
  }
  pendingPropagate.fields[field] = val;
  const act = buildPropagateActionForSet(currentDate, bIdx, sIdx);
  if (!act) return;
  showToast('Serie actualizada', act);
}
function propagateSetFields(dt, bIdx, sIdx, fieldsObj) {
  pendingPropagate = null;
  const block = (state.workouts[dt] || [])[bIdx];
  const srcSet = block?.sets?.[sIdx];
  if (!block || !srcSet) return;
  const srcIsW = (srcSet.st || 'E') === 'W';
  const mergedFields = { ...(fieldsObj || {}) };
  const keys = Object.keys(mergedFields);
  let n = 0;
  block.sets.forEach((ns, i) => {
    if (i > sIdx && !ns.done && ((ns.st || 'E') === 'W') === srcIsW) {
      keys.forEach(field => {
        const val = mergedFields[field];
        if (field === 'rL' || field === 'rR') {
          const other = field === 'rL' ? 'rR' : 'rL';
          if (ns[other] == null && ns.r != null) ns[other] = ns.r;
          ns[field] = val;
          const L = ns.rL ?? 0, R = ns.rR ?? 0;
          ns.r = (ns.rL != null && ns.rR != null) ? Math.round((L + R) / 2) : (ns.rL ?? ns.rR ?? null);
        } else if (field === 'tL' || field === 'tR') {
          const other = field === 'tL' ? 'tR' : 'tL';
          if (ns[other] == null && ns.t) ns[other] = ns.t;
          ns[field] = val;
          ns.t = ns.tL || ns.tR || '';
        } else {
          ns[field] = val;
        }
      });
      n++;
    }
  });
  markDayUpdated(dt, bIdx);
  persistState();
  renderWorkoutView();
  showToast(`Aplicado a ${n} serie${n===1?'':'s'} restante${n===1?'':'s'} ✓`);
}
function liveUpdateSetField(bIdx, sIdx, field, rawVal) {
  const s = state.workouts[currentDate]?.[bIdx]?.sets?.[sIdx];
  if (!s) return;
  if (field === 'w') {
    const parsed = parseDec(rawVal);
    if (rawVal === '' || parsed != null) s.w = parsed;
  } else if (field === 'r') {
    s.r = rawVal === '' ? null : parseInt(rawVal, 10);
  } else if (field === 'grade') {
    s.grade = String(rawVal || '').trim();
  }
  markDayUpdated(currentDate, bIdx);
  persistState();
}
function commitSetField(bIdx, sIdx, field, rawVal) {
  const blk = state.workouts[currentDate]?.[bIdx];
  const s = blk?.sets?.[sIdx];
  if (!s) return;
  let val = rawVal;
  if (field === 'w') {
    val = parseDec(rawVal);
    s.w = val;
  } else if (field === 'r') {
    val = rawVal === '' ? null : parseInt(rawVal, 10);
    s.r = val;
  } else if (field === 'grade') {
    val = String(rawVal || '').trim();
    s.grade = val;
  }
  if (s.done && (field === 'w' || field === 'r')) {
    recalculateExercisePRs(blk.ex);
    syncBlockPrBadgesDom(bIdx);
    invalidatePrevCache();
  }
  markDayUpdated(currentDate, bIdx);
  persistState();
  if (field === 'w' || field === 'r') offerPropagateIfRemaining(bIdx, sIdx, field, val);
}
function updateSetField(bIdx, sIdx, field, val, selectEl = null) {
  const s = state.workouts[currentDate]?.[bIdx]?.sets?.[sIdx];
  if (!s) return;
  s[field] = val;
  if (field === 'rir') {
    s.effScale = (val !== '' && val != null) ? (parseFloat(val) >= 6 ? 'RPE' : 'RIR') : '';
    if (selectEl) {
      selectEl.classList.toggle('has-val', val !== '' && val != null);
      if (val === '') {
        const effMode = state.settings.effortMode || 'RIR';
        const opts = effMode === 'RIR' ? ['', '0', '1', '2', '3', '4+'] : ['', '6', '7', '8', '9', '10'];
        selectEl.title = effMode;
        selectEl.innerHTML = opts.map(v => `<option value="${v}" ${v === '' ? 'selected' : ''}>${v === '' ? effMode : v}</option>`).join('');
      }
    }
  }
  markDayUpdated(currentDate, bIdx);
  persistState();
}
function liveUpdateUniReps(bIdx, sIdx, side, val) {
  const s = state.workouts[currentDate]?.[bIdx]?.sets?.[sIdx];
  if (!s) return;
  const other = side === 'rL' ? 'rR' : 'rL';
  if (s[other] == null && s.r != null) s[other] = s.r;
  const n = val === '' ? null : parseInt(val, 10);
  s[side] = n;
  s.r = (s.rL != null && s.rR != null) ? Math.round((s.rL + s.rR) / 2) : (s.rL ?? s.rR ?? null);
  markDayUpdated(currentDate, bIdx);
  persistState();
}
function commitUniReps(bIdx, sIdx, side, val) {
  liveUpdateUniReps(bIdx, sIdx, side, val);
  const blk = state.workouts[currentDate]?.[bIdx];
  const s = blk?.sets?.[sIdx];
  if (s?.done) { recalculateExercisePRs(blk.ex); syncBlockPrBadgesDom(bIdx); invalidatePrevCache(); }
  const n = val === '' ? null : parseInt(val, 10);
  offerPropagateIfRemaining(bIdx, sIdx, side, n);
}
function liveUpdateUniTime(bIdx, sIdx, side, val) {
  const s = state.workouts[currentDate]?.[bIdx]?.sets?.[sIdx];
  if (!s) return;
  const other = side === 'tL' ? 'tR' : 'tL';
  if (s[other] == null && s.t) s[other] = s.t;
  const trimmed = String(val || '').trim();
  const formatted = trimmed === '' ? '' : secToFitNotesTime(parseSmartTimeInput(trimmed));
  s[side] = formatted;
  s.t = s.tL || s.tR || '';
  markDayUpdated(currentDate, bIdx);
  persistState();
}
function updateUniTime(bIdx, sIdx, side, val, inputEl = null) {
  const blk = state.workouts[currentDate]?.[bIdx];
  const s = blk?.sets?.[sIdx];
  if (!s) return;
  const other = side === 'tL' ? 'tR' : 'tL';
  if (s[other] == null && s.t) s[other] = s.t;
  const trimmed = String(val || '').trim();
  const formatted = trimmed === '' ? '' : secToFitNotesTime(parseSmartTimeInput(trimmed));
  s[side] = formatted;
  s.t = s.tL || s.tR || '';
  if (inputEl) inputEl.value = formatted === '' ? '' : formatTimeForInput(formatted);
  if (s.done) { recalculateExercisePRs(blk.ex); syncBlockPrBadgesDom(bIdx); invalidatePrevCache(); }
  markDayUpdated(currentDate, bIdx);
  persistState();
  offerPropagateIfRemaining(bIdx, sIdx, side, formatted);
}
function liveUpdateSetTime(bIdx, sIdx, val) {
  const s = state.workouts[currentDate]?.[bIdx]?.sets?.[sIdx];
  if (!s) return;
  const trimmed = String(val || '').trim();
  if (trimmed === '') {
    s.t = '';
    updateInlineTimeUnit(bIdx, sIdx, 0);
  } else {
    const sec = parseSmartTimeInput(trimmed);
    s.t = secToFitNotesTime(sec);
    updateInlineTimeUnit(bIdx, sIdx, sec);
  }
  markDayUpdated(currentDate, bIdx);
  persistState();
}
function updateSetTime(bIdx, sIdx, val, inputEl = null) {
  const blk = state.workouts[currentDate]?.[bIdx];
  const s = blk?.sets?.[sIdx];
  if (!s) return;
  const trimmed = String(val || '').trim();
  const sec = trimmed === '' ? 0 : parseSmartTimeInput(trimmed);
  const formatted = trimmed === '' ? '' : secToFitNotesTime(sec);
  s.t = formatted;
  if (inputEl) inputEl.value = formatted === '' ? '' : formatTimeForInput(formatted);
  updateInlineTimeUnit(bIdx, sIdx, sec);
  if (s.done) { recalculateExercisePRs(blk.ex); syncBlockPrBadgesDom(bIdx); invalidatePrevCache(); }
  markDayUpdated(currentDate, bIdx);
  persistState();
  offerPropagateIfRemaining(bIdx, sIdx, 't', formatted);
}
function blurSetTimeField(bIdx, sIdx, inputEl) {
  if (!inputEl) return;
  const trimmed = String(inputEl.value || '').trim();
  if (!trimmed) return;
  const sec = parseSmartTimeInput(trimmed);
  const formatted = secToFitNotesTime(sec);
  const disp = formatTimeForInput(formatted);
  if (inputEl.value !== disp) inputEl.value = disp;
  const s = state.workouts[currentDate]?.[bIdx]?.sets?.[sIdx];
  if (s && s.t !== formatted) {
    s.t = formatted;
    updateInlineTimeUnit(bIdx, sIdx, sec);
    markDayUpdated(currentDate, bIdx);
    persistState();
  }
}
function blurUniTimeField(bIdx, sIdx, side, inputEl) {
  if (!inputEl) return;
  const trimmed = String(inputEl.value || '').trim();
  if (!trimmed) return;
  const formatted = secToFitNotesTime(parseSmartTimeInput(trimmed));
  const disp = formatTimeForInput(formatted);
  if (inputEl.value !== disp) inputEl.value = disp;
  const s = state.workouts[currentDate]?.[bIdx]?.sets?.[sIdx];
  if (s && s[side] !== formatted) {
    s[side] = formatted;
    s.t = s.tL || s.tR || '';
    markDayUpdated(currentDate, bIdx);
    persistState();
  }
}
function cycleSetType(bIdx, sIdx) {
  const blk = state.workouts[currentDate]?.[bIdx];
  const s = blk?.sets?.[sIdx];
  if (!s) return;
  const tapOrder = ['E', 'W', 'D', 'M', 'F'];
  const idx = tapOrder.indexOf(s.st || 'E');
  s.st = tapOrder[(idx + 1) % tapOrder.length];
  if (s.done) { recalculateExercisePRs(blk.ex); invalidatePrevCache(); }
  markDayUpdated(currentDate, bIdx);
  persistState();
  renderWorkoutView();
  showToast(`Tipo: ${SET_TYPE_INFO[s.st].label}`);
}
function findNextPendingCardTarget(dayBlocks, completedSet, currentPhase) {
  const ssGroups = getDaySupersetMeta(dayBlocks).groups;
  const orderedIndices = getOrderedDayBlocks(dayBlocks).map(x => x.idx);

  const cards = [];
  const seenSS = new Set();
  orderedIndices.forEach(idx => {
    const b = dayBlocks[idx];
    const p = getBlockPhase(b);
    if (b.ss && ssGroups[b.ss] && ssGroups[b.ss].length >= 2) {
      if (seenSS.has(b.ss)) return;
      seenSS.add(b.ss);
      const grp = ssGroups[b.ss];
      const hasPending = grp.some(i => dayBlocks[i]?.sets?.some(s => !s.done));
      const isCurrent = grp.some(i => completedSet.has(i));
      cards.push({ bIdx: grp[0], phase: p, hasPending, isCurrent });
    } else {
      const hasPending = (b.sets || []).some(s => !s.done);
      cards.push({ bIdx: idx, phase: p, hasPending, isCurrent: completedSet.has(idx) });
    }
  });

  const curPos = cards.findIndex(c => c.isCurrent);
  if (curPos >= 0) {
    for (let i = curPos + 1; i < cards.length; i++) {
      if (cards[i].hasPending) return cards[i];
    }
    for (let i = 0; i < curPos; i++) {
      if (cards[i].hasPending && cards[i].phase === currentPhase) return cards[i];
    }
  }
  return cards.find(c => c.hasPending) || null;
}
function toggleSetDone(bIdx, sIdx, opts = {}) {
  const dayBlocks = state.workouts[currentDate] || [];
  const block = dayBlocks[bIdx];
  if (!block) return;
  const s = block.sets[sIdx];
  const ph = getBlockPhase(block);
  s.done = !s.done;

  let prHit = '';
  if (s.done) {
    if (ph === 'sport') { const _cfg = state.exercises[block.ex] || {}; if (!isActivityTotalTimeBlock(_cfg, block)) startSportTurnIfNeeded(block, currentDate); }
    else startSessionClockIfNeeded(currentDate);
  }
  recalculateExercisePRs(block.ex);
  if (s.done && s.pr) prHit = s.pr;

  const allNowDone = block.sets.length > 0 && block.sets.every(x => x.done);
  if (s.done && allNowDone) {
    block._expanded = false;
    delete block.skipReason;
    checkAutoCollapsePhase(currentDate, ph);
  } else if (!s.done) {
    block._expanded = true;
    openPhaseForDate(currentDate, ph);
  }

  markDayUpdated(currentDate, bIdx);
  if (!s.done && ph !== 'sport') {
    const dm = state.dayMeta?.[currentDate];
    const anyMainDone = dayBlocks.some(b => getBlockPhase(b) !== 'sport' && b.sets.some(x => x.done));
    if (!anyMainDone && dm && dm.autoStarted && !dm.sessionEndTs) {
      delete dm.sessionStartTs;
      delete dm.autoStarted;
      if (timer.mode === 'rest') stopTimer();
      if (!opts.fromOled) showToast('Inicio de sesión revertido');
    }
  }
  invalidatePrevCache();
  persistState();

  const ssMeta = getDaySupersetMeta(dayBlocks).byIdx[bIdx] || null;
  const isEndOfRound = isLastInSupersetRound(dayBlocks, bIdx, sIdx);
  const isWarmupSet = (s.st || 'E') === 'W';

  // 1. Auto-Rest Timer (Entrenamiento & Extras, at end of superset round or solo asymmetric set, ½ time on W)
  if (s.done && currentDate === todayISO() && isEffectiveWorkBlock(block) && isEndOfRound) {
    const hasMoreMainPending = dayBlocks.some(b => isEffectiveWorkBlock(b) && b.sets.some(x => !x.done));
    const baseRest = getBlockRestSec(block);
    if (baseRest > 0 && (isWarmupSet || hasMoreMainPending)) {
      const restSec = isWarmupSet ? Math.max(5, Math.round(baseRest / 2)) : baseRest;
      startRestTimer(restSec, block.ex, bIdx, isWarmupSet);
    }
  }

  // 2. Superset auto-jump & auto-focus next pending card header on auto-collapse
  let ssJumpMsg = '';
  const isInSS = !!(ssMeta && ssMeta.size >= 2);
  const ssAllDone = isInSS && ssMeta.idxs.every(i => {
    const mb = dayBlocks[i];
    return mb && mb.sets.length > 0 && mb.sets.every(x => x.done);
  });
  if (s.done && ssAllDone) {
    ssMeta.idxs.forEach(i => { if (dayBlocks[i]) dayBlocks[i]._expanded = false; });
  }

  if (s.done && !isWarmupSet && ph !== 'warmup' && isInSS && !ssAllDone) {
    let jumpTargetIdx = null;
    for (let p = ssMeta.pos + 1; p < ssMeta.size; p++) {
      const candIdx = ssMeta.idxs[p];
      const nb = dayBlocks[candIdx];
      if (nb && nb.sets.some(ns => !ns.done && (ns.st || 'E') !== 'W')) {
        jumpTargetIdx = candIdx;
        break;
      }
    }
    if (jumpTargetIdx == null && ssMeta.pos > 0) {
      const firstIdx = ssMeta.idxs[0];
      const fb = dayBlocks[firstIdx];
      if (fb && fb.sets.some(ns => !ns.done && (ns.st || 'E') !== 'W')) {
        jumpTargetIdx = firstIdx;
      }
    }
    if (jumpTargetIdx != null && jumpTargetIdx !== bIdx && !opts.fromOled) {
      pendingScrollBlockIdx = jumpTargetIdx;
      pendingScrollMode = 'row';
      ssJumpMsg = `${ssMeta.label} ${ssMeta.ss} → sigue ${dayBlocks[jumpTargetIdx].ex}`;
    }
  }

  // 2b. When a solo exercise or an entire superset just completed and auto-collapsed, scroll to next pending card header
  const cardJustCollapsed = s.done && ((!isInSS && allNowDone) || ssAllDone);
  if (cardJustCollapsed && !opts.fromOled && pendingScrollBlockIdx == null) {
    const completedSet = new Set(isInSS ? ssMeta.idxs : [bIdx]);
    const nextCard = findNextPendingCardTarget(dayBlocks, completedSet, ph);
    if (nextCard) {
      openPhaseForDate(currentDate, nextCard.phase);
      pendingScrollBlockIdx = nextCard.bIdx;
      pendingScrollMode = 'card';
    }
  }

  if (!opts.fromOled) {
    const propAct = s.done ? buildPropagateActionForSet(currentDate, bIdx, sIdx) : null;
    if (prHit) showToast(`¡Nuevo PR (${prHit}) en ${block.ex}!`, propAct);
    else if (ssJumpMsg) showToast(ssJumpMsg, propAct);
  } else {
    vibrate([90]);
  }

  renderWeekStrip();
  renderWorkoutView();
}

function addSetToBlock(bIdx) {
  const block = state.workouts[currentDate][bIdx];
  const last = block.sets[block.sets.length - 1];
  const clone = last
    ? { ...last, done: false, rir: '', effScale: '', pr: '' }
    : { w: 0, r: 10, rL: null, rR: null, p: null, d: null, t: null, tL: null, tR: null, com: '', done: false, st: 'E', rir: '', effScale: '', pr: '' };
  block.sets.push(clone);
  block._expanded = true;
  openPhaseForDate(currentDate, getBlockPhase(block));
  markDayUpdated(currentDate);
  persistState();
  renderWeekStrip();
  renderWorkoutView();
}

function addWarmupSetsToBlock(bIdx) {
  const block = (state.workouts[currentDate] || [])[bIdx];
  if (!block) return;
  const wSet = {
    w: null, r: null, rL: null, rR: null,
    p: null, d: null, t: null, tL: null, tR: null,
    inc: null, spd: null, grade: '', routes: null, style: '',
    com: '', done: false, st: 'W', rir: '', effScale: '', pr: ''
  };
  block.sets.unshift(wSet);
  block._expanded = true;
  openPhaseForDate(currentDate, getBlockPhase(block));
  markDayUpdated(currentDate, bIdx);
  persistState();
  renderWorkoutView();
  showToast('+1 serie de aproximación (W) agregada al inicio ✓');
}

/* ---- Move Block (moves supersets as a single cohesive unit!) ---- */
/* ---- Pointer-Events Drag & Drop Reordering (Android Touch + Mac Mouse) ---- */
let _dragState = null;

function startCardDrag(ev, bIdx) {
  if (isCurrentDateLocked()) return;
  if (ev.button && ev.button !== 0) return;
  const arr = state.workouts[currentDate];
  if (!arr || !arr[bIdx]) return;
  ev.preventDefault();
  ev.stopPropagation();

  const cardEl = ev.currentTarget.closest('.ex-card');
  if (!cardEl) return;
  const ssKey = arr[bIdx].ss || null;
  if (ssKey) bringSupersetTogether(arr, ssKey);
  const unitIdxs = ssKey ? arr.map((b, i) => b.ss === ssKey ? i : -1).filter(i => i >= 0) : [bIdx];
  const label = ssKey
    ? `Superserie ${ssKey}: ${unitIdxs.map(i => arr[i].ex).join(' + ')}`
    : arr[bIdx].ex;

  const rect = cardEl.getBoundingClientRect();
  const ghost = document.createElement('div');
  ghost.className = 'drag-ghost';
  ghost.textContent = '≡ ' + label;
  ghost.style.left = Math.max(8, Math.min(window.innerWidth - 220, rect.left)) + 'px';
  ghost.style.top = (ev.clientY - 22) + 'px';
  document.body.appendChild(ghost);
  cardEl.classList.add('dragging-card');

  _dragState = {
    kind: 'card',
    bIdx,
    ssKey,
    unitIdxs,
    cardEl,
    ghost,
    dropTargetBIdx: null,
    dropPos: 'after', // 'before' | 'after'
    dropPhase: null
  };

  const onMove = (e) => {
    if (!_dragState) return;
    _dragState.ghost.style.top = (e.clientY - 22) + 'px';
    if (e.clientY < 80) window.scrollBy(0, -10);
    else if (e.clientY > window.innerHeight - 90) window.scrollBy(0, 10);

    document.querySelectorAll('.drag-over-before,.drag-over-after,.phase-drop-hover').forEach(el => {
      el.classList.remove('drag-over-before', 'drag-over-after', 'phase-drop-hover');
    });
    _dragState.dropTargetBIdx = null;
    _dragState.dropPhase = null;

    const cards = Array.from(document.querySelectorAll('#view-workout .ex-card'));
    let bestCard = null, bestDist = Infinity, pos = 'after';
    for (const c of cards) {
      if (c === _dragState.cardEl) continue;
      const r = c.getBoundingClientRect();
      const mid = r.top + r.height / 2;
      const d = Math.abs(e.clientY - mid);
      if (e.clientY >= r.top - 10 && e.clientY <= r.bottom + 10) {
        bestCard = c;
        pos = e.clientY < mid ? 'before' : 'after';
        break;
      }
      if (d < bestDist) {
        bestDist = d;
        bestCard = c;
        pos = e.clientY < mid ? 'before' : 'after';
      }
    }

    // Check if pointer is directly over a phase header
    const phaseHeads = Array.from(document.querySelectorAll('#view-workout .phase-head'));
    for (const ph of phaseHeads) {
      const r = ph.getBoundingClientRect();
      if (e.clientY >= r.top && e.clientY <= r.bottom) {
        ph.classList.add('phase-drop-hover');
        _dragState.dropPhase = ph.dataset.phase;
        return;
      }
    }

    if (bestCard) {
      bestCard.classList.add(pos === 'before' ? 'drag-over-before' : 'drag-over-after');
      _dragState.dropTargetBIdx = parseInt(bestCard.dataset.bidx, 10);
      _dragState.dropPos = pos;
      _dragState.dropPhase = bestCard.dataset.phase || null;
    }
  };

  const onEnd = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onEnd);
    window.removeEventListener('pointercancel', onEnd);
    if (!_dragState) return;
    const ds = _dragState;
    _dragState = null;
    if (ds.ghost) ds.ghost.remove();
    if (ds.cardEl) ds.cardEl.classList.remove('dragging-card');
    document.querySelectorAll('.drag-over-before,.drag-over-after,.phase-drop-hover').forEach(el => {
      el.classList.remove('drag-over-before', 'drag-over-after', 'phase-drop-hover');
    });

    const curArr = state.workouts[currentDate];
    if (!curArr) return;
    const movingSet = new Set(ds.unitIdxs);
    const movingBlocks = ds.unitIdxs.map(i => curArr[i]).filter(Boolean);
    if (!movingBlocks.length) return;

    if (ds.dropTargetBIdx != null && !movingSet.has(ds.dropTargetBIdx)) {
      const targetAnchor = curArr[ds.dropTargetBIdx];
      const targetPhase = ds.dropPhase || getBlockPhase(targetAnchor);
      if (state.settings.groupWarmupStretch && targetPhase) {
        movingBlocks.forEach(b => { b.phase = targetPhase; });
        openPhaseForDate(currentDate, targetPhase);
      }
      const remaining = curArr.filter((_, i) => !movingSet.has(i));
      // Find target unit boundaries in remaining
      const targetSS = targetAnchor.ss;
      let insertAt = remaining.indexOf(targetAnchor);
      if (insertAt < 0) return;
      if (ds.dropPos === 'after') {
        if (targetSS) {
          while (insertAt + 1 < remaining.length && remaining[insertAt + 1].ss === targetSS) insertAt++;
        }
        insertAt++;
      }
      remaining.splice(insertAt, 0, ...movingBlocks);
      curArr.splice(0, curArr.length, ...remaining);
      markDayUpdated(currentDate);
      persistState();
      renderWorkoutView();
    } else if (ds.dropPhase && state.settings.groupWarmupStretch) {
      movingBlocks.forEach(b => { b.phase = ds.dropPhase; });
      const remaining = curArr.filter((_, i) => !movingSet.has(i));
      const firstInTarget = remaining.findIndex(b => getBlockPhase(b) === ds.dropPhase);
      if (firstInTarget >= 0) remaining.splice(firstInTarget, 0, ...movingBlocks);
      else remaining.push(...movingBlocks);
      curArr.splice(0, curArr.length, ...remaining);
      openPhaseForDate(currentDate, ds.dropPhase);
      markDayUpdated(currentDate);
      persistState();
      renderWorkoutView();
      showToast(`Movido a ${PHASE_META[ds.dropPhase].label} ✓`);
    }
  };

  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onEnd);
  window.addEventListener('pointercancel', onEnd);
}

function startRoutineItemDrag(ev, idx) {
  if (!editingRoutineDraft || !editingRoutineDraft.items[idx]) return;
  createPointerListDrag(ev, {
    rowSelector: '.rt-edit-item',
    containerSelector: '#modalBody',
    idxAttr: 'rtidx',
    fromIdx: idx,
    label: editingRoutineDraft.items[idx].ex,
    onDrop: (from, to, side) => {
      const [moved] = editingRoutineDraft.items.splice(from, 1);
      let ins = to > from ? to - 1 : to;
      if (side === 'after') ins++;
      editingRoutineDraft.items.splice(ins, 0, moved);
      renderRoutineEditorModal();
    }
  });
}

function startSupersetMemberDrag(ev, ssKey, pos) {
  const blocks = state.workouts[currentDate] || [];
  bringSupersetTogether(blocks, ssKey);
  const idxs = blocks.map((b, i) => b.ss === ssKey ? i : -1).filter(i => i >= 0);
  if (idxs[pos] == null) return;
  createPointerListDrag(ev, {
    rowSelector: '.ss-ord-item',
    containerSelector: '#modalBody',
    idxAttr: 'sspos',
    fromIdx: pos,
    label: blocks[idxs[pos]].ex,
    onDrop: (from, to, side) => {
      const firstIdx = idxs[0];
      const members = idxs.map(i => blocks[i]);
      const [moved] = members.splice(from, 1);
      let ins = to > from ? to - 1 : to;
      if (side === 'after') ins++;
      members.splice(ins, 0, moved);
      blocks.splice(firstIdx, members.length, ...members);
      markDayUpdated(currentDate, 'all');
      persistState();
      renderWorkoutView();
      openSupersetGroupMenu(ssKey);
    }
  });
}

function removeBlock(bIdx) {
  const block = state.workouts[currentDate]?.[bIdx];
  if (!block) return;
  const exName = block.ex;
  const hasDone = block.sets.some(s => s.done);
  const doRemove = () => {
    saveUndoSnapshot(exName);
    recordBlockDeletion(currentDate, block);
    state.workouts[currentDate].splice(bIdx, 1);
    normalizeSupersets(state.workouts[currentDate]);
    if (state.workouts[currentDate].length === 0) {
      delete state.workouts[currentDate];
      recordDeletion('workouts', currentDate);
    }
    recalculateExercisePRs(exName);
    markDayUpdated(currentDate);
    invalidatePrevCache();
    persistState();
    renderAll();
    if (!hasDone) {
      showToast(`"${exName}" quitado`, { label: 'Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
    } else {
      showToast(`"${exName}" quitado`);
    }
  };
  if (!hasDone) {
    doRemove();
  } else {
    openConfirmModal({
      title: 'Quitar ejercicio',
      message: `¿Quitar "${exName}" del ${formatDateDMY4(currentDate)}? Tiene series ya completadas.`,
      confirmLabel: 'Quitar del día',
      danger: true,
      onConfirm: doRemove
    });
  }
}


