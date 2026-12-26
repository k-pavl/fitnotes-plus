/* FitNotes+ v2.32.0 — library.js (Routines, Catalog, Categories, Importer & Exercise Modals) */
/* -------------------- Modals: Set Detail, Rest, Ex Config, Reemplazar ejercicio, Add Ex -------------------- */
function openSetDetailModal(bIdx, sIdx) {
  const block = (state.workouts[currentDate] || [])[bIdx];
  const s = block?.sets?.[sIdx];
  if (!block || !s) return;
  openModal(`${getSetDisplayLabel(block.sets, sIdx)} · ${block.ex}`, `
    <div class="field-row">
      <div style="display:flex;align-items:center;gap:6px"><div class="field-lbl">Tipo de serie</div><button class="help-q-btn" onclick="openSetTypesHelpModal()" title="¿Qué significa W · E · D · M · F?">?</button></div>
      <div style="display:flex;gap:4px">
        ${SET_TYPES.map(t => `<button class="stype-btn ${t}" style="${(s.st||'E')===t?'outline:2px solid var(--blue)':''}" onclick="updateSetDetailProp(${bIdx},${sIdx},'st','${t}',true)">${t}</button>`).join('')}
      </div>
    </div>
    <div class="field-row">
      <div class="field-lbl">Parciales</div>
      <input type="number" class="num-in sm" value="${s.p ?? ''}" placeholder="0" oninput="updateSetDetailProp(${bIdx},${sIdx},'p',this.value)" />
    </div>
    <div style="margin-top:10px">
      <div class="field-lbl" style="margin-bottom:4px">Comentario / nota de serie</div>
      <textarea rows="2" style="width:100%" placeholder="Ej: 3'' bajada, 1'' pausa..." oninput="updateSetDetailProp(${bIdx},${sIdx},'com',this.value)">${esc(s.com||'')}</textarea>
    </div>
    <div class="modal-foot">
      <button class="chip-btn red" style="flex:1;justify-content:center" onclick="deleteSet(${bIdx},${sIdx})">Eliminar serie</button>
      <button class="chip-btn blue" style="flex:1;justify-content:center" onclick="closeModal()">Listo</button>
    </div>
  `, { key: `setDetail_${bIdx}_${sIdx}`, reopen: () => openSetDetailModal(bIdx, sIdx) });
}
function updateSetDetailProp(bIdx, sIdx, field, rawVal, reopen = false) {
  const s = state.workouts[currentDate]?.[bIdx]?.sets?.[sIdx];
  if (!s) return;
  if (field === 'p') s.p = rawVal === '' ? null : parseInt(rawVal, 10);
  else s[field] = rawVal;
  markDayUpdated(currentDate);
  persistState();
  renderWorkoutView();
  if (reopen) openSetDetailModal(bIdx, sIdx);
}
function deleteSet(bIdx, sIdx) {
  const b = state.workouts[currentDate]?.[bIdx];
  if (!b) return;
  const exName = b.ex;
  saveUndoSnapshot(getSetDisplayLabel(b.sets, sIdx));
  b.sets.splice(sIdx, 1);
  if (!b.sets.length) {
    recordBlockDeletion(currentDate, b);
    state.workouts[currentDate].splice(bIdx, 1);
    normalizeSupersets(state.workouts[currentDate]);
  } else {
    markDayUpdated(currentDate, bIdx);
  }
  if (state.workouts[currentDate] && !state.workouts[currentDate].length) {
    delete state.workouts[currentDate];
    recordDeletion('workouts', currentDate);
  }
  recalculateExercisePRs(exName);
  markDayUpdated(currentDate);
  invalidatePrevCache();
  persistState();
  closeModal();
  renderAll();
  showToast('Serie eliminada', { label: 'Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
}

function setDayBlockRest(bIdx, sec) {
  const dayBlocks = state.workouts[currentDate] || [];
  const block = dayBlocks[bIdx];
  if (!block) return;
  const nextRest = resolveRestSec(sec, 90);
  const ssMeta = getDaySupersetMeta(dayBlocks).byIdx[bIdx] || null;
  if (ssMeta && ssMeta.size >= 2) {
    ssMeta.idxs.forEach(i => {
      if (dayBlocks[i]) {
        dayBlocks[i].rest = nextRest;
        markDayUpdated(currentDate, i);
      }
    });
  } else {
    block.rest = nextRest;
    markDayUpdated(currentDate, bIdx);
  }
  _inlineCardPanel = null;
  persistState();
  renderWorkoutView();
  showToast(`Descanso de hoy: ${formatSec(nextRest)} ✓`);
}

let _exFormDraft = null;

function openExerciseFormModal(exName, addToPhaseAfterCreate = null, prefillName = '', opts = null) {
  const isEdit = !!(exName && state.exercises[exName]);
  const orig = isEdit ? state.exercises[exName] : null;
  const defaultPh = (addToPhaseAfterCreate && addToPhaseAfterCreate !== 'auto') ? addToPhaseAfterCreate : (orig ? (orig.defaultPhase || ((orig.cat==='Escalada'||orig.cat==='Boulder'||orig.cat==='Natación')?'sport':(orig.cat==='Movilidad'?'warmup':(orig.cat==='Estiramiento'?'cooldown':'main')))) : 'main');
  const initMetrics = isEdit
    ? { w:false, r:false, t:false, d:false, inc:false, spd:false, grade:false, style:false, ...getExMetrics(orig) }
    : { w:false, r:false, t:false, d:false, inc:false, spd:false, grade:false, style:false };

  _exFormDraft = {
    origName: isEdit ? exName : null,
    addToPhase: addToPhaseAfterCreate,
    addToRoutineDraft: !!(opts && opts.addToRoutineDraft),
    addToSupersetKey: (opts && opts.addToSupersetKey) || null,
    swapBlockIdx: (opts && opts.swapBlockIdx != null) ? opts.swapBlockIdx : null,
    name: isEdit ? orig.name : (prefillName || ''),
    cat: isEdit ? orig.cat : (defaultPh === 'sport' ? 'Escalada' : (defaultPh === 'warmup' ? 'Movilidad' : (defaultPh === 'cooldown' ? 'Estiramiento' : 'Espalda'))),
    metrics: initMetrics,
    dUnit: isEdit ? getExDistUnit(orig) : 'm',
    spdUnit: isEdit ? getExSpeedUnit(orig) : 'km/h',
    bwMode: isEdit ? getExBwMode(orig) : 'none',
    uni: isEdit ? !!orig.uni : false,
    rest: isEdit ? resolveRestSec(orig.rest, 90) : (defaultPh === 'cooldown' ? 5 : (defaultPh === 'warmup' ? 30 : 90)),
    defaultPhase: defaultPh,
    defaultDuration: isEdit ? (orig.defaultDuration || '') : (defaultPh === 'sport' ? '2:00:00' : ''),
    repRange: isEdit ? (orig.repRange || '') : '',
    timeGoal: isEdit ? (orig.timeGoal || '') : '',
    distGoal: isEdit ? (orig.distGoal || '') : '',
    note: isEdit ? (orig.note || '') : '',
    ignoreDiagProg: isEdit ? !!orig.ignoreDiagProg : false,
    sec: isEdit ? [...(orig.sec || [])] : [],
    _regOpen: !isEdit
  };
  renderExerciseFormModal();
}

function toggleDraftMetric(key) {
  const m = _exFormDraft.metrics;
  m[key] = !m[key];
  renderExerciseFormModal();
}

function onDraftCatChange(newCat) {
  _exFormDraft.cat = newCat;
  const cObj = getCatObj(newCat);
  if (cObj && cObj.defaultPhase && PHASE_META[cObj.defaultPhase]) {
    _exFormDraft.defaultPhase = cObj.defaultPhase;
  }
  if (!isVolumeCategory(newCat)) {
    _exFormDraft.sec = [];
  } else {
    _exFormDraft.sec = (_exFormDraft.sec || []).filter(mName => mName !== newCat);
  }
  if (newCat === 'Escalada' || newCat === 'Boulder') {
    _exFormDraft.defaultPhase = 'sport';
    if (!_exFormDraft.defaultDuration) _exFormDraft.defaultDuration = '2:00:00';
  } else if (newCat === 'Natación') {
    _exFormDraft.defaultPhase = 'sport';
    if (!_exFormDraft.defaultDuration) _exFormDraft.defaultDuration = '1:00:00';
  }
  renderExerciseFormModal();
}

function renderExerciseFormModal() {
  const d = _exFormDraft;
  const m = d.metrics;
  const isEdit = !!d.origName;
  const isMuscleCat = isVolumeCategory(d.cat);
  const isSwimOrClimb = d.cat === 'Natación' || d.cat === 'Escalada' || d.cat === 'Boulder';
  const isCooldownEx = d.defaultPhase === 'cooldown' || d.cat === 'Estiramiento';
  const mainMetricDefs = METRIC_DEFS.slice(0, 4);
  const extraMetricDefs = METRIC_DEFS.slice(4);
  const hasExtraMetricOn = extraMetricDefs.some(([k]) => !!m[k]);
  const isExtraMetricCat = (!isMuscleCat && d.cat !== 'Movilidad' && d.cat !== 'Estiramiento') || d.defaultPhase === 'cardio' || d.defaultPhase === 'sport';
  const showExtraMetricsOpen = hasExtraMetricOn || isExtraMetricCat;
  const addLbl = d.addToRoutineDraft
    ? 'Crear y agregar a la rutina'
    : (d.addToSupersetKey
        ? `Crear y agregar a Superserie ${d.addToSupersetKey}`
        : (d.swapBlockIdx != null
            ? 'Crear y reemplazar'
            : (d.addToPhase === 'auto'
                ? 'Crear y agregar'
                : (d.addToPhase && PHASE_META[d.addToPhase] ? `Crear y agregar a ${PHASE_META[d.addToPhase].label}` : 'Crear ejercicio'))));

  openModal(isEdit ? 'Editar ejercicio' : 'Nuevo ejercicio', `
    <div class="form-sec-box">
      <div class="sec-sub-hdr" style="margin-top:0">1. Identidad y clasificación</div>
      <div style="margin-bottom:8px">
        <div class="field-lbl" style="margin-bottom:4px">Nombre del ejercicio</div>
        <input type="text" id="exfName" style="width:100%" value="${esc(d.name)}" placeholder="Ej: Boulder, dominadas lastradas, EMOM..."
          oninput="_exFormDraft.name=this.value" />
      </div>
      <div class="field-row">
        <div class="field-lbl">Categoría principal${isMuscleCat ? ' (1,0 serie)' : ''}</div>
        <select onchange="onDraftCatChange(this.value)">
          ${getCategoryNames().map(c => `<option value="${esc(c)}" ${d.cat===c?'selected':''}>${esc(c)}</option>`).join('')}
        </select>
      </div>
      ${isMuscleCat ? `
        <div style="padding:9px 0;border-bottom:1px solid var(--line-hair)">
          <div class="field-lbl" style="margin-bottom:6px">Músculos secundarios (0,5 serie c/u)</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${getVolumeMuscles().filter(mName => mName !== d.cat).map(mName => {
              const on = (d.sec||[]).includes(mName);
              return `<button class="chip-btn ${on?'green':''}" onclick="toggleDraftSecMuscle(${jsArg(mName)})">${esc(mName)}</button>`;
            }).join('')}
          </div>
        </div>
      ` : ''}
      <div class="field-row">
        <div class="field-lbl">Sección por defecto</div>
        <select onchange="_exFormDraft.defaultPhase=this.value;renderExerciseFormModal();">
          ${PHASE_LIST.map(p => `<option value="${p}" ${d.defaultPhase===p?'selected':''}>${PHASE_META[p].label}</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="form-sec-box">
      <details class="form-sec-det" ${d._regOpen ? 'open' : ''} ontoggle="_exFormDraft._regOpen=this.open">
        <summary>
          <div>
            <div class="sec-sub-hdr" style="margin:0">2. Qué registra</div>
            <div class="form-sec-det-sum">${esc([
              ...METRIC_DEFS.filter(([k]) => !!m[k]).map(([, lbl]) => lbl),
              d.uni && (m.r || m.t) ? 'Unilateral' : '',
              m.w && d.bwMode === 'weighted' ? '+ Lastre' : (m.w && d.bwMode === 'assisted' ? '− Asistencia' : ''),
              m.d ? d.dUnit : '',
              m.spd ? d.spdUnit : ''
            ].filter(Boolean).join(' · ') || 'Sin métricas')}</div>
          </div>
        </summary>
        <div style="margin-top:8px">
          <div class="metric-grid">
            ${mainMetricDefs.map(([k, lbl]) => `
              <label class="metric-chk ${m[k] ? 'on' : ''}">
                <input type="checkbox" ${m[k] ? 'checked' : ''} onchange="toggleDraftMetric('${k}')" />
                <span>${lbl}</span>
              </label>
            `).join('')}
          </div>
          <details class="extra-metrics-det" ${showExtraMetricsOpen ? 'open' : ''}>
            <summary>Más métricas (cardio / deporte)</summary>
            <div class="metric-grid" style="margin-top:8px">
              ${extraMetricDefs.map(([k, lbl]) => `
                <label class="metric-chk ${m[k] ? 'on' : ''}">
                  <input type="checkbox" ${m[k] ? 'checked' : ''} onchange="toggleDraftMetric('${k}')" />
                  <span>${lbl}</span>
                </label>
              `).join('')}
            </div>
          </details>
          ${m.w ? `
            <div class="field-row" style="margin-top:4px">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                <div class="field-lbl">Peso corporal (${fmtDec(getBodyweightForDate(currentDate))} kg)</div>
                <button type="button" class="chip-btn blue" style="padding:3px 7px;font-size:11.5px" onclick="openAddBodyMetricModal()">Actualizar</button>
              </div>
              <select onchange="_exFormDraft.bwMode=this.value;renderExerciseFormModal();">
                <option value="none" ${d.bwMode==='none'?'selected':''}>No aplica</option>
                <option value="weighted" ${d.bwMode==='weighted'?'selected':''}>+ Lastre (peso corporal + carga)</option>
                <option value="assisted" ${d.bwMode==='assisted'?'selected':''}>− Asistencia (peso corporal − ayuda)</option>
              </select>
            </div>
          ` : ''}
          ${(m.r || m.t) ? `
            <div class="field-row">
              <div class="field-lbl">Unilateral (izq / der)</div>
              <button class="switch ${d.uni?'on':''}" onclick="_exFormDraft.uni=!_exFormDraft.uni;renderExerciseFormModal();"></button>
            </div>
          ` : ''}
          ${m.d ? `
            <div class="field-row">
              <div class="field-lbl">Unidad de distancia</div>
              <select onchange="_exFormDraft.dUnit=this.value;renderExerciseFormModal();">
                <option value="m" ${d.dUnit==='m'?'selected':''}>Metros (m)</option>
                <option value="km" ${d.dUnit==='km'?'selected':''}>Kilómetros (km)</option>
              </select>
            </div>
          ` : ''}
          ${m.spd ? `
            <div class="field-row">
              <div class="field-lbl">Unidad de velocidad</div>
              <select onchange="_exFormDraft.spdUnit=this.value;renderExerciseFormModal();">
                <option value="km/h" ${d.spdUnit==='km/h'?'selected':''}>Kilómetros/hora (km/h)</option>
                <option value="esc/min" ${d.spdUnit==='esc/min'?'selected':''}>Escalones/min (esc/min)</option>
                <option value="nivel" ${d.spdUnit==='nivel'?'selected':''}>Nivel</option>
                <option value="rpm" ${d.spdUnit==='rpm'?'selected':''}>RPM</option>
              </select>
            </div>
          ` : ''}
        </div>
      </details>
    </div>

    <div class="form-sec-box">
      <div class="sec-sub-hdr" style="margin-top:0">3. Ejecución y metas</div>
      ${m.t ? `
        <div class="field-row">
          <div class="field-lbl">Duración inicial</div>
          <input type="text" style="width:95px;text-align:center" value="${esc(d.defaultDuration ? formatTimeForInput(d.defaultDuration) : '')}" placeholder="0:30" oninput="_exFormDraft.defaultDuration=this.value" onblur="if(this.value.trim()){const _s=parseSmartTimeInput(this.value);this.value=formatTimeForInput(secToFitNotesTime(_s));_exFormDraft.defaultDuration=this.value;}" />
        </div>
      ` : ''}
      ${(!isSwimOrClimb && !isCooldownEx) ? `
        <div class="field-row" style="border-bottom:none;padding-bottom:6px">
          <div>
            <div class="field-lbl">Descanso base entre series</div>
            <div class="field-help">0 s = continuo / EMOM</div>
          </div>
          <div class="unit-in-wrap">
            <input type="number" min="0" value="${d.rest}" onchange="_exFormDraft.rest=resolveRestSec(this.value,90);renderExerciseFormModal();" />
            <span class="unit-in-sfx">s</span>
          </div>
        </div>
        <div class="inline-pop-chips" style="padding-bottom:8px;border-bottom:1px solid var(--line-hair)">
          ${REST_PRESET_SECS.map(s => `<button type="button" class="chip-btn ${d.rest===s?'green':''}" onclick="_exFormDraft.rest=${s};renderExerciseFormModal();">${s===0?'0 s':formatSec(s)}</button>`).join('')}
        </div>
      ` : ''}
      ${(m.r && isMuscleCat) ? `
        <div class="field-row">
          <div class="field-lbl">Meta de repeticiones</div>
          <input type="text" style="width:110px;text-align:center" value="${esc(d.repRange)}" placeholder="8-12" oninput="_exFormDraft.repRange=this.value" />
        </div>
      ` : ''}
      ${(m.t && !m.r) ? `
        <div class="field-row">
          <div>
            <div class="field-lbl">Meta de tiempo</div>
            <div class="field-help">Ej: 0:45-1:00 o 60s</div>
          </div>
          <input type="text" style="width:118px;text-align:center" value="${esc(d.timeGoal)}" placeholder="0:45-1:00" oninput="_exFormDraft.timeGoal=this.value" />
        </div>
      ` : ''}
      ${m.d ? `
        <div class="field-row">
          <div class="field-lbl">Meta de distancia</div>
          <div class="unit-in-wrap">
            <input type="text" style="width:76px;text-align:center" value="${esc(d.distGoal)}" placeholder="${d.dUnit==='km'?'5':'2000'}" oninput="_exFormDraft.distGoal=this.value" />
            <span class="unit-in-sfx">${esc(d.dUnit)}</span>
          </div>
        </div>
      ` : ''}
      ${(d.defaultPhase === 'main' || (isEdit && d.ignoreDiagProg)) ? `
        <div class="field-row">
          <div>
            <div class="field-lbl">Seguir progresión en Diagnóstico</div>
            <div class="field-help">Desactivalo en ejercicios de mantenimiento</div>
          </div>
          <button class="switch ${!d.ignoreDiagProg?'on':''}" onclick="_exFormDraft.ignoreDiagProg=!_exFormDraft.ignoreDiagProg;renderExerciseFormModal();"></button>
        </div>
      ` : ''}
      <div style="margin-top:8px">
        <div class="field-lbl" style="margin-bottom:4px">Ajuste de máquina / nota</div>
        <input type="text" style="width:100%" value="${esc(d.note)}" placeholder="Ej: Banco 30°, asiento en 5, polea altura 13" oninput="_exFormDraft.note=this.value" />
      </div>
    </div>

    <div class="modal-foot">
      ${isEdit ? `<button class="chip-btn red" onclick="deleteExerciseFromCatalog(${jsArg(d.origName)})">Eliminar</button>` : `<button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>`}
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="saveExerciseForm()">
        ${isEdit ? 'Guardar cambios' : addLbl}
      </button>
    </div>
  `, { key: 'exForm', reopen: () => renderExerciseFormModal() });
}

function toggleDraftSecMuscle(mName) {
  const s = _exFormDraft.sec || [];
  const i = s.indexOf(mName);
  if (i >= 0) s.splice(i, 1); else s.push(mName);
  _exFormDraft.sec = s;
  renderExerciseFormModal();
}

function saveExerciseForm(forceOverwrite = false) {
  const d = _exFormDraft;
  const newName = (d.name || '').trim();
  if (!newName) { showToast('Escribí un nombre para el ejercicio'); return; }
  if (!Object.values(d.metrics || {}).some(Boolean)) {
    showToast('Seleccioná al menos una métrica para registrar');
    return;
  }
  const isEdit = !!d.origName;
  const prevCfg = isEdit ? state.exercises[d.origName] : null;
  const now = Date.now();
  let didRename = false;
  if (isEdit && newName !== d.origName) {
    if (state.exercises[newName] && !forceOverwrite) {
      openConfirmModal({
        title: 'Unificar historiales',
        message: `Ya existe "${newName}" en tu catálogo. ¿Querés unificar ambos historiales bajo "${newName}"?`,
        confirmLabel: 'Unificar',
        danger: true,
        onConfirm: () => saveExerciseForm(true)
      });
      return;
    }
    didRename = true;
    Object.entries(state.workouts).forEach(([dt, blocks]) => {
      let touched = false;
      (blocks || []).forEach(b => {
        if (b.ex === d.origName) {
          b.ex = newName;
          b.updatedAt = now;
          touched = true;
        }
      });
      if (touched) {
        ensureDayMeta(dt).updatedAt = now;
        markWorkoutDateDirty(dt);
      }
    });
    state.routines.forEach(r => {
      let rtTouched = false;
      (r.items || []).forEach(it => {
        if (it.ex === d.origName) { it.ex = newName; rtTouched = true; }
      });
      if (rtTouched) r.updatedAt = now;
    });
    if (selectedChartEx === d.origName) selectedChartEx = newName;
    delete state.exercises[d.origName];
    recordDeletion('exercises', d.origName);
    markAllWorkoutsDirty();
  }
  const cleanMetrics = {
    w: !!d.metrics.w,
    r: !!d.metrics.r,
    t: !!d.metrics.t,
    d: !!d.metrics.d,
    inc: !!d.metrics.inc,
    spd: !!d.metrics.spd,
    grade: !!d.metrics.grade,
    style: !!d.metrics.style
  };
  const defDurSec = d.defaultDuration ? parseSmartTimeInput(d.defaultDuration) : 0;
  const isMuscleCat = isVolumeCategory(d.cat);
  state.exercises[newName] = {
    name: newName,
    cat: d.cat,
    type: metricsToLegacyType(cleanMetrics),
    metrics: cleanMetrics,
    dUnit: d.dUnit,
    spdUnit: d.spdUnit || 'km/h',
    bw: d.bwMode === 'weighted',
    bwMode: d.bwMode,
    uni: !!d.uni,
    sec: isMuscleCat ? (d.sec || []).filter(mName => mName !== d.cat) : [],
    rest: resolveRestSec(d.rest, 90),
    defaultPhase: d.defaultPhase || 'main',
    defaultDuration: defDurSec > 0 ? secToFitNotesTime(defDurSec) : '',
    repRange: (cleanMetrics.r && isMuscleCat) ? (d.repRange || '').trim() : '',
    timeGoal: (cleanMetrics.t && !cleanMetrics.r) ? (d.timeGoal || '').trim() : '',
    distGoal: cleanMetrics.d ? (d.distGoal || '').trim().replace(/\s*(?:km|m)$/i, '') : '',
    note: (d.note || '').trim(),
    ...(d.ignoreDiagProg ? { ignoreDiagProg: true } : {}),
    updatedAt: now
  };
  clearDeletion('exercises', newName);
  const prAffectingChange = didRename || (prevCfg && (
    prevCfg.cat !== d.cat ||
    getExBwMode(prevCfg) !== d.bwMode ||
    !!prevCfg.uni !== !!d.uni ||
    prevCfg.defaultPhase !== (d.defaultPhase || 'main') ||
    JSON.stringify(getExMetrics(prevCfg)) !== JSON.stringify(cleanMetrics)
  ));
  if (prAffectingChange) recalculateExercisePRs(newName);

  const phaseToAdd = d.addToPhase;
  const toRoutine = d.addToRoutineDraft;
  const toSSKey = d.addToSupersetKey;
  const toSwapIdx = d.swapBlockIdx;
  invalidatePrevCache();
  persistState();
  if (!isEdit && toRoutine && editingRoutineDraft) {
    if (_modalStack.length && _modalStack[_modalStack.length - 1]?.key === 'routineEditor') {
      _modalStack.pop();
    }
    _currentModalEntry = null;
    addExToDraft(newName);
    showToast(`"${newName}" creado y agregado a la rutina ✓`);
    return;
  }
  if (!isEdit && toSSKey) {
    addCatalogExToSuperset(newName, toSSKey);
    return;
  }
  if (!isEdit && toSwapIdx != null) {
    applySmartSwap(toSwapIdx, newName);
    return;
  }
  closeModal();
  if (!isEdit && phaseToAdd) {
    addExerciseToDay(newName, phaseToAdd === 'auto' ? null : phaseToAdd);
  } else {
    renderAll();
    showToast(isEdit ? (didRename ? `Historial unificado en "${newName}" ✓` : `Ejercicio "${newName}" actualizado ✓`) : `Ejercicio "${newName}" creado ✓`);
  }
}

function deleteExerciseFromCatalog(exName) {
  const usedInRts = (state.routines || []).filter(r => (r.items || []).some(it => it.ex === exName));
  const rtWarn = usedInRts.length
    ? ` Además figura en ${usedInRts.length} rutina${usedInRts.length===1?'':'s'} guardada${usedInRts.length===1?'':'s'} (${usedInRts.slice(0,3).map(r=>r.name).join(', ')}${usedInRts.length>3?'…':''}).`
    : '';
  openConfirmModal({
    title: 'Eliminar del catálogo',
    message: `¿Eliminar "${exName}" de tu catálogo local? Las sesiones pasadas que ya registraste no se borran.${rtWarn}`,
    confirmLabel: 'Eliminar',
    danger: true,
    onConfirm: () => {
      delete state.exercises[exName];
      recordDeletion('exercises', exName);
      if (selectedChartEx === exName) selectedChartEx = pickDefaultChartEx();
      persistState();
      closeModal();
      renderAll();
      showToast('Ejercicio eliminado del catálogo');
    }
  });
}

/* -------------------- Superset Modal & Actions -------------------- */
function openSupersetModal(bIdx) {
  const blocks = state.workouts[currentDate] || [];
  const block = blocks[bIdx];
  if (!block) return;
  const { groups, byIdx } = getDaySupersetMeta(blocks);
  const cur = byIdx[bIdx] || null;
  const existingLetters = Object.keys(groups).sort();

  if (cur) {
    openSupersetGroupMenu(cur.ss);
    return;
  }

  // Not yet in a superset
  const prevB = bIdx > 0 ? blocks[bIdx - 1] : null;
  const nextB = bIdx < blocks.length - 1 ? blocks[bIdx + 1] : null;
  const otherChoices = blocks.map((b, i) => ({ b, i })).filter(x => x.i !== bIdx);

  openModal(`Superserie · ${block.ex}`, `
    <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px">
      ${nextB ? `<button class="chip-btn green" style="justify-content:center;padding:10px" onclick="quickPairSuperset(${bIdx},${bIdx + 1})">Unir con el siguiente: ${esc(nextB.ex)}</button>` : ''}
      ${prevB ? `<button class="chip-btn blue" style="justify-content:center;padding:10px" onclick="quickPairSuperset(${bIdx - 1},${bIdx})">Unir con el anterior: ${esc(prevB.ex)}</button>` : ''}
    </div>
    ${existingLetters.length ? `
      <div style="margin-bottom:12px">
        <div style="font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:6px">O agregar a una superserie ya creada hoy:</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${existingLetters.map(L => `<button class="chip-btn" style="border-color:${getSupersetColor(L)};color:${getSupersetColor(L)}" onclick="addIdxToSuperset(${bIdx},${jsArg(L)})">+ Agregar a la superserie ${esc(L)}</button>`).join('')}
        </div>
      </div>
    ` : ''}
    ${otherChoices.length ? `
      <div class="card" style="padding:10px;background:var(--surface2)">
        <div style="font-weight:700;font-size:12px;margin-bottom:6px">O elegí cualquier combinación del día (2 o más):</div>
        <div style="max-height:180px;overflow-y:auto">
          ${otherChoices.map(({ b, i }) => `
            <label style="display:flex;align-items:center;gap:8px;padding:6px 2px;border-bottom:1px solid var(--line-hair);cursor:pointer">
              <input type="checkbox" class="ss-pick-cb" value="${i}" style="width:18px;height:18px" />
              <span style="font-size:12px;flex:1">${esc(b.ex)}</span>
              ${b.ss ? `<span class="mini-tag">Superserie ${esc(b.ss)}</span>` : ''}
            </label>
          `).join('')}
        </div>
        <button class="chip-btn green" style="width:100%;justify-content:center;padding:9px;margin-top:8px" onclick="createSupersetFromPicker(${bIdx})">Crear superserie con seleccionados</button>
      </div>
    ` : '<div class="empty-state">Necesitás al menos 2 ejercicios cargados hoy para armar una superserie.</div>'}
  `);
}

function quickPairSuperset(idxA, idxB) {
  const blocks = state.workouts[currentDate] || [];
  if (!blocks[idxA] || !blocks[idxB]) return;
  const targetSS = blocks[idxA].ss || blocks[idxB].ss || nextFreeSupersetLetter(blocks);
  blocks[idxA].ss = targetSS;
  blocks[idxB].ss = targetSS;
  bringSupersetTogether(blocks, targetSS);
  normalizeSupersets(blocks);
  markDayUpdated(currentDate, 'all');
  persistState();
  closeModal();
  renderWorkoutView();
  showToast(`Superserie ${targetSS} armada ✓`);
}

function addIdxToSuperset(idx, ss) {
  const blocks = state.workouts[currentDate] || [];
  if (!blocks[idx]) return;
  blocks[idx].ss = ss;
  bringSupersetTogether(blocks, ss);
  normalizeSupersets(blocks);
  markDayUpdated(currentDate, 'all');
  persistState();
  closeModal();
  renderWorkoutView();
  showToast(`Agregado a la superserie ${ss} ✓`);
}

function createSupersetFromPicker(anchorIdx) {
  const blocks = state.workouts[currentDate] || [];
  const checked = Array.from(document.querySelectorAll('.ss-pick-cb:checked')).map(el => parseInt(el.value, 10));
  if (!checked.length) { showToast('Marcá al menos otro ejercicio'); return; }
  const targetSS = nextFreeSupersetLetter(blocks);
  blocks[anchorIdx].ss = targetSS;
  checked.forEach(i => { if (blocks[i]) blocks[i].ss = targetSS; });
  bringSupersetTogether(blocks, targetSS);
  normalizeSupersets(blocks);
  markDayUpdated(currentDate, 'all');
  persistState();
  closeModal();
  renderWorkoutView();
  showToast(`Superserie ${targetSS} creada ✓`);
}

function unlinkFromSuperset(idx) {
  const blocks = state.workouts[currentDate] || [];
  if (!blocks[idx]) return;
  blocks[idx].ss = null;
  normalizeSupersets(blocks);
  markDayUpdated(currentDate, 'all');
  persistState();
  closeModal();
  renderWorkoutView();
  showToast('Ejercicio desvinculado de la superserie');
}

function dissolveSuperset(ss) {
  const blocks = state.workouts[currentDate] || [];
  blocks.forEach(b => { if (b.ss === ss) b.ss = null; });
  markDayUpdated(currentDate, 'all');
  persistState();
  closeModal();
  renderWorkoutView();
  showToast(`Superserie ${ss} desarmada`);
}

/* -------------------- Reemplazar ejercicio (#9) -------------------- */
let _swapCtx = null;
function openSmartSwapModal(bIdx) {
  const block = state.workouts[currentDate]?.[bIdx];
  if (!block) return;
  const cfg = state.exercises[block.ex] || { cat: 'Espalda' };
  _swapCtx = { bIdx, ex: block.ex, cat: cfg.cat, showAll: false };
  openModal(`Reemplazar · ${block.ex}`, `
    <button class="chip-btn blue" style="width:100%;justify-content:center;padding:9px;margin-bottom:10px" onclick="openExerciseFormModal(null, null, document.getElementById('swapSearchIn')?.value || '', { swapBlockIdx: ${bIdx} })">
      + Nuevo ejercicio
    </button>
    ${renderSearchInputHtml({
      id: 'swapSearchIn', clearId: 'swapSearchClear', placeholder: 'Filtrar alternativa...', wrapStyle: 'margin-bottom:10px',
      onInputExpr: "if(_swapCtx)_swapCtx.showAll=false;debounceFn('swapEx',renderSmartSwapList,200)",
      onClearExpr: "if(_swapCtx)_swapCtx.showAll=false;renderSmartSwapList();"
    })}
    <div id="swapList"></div>
  `, { key: `swap_${bIdx}`, reopen: () => openSmartSwapModal(bIdx) });
  renderSmartSwapList();
}
function renderSmartSwapList() {
  if (!_swapCtx) return;
  const el = document.getElementById('swapList');
  if (!el) return;
  const rawQ = (document.getElementById('swapSearchIn')?.value || '').trim();
  const q = rawQ.toLowerCase();
  const candidates = Object.values(state.exercises)
    .filter(e => e.cat === _swapCtx.cat && e.name !== _swapCtx.ex && e.name.toLowerCase().includes(q))
    .map(e => ({ e, prev: getPreviousCompleted(e.name, currentDate) }))
    .sort((a, b) => (b.prev ? b.prev.date : '').localeCompare(a.prev ? a.prev.date : '') || a.e.name.localeCompare(b.e.name));
  const limit = _swapCtx.showAll ? candidates.length : 25;
  const exactExists = rawQ && Object.keys(state.exercises).some(k => k.toLowerCase() === q);
  const createRow = (rawQ && !exactExists) ? `
    <div class="list-item accent-blue">
      <div style="min-width:0">
        <div style="font-weight:700;font-size:13px;color:var(--ink-blue)">Crear "${esc(rawQ)}"</div>
        <div style="font-size:11.5px;color:var(--muted)">Crearlo y reemplazar en este día</div>
      </div>
      <button class="chip-btn blue" onclick="openExerciseFormModal(null, null, ${jsArg(rawQ)}, { swapBlockIdx: ${_swapCtx.bIdx} })">+ Crear</button>
    </div>
  ` : '';
  const moreBtn = (!_swapCtx.showAll && candidates.length > 25)
    ? `<button class="chip-btn blue" style="width:100%;justify-content:center;padding:9px;margin-top:6px" onclick="_swapCtx.showAll=true;renderSmartSwapList();">Mostrar todos (${candidates.length})</button>`
    : '';
  el.innerHTML = createRow + (candidates.slice(0, limit).map(({ e, prev }) => `
    <div class="list-item">
      <div style="min-width:0">
        <div style="font-weight:700;font-size:13px">${esc(e.name)}</div>
        <div style="font-size:11.5px;color:var(--muted)">${prev ? `Última (${formatDateDM(prev.date)}): ${formatSetBrief(prev.sets[0], e)}` : 'Sin historial previo'}</div>
      </div>
      <button class="chip-btn blue" onclick="applySmartSwap(${_swapCtx.bIdx},${jsArg(e.name)})">Elegir</button>
    </div>
  `).join('') || (!createRow ? '<div class="empty-state">Sin coincidencias en esta categoría</div>' : '')) + moreBtn;
}
function applySmartSwap(bIdx, newExName) {
  const block = state.workouts[currentDate][bIdx];
  const oldExName = block.ex;
  saveUndoSnapshot(`Reemplazo ${oldExName}`);
  const oldCount = block.sets.length;
  const prev = getPreviousCompleted(newExName, currentDate);
  block.ex = newExName;
  if (prev && prev.sets.length) {
    block.sets = Array.from({ length: oldCount }, (_, i) => {
      const ref = prev.sets[Math.min(i, prev.sets.length - 1)];
      return { ...ref, done: false, rir: '', effScale: '', pr: '' };
    });
  } else {
    block.sets = block.sets.map(s => ({ ...s, w: 0, done: false, rir: '', effScale: '', pr: '' }));
  }
  recalculateExercisePRs(oldExName);
  recalculateExercisePRs(newExName);
  markDayUpdated(currentDate, bIdx);
  persistState();
  closeModal();
  renderAll();
  showToast(`Reemplazado por ${newExName}`, { label: 'Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
}

/* -------------------- Add Exercise, Routines & Copy Day -------------------- */
function setAddExPhase(p) {
  _addExPhase = (p === 'auto' || PHASE_META[p]) ? p : 'auto';
  document.querySelectorAll('#addExPhaseTabs button[data-ph]').forEach(btn => {
    const isAct = btn.dataset.ph === _addExPhase;
    const col = btn.dataset.col || '#06b6d4';
    btn.style.borderColor = isAct ? col : '';
    btn.style.color = isAct ? col : '';
    btn.style.background = isAct ? 'var(--surface3)' : '';
  });
  const listEl = document.getElementById('addExList');
  const prevTop = listEl ? listEl.scrollTop : 0;
  renderAddExList();
  if (listEl) listEl.scrollTop = prevTop;
}

function setAddExCat(cat) {
  _addExCat = cat || 'Todas';
  _addExShowAll = false;
  document.querySelectorAll('#addExCatStrip .chip-btn').forEach(b => {
    b.classList.toggle('blue', b.dataset.acat === _addExCat);
  });
  renderAddExList();
}

function openAddExerciseModal(targetPhase = 'auto') {
  _addExPhase = (targetPhase === 'auto' || PHASE_META[targetPhase]) ? targetPhase : 'auto';
  _addExCat = 'Todas';
  _addExShowAll = false;
  const cats = ['Todas', ...getCategoryNames()];
  const phaseChoices = [['auto', 'Automática', '#06b6d4'], ...PHASE_LIST.map(p => [p, PHASE_META[p].label, PHASE_META[p].color])];
  openModal('Agregar ejercicio', `
    <div style="margin-bottom:10px">
      <div class="add-ex-phase-strip" id="addExPhaseTabs">
        ${phaseChoices.map(([p, lbl, col]) => {
          const active = _addExPhase === p;
          return `<button class="chip-btn" data-ph="${p}" data-col="${col}" style="padding:5px 8px;font-size:11.5px;${active?`border-color:${col};color:${col};background:var(--surface3)`:''}" onclick="setAddExPhase('${p}')">${lbl}</button>`;
        }).join('')}
      </div>
    </div>
    <button class="chip-btn blue" style="width:100%;justify-content:center;padding:9px;margin-bottom:10px" onclick="openExerciseFormModal(null, _addExPhase, document.getElementById('addExSearch')?.value || '')">
      + Nuevo ejercicio
    </button>
    ${renderSearchInputHtml({
      id: 'addExSearch', clearId: 'addExSearchClear', placeholder: `Buscar entre tus ${Object.keys(state.exercises).length} ejercicios...`,
      onInputExpr: "_addExShowAll=false;debounceFn('addEx', renderAddExList, 200)",
      onClearExpr: "_addExShowAll=false;renderAddExList();"
    })}
    <div id="addExCatStrip" style="display:flex;gap:5px;overflow-x:auto;margin-bottom:10px;padding-bottom:2px">
      ${cats.map(c => `<button class="chip-btn ${c==='Todas'?'blue':''}" data-acat="${esc(c)}" onclick="setAddExCat(${jsArg(c)})">${esc(c)}</button>`).join('')}
    </div>
    <div id="addExList" style="max-height:40dvh;overflow-y:auto"></div>
  `, { key: 'addExModal', reopen: () => openAddExerciseModal(_addExPhase || 'auto') });
  renderAddExList();
}

function renderAddExList() {
  const rawQ = (document.getElementById('addExSearch')?.value || '').trim();
  const q = rawQ.toLowerCase();
  const cat = _addExCat || 'Todas';
  const list = Object.values(state.exercises)
    .filter(e => (cat === 'Todas' || e.cat === cat) && e.name.toLowerCase().includes(q))
    .sort((a,b) => a.name.localeCompare(b.name));
  const el = document.getElementById('addExList');
  if (!el) return;
  const exactExists = rawQ && Object.keys(state.exercises).some(k => k.toLowerCase() === q);
  const phTargetLbl = _addExPhase === 'auto' ? 'su sección automática' : PHASE_META[_addExPhase||'main'].label;
  const createHint = (rawQ && !exactExists) ? `
    <div class="list-item accent-blue">
      <div style="min-width:0">
        <div style="font-weight:700;font-size:13px;color:var(--ink-blue)">Crear "${esc(rawQ)}"</div>
        <div style="font-size:11.5px;color:var(--muted)">Elegí métricas y agregalo a ${phTargetLbl}</div>
      </div>
      <button class="chip-btn blue" onclick="openExerciseFormModal(null, _addExPhase||'auto', ${jsArg(rawQ)})">+ Crear</button>
    </div>
  ` : '';
  const limit = _addExShowAll ? list.length : 25;
  const moreBtn = (!_addExShowAll && list.length > 25)
    ? `<button class="chip-btn blue" style="width:100%;justify-content:center;padding:9px;margin-top:6px" onclick="_addExShowAll=true;renderAddExList();">Mostrar todos (${list.length})</button>`
    : '';
  el.innerHTML = createHint + (list.slice(0, limit).map(e => {
    const autoPhKey = getBlockPhase({ ex: e.name });
    const autoPh = PHASE_META[autoPhKey];
    return `
      <div class="list-item">
        <div style="min-width:0">
          <div style="font-weight:700;font-size:13px"><span class="cat-dot" style="background:${getCatColor(e.cat)};margin-right:6px"></span>${esc(e.name)}</div>
          <div style="font-size:11.5px;color:var(--muted)">${esc(e.cat)} · ${autoPh.label} · ${formatSec(resolveRestSec(e.rest,90))}</div>
        </div>
        <button class="chip-btn blue" onclick="addExerciseToDay(${jsArg(e.name)}, _addExPhase==='auto'?null:_addExPhase)">+ Agregar</button>
      </div>
    `;
  }).join('') || (!createHint ? '<div class="empty-state">Sin coincidencias</div>' : '')) + moreBtn;
}

function makeDefaultSetForType(cfg) {
  const m = getExMetrics(cfg);
  let defT = null;
  if (m.t) {
    if (cfg?.defaultDuration) defT = cfg.defaultDuration;
    else if (isClimbingEx(cfg, null)) defT = '2:00:00';
    else if (isSwimmingEx(cfg, null)) defT = '1:00:00';
    else if (m.d) defT = '0:15:00';
    else defT = '0:00:30';
  }
  return {
    w: m.w ? 0 : null,
    r: m.r ? 10 : null,
    rL: null, rR: null, p: null,
    d: m.d ? 0 : null,
    t: defT, tL: cfg?.uni ? defT : null, tR: cfg?.uni ? defT : null,
    inc: null, spd: null,
    grade: '', routes: null, style: '',
    com: '', done: false, st: 'E', rir: ''
  };
}

function addExerciseToDay(exName, explicitPhase = null) {
  const arr = ensureDay(currentDate);
  const prev = getPreviousCompleted(exName, currentDate);
  const cfg = state.exercises[exName] || { type: 'wr', cat: 'Espalda' };
  const phase = (explicitPhase && PHASE_META[explicitPhase])
    ? explicitPhase
    : getBlockPhase({ ex: exName });
  const sets = prev
    ? prev.sets.map(s => ({ ...s, done: false, rir: '', effScale: '', pr: '' }))
    : [makeDefaultSetForType(cfg)];
  arr.push({ id: makeBlockId(), updatedAt: Date.now(), ex: exName, phase, rest: resolveRestSec(cfg.rest, 90), sets });
  openPhaseForDate(currentDate, phase);
  markDayUpdated(currentDate);
  persistState();
  closeModal();
  renderAll();
  showToast(`Agregado a ${PHASE_META[phase].label}: ${exName}`);
}

let routineUseLatest = true;

let _selImportCtx = null;

function getLatestBlockInSameRoutine(rtId, exName, targetDate) {
  if (!rtId) return null;
  const allDates = Object.keys(state.workouts).sort().reverse();
  const searchIn = (datesList) => {
    for (const dt of datesList) {
      if (state.dayMeta?.[dt]?.routineId !== rtId) continue;
      for (const b of (state.workouts[dt] || [])) {
        if (b.ex === exName) {
          const doneSets = b.sets.filter(s => s.done);
          if (doneSets.length > 0) return { date: dt, sets: doneSets, fromSameRoutine: true };
        }
      }
    }
    return null;
  };
  return searchIn(allDates.filter(d => d < targetDate)) || searchIn(allDates.filter(d => d !== targetDate));
}

function findSessionsWithPending(beforeDate) {
  const dates = Object.keys(state.workouts).filter(d => d < beforeDate).sort().reverse();
  const transferredMap = getTransferredPendingMap();
  const out = [];
  for (const dt of dates) {
    const ordered = getOrderedDayBlocks(state.workouts[dt] || []);
    const pend = [];
    ordered.forEach(({ block: b, idx }) => {
      if (getBlockPhase(b) === 'sport') return;
      const doneN = b.sets.filter(s => s.done).length;
      const missingN = b.sets.length - doneN;
      if (missingN <= 0) return;
      const tr = b.id ? transferredMap[`${dt}|${b.id}`] : null;
      if (tr && tr.allSets >= missingN) return;
      pend.push({ idx, block: b, doneN, totalN: b.sets.length });
    });
    if (pend.length) out.push({ date: dt, items: pend });
  }
  return out;
}

function findLastSessionWithPending(beforeDate) {
  const all = findSessionsWithPending(beforeDate);
  return all.length ? all[0] : null;
}

function _buildPendingExtrasCtx(sessions, targetDate = null) {
  const chosen = (targetDate ? sessions.find(s => s.date === targetDate) : null) || sessions[0];
  return {
    kind: 'pending_extras',
    srcDate: chosen.date,
    pendingDates: sessions.map(s => ({ date: s.date, count: s.items.length })),
    name: 'Pendientes → Extras',
    items: chosen.items.map(it => ({
      idx: it.idx,
      ex: it.block.ex,
      phase: 'extras',
      ss: it.block.ss || null,
      setsCount: it.totalN - it.doneN,
      doneN: it.doneN,
      totalN: it.totalN,
      checked: true
    }))
  };
}

function openPendingToExtrasModal(targetDate = null) {
  const sessions = findSessionsWithPending(currentDate);
  if (!sessions.length) {
    showToast('No hay ejercicios pendientes en sesiones anteriores');
    return;
  }
  _selImportCtx = _buildPendingExtrasCtx(sessions, targetDate);
  renderSelectiveImportModal({ resetListScroll: true });
}

function selectPendingExtrasDate(dt) {
  const sessions = findSessionsWithPending(currentDate);
  if (!sessions.length) return;
  const strip = document.getElementById('pendDateStrip');
  const prevStripLeft = strip ? strip.scrollLeft : 0;
  _selImportCtx = _buildPendingExtrasCtx(sessions, dt);
  renderSelectiveImportModal({ resetListScroll: true });
  const nextStrip = document.getElementById('pendDateStrip');
  if (nextStrip) {
    nextStrip.scrollLeft = prevStripLeft;
    const actBtn = nextStrip.querySelector('.pend-date-chip.active');
    if (actBtn && actBtn.scrollIntoView) {
      actBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }
}

function openLoadRoutineModal() {
  const activeRts = (state.routines || []).filter(r => !r.archived);
  const archivedRts = (state.routines || []).filter(r => !!r.archived);
  const rowHtml = (r) => `
    <div class="list-item">
      <div style="min-width:0">
        <div style="font-weight:700">${esc(r.name)}</div>
        <div style="font-size:11.5px;color:var(--muted)">${r.items.length} ejercicios · ${r.items.reduce((a,x)=>a+(x.sets?x.sets.length:(x.count||3)),0)} series</div>
      </div>
      <button class="chip-btn green" onclick="openRoutineSelectModal(${jsArg(r.id)})">Elegir ›</button>
    </div>
  `;
  openModal(`Cargar rutina · ${formatDateDMY4(currentDate)}`, `
    ${activeRts.map(rowHtml).join('') || `
      <div class="empty-state">
        <div style="margin-bottom:10px">No tenés rutinas activas.</div>
        <button class="chip-btn blue" onclick="closeModal();openRoutineEditorModal(null);">+ Crear primera rutina</button>
      </div>
    `}
    ${archivedRts.length ? `
      <details class="drive-prev-details" style="margin-top:10px">
        <summary>Rutinas archivadas (${archivedRts.length})</summary>
        <div style="margin-top:8px">${archivedRts.map(rowHtml).join('')}</div>
      </details>
    ` : ''}
  `, { key: 'loadRoutineModal' });
}

function openRoutineSelectModal(rtId, forceLatest) {
  const r = state.routines.find(x => x.id === rtId);
  if (!r) return;
  const useLatest = (forceLatest !== undefined) ? forceLatest : routineUseLatest;
  const ordered = getOrderedRoutineItems(r.items || []);
  _selImportCtx = {
    kind: 'routine',
    rtId,
    name: r.name,
    useLatest,
    items: ordered.map(({ item: it, idx }) => ({
      idx,
      ex: it.ex,
      phase: getBlockPhase(it),
      ss: it.ss || null,
      setsCount: (it.sets && it.sets.length) ? it.sets.length : (it.count || 3),
      checked: true
    }))
  };
  renderSelectiveImportModal({ resetListScroll: true });
}

function openCopyDaySelectModal(srcDate) {
  const src = state.workouts[srcDate] || [];
  if (!src.length) { showToast(`No hay ejercicios cargados el ${formatDateDMY4(srcDate)}`); return; }
  const ordered = getOrderedDayBlocks(src);
  _selImportCtx = {
    kind: 'day',
    srcDate,
    name: formatDateLong(srcDate),
    items: ordered.map(({ block: b, idx }) => ({
      idx,
      ex: b.ex,
      phase: getBlockPhase(b),
      ss: b.ss || null,
      setsCount: b.sets.length,
      checked: true
    }))
  };
  renderSelectiveImportModal({ resetListScroll: true });
}

function _syncSelectiveImportUi() {
  const ctx = _selImportCtx;
  if (!ctx) return;
  const selCount = ctx.items.filter(x => x.checked).length;
  const allChecked = selCount === ctx.items.length;
  const toggleBtn = document.getElementById('selImportToggleAllBtn');
  if (toggleBtn) toggleBtn.textContent = allChecked ? 'Deseleccionar todo' : 'Seleccionar todo';
  const commitBtn = document.getElementById('selImportCommitBtn');
  if (commitBtn) {
    commitBtn.disabled = selCount === 0;
    commitBtn.textContent = ctx.kind === 'pending_extras'
      ? `Traer a Extras (${selCount}/${ctx.items.length})`
      : (ctx.kind === 'day' ? `Copiar (${selCount}/${ctx.items.length})` : `Cargar (${selCount}/${ctx.items.length})`);
  }
}

function onSelectiveImportToggle(i, checked) {
  if (!_selImportCtx || !_selImportCtx.items[i]) return;
  _selImportCtx.items[i].checked = !!checked;
  _syncSelectiveImportUi();
}

function toggleAllSelectiveImport() {
  if (!_selImportCtx) return;
  const allChecked = _selImportCtx.items.every(x => x.checked);
  const nextVal = !allChecked;
  _selImportCtx.items.forEach(x => { x.checked = nextVal; });
  document.querySelectorAll('#selImportList input[type="checkbox"]').forEach(cb => {
    cb.checked = nextVal;
  });
  _syncSelectiveImportUi();
}

function renderSelectiveImportModal(opts = {}) {
  const ctx = _selImportCtx;
  if (!ctx) return;
  const selCount = ctx.items.filter(x => x.checked).length;
  const allChecked = selCount === ctx.items.length;
  const titleTxt = ctx.kind === 'routine'
    ? ctx.name
    : (ctx.kind === 'pending_extras' ? ctx.name : `Copiar · ${ctx.name}`);
  const pendStripHtml = (ctx.kind === 'pending_extras' && Array.isArray(ctx.pendingDates) && ctx.pendingDates.length) ? `
    <div id="pendDateStrip" class="pend-date-strip">
      ${ctx.pendingDates.map(pd => {
        const dObj = parseISO(pd.date);
        const lbl = `${DOW_SUN[dObj.getDay()]} ${formatDateSmartYear(pd.date)} (${pd.count})`;
        const isAct = pd.date === ctx.srcDate;
        return `<button class="pend-date-chip ${isAct ? 'active' : ''}" onclick="selectPendingExtrasDate('${pd.date}')">${esc(lbl)}</button>`;
      }).join('')}
    </div>
  ` : '';

  const latestToggleHtml = ctx.kind === 'routine' ? `
    <div class="field-row" style="padding-top:0;margin-bottom:8px">
      <div class="field-lbl">Precargar estructura y pesos previos</div>
      <button class="switch ${ctx.useLatest?'on':''}" onclick="_selImportCtx.useLatest=!_selImportCtx.useLatest;routineUseLatest=_selImportCtx.useLatest;renderSelectiveImportModal();"></button>
    </div>
  ` : '';

  const renderSelRow = (it, i) => {
    const subMeta = ctx.kind === 'pending_extras'
      ? `${it.setsCount} ${it.setsCount===1?'pendiente':'pendientes'} (${it.doneN}/${it.totalN} hechas)`
      : `${it.setsCount} ${it.setsCount===1?'serie':'series'}${it.ss ? ` · <span style="color:${getSupersetColor(it.ss)};font-weight:700">Superserie ${esc(it.ss)}</span>` : ''}`;
    return `
      <label class="list-item" style="cursor:pointer;${it.ss ? `border-left:3px solid ${getSupersetColor(it.ss)}` : ''}">
        <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1">
          <input type="checkbox" ${it.checked?'checked':''} style="width:18px;height:18px;accent-color:var(--green);flex-shrink:0"
            onchange="onSelectiveImportToggle(${i}, this.checked)" />
          <div style="min-width:0">
            <div style="font-weight:700;font-size:13px">${esc(it.ex)}</div>
            <div style="font-size:11.5px;color:var(--muted)">${subMeta}</div>
          </div>
        </div>
      </label>
    `;
  };

  let listHtml = '';
  if (ctx.kind === 'pending_extras') {
    listHtml = ctx.items.map((it, i) => renderSelRow(it, i)).join('');
  } else {
    const byPhase = {};
    ctx.items.forEach((it, i) => {
      const ph = PHASE_META[it.phase] ? it.phase : 'main';
      if (!byPhase[ph]) byPhase[ph] = [];
      byPhase[ph].push({ it, i });
    });
    let firstGrp = true;
    PHASE_LIST.forEach(pKey => {
      const grp = byPhase[pKey];
      if (!grp || !grp.length) return;
      listHtml += `<div class="sec-sub-hdr"${firstGrp ? ' style="margin-top:0"' : ''}>${PHASE_META[pKey].label}</div>`;
      firstGrp = false;
      listHtml += grp.map(({ it, i }) => renderSelRow(it, i)).join('');
    });
  }

  openModal(titleTxt, `
    ${pendStripHtml}
    ${latestToggleHtml}
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
      <span style="font-size:12px;color:var(--muted)">${ctx.kind === 'pending_extras' ? `Pendientes del ${formatDateDMY4(ctx.srcDate)} → Extras:` : 'Elegí qué ejercicios incluir:'}</span>
      <button id="selImportToggleAllBtn" class="chip-btn" style="padding:4px 8px;font-size:11.5px" onclick="toggleAllSelectiveImport()">
        ${allChecked ? 'Deseleccionar todo' : 'Seleccionar todo'}
      </button>
    </div>
    <div id="selImportList" style="max-height:48dvh;overflow-y:auto;margin-bottom:12px">
      ${listHtml}
    </div>
    <div class="modal-foot">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>
      <button id="selImportCommitBtn" class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="commitSelectiveImport()" ${selCount===0?'disabled':''}>
        ${ctx.kind === 'pending_extras' ? `Traer a Extras (${selCount}/${ctx.items.length})` : (ctx.kind === 'day' ? `Copiar (${selCount}/${ctx.items.length})` : `Cargar (${selCount}/${ctx.items.length})`)}
      </button>
    </div>
  `, { key: 'selImportModal', replace: true, resetScroll: !!opts.resetListScroll });
}

function commitSelectiveImport() {
  const ctx = _selImportCtx;
  if (!ctx) return;
  const chosenIdxs = new Set(ctx.items.filter(x => x.checked).map(x => x.idx));
  if (!chosenIdxs.size) { showToast('Elegí al menos un ejercicio'); return; }
  _selImportCtx = null;
  if (ctx.kind === 'routine') {
    loadRoutineToDate(ctx.rtId, ctx.useLatest, chosenIdxs);
  } else if (ctx.kind === 'pending_extras') {
    pullPendingIntoExtras(ctx.srcDate, chosenIdxs);
  } else {
    pullDayIntoCurrent(ctx.srcDate, chosenIdxs);
  }
}

function buildSupersetRemap(items, destBlocks) {
  const ssCounts = {};
  items.forEach(it => { if (it.ss) ssCounts[it.ss] = (ssCounts[it.ss] || 0) + 1; });
  const usedLetters = new Set((destBlocks || []).map(b => b.ss).filter(Boolean));
  const ssRemap = {};
  items.forEach(it => {
    const validSS = (it.ss && ssCounts[it.ss] >= 2) ? it.ss : null;
    if (validSS && !ssRemap[validSS]) {
      let cand = validSS;
      if (usedLetters.has(cand)) cand = SS_LETTERS.find(L => !usedLetters.has(L)) || ('S' + (usedLetters.size + 1));
      ssRemap[validSS] = cand;
      usedLetters.add(cand);
    }
  });
  return { ssCounts, ssRemap };
}

function pullPendingIntoExtras(srcDate, chosenIdxs) {
  const rawSrc = state.workouts[srcDate] || [];
  const selected = getOrderedDayBlocks(rawSrc).filter(x => chosenIdxs.has(x.idx)).map(x => x.block);
  if (!selected.length) return;
  saveUndoSnapshot('Pendientes a Extras');
  const dest = ensureDay(currentDate);
  const { ssCounts, ssRemap } = buildSupersetRemap(selected, dest);
  selected.forEach(b => {
    const validSS = (b.ss && ssCounts[b.ss] >= 2) ? ssRemap[b.ss] : null;
    const pendSets = b.sets.filter(s => !s.done);
    const setsToCopy = pendSets.length ? pendSets : b.sets;
    if (!b.id) { b.id = makeBlockId(); markWorkoutDateDirty(srcDate); }
    dest.push({
      id: makeBlockId(),
      updatedAt: Date.now(),
      ex: b.ex,
      phase: 'extras',
      rest: b.rest != null ? b.rest : null,
      ss: validSS,
      fromDate: srcDate,
      fromBlockId: b.id,
      sets: setsToCopy.map(s => ({ ...s, done: false, rir: '', effScale: '', pr: '' }))
    });
  });
  openPhaseForDate(currentDate, 'extras');
  markDayUpdated(currentDate);
  persistState();
  closeModal();
  renderAll();
  showToast(`${selected.length} ${selected.length===1?'ejercicio cargado':'ejercicios cargados'} en Extras ✓`, { label: 'Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
}

function loadRoutineToDate(rtId, forceLatest, chosenIdxs = null) {
  const r = state.routines.find(x => x.id === rtId);
  if (!r) return;
  const useLatest = (forceLatest !== undefined) ? forceLatest : routineUseLatest;
  const arr = ensureDay(currentDate);
  const orderedRt = getOrderedRoutineItems(r.items || []);
  const filteredItems = (chosenIdxs ? orderedRt.filter(x => chosenIdxs.has(x.idx)) : orderedRt).map(x => x.item);
  if (!filteredItems.length) return;
  saveUndoSnapshot(`Rutina ${r.name}`);

  const { ssCounts, ssRemap } = buildSupersetRemap(filteredItems, arr);
  let matchedSameRt = 0, matchedGeneral = 0;

  const cloneCleanSet = (srcSet, fallbackSt = 'E') => ({
    w: srcSet.w ?? null, r: srcSet.r ?? null, rL: srcSet.rL ?? null, rR: srcSet.rR ?? null, p: srcSet.p ?? null,
    d: srcSet.d ?? null, t: srcSet.t ?? null, tL: srcSet.tL ?? null, tR: srcSet.tR ?? null,
    inc: srcSet.inc ?? null, spd: srcSet.spd ?? null,
    grade: srcSet.grade || '', routes: srcSet.routes ?? null, style: srcSet.style || '',
    com: srcSet.com || '', done: false,
    st: srcSet.st || fallbackSt || 'E',
    rir: '', effScale: '', pr: ''
  });

  filteredItems.forEach(it => {
    const cfg = state.exercises[it.ex] || { type: 'wr' };
    let srcHistory = null;
    if (useLatest) {
      srcHistory = getLatestBlockInSameRoutine(rtId, it.ex, currentDate);
      if (srcHistory) matchedSameRt++;
      else {
        srcHistory = getLatestCompletedForTemplate(it.ex, currentDate);
        if (srcHistory) matchedGeneral++;
      }
    }

    const tmplSets = (it.sets && it.sets.length) ? it.sets : [];
    const tmplW = tmplSets.filter(s => (s.st || 'E') === 'W');
    const tmplEff = tmplSets.filter(s => (s.st || 'E') !== 'W');
    const targetEffCount = tmplSets.length ? tmplEff.length : (it.count || 3);

    let newSets = [];
    if (srcHistory && srcHistory.sets && srcHistory.sets.length) {
      const histW = srcHistory.sets.filter(s => (s.st || 'E') === 'W');
      const histEff = srcHistory.sets.filter(s => (s.st || 'E') !== 'W');
      const wPart = (histW.length ? histW : tmplW).map(ref => cloneCleanSet(ref, 'W'));
      let effPart = [];
      if (targetEffCount > 0) {
        if (histEff.length > 0) {
          effPart = histEff.slice(0, targetEffCount).map(ref => cloneCleanSet(ref, ref.st || 'E'));
          const padSrc = histEff[histEff.length - 1];
          while (effPart.length < targetEffCount) {
            effPart.push(cloneCleanSet(padSrc, 'E'));
          }
        } else if (tmplEff.length) {
          effPart = tmplEff.map(s => cloneCleanSet(s, s.st || 'E'));
        } else {
          for (let i = 0; i < targetEffCount; i++) effPart.push(makeDefaultSetForType(cfg));
        }
      }
      newSets = [...wPart, ...effPart];
    } else if (tmplSets.length) {
      newSets = tmplSets.map(s => cloneCleanSet(s, s.st || 'E'));
    } else {
      const targetSetsCount = it.count || 3;
      for (let i = 0; i < targetSetsCount; i++) newSets.push(makeDefaultSetForType(cfg));
    }

    const validSS = (it.ss && ssCounts[it.ss] >= 2) ? ssRemap[it.ss] : null;
    arr.push({
      id: makeBlockId(),
      updatedAt: Date.now(),
      ex: it.ex,
      phase: it.phase || null,
      rest: resolveRestSec(it.rest, resolveRestSec(cfg.rest, 90)),
      ss: validSS,
      sets: newSets
    });
  });

  if (!state.dayMeta) state.dayMeta = {};
  state.dayMeta[currentDate] = { ...(state.dayMeta[currentDate] || {}), routineId: rtId, updatedAt: Date.now() };
  markDayUpdated(currentDate, 'all');
  invalidatePrevCache();
  resetPhaseOverrideForDate(currentDate);
  persistState();
  closeModal();
  renderAll();
  const detailTxt = useLatest
    ? (matchedSameRt ? `${matchedSameRt} con tu última vez en esta rutina` : `${matchedGeneral} con últimos pesos`)
    : 'valores base';
  showToast(`"${r.name}" (${filteredItems.length} ${filteredItems.length===1?'ejercicio':'ejercicios'} · ${detailTxt}) ✓`, { label: 'Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
}

function buildRoutineItemsFromDay(blocks, opts = {}) {
  const incExtras = !!opts.includeExtras;
  const incSport = !!opts.includeSport;
  const filtered = getOrderedDayBlocks(blocks).filter(({ block: b }) => {
    const ph = getBlockPhase(b);
    if (ph === 'extras' && !incExtras) return false;
    if (ph === 'sport' && !incSport) return false;
    return true;
  });
  return filtered.map(({ block: b }) => ({
    ex: b.ex,
    phase: getBlockPhase(b),
    rest: getBlockRestSec(b),
    ss: b.ss || null,
    sets: b.sets.map(s => ({
      w: s.w, r: s.r, rL: s.rL ?? null, rR: s.rR ?? null,
      d: s.d, t: s.t, tL: s.tL ?? null, tR: s.tR ?? null,
      inc: s.inc ?? null, spd: s.spd ?? null,
      grade: s.grade || '', routes: s.routes ?? null, style: s.style || '',
      com: s.com, st: s.st || 'E'
    }))
  }));
}

function _renderRoutineDayFilterChecksHtml(blocks, prefix) {
  const extrasCnt = blocks.filter(b => getBlockPhase(b) === 'extras').length;
  const sportCnt = blocks.filter(b => getBlockPhase(b) === 'sport').length;
  if (!extrasCnt && !sportCnt) return '';
  return `
    <div style="margin-bottom:10px;padding:8px 10px;border-radius:10px;background:var(--surface2);border:1px solid var(--border);display:flex;flex-direction:column;gap:6px">
      <div style="font-size:11.5px;color:var(--muted);font-weight:700">Secciones excluidas por defecto:</div>
      ${extrasCnt ? `<label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer"><input type="checkbox" id="${prefix}_incExtras" style="width:16px;height:16px;accent-color:var(--blue)" /><span>Incluir Extras (${extrasCnt})</span></label>` : ''}
      ${sportCnt ? `<label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer"><input type="checkbox" id="${prefix}_incSport" style="width:16px;height:16px;accent-color:var(--blue)" /><span>Incluir Otras actividades (${sportCnt})</span></label>` : ''}
    </div>
  `;
}

function saveDayAsRoutine() {
  const blocks = state.workouts[currentDate] || [];
  if (!blocks.length) return;
  const filterHtml = _renderRoutineDayFilterChecksHtml(blocks, 'saveRt');
  openModal('Guardar nueva rutina', `
    <form onsubmit="event.preventDefault();commitSaveDayAsRoutine();">
      <div style="margin-bottom:10px">
        <div class="field-lbl" style="margin-bottom:4px">Nombre para esta rutina</div>
        <input type="text" id="saveRtNameIn" style="width:100%" value="${esc(`Rutina ${formatDateDMY4(currentDate)}`)}" />
      </div>
      ${filterHtml}
      <div class="modal-foot">
        <button type="button" class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>
        <button type="submit" class="chip-btn green" style="flex:2;justify-content:center;padding:10px">Guardar rutina</button>
      </div>
    </form>
  `);
  setTimeout(() => { const i = document.getElementById('saveRtNameIn'); if (i) { i.focus(); i.select(); } }, 60);
}

function commitSaveDayAsRoutine() {
  const blocks = state.workouts[currentDate] || [];
  const name = String(document.getElementById('saveRtNameIn')?.value || '').trim();
  if (!name) { showToast('Escribí un nombre para la rutina'); return; }
  const incExtras = !!document.getElementById('saveRt_incExtras')?.checked;
  const incSport = !!document.getElementById('saveRt_incSport')?.checked;
  const items = buildRoutineItemsFromDay(blocks, { includeExtras: incExtras, includeSport: incSport });
  if (!items.length) { showToast('Marcá al menos una sección para guardar'); return; }
  const newId = 'rt_' + Date.now();
  state.routines.unshift({
    id: newId,
    name,
    updatedAt: Date.now(),
    items
  });
  clearDeletion('routines', newId);
  if (!state.dayMeta) state.dayMeta = {};
  state.dayMeta[currentDate] = { ...(state.dayMeta[currentDate] || {}), routineId: newId, updatedAt: Date.now() };
  persistState();
  closeModal();
  renderAll();
  showToast('Nueva rutina guardada ✓');
}

function openAssignRoutineModal(targetDate = null) {
  const dt = targetDate || currentDate;
  const blocks = state.workouts[dt] || [];
  const curId = state.dayMeta?.[dt]?.routineId || '';
  const curRt = curId ? state.routines.find(r => r.id === curId) : null;

  if (!state.routines.length) {
    showToast('Primero creá o importá una rutina en la pestaña Rutinas');
    return;
  }

  const dayExSet = new Set(blocks.map(b => b.ex));
  const scoreFn = r => {
    const rtExSet = new Set((r.items || []).map(it => it.ex));
    let matches = 0;
    dayExSet.forEach(ex => { if (rtExSet.has(ex)) matches++; });
    return { r, matches, totalRt: rtExSet.size };
  };
  const sortScored = (a, b) => (b.r.id === curId ? 1 : 0) - (a.r.id === curId ? 1 : 0) || b.matches - a.matches || a.r.name.localeCompare(b.r.name);
  const activeScored = state.routines.filter(r => !r.archived || r.id === curId).map(scoreFn).sort(sortScored);
  const archivedScored = state.routines.filter(r => !!r.archived && r.id !== curId).map(scoreFn).sort(sortScored);
  const renderRow = ({ r, matches, totalRt }) => {
    const isCur = r.id === curId;
    const matchTxt = dayExSet.size > 0 && matches > 0 ? ` · ${matches}/${dayExSet.size} coincidencias` : '';
    const archTag = r.archived ? ' <span class="mini-tag" style="margin-left:4px">Archivada</span>' : '';
    return `
      <div class="list-item${isCur ? ' sel-blue' : ''}">
        <div style="min-width:0;flex:1">
          <div style="font-weight:700;font-size:13px">${esc(r.name)}${isCur ? ' <span class="mini-tag" style="color:var(--ink-blue);border-color:var(--blue);margin-left:4px">Actual</span>' : ''}${archTag}</div>
          <div style="font-size:11.5px;color:var(--muted)">${totalRt} ${totalRt===1?'ejercicio':'ejercicios'}${matchTxt}</div>
        </div>
        <button class="chip-btn ${isCur ? '' : 'green'}" onclick="setDayRoutineLink('${dt}', ${jsArg(r.id)})">${isCur ? 'Mantener' : 'Vincular'}</button>
      </div>
    `;
  };

  openModal(`Vincular rutina · ${formatDateDMY4(dt)}`, `
    <div style="font-size:11.5px;color:var(--muted);margin-bottom:10px;line-height:1.45">
      Asocia este día a una rutina existente para Calendario y Diagnóstico. <strong>No modifica tus ejercicios del día ni la plantilla.</strong>
    </div>
    ${curRt ? `
      <div style="margin-bottom:10px">
        <button class="menu-sheet-btn" onclick="setDayRoutineLink('${dt}', '')">
          <span>Quitar vínculo (dejar como sesión libre)</span>
          <span style="color:var(--muted)">✕</span>
        </button>
      </div>
    ` : ''}
    ${activeScored.map(renderRow).join('') || '<div class="empty-state" style="padding:14px">No tenés rutinas activas.</div>'}
    ${archivedScored.length ? `
      <details class="drive-prev-details" style="margin-top:10px">
        <summary>Rutinas archivadas (${archivedScored.length})</summary>
        <div style="margin-top:8px">${archivedScored.map(renderRow).join('')}</div>
      </details>
    ` : ''}
  `);
}

function setDayRoutineLink(targetDate, rtId) {
  const dt = targetDate || currentDate;
  if (!state.dayMeta) state.dayMeta = {};
  const nextId = rtId || '';
  state.dayMeta[dt] = { ...(state.dayMeta[dt] || {}), routineId: nextId, updatedAt: Date.now() };
  persistState();
  closeModal();
  renderAll();
  if (nextId) {
    const rt = state.routines.find(r => r.id === nextId);
    showToast(`Día vinculado a "${rt ? rt.name : 'rutina'}" ✓`);
  } else {
    showToast('Vínculo de rutina quitado ✓');
  }
}

function openUpdateTemplateModal() {
  const blocks = state.workouts[currentDate] || [];
  if (!blocks.length) return;
  if (!state.routines.length) { saveDayAsRoutine(); return; }
  const linkedId = state.dayMeta?.[currentDate]?.routineId || null;
  const linkedRt = linkedId ? state.routines.find(r => r.id === linkedId) : null;

  const activeOthers = state.routines.filter(r => !r.archived && (!linkedRt || r.id !== linkedRt.id));
  const filterHtml = _renderRoutineDayFilterChecksHtml(blocks, 'updRt');
  openModal('Actualizar rutina', `
    ${filterHtml}
    ${linkedRt ? `
      <button class="chip-btn green" style="width:100%;justify-content:center;padding:11px;margin-bottom:${activeOthers.length ? '12px' : '2px'}" onclick="executeUpdateTemplate(${jsArg(linkedRt.id)})">
        Sobrescribir "${esc(linkedRt.name)}" (rutina activa hoy)
      </button>
    ` : ''}
    ${activeOthers.length ? `
      <div style="font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:6px">${linkedRt ? 'O elegí otra rutina activa para actualizar:' : 'Elegí qué rutina sobrescribir:'}</div>
      ${activeOthers.map(r => `
        <div class="list-item">
          <div style="min-width:0;flex:1">
            <div style="font-weight:700">${esc(r.name)}</div>
            <div style="font-size:11.5px;color:var(--muted)">${r.items.length} ejercicios</div>
          </div>
          <button class="chip-btn blue" onclick="executeUpdateTemplate(${jsArg(r.id)})">Actualizar</button>
        </div>
      `).join('')}
    ` : ''}
  `);
}

function executeUpdateTemplate(rtId) {
  const blocks = state.workouts[currentDate] || [];
  const idx = state.routines.findIndex(r => r.id === rtId);
  if (idx < 0 || !blocks.length) return;
  const incExtras = !!document.getElementById('updRt_incExtras')?.checked;
  const incSport = !!document.getElementById('updRt_incSport')?.checked;
  const items = buildRoutineItemsFromDay(blocks, { includeExtras: incExtras, includeSport: incSport });
  if (!items.length) { showToast('Marcá al menos una sección para actualizar la rutina'); return; }
  const rtName = state.routines[idx].name;
  state.routines[idx].items = items;
  state.routines[idx].updatedAt = Date.now();
  clearDeletion('routines', rtId);
  if (!state.dayMeta) state.dayMeta = {};
  state.dayMeta[currentDate] = { ...(state.dayMeta[currentDate] || {}), routineId: rtId, updatedAt: Date.now() };
  persistState();
  closeModal();
  renderAll();
  showToast(`Rutina "${rtName}" actualizada ✓`);
}

/* ---- Full Template Creator & Editor ---- */
let editingRoutineDraft = null;
let _rtPickerQuery = '';
let _rtPickerShowAll = false;
let _rtRestPanel = null;

function openRoutineEditorModal(rtId) {
  _rtPickerQuery = '';
  _rtPickerShowAll = false;
  _rtRestPanel = null;
  if (rtId) {
    const orig = state.routines.find(r => r.id === rtId);
    if (!orig) return;
    editingRoutineDraft = {
      id: orig.id,
      name: orig.name,
      archived: !!orig.archived,
      items: orig.items.map(it => ({
        ex: it.ex,
        phase: it.phase || null,
        rest: resolveRestSec(it.rest, resolveRestSec(state.exercises[it.ex]?.rest, 90)),
        ss: it.ss || null,
        sets: (it.sets && it.sets.length) ? it.sets.map(s => ({ ...s })) : Array.from({ length: it.count || 3 }, () => ({ w: 0, r: 10 }))
      }))
    };
  } else {
    editingRoutineDraft = { id: null, name: '', archived: false, items: [] };
  }
  renderRoutineEditorModal();
}

function renderRoutineEditorModal() {
  const d = editingRoutineDraft;
  const isNew = !d.id;
  const ssGroups = {};
  d.items.forEach((it, i) => {
    if (it.ss) {
      if (!ssGroups[it.ss]) ssGroups[it.ss] = [];
      ssGroups[it.ss].push(i);
    }
  });
  const renderedSsHdr = new Set();
  openModal(isNew ? 'Nueva rutina' : 'Editar rutina', `
    <div style="margin-bottom:10px">
      <div class="field-lbl" style="margin-bottom:4px">Nombre de la rutina</div>
      <input type="text" id="rtEditName" style="width:100%" value="${esc(d.name)}" placeholder="Ej: Día 1 · Empuje + Piernas"
        oninput="editingRoutineDraft.name=this.value" />
    </div>

    <div style="margin-bottom:10px">
      ${d.items.map((it, idx) => {
        const ph = getBlockPhase(it);
        const pm = PHASE_META[ph] || PHASE_META.main;
        const inSS = !!(it.ss && ssGroups[it.ss] && ssGroups[it.ss].length >= 2);
        const showRest = ph !== 'sport' && ph !== 'cooldown';
        let ssHdrHtml = '';
        if (inSS && !renderedSsHdr.has(it.ss)) {
          renderedSsHdr.add(it.ss);
          const col = getSupersetColor(it.ss);
          const grpIdxs = ssGroups[it.ss];
          const ssRest = resolveRestSec(d.items[grpIdxs[grpIdxs.length - 1]]?.rest, 90);
          const ssRestOpen = !!(_rtRestPanel && _rtRestPanel.kind === 'ss' && _rtRestPanel.key === it.ss);
          ssHdrHtml = `
            <div class="rt-ss-hdr" style="--ss-color:${col}">
              <span class="rt-ss-title">Superserie ${esc(it.ss)}</span>
              ${showRest ? `<button class="rt-rest-btn" onclick="toggleDraftRestPanel('ss',${jsArg(it.ss)})">${svgIcon('stopwatch', 12)} ${ssRest === 0 ? '0 s' : formatSec(ssRest)}</button>` : ''}
            </div>
            ${(showRest && ssRestOpen) ? renderDraftRestInlineHtml('ss', it.ss, ssRest, `Descanso · Superserie ${it.ss}`) : ''}
          `;
        }
        const itemRest = resolveRestSec(it.rest, 90);
        const itemRestOpen = !!(_rtRestPanel && _rtRestPanel.kind === 'item' && _rtRestPanel.key === idx);
        return `${ssHdrHtml}
        <div class="rt-edit-item" data-rtidx="${idx}" style="${it.ss ? `border-left:3px solid ${getSupersetColor(it.ss)}` : ''}">
          <div class="rt-edit-top">
            <div style="font-weight:700;font-size:13.5px;min-width:0;flex:1">${esc(it.ex)}</div>
            ${(!inSS && showRest) ? `<button class="rt-rest-btn" onclick="toggleDraftRestPanel('item',${idx})">${svgIcon('stopwatch', 12)} ${itemRest === 0 ? '0 s' : formatSec(itemRest)}</button>` : ''}
            <button class="drag-handle" onpointerdown="startRoutineItemDrag(event, ${idx})" title="Arrastrar para reordenar">≡</button>
          </div>
          <div class="rt-edit-ctrls">
            <button class="chip-btn" style="padding:4px 7px;font-size:11.5px;color:${pm.color};border-color:${pm.color}" onclick="cycleDraftPhase(${idx})" title="Cambiar sección">${pm.label}</button>
            <button class="ex-tbtn ${it.ss ? 'ss-active' : ''}" style="${it.ss ? `--ss-color:${getSupersetColor(it.ss)}` : ''}" onclick="cycleDraftSuperset(${idx})" title="Vincular / cambiar superserie (A–H)">${it.ss ? esc(it.ss) : svgIcon('link', 14)}</button>
            <button class="ex-tbtn" onclick="changeDraftSets(${idx},-1)" title="Menos series">−</button>
            <span style="min-width:52px;text-align:center;font-weight:700;font-size:12px;white-space:nowrap">${it.sets.length} ${it.sets.length===1?'serie':'series'}</span>
            <button class="ex-tbtn" onclick="changeDraftSets(${idx},1)" title="Más series">+</button>
            <div style="margin-left:auto;display:flex;gap:4px">
              <button class="ex-tbtn" onclick="_rtRestPanel=null;editingRoutineDraft.items.splice(${idx},1);renderRoutineEditorModal();" title="Quitar">✕</button>
            </div>
          </div>
          ${(!inSS && showRest && itemRestOpen) ? renderDraftRestInlineHtml('item', idx, itemRest, 'Descanso en esta rutina') : ''}
        </div>`;
      }).join('') || '<div class="empty-state" style="padding:18px">Agregá ejercicios abajo para armar tu rutina.</div>'}
    </div>
    <div class="card" style="padding:10px;background:var(--surface2)">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px">
        <div style="font-weight:700;font-size:12px">+ Agregar ejercicio a la rutina</div>
        <button class="chip-btn blue" style="padding:4px 8px;font-size:11.5px" onclick="openExerciseFormModal(null, null, document.getElementById('rtAddExQ')?.value || '', { addToRoutineDraft: true })">+ Crear ejercicio</button>
      </div>
      ${renderSearchInputHtml({
        id: 'rtAddExQ', clearId: 'rtAddExClear', value: _rtPickerQuery, placeholder: 'Buscar ejercicio de tu catálogo...', wrapStyle: 'margin-bottom:6px',
        onInputExpr: "_rtPickerQuery=this.value;_rtPickerShowAll=false;debounceFn('draftEx', renderDraftExPicker, 200)",
        onClearExpr: "_rtPickerQuery='';_rtPickerShowAll=false;renderDraftExPicker();"
      })}
      <div id="rtDraftPicker" style="max-height:170px;overflow-y:auto"></div>
    </div>
    <div class="modal-foot">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="saveRoutineDraft()">Guardar rutina</button>
    </div>
  `, { key: 'routineEditor', reopen: () => renderRoutineEditorModal() });
  renderDraftExPicker();
}

function toggleDraftRestPanel(kind, key) {
  if (_rtRestPanel && _rtRestPanel.kind === kind && _rtRestPanel.key === key) _rtRestPanel = null;
  else _rtRestPanel = { kind, key };
  renderRoutineEditorModal();
}

function setDraftRestValue(kind, key, val, closeAfter = false) {
  if (!editingRoutineDraft) return;
  const sec = resolveRestSec(val, 90);
  if (kind === 'ss') {
    editingRoutineDraft.items.forEach(o => { if (o.ss === key) o.rest = sec; });
  } else {
    const it = editingRoutineDraft.items[key];
    if (it) it.rest = sec;
  }
  if (closeAfter) _rtRestPanel = null;
  renderRoutineEditorModal();
}

function renderDraftRestInlineHtml(kind, key, curRest, titleLbl) {
  const kArg = kind === 'ss' ? jsArg(key) : Number(key);
  return `
    <div class="inline-pop-strip" style="margin:6px 0 4px" onclick="event.stopPropagation()">
      <div class="inline-pop-head">
        <span>${esc(titleLbl)}</span>
        <div style="display:flex;align-items:center;gap:6px">
          <div class="unit-in-wrap compact">
            <input type="number" min="0" value="${curRest}" onchange="setDraftRestValue('${kind}',${kArg},this.value,false)" />
            <span class="unit-in-sfx">s</span>
          </div>
          <button class="ex-tbtn" style="width:24px;height:24px;font-size:11.5px" onclick="toggleDraftRestPanel('${kind}',${kArg})">✕</button>
        </div>
      </div>
      <div class="inline-pop-chips">
        ${REST_PRESET_SECS.map(s => `<button class="chip-btn ${curRest===s?'green':''}" onclick="setDraftRestValue('${kind}',${kArg},${s},true)">${s===0?'0 s':formatSec(s)}</button>`).join('')}
      </div>
    </div>
  `;
}

function renderDraftExPicker() {
  const rawQ = (document.getElementById('rtAddExQ')?.value ?? _rtPickerQuery ?? '').trim();
  const q = rawQ.toLowerCase();
  const list = Object.values(state.exercises)
    .filter(e => e.name.toLowerCase().includes(q))
    .sort((a,b) => a.name.localeCompare(b.name));
  const el = document.getElementById('rtDraftPicker');
  if (!el) return;
  const exactExists = rawQ && Object.keys(state.exercises).some(k => k.toLowerCase() === q);
  const createRow = (rawQ && !exactExists) ? `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 4px;border-bottom:1px solid var(--line-hair)">
      <span style="font-size:12px;color:var(--ink-blue);font-weight:700">+ Crear "${esc(rawQ)}"</span>
      <button class="chip-btn blue" style="padding:4px 8px;font-size:11.5px" onclick="openExerciseFormModal(null, null, ${jsArg(rawQ)}, { addToRoutineDraft: true })">Crear</button>
    </div>
  ` : '';
  const limit = _rtPickerShowAll ? list.length : 25;
  const moreBtn = (!_rtPickerShowAll && list.length > 25)
    ? `<button class="chip-btn blue" style="width:100%;justify-content:center;padding:8px;margin-top:6px" onclick="_rtPickerShowAll=true;renderDraftExPicker();">Mostrar todos (${list.length})</button>`
    : '';
  el.innerHTML = createRow + (list.slice(0, limit).map(e => `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 4px;border-bottom:1px solid var(--line-hair)">
      <span style="font-size:12px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-right:6px"><span class="cat-dot" style="background:${getCatColor(e.cat)};margin-right:5px"></span>${esc(e.name)}</span>
      <button class="chip-btn blue" style="padding:4px 8px;font-size:11.5px;flex-shrink:0" onclick="addExToDraft(${jsArg(e.name)})">+ Agregar</button>
    </div>
  `).join('') || (!createRow ? '<div style="font-size:11.5px;color:var(--muted);padding:8px">Sin resultados</div>' : '')) + moreBtn;
}

function addExToDraft(exName) {
  const cfg = state.exercises[exName] || { type: 'wr' };
  const ph = getBlockPhase({ ex: exName });
  const prev = getLatestCompletedForTemplate(exName, currentDate);
  const fallbackCount = ph === 'sport' ? 1 : ((ph === 'warmup' || ph === 'cooldown' || ph === 'cardio') ? 2 : 3);
  const count = (prev && prev.sets.length) ? prev.sets.length : fallbackCount;
  const sets = Array.from({ length: count }, (_, i) => {
    if (prev && prev.sets[i]) return { w: prev.sets[i].w, r: prev.sets[i].r, d: prev.sets[i].d, t: prev.sets[i].t, com: prev.sets[i].com };
    return makeDefaultSetForType(cfg);
  });
  editingRoutineDraft.items.push({ ex: exName, phase: ph, rest: resolveRestSec(cfg.rest, 90), ss: null, sets });
  renderRoutineEditorModal();
}
function cycleDraftPhase(idx) {
  const it = editingRoutineDraft.items[idx];
  const cur = getBlockPhase(it);
  const next = PHASE_LIST[(PHASE_LIST.indexOf(cur) + 1) % PHASE_LIST.length];
  it.phase = next;
  if (it.ss) {
    editingRoutineDraft.items.forEach(o => { if (o.ss === it.ss) o.phase = next; });
  }
  renderRoutineEditorModal();
}
function cycleDraftSuperset(idx) {
  const it = editingRoutineDraft.items[idx];
  const opts = [null, ...SS_LETTERS];
  const cur = opts.indexOf(it.ss || null);
  const nextSs = opts[(cur + 1) % opts.length];
  it.ss = nextSs;
  if (nextSs) {
    const mates = editingRoutineDraft.items.filter((o, i) => i !== idx && o.ss === nextSs);
    if (mates.length) {
      it.phase = getBlockPhase(mates[0]);
      it.rest = resolveRestSec(mates[mates.length - 1].rest, 90);
    }
  } else {
    it.rest = resolveRestSec(state.exercises[it.ex]?.rest, 90);
  }
  renderRoutineEditorModal();
}

function changeDraftSets(idx, delta) {
  const it = editingRoutineDraft.items[idx];
  if (delta < 0 && it.sets.length > 1) it.sets.pop();
  else if (delta > 0 && it.sets.length < 15) it.sets.push({ ...(it.sets[it.sets.length - 1] || { w: 0, r: 10 }) });
  renderRoutineEditorModal();
}

function saveRoutineDraft() {
  const name = (editingRoutineDraft.name || '').trim();
  if (!name) { showToast('Poné un nombre a la rutina'); return; }
  if (!editingRoutineDraft.items.length) { showToast('Agregá al menos un ejercicio'); return; }
  const ssCounts = {};
  const ssFirstPhase = {};
  const ssRestMap = {};
  editingRoutineDraft.items.forEach(it => {
    if (it.ss) {
      ssCounts[it.ss] = (ssCounts[it.ss] || 0) + 1;
      if (!ssFirstPhase[it.ss]) ssFirstPhase[it.ss] = getBlockPhase(it);
      ssRestMap[it.ss] = resolveRestSec(it.rest, 90);
    }
  });
  const lonely = Object.entries(ssCounts).filter(([,c]) => c < 2).map(([k]) => k);
  if (lonely.length) {
    showToast(`La superserie ${lonely.join(', ')} tiene un solo ejercicio: poné la misma letra en 2 o más`);
    return;
  }
  editingRoutineDraft.items.forEach(it => {
    if (it.ss) {
      if (ssFirstPhase[it.ss]) it.phase = ssFirstPhase[it.ss];
      if (ssRestMap[it.ss] != null) it.rest = ssRestMap[it.ss];
    }
  });
  if (editingRoutineDraft.id) {
    const idx = state.routines.findIndex(r => r.id === editingRoutineDraft.id);
    if (idx >= 0) {
      state.routines[idx] = {
        id: editingRoutineDraft.id,
        name,
        archived: !!editingRoutineDraft.archived,
        updatedAt: Date.now(),
        items: editingRoutineDraft.items
      };
    }
    clearDeletion('routines', editingRoutineDraft.id);
  } else {
    const newId = 'rt_' + Date.now();
    state.routines.unshift({ id: newId, name, archived: false, updatedAt: Date.now(), items: editingRoutineDraft.items });
    clearDeletion('routines', newId);
  }
  persistState();
  closeModal();
  renderAll();
  showToast(`Rutina "${name}" guardada ✓`);
}

function openCopyDayModal() {
  const recentDates = Object.keys(state.workouts)
    .filter(d => d !== currentDate && (state.workouts[d] || []).length > 0)
    .sort()
    .reverse()
    .slice(0, 8);
  const defaultSrc = recentDates[0] || addDaysISO(currentDate, -7);

  openModal(`Copiar día anterior · ${formatDateDMY4(currentDate)}`, `
    ${recentDates.length ? `
      <div style="max-height:46dvh;overflow-y:auto;margin-bottom:12px">
        ${recentDates.map(dt => {
          const blks = getOrderedDayBlocks(state.workouts[dt] || []).map(x => x.block);
          const srcRtId = state.dayMeta?.[dt]?.routineId || '';
          const srcRt = srcRtId ? state.routines.find(r => r.id === srcRtId) : null;
          const names = blks.slice(0, 3).map(b => b.ex).join(', ') + (blks.length > 3 ? ` +${blks.length - 3}` : '');
          return `
            <div class="list-item">
              <div style="min-width:0;flex:1">
                <div style="font-weight:700;font-size:13px">${formatDateLong(dt)}${srcRt ? ` <span class="mini-tag" style="margin-left:4px;color:var(--ink-blue)">${esc(srcRt.name)}</span>` : ''}</div>
                <div style="font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${blks.length} ${blks.length===1?'ejercicio':'ejercicios'}: ${esc(names)}</div>
              </div>
              <button class="chip-btn green" onclick="openCopyDaySelectModal('${dt}')">Elegir ›</button>
            </div>
          `;
        }).join('')}
      </div>
    ` : '<div class="empty-state" style="padding:18px;margin-bottom:10px">Todavía no hay sesiones anteriores guardadas.</div>'}
    <div class="field-row" style="border-top:1px solid var(--border);padding-top:10px">
      <div class="field-lbl">Otra fecha</div>
      <div style="display:flex;gap:6px;align-items:center">
        <input type="date" id="copySourceDate" value="${defaultSrc}" />
        <button class="chip-btn blue" onclick="executeCopyDay()">Copiar</button>
      </div>
    </div>
  `);
}

function executeCopyDay() {
  const srcDate = document.getElementById('copySourceDate')?.value;
  if (!srcDate) return;
  openCopyDaySelectModal(srcDate);
}

function pullDayIntoCurrent(srcDate, chosenIdxs = null) {
  const rawSrc = state.workouts[srcDate] || [];
  const ordSrc = getOrderedDayBlocks(rawSrc);
  const src = (chosenIdxs ? ordSrc.filter(x => chosenIdxs.has(x.idx)) : ordSrc).map(x => x.block);
  if (!src.length) { showToast(`No hay ejercicios seleccionados del ${formatDateDMY4(srcDate)}`); return; }
  saveUndoSnapshot(`Copiar ${formatDateDMY4(srcDate)}`);
  const dest = ensureDay(currentDate);
  const { ssCounts, ssRemap } = buildSupersetRemap(src, dest);
  src.forEach(b => {
    const validSS = (b.ss && ssCounts[b.ss] >= 2) ? ssRemap[b.ss] : null;
    dest.push({
      id: makeBlockId(),
      updatedAt: Date.now(),
      ex: b.ex,
      phase: b.phase || null,
      rest: b.rest != null ? b.rest : null,
      ss: validSS,
      sets: b.sets.map(s => ({ ...s, done: false, rir: '', effScale: '', pr: '' }))
    });
  });
  const srcRtId = state.dayMeta?.[srcDate]?.routineId || '';
  if (srcRtId && state.routines.some(r => r.id === srcRtId) && !state.dayMeta?.[currentDate]?.routineId) {
    if (!state.dayMeta) state.dayMeta = {};
    state.dayMeta[currentDate] = { ...(state.dayMeta[currentDate] || {}), routineId: srcRtId, updatedAt: Date.now() };
  }
  resetPhaseOverrideForDate(currentDate);
  markDayUpdated(currentDate);
  persistState();
  closeModal();
  renderAll();
  showToast(`Traído desde ${formatDateDMY4(srcDate)} (${src.length} ${src.length===1?'ejercicio':'ejercicios'}) ✓`, { label: 'Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
}

/* -------------------- Exercise History Modal -------------------- */
function getExerciseHistoryEntries(exName) {
  const dates = Object.keys(state.workouts).sort().reverse();
  const entries = [];
  for (const dt of dates) {
    for (const b of state.workouts[dt]) {
      if (b.ex === exName) {
        entries.push({ dt, sets: b.sets || [], ss: b.ss || null, skipReason: b.skipReason || null });
      }
    }
  }
  return entries;
}

function renderExerciseHistoryListHtml(exName, showAll, toggleJsExpr) {
  const cfg = state.exercises[exName] || { type: 'wr' };
  const entries = getExerciseHistoryEntries(exName);
  if (!entries.length) return '<div class="empty-state">Sin registros</div>';
  const today = todayISO();
  const visible = showAll ? entries : entries.slice(0, 8);
  return visible.map(e => {
    const totalCnt = e.sets.length;
    const doneCnt = e.sets.filter(s => s.done).length;
    const allUndone = totalCnt > 0 && doneCnt === 0;
    const isPartial = doneCnt > 0 && doneCnt < totalCnt;
    const isClosedDay = e.dt < today || !!e.skipReason || !!state.dayMeta?.[e.dt]?.sessionEndTs;
    const cardCls = allUndone
      ? (isClosedDay ? 'hist-skipped' : 'hist-pending')
      : (isPartial ? 'hist-partial' : '');
    const statusBadge = allUndone
      ? (isClosedDay
          ? '<span class="mini-tag hist-badge-skip">No hecho</span>'
          : '<span class="mini-tag hist-badge-pend">Pendiente</span>')
      : (isPartial
          ? `<span class="mini-tag hist-badge-part">${doneCnt}/${totalCnt} ✓</span>`
          : '');
    const skipMeta = (doneCnt < totalCnt && e.skipReason) ? getSkipReasonMeta(e.skipReason) : null;

    return `
      <div class="card hist-card ${cardCls}">
        <div class="hist-card-head">
          <div class="hist-card-title">
            <strong class="${allUndone && isClosedDay ? 'hist-date-skip' : ''}">${formatDateDMY4(e.dt)}</strong>
            ${statusBadge}
            ${e.ss ? `<span class="mini-tag" style="color:${getSupersetColor(e.ss)};border-color:${getSupersetColor(e.ss)}">Superserie ${esc(e.ss)}</span>` : ''}
          </div>
          <button style="color:var(--ink-blue);font-size:11.5px;font-weight:700;flex-shrink:0" onclick="closeModal();selectDate('${e.dt}')">Ir al día ›</button>
        </div>
        ${skipMeta ? `<div class="hist-skip-row">${renderSkipTagHtml(skipMeta, { compact: true, size: 11 })}</div>` : ''}
        <div class="hist-sets-list">
          ${e.sets.map((s, i) => {
            const brief = esc(formatSetBrief(s, cfg, { date: e.dt }));
            const setLbl = esc(getSetDisplayLabel(e.sets, i));
            const comHtml = s.com ? ` <em>(${esc(s.com)})</em>` : '';
            if (s.done) {
              return `<div class="hist-set-row done"><span class="hist-set-mark ok">✓</span><span>${setLbl}: ${brief}${comHtml}</span></div>`;
            }
            if (isClosedDay) {
              return `<div class="hist-set-row skipped"><span class="hist-set-mark no">✕</span><span class="hist-set-txt">${setLbl}: ${brief}${comHtml}</span></div>`;
            }
            return `<div class="hist-set-row pending"><span class="hist-set-mark pend">○</span><span class="hist-set-txt">${setLbl}: ${brief}${comHtml}</span></div>`;
          }).join('')}
        </div>
      </div>
    `;
  }).join('') + (!showAll && entries.length > 8 ? `
    <button class="chip-btn blue" style="width:100%;justify-content:center;padding:9px;margin-top:4px" onclick="${toggleJsExpr}">Ver todas (${entries.length})</button>
  ` : '');
}

function openExerciseHistoryModal(exName, showAll = false) {
  histModalShowAll = !!showAll;
  openModal(`Historial · ${exName}`, `
    <div style="margin-bottom:10px">
      <button class="chip-btn blue" onclick="selectedChartEx=${jsArg(exName)};progressShowAllHist=false;analyticsSub='progress';closeModal();switchTab('analytics');">Ver gráfico completo en Análisis</button>
    </div>
    ${renderExerciseHistoryListHtml(exName, histModalShowAll, `openExerciseHistoryModal(${jsArg(exName)}, true)`)}
  `, { key: 'exHist_' + exName });
}

/* -------------------- VIEW 4: LIBRARY (ROUTINES + EXERCISES + CATEGORIES) -------------------- */
function getRoutineUsageStats() {
  const map = {};
  Object.keys(state.workouts || {}).sort().forEach(dt => {
    const rtId = state.dayMeta?.[dt]?.routineId;
    if (!rtId) return;
    const hasDone = (state.workouts[dt] || []).some(b => (b.sets || []).some(s => s.done));
    if (!hasDone) return;
    if (!map[rtId]) map[rtId] = { first: dt, last: dt, count: 0 };
    if (dt < map[rtId].first) map[rtId].first = dt;
    if (dt > map[rtId].last) map[rtId].last = dt;
    map[rtId].count++;
  });
  return map;
}

function formatMonthSpanAR(firstIso, lastIso) {
  if (!firstIso || !lastIso) return '';
  const monsCap = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  const monsLow = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  const fY = firstIso.slice(0, 4), fM = parseInt(firstIso.slice(5, 7), 10) - 1;
  const lY = lastIso.slice(0, 4), lM = parseInt(lastIso.slice(5, 7), 10) - 1;
  if (fY === lY && fM === lM) return `${monsCap[lM]} ${lY}`;
  if (fY === lY) return `${monsCap[fM]}–${monsLow[lM]} ${lY}`;
  return `${monsCap[fM]} ${fY.slice(2)}–${monsLow[lM]} ${lY.slice(2)}`;
}

function loadRoutineFromLibrary(rtId) {
  if (isCurrentDateLocked()) {
    currentDate = todayISO();
    const d = parseISO(currentDate);
    calYear = d.getFullYear(); calMonth = d.getMonth();
    showToast('Día pasado bloqueado · cambiando a hoy');
  }
  switchTab('workout');
  openRoutineSelectModal(rtId, true);
}

function openRoutineItemMenu(rtId) {
  const r = state.routines.find(x => x.id === rtId);
  if (!r) return;
  const isArch = !!r.archived;
  openModal(r.name, `
    <button class="menu-sheet-btn" onclick="toggleArchiveRoutine(${jsArg(rtId)})">
      <span>${isArch ? 'Restaurar a rutinas activas' : 'Archivar rutina'}</span>
      <span style="color:var(--muted)">›</span>
    </button>
    <button class="menu-sheet-btn" onclick="closeModal();duplicateRoutine(${jsArg(rtId)});">
      <span>Duplicar rutina</span>
      <span style="color:var(--muted)">›</span>
    </button>
    <button class="menu-sheet-btn danger" onclick="deleteRoutineById(${jsArg(rtId)})">
      <span>Eliminar rutina</span>
      <span>✕</span>
    </button>
  `, { key: 'rtMenu_' + rtId });
}

function toggleArchiveRoutine(rtId) {
  const r = state.routines.find(x => x.id === rtId);
  if (!r) return;
  r.archived = !r.archived;
  r.updatedAt = Date.now();
  persistState();
  closeModal();
  renderLibraryView();
  showToast(r.archived ? `"${r.name}" archivada ✓` : `"${r.name}" restaurada ✓`);
}

function startRoutineListDrag(ev, rtId) {
  const activeRts = state.routines.filter(r => !r.archived);
  const fromPos = activeRts.findIndex(r => r.id === rtId);
  if (fromPos < 0) return;
  createPointerListDrag(ev, {
    rowSelector: '.rt-list-item',
    containerSelector: '#view-library',
    idxAttr: 'rtpos',
    fromIdx: fromPos,
    label: activeRts[fromPos].name,
    onDrop: (from, to, side) => {
      const archived = state.routines.filter(r => !!r.archived);
      const [moved] = activeRts.splice(from, 1);
      let ins = to > from ? to - 1 : to;
      if (side === 'after') ins++;
      activeRts.splice(ins, 0, moved);
      state.routines = [...activeRts, ...archived];
      state.settings.routinesOrderUpdatedAt = Date.now();
      markSettingsUpdated();
      persistState();
      renderLibraryView();
    }
  });
}

function startCategoryDrag(ev, realIdx) {
  const cats = getCategories();
  if (!cats[realIdx]) return;
  const grpFlag = cats[realIdx].countVolume ? 'm' : 'a';
  createPointerListDrag(ev, {
    rowSelector: '.cat-list-item',
    containerSelector: '#view-library',
    idxAttr: 'catidx',
    fromIdx: realIdx,
    label: cats[realIdx].name,
    filterRow: (r) => r.dataset.catgrp === grpFlag,
    onDrop: (from, to, side) => {
      const arr = [...cats];
      const [moved] = arr.splice(from, 1);
      let ins = to > from ? to - 1 : to;
      if (side === 'after') ins++;
      arr.splice(ins, 0, moved);
      state.categories = arr;
      state.settings.categoriesOrderUpdatedAt = Date.now();
      markSettingsUpdated();
      persistState();
      renderLibraryView();
    }
  });
}

function openExercisesForCategory(catName) {
  libraryCat = catName;
  librarySearch = '';
  libraryExSort = 'az';
  libraryExShowAll = false;
  librarySub = 'exercises';
  renderLibraryView();
  scrollToTopInstant();
}

function renderLibraryView() {
  const el = document.getElementById('view-library');
  const prevScrollY = window.scrollY || 0;
  const savedHScroll = captureHScrolls(el);
  let body = '';
  if (librarySub === 'routines') {
    const rtStats = getRoutineUsageStats();
    const activeRts = (state.routines || []).filter(r => !r.archived);
    const archivedRts = (state.routines || []).filter(r => !!r.archived);
    body = `
      <div class="card">
        <div class="card-title">
          <span>Rutinas</span>
          <div style="display:flex;gap:5px;flex-wrap:wrap">
            <button class="chip-btn blue" onclick="openImportRoutineModal()">Importar</button>
            <button class="chip-btn blue" onclick="openRoutineEditorModal(null)">+ Nueva</button>
          </div>
        </div>

        ${activeRts.map((r, pos) => {
          const totSets = r.items.reduce((a,x)=>a+(x.sets?x.sets.length:(x.count||3)),0);
          const st = rtStats[r.id];
          const lastTxt = st ? ` · Última ${formatDateSmartYear(st.last)}` : '';
          const exCnt = r.items.length;
          return `
          <div class="list-item tap-row rt-list-item" data-rtpos="${pos}">
            <button class="list-item-main" onclick="openRoutineEditorModal(${jsArg(r.id)})">
              <div style="font-weight:700;font-size:13.5px">${esc(r.name)}</div>
              <div style="font-size:11.5px;color:var(--muted);margin-top:2px">
                ${exCnt} ${exCnt===1?'ejercicio':'ejercicios'} · ${totSets} ${totSets===1?'serie':'series'}${lastTxt}
              </div>
            </button>
            <div style="display:flex;gap:4px;align-items:center;flex-shrink:0">
              <button class="chip-btn green" style="padding:5px 9px;font-size:11.5px" onclick="loadRoutineFromLibrary(${jsArg(r.id)})">Cargar</button>
              <button class="ex-tbtn" onclick="openRoutineItemMenu(${jsArg(r.id)})" title="Opciones">⋮</button>
              <button class="drag-handle" onpointerdown="startRoutineListDrag(event, ${jsArg(r.id)})" title="Arrastrar para reordenar">≡</button>
            </div>
          </div>`;
        }).join('') || '<div class="empty-state">Todavía no tenés rutinas activas. Tocá <strong>+ Nueva</strong> o <strong>Importar</strong>.</div>'}
      </div>

      ${archivedRts.length ? `
        <details class="arch-details" ${libraryShowArchived ? 'open' : ''} ontoggle="libraryShowArchived=this.open">
          <summary>Archivadas (${archivedRts.length})</summary>
          <div class="arch-list">
            ${archivedRts.map(r => {
              const st = rtStats[r.id];
              const spanTxt = st ? `${formatMonthSpanAR(st.first, st.last)} · ${st.count} ${st.count===1?'sesión':'sesiones'}` : `${r.items.length} ${r.items.length===1?'ejercicio':'ejercicios'}`;
              return `
                <div class="list-item tap-row">
                  <button class="list-item-main" onclick="openRoutineEditorModal(${jsArg(r.id)})">
                    <div style="font-weight:700;font-size:13px;color:var(--muted)">${esc(r.name)}</div>
                    <div style="font-size:11.5px;color:var(--dim);margin-top:2px">${esc(spanTxt)}</div>
                  </button>
                  <button class="ex-tbtn" onclick="openRoutineItemMenu(${jsArg(r.id)})" title="Opciones">⋮</button>
                </div>
              `;
            }).join('')}
          </div>
        </details>
      ` : ''}
    `;
  } else if (librarySub === 'exercises') {
    const cats = ['Todas', ...getCategoryNames()];
    const exSessionsCnt = _computeExerciseSessionCounts();
    const unusedTotal = Object.keys(state.exercises).filter(n => !exSessionsCnt[n]).length;
    if (unusedTotal === 0 && libraryExSort === 'unused') libraryExSort = 'az';
    body = `
      <div class="card">
        <div class="card-title">
          <span>Ejercicios</span>
          <div style="display:flex;gap:5px;flex-wrap:wrap">
            <button class="chip-btn blue" onclick="openExerciseFormModal(null)">+ Nuevo</button>
          </div>
        </div>
        <div class="search-wrap">
          <input type="text" id="libExSearchInput" value="${esc(librarySearch)}" placeholder="Buscar ejercicio..."
            oninput="librarySearch=this.value;libraryExShowAll=false;debounceFn('libEx', ()=>{_syncLibSearchClear();renderLibraryExerciseList();}, 200)" />
          <button id="libExSearchClear" class="search-clear-btn" style="display:${librarySearch?'inline-flex':'none'}" onclick="librarySearch='';libraryExShowAll=false;const i=document.getElementById('libExSearchInput');if(i){i.value='';i.focus();}_syncLibSearchClear();renderLibraryExerciseList();">✕</button>
        </div>
        <div id="libCatStrip" data-keep-hscroll="libCatStrip" style="display:flex;gap:5px;overflow-x:auto;margin-bottom:8px;padding-bottom:2px">
          ${cats.map(c => `<button class="chip-btn ${libraryCat===c?'blue':''}" data-cat="${esc(c)}" onclick="setLibraryCategory(${jsArg(c)})">${esc(c)}</button>`).join('')}
        </div>
        <div class="lib-sort-row">
          <button class="chip-btn ${libraryExSort==='az'?'blue':''}" onclick="libraryExSort='az';libraryExShowAll=false;renderLibraryView();">A–Z</button>
          <button class="chip-btn ${libraryExSort==='used'?'blue':''}" onclick="libraryExSort='used';libraryExShowAll=false;renderLibraryView();">Más usados</button>
          ${unusedTotal > 0 ? `<button class="chip-btn ${libraryExSort==='unused'?'amber':''}" onclick="libraryExSort='unused';libraryExShowAll=false;renderLibraryView();">Sin usar (${unusedTotal})</button>` : ''}
        </div>
        <div id="libExList"></div>
      </div>
    `;
  } else {
    const cats = getCategories();
    const usage = {};
    Object.values(state.exercises).forEach(ex => {
      if (ex.cat) usage[ex.cat] = (usage[ex.cat] || 0) + 1;
    });
    const muscRows = [];
    const actRows = [];
    cats.forEach((c, idx) => {
      if (c.countVolume) muscRows.push({ c, idx });
      else actRows.push({ c, idx });
    });
    const renderCatRow = ({ c, idx }, grp) => {
      const cnt = usage[c.name] || 0;
      return `
        <div class="list-item tap-row cat-list-item" data-catidx="${idx}" data-catgrp="${grp}">
          <button class="list-item-main" onclick="openCategoryEditorModal(${idx})">
            <div style="font-weight:700;font-size:13px">
              <span class="cat-dot" style="background:${c.color};margin-right:6px"></span>${esc(c.name)}
            </div>
            <div style="font-size:11.5px;color:var(--muted);margin-top:2px">
              ${cnt} ${cnt===1?'ejercicio':'ejercicios'}
            </div>
          </button>
          <div style="display:flex;gap:4px;align-items:center;flex-shrink:0">
            <button class="ex-tbtn" onclick="openExercisesForCategory(${jsArg(c.name)})" title="Ver ejercicios de ${esc(c.name)}">${svgIcon('search', 13)}</button>
            <button class="drag-handle" onpointerdown="startCategoryDrag(event, ${idx})" title="Arrastrar para reordenar">≡</button>
          </div>
        </div>
      `;
    };
    body = `
      <div class="card">
        <div class="card-title">
          <span>Categorías</span>
          <button class="chip-btn blue" onclick="openCategoryEditorModal(null)">+ Nueva</button>
        </div>
        <div class="sec-sub-hdr">Grupos musculares</div>
        ${muscRows.map(x => renderCatRow(x, 'm')).join('') || '<div class="empty-state" style="padding:14px">Sin grupos musculares</div>'}
        <div class="sec-sub-hdr">Actividades</div>
        ${actRows.map(x => renderCatRow(x, 'a')).join('') || '<div class="empty-state" style="padding:14px">Sin actividades</div>'}
      </div>
    `;
  }

  el.innerHTML = `
    <div class="seg-tabs">
      <button class="seg-btn ${librarySub==='routines'?'active':''}" onclick="setLibrarySub('routines')">Rutinas</button>
      <button class="seg-btn ${librarySub==='exercises'?'active':''}" onclick="setLibrarySub('exercises')">Ejercicios</button>
      <button class="seg-btn ${librarySub==='categories'?'active':''}" onclick="setLibrarySub('categories')">Categorías</button>
    </div>
    ${body}
  `;
  restoreHScrolls(el, savedHScroll);
  if (librarySub === 'exercises') renderLibraryExerciseList();
  if (prevScrollY > 0 && Math.abs((window.scrollY || 0) - prevScrollY) > 2) window.scrollTo(0, prevScrollY);
}

function _syncLibSearchClear() {
  const b = document.getElementById('libExSearchClear');
  if (b) b.style.display = librarySearch ? 'inline-flex' : 'none';
}

function _computeExerciseSessionCounts() {
  const counts = {};
  Object.values(state.workouts || {}).forEach(blocks => {
    const seen = new Set();
    (blocks || []).forEach(b => {
      if (!seen.has(b.ex) && (b.sets || []).some(s => s.done)) {
        seen.add(b.ex);
        counts[b.ex] = (counts[b.ex] || 0) + 1;
      }
    });
  });
  return counts;
}

function setLibrarySub(sub) {
  librarySub = sub;
  renderLibraryView();
  scrollToTopInstant();
}

function setLibraryCategory(cat) {
  libraryCat = cat;
  libraryExShowAll = false;
  document.querySelectorAll('#libCatStrip .chip-btn').forEach(b => {
    b.classList.toggle('blue', b.dataset.cat === cat);
  });
  renderLibraryExerciseList();
}

function renderLibraryExerciseList() {
  const container = document.getElementById('libExList');
  if (!container) return;
  const q = librarySearch.trim().toLowerCase();
  const counts = _computeExerciseSessionCounts();
  let list = Object.values(state.exercises)
    .filter(e => (libraryCat === 'Todas' || e.cat === libraryCat) && e.name.toLowerCase().includes(q));
  if (libraryExSort === 'unused') {
    list = list.filter(e => !(counts[e.name] || 0));
  }
  if (libraryExSort === 'used') {
    list.sort((a, b) => (counts[b.name] || 0) - (counts[a.name] || 0) || a.name.localeCompare(b.name));
  } else {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }

  const limit = libraryExShowAll ? list.length : 25;
  const shown = list.slice(0, limit);
  const rowsHtml = shown.map(e => {
    const cnt = counts[e.name] || 0;
    const secTxt = (isVolumeCategory(e.cat) && Array.isArray(e.sec) && e.sec.length) ? ` · + ${e.sec.join(', ')}` : '';
    const line1 = `${esc(e.cat)}${esc(secTxt)} · ${cnt} ${cnt===1?'sesión':'sesiones'}`;
    const tags = [];
    const defPh = getBlockPhase({ ex: e.name });
    if (defPh && defPh !== 'main' && PHASE_META[defPh]) {
      tags.push(PHASE_META[defPh].label);
    }
    if (e.cat !== 'Natación' && e.cat !== 'Escalada' && e.cat !== 'Boulder') {
      tags.push(formatSec(resolveRestSec(e.rest, 90)));
    }
    const bwm = getExBwMode(e);
    if (bwm === 'weighted') tags.push('Lastre');
    else if (bwm === 'assisted') tags.push('Asistido');
    if (e.uni) tags.push('Izq/der');
    getExerciseGoalLabels(e).forEach(lbl => tags.push(esc(lbl)));
    return `
      <div class="list-item tap-row">
        <button class="list-item-main" onclick="openExerciseFormModal(${jsArg(e.name)})">
          <div style="font-weight:700;font-size:13px"><span class="cat-dot" style="background:${getCatColor(e.cat)};margin-right:6px"></span>${esc(e.name)}</div>
          <div style="font-size:11.5px;color:var(--muted);margin-top:2px">${line1}</div>
          ${tags.length ? `<div style="font-size:11.5px;color:var(--dim);margin-top:1px">${tags.join(' · ')}</div>` : ''}
        </button>
        <div style="display:flex;gap:5px;flex-shrink:0">
          <button class="ex-tbtn" onclick="openExerciseHistoryModal(${jsArg(e.name)})" title="Historial">${svgIcon('history', 14)}</button>
        </div>
      </div>
    `;
  }).join('');

  const moreBtn = (!libraryExShowAll && list.length > 25)
    ? `<button class="chip-btn blue" style="width:100%;justify-content:center;padding:9px;margin-top:6px" onclick="libraryExShowAll=true;renderLibraryExerciseList();">Mostrar todos (${list.length})</button>`
    : '';
  container.innerHTML = (rowsHtml || '<div class="empty-state">Sin coincidencias</div>') + moreBtn;
}

function duplicateRoutine(rtId) {
  const orig = state.routines.find(r => r.id === rtId);
  if (!orig) return;
  const copy = JSON.parse(JSON.stringify(orig));
  copy.id = 'rt_' + Date.now();
  copy.name = `${orig.name} (copia)`;
  copy.archived = false;
  copy.updatedAt = Date.now();
  clearDeletion('routines', copy.id);
  const idx = state.routines.findIndex(r => r.id === rtId);
  state.routines.splice(idx + 1, 0, copy);
  persistState();
  renderLibraryView();
  showToast(`Rutina "${copy.name}" creada ✓`);
}

function deleteRoutineById(rtId) {
  const idx = state.routines.findIndex(r => r.id === rtId);
  if (idx < 0) return;
  const rt = state.routines[idx];
  openConfirmModal({
    title: 'Eliminar rutina',
    message: `¿Eliminar la rutina guardada "${rt.name}"? (Si solo querés guardarla aparte, usá Archivar).`,
    confirmLabel: 'Eliminar',
    danger: true,
    onConfirm: () => {
      const curIdx = state.routines.findIndex(r => r.id === rtId);
      if (curIdx >= 0) {
        const rm = state.routines.splice(curIdx, 1)[0];
        if (rm && rm.id) recordDeletion('routines', rm.id);
      }
      persistState();
      closeModal();
      renderLibraryView();
      showToast('Rutina eliminada');
    }
  });
}

/* -------------------- Unified AI Text Importer & Exporter (v2.32 — Complete Context + Filtered CSV) -------------------- */
let _importIncludeCatalog = false;

function _fmtAvgClockMin(minsList) {
  if (!minsList || !minsList.length) return '';
  const avg = Math.round(minsList.reduce((a, b) => a + b, 0) / minsList.length);
  const h = Math.floor(avg / 60) % 24;
  const m = avg % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function _formatRoutineItemForAI(it) {
  const cfg = state.exercises[it.ex] || { name: it.ex, cat: '', type: 'wr' };
  const ph = PHASE_META[it.phase] ? it.phase : (cfg.defaultPhase || 'main');
  const phLbl = PHASE_META[ph]?.label || 'Entrenamiento';
  const sets = Array.isArray(it.sets) ? it.sets : [];
  const wCnt = sets.filter(s => (s.st || 'E') === 'W').length;
  const effSets = sets.filter(s => (s.st || 'E') !== 'W');
  const eCnt = effSets.length || sets.length || 3;
  const m = getExMetrics(cfg);

  let targetSpec = '';
  if (m.r) {
    const repGoal = (cfg.repRange || '').trim();
    const firstRep = effSets[0]?.r ?? sets[0]?.r ?? 10;
    targetSpec = `${eCnt}x${repGoal || firstRep}`;
  } else if (m.t) {
    const firstT = effSets[0]?.t || effSets[0]?.tL || cfg.defaultDuration || '0:00:30';
    const tSec = parseTimeToSec(firstT) || 30;
    const tTok = tSec >= 60 && tSec % 60 === 0 ? `${tSec / 60}m` : (tSec >= 60 ? formatTimeForInput(secToFitNotesTime(tSec)) : `${tSec}s`);
    targetSpec = `${eCnt}x${tTok}`;
  } else {
    targetSpec = `${eCnt}x1`;
  }
  const setsTok = wCnt > 0 ? `${wCnt}W + ${targetSpec}` : targetSpec;

  const restSec = it.rest != null ? resolveRestSec(it.rest, 90) : resolveRestSec(cfg.rest, 90);
  const parts = [`[${phLbl}] ${it.ex}${cfg.cat ? ` (${cfg.cat})` : ''}`, setsTok];
  if (ph !== 'cooldown' && ph !== 'sport') parts.push(`${restSec}s`);
  if (it.ss) parts.push(`SS-${it.ss}`);
  if (cfg.uni) parts.push('izq/der');
  const bwMode = getExBwMode(cfg);
  if (bwMode === 'weighted') parts.push('Lastre');
  else if (bwMode === 'assisted') parts.push('Asistido');
  if ((cfg.timeGoal || '').trim() && m.t && !m.r) parts.push(`meta: ${cfg.timeGoal.trim()}`);
  if ((cfg.distGoal || '').trim() && m.d) parts.push(`meta: ${cfg.distGoal.trim()}${getExDistUnit(cfg)}`);
  if ((cfg.note || '').trim()) parts.push(`nota: ${cfg.note.trim()}`);
  return '  ' + parts.join(' | ');
}

function buildCondensedHistoryForAI(months = 3) {
  if (!months || months <= 0) return '';
  const today = todayISO();
  const daysBack = Math.round(months * 30.4);
  const cutoff = addDaysISO(today, -daysBack);
  const dates = Object.keys(state.workouts || {}).filter(d => d >= cutoff && d <= today).sort();
  const activeRts = (state.routines || []).filter(r => !r.archived);

  const lines = [
    `CONTEXTO DE ENTRENAMIENTO (Últimos ${months} ${months===1?'mes':'meses'}: ${formatDateDMY4(cutoff)} a ${formatDateDMY4(today)} · ${dates.length} días con registro):`
  ];

  // 1. Rutinas activas completas (en formato estructurado)
  if (activeRts.length) {
    lines.push('');
    lines.push('RUTINAS ACTIVAS (estructura completa):');
    activeRts.forEach(r => {
      lines.push(`Rutina: ${r.name}`);
      getOrderedRoutineItems(r.items || []).forEach(it => {
        lines.push(_formatRoutineItemForAI(it));
      });
    });
  }

  if (!dates.length) {
    lines.push('');
    lines.push(`HISTORIAL (${months}M): Sin sesiones registradas en este período.`);
    return lines.join('\n');
  }

  // Collect detailed stats across period
  const exHist = {};
  const dayNotes = [];
  const rtClockMap = {};
  const sportClockMap = { Natación: { starts: [], ends: [], dows: new Set() }, Boulder: { starts: [], ends: [], dows: new Set() } };
  let swimSessions = 0, swimMin = 0, swimM = 0, climbSessions = 0, climbMin = 0;

  dates.forEach(dt => {
    const dm = state.dayMeta?.[dt] || {};
    if ((dm.note || '').trim()) {
      dayNotes.push({ dt, note: dm.note.trim() });
    }
    if (dm.sessionStartTs && dm.sessionEndTs && dm.sessionEndTs > dm.sessionStartTs) {
      const durMin = Math.round((dm.sessionEndTs - dm.sessionStartTs) / 60000);
      if (durMin >= 5 && durMin <= 360) {
        const rtObj = dm.routineId ? state.routines.find(r => r.id === dm.routineId) : null;
        const rtKey = rtObj ? rtObj.id : '__free__';
        const rtName = rtObj ? (rtObj.name + (rtObj.archived ? ' (archivada)' : '')) : 'Sesión libre';
        if (!rtClockMap[rtKey]) rtClockMap[rtKey] = { name: rtName, starts: [], ends: [] };
        const dS = new Date(dm.sessionStartTs), dE = new Date(dm.sessionEndTs);
        rtClockMap[rtKey].starts.push(dS.getHours() * 60 + dS.getMinutes());
        rtClockMap[rtKey].ends.push(dE.getHours() * 60 + dE.getMinutes());
      }
    }

    const blocks = state.workouts[dt] || [];
    const dowLbl = DOW_SUN[parseISO(dt).getDay()];
    blocks.forEach(b => {
      const cfg = state.exercises[b.ex] || { name: b.ex, cat: '', type: 'wr' };
      const doneSets = (b.sets || []).filter(s => s.done);
      const wDoneCnt = doneSets.filter(s => (s.st || 'E') === 'W').length;
      const effDone = doneSets.filter(s => (s.st || 'E') !== 'W');

      if (isSwimmingEx(cfg, b) && doneSets.length) {
        swimSessions++;
        swimMin += getBlockActivityMinutes(b, cfg);
        const du = getExDistUnit(cfg);
        doneSets.forEach(s => { const dv = Number(s.d)||0; swimM += (du==='km'?dv*1000:dv); });
        sportClockMap.Natación.dows.add(dowLbl);
        if (b.startTs && b.endTs && b.endTs > b.startTs) {
          const dS = new Date(b.startTs), dE = new Date(b.endTs);
          sportClockMap.Natación.starts.push(dS.getHours() * 60 + dS.getMinutes());
          sportClockMap.Natación.ends.push(dE.getHours() * 60 + dE.getMinutes());
        }
        return;
      }
      if (isClimbingEx(cfg, b) && doneSets.length) {
        climbSessions++;
        climbMin += getBlockActivityMinutes(b, cfg);
        sportClockMap.Boulder.dows.add(dowLbl);
        if (b.startTs && b.endTs && b.endTs > b.startTs) {
          const dS = new Date(b.startTs), dE = new Date(b.endTs);
          sportClockMap.Boulder.starts.push(dS.getHours() * 60 + dS.getMinutes());
          sportClockMap.Boulder.ends.push(dE.getHours() * 60 + dE.getMinutes());
        }
        return;
      }
      if (!effDone.length || !isEffectiveWorkBlock(b, cfg)) return;
      const top = getBestEffectiveSet(effDone, cfg, dt);
      const brief = top ? formatSetBrief(top, cfg, { date: dt }) : '';
      const effVals = [];
      const specialTypes = new Set();
      const setComments = [];
      effDone.forEach(s => {
        if (s.st && s.st !== 'E' && s.st !== 'W') specialTypes.add(s.st);
        if (s.rir !== '' && s.rir != null) {
          const sc = getSetEffortScale(s) || (state?.settings?.effortMode || 'RIR');
          const num = parseFloat(String(s.rir).replace('+', ''));
          if (!isNaN(num)) effVals.push({ sc, num });
        }
        if ((s.com || '').trim()) setComments.push(s.com.trim());
      });
      if (!exHist[b.ex]) exHist[b.ex] = [];
      exHist[b.ex].push({
        dt, top, brief, cfg,
        effCount: effDone.length,
        wCount: wDoneCnt,
        effVals,
        specialTypes: Array.from(specialTypes),
        comments: setComments
      });
    });
  });

  const diag = typeof computeDiagnosticsData === 'function' ? computeDiagnosticsData(months) : null;
  const muscles = getVolumeMuscles();
  const weeksInRange = Math.max(1, daysBack / 7);
  const { done: rangeVol } = computeRangeFractionalVolume(cutoff, today, muscles);
  const end28 = state.dayMeta?.[today]?.sessionEndTs ? today : addDaysISO(today, -1);
  const start28 = addDaysISO(end28, -27);
  const { done: vol28 } = computeRangeFractionalVolume(start28, end28, muscles);
  const lastBm = (state.bodyMetrics || []).slice(-1)[0];

  // 2. Panorama del período y horarios
  lines.push('');
  lines.push('PANORAMA, HÁBITOS Y HORARIOS:');
  if (diag) {
    lines.push(`• Sesiones: ${diag.activeSessionDays} · Adherencia efectiva: ${diag.totalDone}/${diag.totalPlanned} (${diag.adhPct}%)`);
    lines.push(`• Frecuencia D–S: ${diag.dowStats.map(d => `${d.label}:${d.sessions}`).join(' | ')}`);
    const sc = diag.schedule;
    if (sc.timedSessionsCount) {
      lines.push(`• Duración promedio: ${sc.avgMin} min (${sc.timedSessionsCount} ${sc.timedSessionsCount===1?'sesión':'sesiones'} con horario)${sc.densitySetsPerHr ? ` · Densidad ${fmtDec(sc.densitySetsPerHr, 1)} series/h` : ''}`);
    }
    if (sc.routineDurations.length) {
      lines.push('• Por rutina (duración y horario habitual): ' + sc.routineDurations.map(r => {
        const clk = rtClockMap[r.id];
        const hSpan = (clk && clk.starts.length) ? ` · ~${_fmtAvgClockMin(clk.starts)}–${_fmtAvgClockMin(clk.ends)}` : '';
        return `${r.name} ~${r.avgMin} min${hSpan} (${r.count})`;
      }).join('; '));
    }
    if (sc.slots.length) {
      lines.push('• Por franja horaria: ' + sc.slots.map(s => `${s.label}: ${s.sessions} ${s.sessions===1?'sesión':'sesiones'} (${s.planned?Math.round(s.done/s.planned*100):0}%)`).join(' | '));
    }
  }
  if (lastBm) {
    lines.push(`• Composición corporal (${formatDateDMY4(lastBm.date)}): Peso ${fmtDec(lastBm.weight, 1)} kg${lastBm.mme!=null?` · MME ${fmtDec(lastBm.mme, 1)} kg`:''}${lastBm.fatPct!=null?` · Grasa ${fmtDec(lastBm.fatPct, 1)}%`:''}`);
  }

  // 3. Volumen semanal + carga cruzada y deportes
  lines.push('');
  lines.push('VOLUMEN SEMANAL Y CARGA CRUZADA:');
  lines.push('• Volumen semanal por músculo (promedio período / últimas 4 semanas): ' +
    muscles.map(m => `${m} ${fmtDec(rangeVol[m]/weeksInRange, 1)}/${fmtDec(vol28[m]/4, 1)}`).join(', '));
  if (swimSessions || climbSessions) {
    const aParts = [];
    if (swimSessions) {
      const sm = sportClockMap.Natación;
      const hSpan = sm.starts.length ? ` · ~${_fmtAvgClockMin(sm.starts)}–${_fmtAvgClockMin(sm.ends)}` : '';
      const dTxt = sm.dows.size ? ` · ${Array.from(sm.dows).join('/')}` : '';
      aParts.push(`Natación ${swimSessions} ${swimSessions===1?'sesión':'sesiones'} (${swimMin} min, ${Math.round(swimM)} m${dTxt}${hSpan})`);
    }
    if (climbSessions) {
      const bm = sportClockMap.Boulder;
      const hSpan = bm.starts.length ? ` · ~${_fmtAvgClockMin(bm.starts)}–${_fmtAvgClockMin(bm.ends)}` : '';
      const dTxt = bm.dows.size ? ` · ${Array.from(bm.dows).join('/')}` : '';
      aParts.push(`Boulder ${climbSessions} ${climbSessions===1?'sesión':'sesiones'} (${climbMin} min${dTxt}${hSpan})`);
    }
    lines.push('• Actividades: ' + aParts.join(' | '));
  }
  if (diag?.cross) {
    const c = diag.cross;
    lines.push(`• Carga cruzada últimos 7 días: tirón/agarre ${c.pullGripSets} series${c.baseline.calibrated?` (prom ${fmtDec(c.baseline.avgPullGripSets,1)})`:''} + boulder ${c.climbMin} min${c.baseline.calibrated?` (prom ${fmtDec(c.baseline.avgClimbMin)})`:''} | empuje/hombros ${c.pushShoulderSets} series${c.baseline.calibrated?` (prom ${fmtDec(c.baseline.avgPushShoulderSets,1)})`:''} + natación ${c.swimMin} min${c.baseline.calibrated?` (prom ${fmtDec(c.baseline.avgSwimMin)})`:''} (${c.swimM} m)`);
  }

  // 4. Alertas de progresión
  if (diag && (diag.readyUp.length || diag.stagnant.length || diag.asymmetries.length)) {
    lines.push('');
    lines.push('ALERTAS DE PROGRESIÓN:');
    if (diag.readyUp.length) lines.push('• Listos para subir carga: ' + diag.readyUp.map(x => `${x.ex} (${x.lastBrief} · ${x.effTxt})`).join('; '));
    if (diag.stagnant.length) lines.push('• Estancados (≥3 sesiones): ' + diag.stagnant.map(x => `${x.ex} (${x.lastBrief})`).join('; '));
    if (diag.asymmetries.length) lines.push('• Asimetrías izq / der: ' + diag.asymmetries.map(x => `${x.ex} izq ${x.avgL} vs der ${x.avgR} (−${x.pct}% ${x.weak})`).join('; '));
  }

  // 5. Incompletos, omitidos, pasados de día e imprevistos
  if (diag && (diag.skippedRanking.length || diag.rescheduledFrequent?.length || diag.imprevisto.blocks)) {
    lines.push('');
    lines.push('INCOMPLETOS, OMITIDOS Y PENDIENTES:');
    if (diag.skippedRanking.length) {
      lines.push('• Ejercicios incompletos/omitidos (sin imprevistos): ' + diag.skippedRanking.map(x => `${x.ex} (${x.skipped} pendientes · ${x.pct}% · máx ${x.topDow}${x.reasonTxt?' · '+x.reasonTxt:''})`).join('; '));
    }
    if (diag.rescheduledFrequent?.length) {
      lines.push('• Ejercicios pasados de día (Pendientes): ' + diag.rescheduledFrequent.map(x => `${x.ex} (${x.count} veces${x.topDow ? ` · desde ${x.topDow}` : ''} · ${x.pct}% cumplido después)`).join('; '));
    }
    if (diag.imprevisto.blocks) {
      lines.push(`• Interrupciones por imprevisto (aparte): ${diag.imprevisto.days} día(s), ${diag.imprevisto.blocks} ${diag.imprevisto.blocks===1?'ejercicio':'ejercicios'} (${diag.imprevisto.sets} series)`);
    }
  }

  // 6. Progresión por ejercicio (enriquecida)
  const exEntries = Object.entries(exHist).sort((a, b) => b[1].length - a[1].length);
  if (exEntries.length) {
    lines.push('');
    lines.push('PROGRESIÓN POR EJERCICIO (sesiones · series · inicio → máximo → últimas 2):');
    exEntries.forEach(([exName, list]) => {
      const cfg = state.exercises[exName] || list[0].cfg || {};
      const first = list[0];
      let best = list[0];
      list.forEach(item => {
        if (item.top && best.top && compareEffectiveSets(item.top, best.top, item.cfg, item.dt, best.dt) > 0) best = item;
      });
      const rec = list.slice(-2).map(x => `${formatDateDM(x.dt)} ${x.brief}`).join(' ; ');

      const recentList = list.slice(-4);
      const eCounts = recentList.map(x => x.effCount);
      const minE = Math.min(...eCounts), maxE = Math.max(...eCounts);
      const eTxt = minE === maxE ? `${minE}s` : `${minE}–${maxE}s`;
      const wSessions = recentList.filter(x => x.wCount > 0);
      const wAvg = wSessions.length ? Math.round(wSessions.reduce((a, x) => a + x.wCount, 0) / wSessions.length) : 0;
      const setsSummary = wAvg > 0 ? `${eTxt} + ${wAvg}W` : eTxt;

      const recEff = recentList.flatMap(x => x.effVals);
      let effAvgTxt = '';
      if (recEff.length) {
        const lastScale = recEff[recEff.length - 1].sc;
        const sameScale = recEff.filter(x => x.sc === lastScale);
        if (sameScale.length) {
          const avg = sameScale.reduce((a, x) => a + x.num, 0) / sameScale.length;
          effAvgTxt = ` | ${lastScale} prom ${fmtDec(avg, 1)}`;
        }
      }

      const spSet = new Set(list.flatMap(x => x.specialTypes));
      const spTxt = spSet.size ? ` | tipos: ${Array.from(spSet).join(',')}` : '';

      const notesBits = [];
      if ((cfg.note || '').trim()) notesBits.push(`ajuste: ${cfg.note.trim()}`);
      const seenCom = new Set();
      const uniqComs = [];
      for (let i = list.length - 1; i >= 0 && uniqComs.length < 3; i--) {
        for (let j = list[i].comments.length - 1; j >= 0 && uniqComs.length < 3; j--) {
          const c = list[i].comments[j];
          const key = c.toLowerCase();
          if (!seenCom.has(key)) {
            seenCom.add(key);
            uniqComs.push(c);
          }
        }
      }
      if (uniqComs.length) notesBits.push(`notas: ${uniqComs.join(' / ')}`);
      const noteSuffix = notesBits.length ? ` | ${notesBits.join(' · ')}` : '';

      lines.push(`  - ${exName} (${list.length} ${list.length===1?'sesión':'sesiones'}, ${setsSummary}): inicio ${first.brief} | máximo ${best.brief} | últimas: ${rec}${effAvgTxt}${spTxt}${noteSuffix}`);
    });
  }

  // 7. Notas del día recientes
  if (dayNotes.length) {
    lines.push('');
    lines.push('NOTAS DEL DÍA RECIENTES:');
    dayNotes.slice(-12).forEach(x => {
      lines.push(`  - ${formatDateDM(x.dt)}: ${x.note}`);
    });
  }

  return lines.join('\n');
}

function buildGeminiUnifiedPrompt(months = _importHistMonths, includeCatalog = (months === 0 ? true : _importIncludeCatalog)) {
  const cats = getCategoryNames();
  const muscles = getVolumeMuscles();
  const showCatalog = months === 0 || !!includeCatalog;
  let catalogSection = [];
  if (showCatalog) {
    const byCat = {};
    cats.forEach(c => { byCat[c] = []; });
    Object.values(state.exercises).sort((a, b) => a.name.localeCompare(b.name)).forEach(e => {
      const k = e.cat || 'Otros';
      if (!byCat[k]) byCat[k] = [];
      byCat[k].push(e.name);
    });
    const catalogLines = Object.entries(byCat)
      .filter(([, arr]) => arr.length > 0)
      .map(([c, arr]) => `  ${c}: ${arr.join(', ')}`);
    catalogSection = [
      `MI CATÁLOGO ACTUAL (${Object.keys(state.exercises).length} ejercicios):`,
      ...catalogLines
    ];
  }

  const histBlock = months > 0 ? ('\n\n' + buildCondensedHistoryForAI(months)) : '';
  const nameRefRule = showCatalog
    ? '- Si un ejercicio ya existe en mi catálogo o historial de abajo, usá SU NOMBRE EXACTO para no partir mi historial.'
    : '- Si un ejercicio ya existe en mis rutinas activas o mi historial de abajo, usá SU NOMBRE EXACTO para no partir mi historial.';

  return [
    'Necesito que redactes rutinas y/o ejercicios nuevos en el formato exacto de texto plano importable por FitNotes+.',
    '',
    'REGLAS SOBRE MIS EJERCICIOS:',
    nameRefRule,
    '- NO te limites a usar solo los ejercicios que ya tengo: si considerás que conviene sumar un ejercicio nuevo o reemplazo que no figura abajo, agregalo libremente en el bloque Ejercicios: especificando su categoría principal y, si corresponde, sus músculos secundarios (sec:) y métricas.',
    '',
    'FORMATO OBLIGATORIO (un único bloque de texto plano):',
    '1. Para crear o definir ejercicios nuevos (sueltos o con especificación completa antes de una rutina), usá el encabezado:',
    '   Ejercicios:',
    '   [Sección] Nombre (Categoría) | sec: Músculo1, Músculo2 | métricas: Peso, Reps | meta: 8-12 | 90s | Opcionales',
    '2. Para crear uno o varios días de rutina, empezá cada día con:',
    '   Rutina: Nombre del día',
    '   [Sección] Nombre (Categoría) | SeriesxReps o SeriesxTiempo | Descanso | Opcionales',
    '   (Podés incluir ambos bloques juntos: primero Ejercicios: para los nuevos y luego Rutina: para los días, o solo Ejercicios:, o solo Rutina:).',
    '3. Secciones válidas: [Entrada en calor], [Entrenamiento], [Extras], [Cardio], [Elongación], [Otras actividades].',
    `4. Categorías válidas en mi app: ${cats.join(', ')}.`,
    `5. Músculos válidos para sec: (0,5 serie c/u, solo en ejercicios de grupos musculares): ${muscles.join(', ')}.`,
    '6. Métricas válidas (solo en Ejercicios: o ejercicios nuevos): Peso, Reps, Tiempo, Distancia, Pendiente, Velocidad, Grado, Estilo. Opcional: unidad: m o km, vel: km/h, esc/min, nivel o rpm, dur: 45s.',
    '7. Series y reps/tiempo en Rutina: usá "4x8", "3x8-12", "3x45s" o "2x1m". Si lleva aproximación, anteponé "2W + " (ej. "2W + 4x8-10"). Descanso: "120s", "90s", "1m30s", "0s".',
    '8. Superseries en Rutina: líneas consecutivas con "| SS-A", "| SS-B", ... hasta SS-H.',
    '9. Otros opcionales separados por "|": izq/der (unilateral), Lastre, Asistido, nota: ajuste breve.',
    '',
    'EJEMPLO (podés responder solo con Ejercicios:, solo con Rutina:, o ambos):',
    'Ejercicios:',
    '[Entrenamiento] Face Pull en Polea (Espalda) | sec: Hombros | métricas: Peso, Reps | meta: 12-15 | 75s | nota: polea alta',
    '',
    'Rutina: Día 1 · Empuje + Tirón',
    '[Entrada en calor] Movilidad Articular (Movilidad) | 2x10 | 30s',
    '[Entrenamiento] Dominadas (Espalda) | 1W + 4x6-8 | 150s | SS-A | Lastre',
    '[Entrenamiento] Press Inclinado con Mancuernas (Pecho) | 1W + 4x8-10 | 120s | SS-A',
    '[Entrenamiento] Face Pull en Polea (Espalda) | 3x12-15 | 75s',
    ...(catalogSection.length ? ['', ...catalogSection] : []),
    histBlock,
    '',
    'IMPORTANTE: Devolveme ÚNICAMENTE el bloque de texto plano listo para copiar y pegar (NO generes archivos descargables ni agregues texto introductorio ni explicaciones).'
  ].filter(x => x !== undefined).join('\n').replace(/\n{3,}/g, '\n\n');
}

function setImportHistMonths(m) {
  _importHistMonths = m;
  const curText = document.getElementById('rtImportBox')?.value || '';
  openImportRoutineModal(curText);
}

function toggleImportIncludeCatalog(checked) {
  _importIncludeCatalog = !!checked;
  const curText = document.getElementById('rtImportBox')?.value || '';
  openImportRoutineModal(curText);
}

function copyGeminiRoutinePrompt() {
  const incCat = _importHistMonths === 0 ? true : _importIncludeCatalog;
  const txt = buildGeminiUnifiedPrompt(_importHistMonths, incCat);
  const lbl = _importHistMonths > 0
    ? `Contexto para IA (${_importHistMonths}M${incCat ? ' + catálogo' : ''}) copiado ✓`
    : 'Prompt + catálogo copiado ✓';
  copyTextToClipboard(txt, lbl, 'Prompt para la IA');
}

async function pasteRoutineImportClipboard() {
  const box = document.getElementById('rtImportBox');
  if (!box) return;
  if (navigator.clipboard && navigator.clipboard.readText) {
    try {
      const txt = await navigator.clipboard.readText();
      if (!txt || !txt.trim()) { showToast('El portapapeles está vacío'); return; }
      box.value = txt;
      updateRoutineImportPreview();
      showToast('Texto pegado ✓');
      return;
    } catch (e) {}
  }
  box.focus();
  showToast('Pegá el texto en el recuadro');
}

function openImportRoutineModal(prefillText = '') {
  const opts = [
    [0, 'Solo catálogo'],
    [1, '1M'],
    [2, '2M'],
    [3, '3M'],
    [6, '6M']
  ];
  const exCount = Object.keys(state.exercises || {}).length;
  const copyBtnLbl = _importHistMonths > 0
    ? `Copiar para la IA (${_importHistMonths}M${_importIncludeCatalog ? ' + catálogo' : ''})`
    : 'Copiar para la IA (solo catálogo)';

  openModal('Importar con IA', `
    <div class="imp-step-box">
      <div class="sec-sub-hdr" style="margin-top:0">1. Copiar contexto para la IA</div>
      <div class="range-bar" style="margin-bottom:8px">
        ${opts.map(([m, lbl]) => `<button class="range-btn ${_importHistMonths===m?'active':''}" onclick="setImportHistMonths(${m})">${lbl}</button>`).join('')}
      </div>
      ${_importHistMonths > 0 ? `
        <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted);margin-bottom:8px;cursor:pointer">
          <input type="checkbox" ${_importIncludeCatalog ? 'checked' : ''} onchange="toggleImportIncludeCatalog(this.checked)" />
          <span>Incluir catálogo completo (${exCount} ejercicios)</span>
        </label>
      ` : ''}
      <button class="chip-btn blue" style="width:100%;justify-content:center;padding:9px" onclick="copyGeminiRoutinePrompt()">
        ${copyBtnLbl}
      </button>
      ${_importHistMonths > 0 ? `
        <button class="chip-btn" style="width:100%;justify-content:center;padding:8px;margin-top:6px" onclick="exportCSV(false, ${_importHistMonths})">
          Exportar CSV (${_importHistMonths}M)
        </button>
      ` : ''}
    </div>

    <div class="imp-step-box" style="margin-bottom:0">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px">
        <div class="sec-sub-hdr" style="margin:0">2. Pegar texto (rutinas y/o ejercicios)</div>
        <button class="chip-btn blue" style="padding:4px 9px;font-size:11.5px" onclick="pasteRoutineImportClipboard()">Pegar</button>
      </div>
      <textarea id="rtImportBox" rows="7" style="width:100%;font-size:11.5px;font-family:monospace"
        oninput="debounceFn('rtImpPrev', updateRoutineImportPreview, 200)"
        placeholder="Ejercicios:&#10;[Entrenamiento] Face Pull (Espalda) | sec: Hombros | métricas: Peso, Reps | 75s&#10;&#10;Rutina: Día 1 · Empuje&#10;[Entrenamiento] Press Plano (Pecho) | 1W + 4x6-8 | 150s">${esc(prefillText)}</textarea>
      <div id="rtImportPreview" class="rt-import-preview" style="display:none"></div>
    </div>

    <div class="modal-foot">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="executeImportRoutine()">Importar</button>
    </div>
  `, { key: 'importAiModal', replace: true });
  if (prefillText) updateRoutineImportPreview();
}

function updateRoutineImportPreview() {
  const box = document.getElementById('rtImportBox');
  const prevEl = document.getElementById('rtImportPreview');
  if (!box || !prevEl) return;
  const raw = (box.value || '').trim();
  if (!raw) { prevEl.style.display = 'none'; prevEl.innerHTML = ''; return; }
  const { routines, newExercises, reusedNames, existingStandalone } = parseRoutineImportText(raw);
  prevEl.style.display = 'block';
  if (!routines.length && !newExercises.length) {
    if (existingStandalone.length) {
      prevEl.innerHTML = `<span style="color:var(--ink-amber)">Todos los ejercicios indicados ya existen en tu catálogo (${existingStandalone.map(esc).join(', ')}).</span>`;
    } else {
      prevEl.innerHTML = '<span style="color:var(--ink-amber)">No se detectó todavía ninguna línea válida de rutina o ejercicio.</span>';
    }
    return;
  }

  const activeRts = (state.routines || []).filter(r => !r.archived);
  const newNamesLow = new Set(routines.map(r => r.name.trim().toLowerCase()));
  const collidingActive = activeRts.filter(r => newNamesLow.has(r.name.trim().toLowerCase()));

  let html = '';
  if (routines.length) {
    html += `
      <div style="font-weight:700;color:var(--ink-green);margin-bottom:4px">
        Rutinas a crear
      </div>
      ${routines.map(rt => {
        const ssSet = [...new Set(rt.items.map(i => i.ss).filter(Boolean))];
        const totalSets = rt.items.reduce((a, x) => a + (x.sets ? x.sets.length : 0), 0);
        return `<div style="font-size:11.5px;color:var(--muted)">• <strong style="color:var(--text)">${esc(rt.name)}</strong>: ${rt.items.length} ${rt.items.length===1?'ejercicio':'ejercicios'}, ${totalSets} ${totalSets===1?'serie':'series'}${ssSet.length ? ` · ${ssSet.length===1?'Superserie':'Superseries'} ${ssSet.join(', ')}` : ''}</div>`;
      }).join('')}
    `;
  }

  html += `
    <div style="font-weight:700;color:var(--ink-blue);margin-top:${routines.length ? '7px' : '0'};margin-bottom:3px">
      Impacto en catálogo${reusedNames.length ? ` · ${reusedNames.length} reutilizado${reusedNames.length===1?'':'s'}` : ''}${newExercises.length ? ` · +${newExercises.length} nuevo${newExercises.length===1?'':'s'}` : ''}
    </div>
  `;
  if (newExercises.length) {
    html += newExercises.map(ex => {
      const secTxt = (ex.sec && ex.sec.length) ? ` (+ ${ex.sec.join(', ')})` : '';
      return `<div style="font-size:11.5px;color:var(--muted)">+ <strong style="color:var(--text)">${esc(ex.name)}</strong> · ${esc(ex.cat)}${esc(secTxt)}</div>`;
    }).join('');
  }
  if (existingStandalone.length) {
    html += `<div style="font-size:11.5px;color:var(--ink-amber);margin-top:4px">Ya existen (se omiten): ${existingStandalone.map(esc).join(', ')}</div>`;
  }

  if (routines.length && activeRts.length) {
    const defMode = collidingActive.length ? 'matching' : 'none';
    html += `
      <div style="margin-top:8px;padding-top:7px;border-top:1px solid var(--line-hair)">
        <div style="font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:4px">Rutinas activas actuales:</div>
        <select id="rtImportArchiveMode" style="width:100%;font-size:11.5px;padding:5px 7px">
          <option value="none" ${defMode==='none'?'selected':''}>Mantener todas las activas</option>
          ${collidingActive.length ? `<option value="matching" ${defMode==='matching'?'selected':''}>Archivar las ${collidingActive.length} con nombre repetido</option>` : ''}
          <option value="all">Archivar todas las activas (${activeRts.length}) · nuevo ciclo</option>
        </select>
      </div>
    `;
  }
  prevEl.innerHTML = html;
}

function _matchCategoryName(rawCat) {
  const clean = String(rawCat || '').trim();
  if (!clean) return null;
  const exact = getCatObj(clean);
  if (exact) return exact.name;
  const low = clean.toLowerCase();
  const found = getCategories().find(c => c.name.toLowerCase() === low);
  return found ? found.name : null;
}

function _parseMetricsSpec(rawStr) {
  const m = { w:false, r:false, t:false, d:false, inc:false, spd:false, grade:false, style:false };
  String(rawStr || '').split(/[,+/]/).map(s => s.trim().toLowerCase()).filter(Boolean).forEach(tok => {
    if (/^(peso|kg|w|weight|carga)$/.test(tok)) m.w = true;
    else if (/^(reps?|repeticiones?|r)$/.test(tok)) m.r = true;
    else if (/^(tiempo|time|t|duracion|duración)$/.test(tok)) m.t = true;
    else if (/^(dist|distancia|d|metros|km)$/.test(tok)) m.d = true;
    else if (/^(pend|pendiente|inc|inclinacion|inclinación)$/.test(tok)) m.inc = true;
    else if (/^(vel|velocidad|spd|speed)$/.test(tok)) m.spd = true;
    else if (/^(grado|grade)$/.test(tok)) m.grade = true;
    else if (/^(estilo|style|natacion|natación)$/.test(tok)) m.style = true;
  });
  return Object.values(m).some(Boolean) ? m : null;
}

function parseRoutineImportText(rawText) {
  let txt = String(rawText || '').trim();
  if (!txt) return { routines: [], newExercises: [], reusedNames: [], existingStandalone: [] };

  const fenceMatch = txt.match(/```(?:txt|text|markdown)?\s*\n([\s\S]*?)\n```/i);
  if (fenceMatch) txt = fenceMatch[1].trim();
  else txt = txt.replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/i, '').trim();

  const routines = [];
  const newExercises = [];
  const newExMap = {};
  const reusedSet = new Set();
  const existingStandalone = [];
  let mode = 'auto';
  let curRt = null;

  const phaseAlias = {
    'calor': 'warmup', 'warmup': 'warmup', 'entrada en calor': 'warmup', 'calentamiento': 'warmup',
    'sesión': 'main', 'sesion': 'main', 'entrenamiento': 'main', 'main': 'main',
    'extras': 'extras', 'extra': 'extras',
    'cardio': 'cardio', 'calma': 'cooldown', 'cooldown': 'cooldown', 'vuelta a la calma': 'cooldown', 'elongación': 'cooldown', 'elongacion': 'cooldown', 'elong.': 'cooldown',
    'otras': 'sport', 'otras actividades': 'sport', 'sport': 'sport'
  };
  const volMuscles = new Set(getVolumeMuscles());

  txt.split(/\r?\n/).forEach(line => {
    const l = line.trim();
    if (!l || l.startsWith('#') || l.startsWith('//') || l.startsWith('```')) return;

    if (/^(?:ejercicios|catálogo|catalogo)\s*:?\s*$/i.test(l)) {
      mode = 'exercises';
      curRt = null;
      return;
    }
    const rtHdr = l.match(/^(?:rutina|día|dia)\s*[:\-]\s*(.+)$/i);
    if (rtHdr) {
      mode = 'routine';
      curRt = { id: 'rt_' + Date.now() + '_' + Math.floor(Math.random()*999), name: rtHdr[1].trim(), archived: false, items: [] };
      routines.push(curRt);
      return;
    }

    let restLine = l.replace(/^[-*•]\s*/, '');
    let phase = 'main';
    let hasExplicitPhase = false;
    const phM = restLine.match(/^\[([^\]]+)\]\s*(.*)$/);
    if (phM) {
      phase = phaseAlias[phM[1].trim().toLowerCase()] || 'main';
      hasExplicitPhase = true;
      restLine = phM[2].trim();
    }
    const parts = restLine.split('|').map(p => p.trim()).filter(Boolean);
    if (!parts.length) return;

    let exRaw = parts[0];
    let cat = phase === 'warmup' ? 'Movilidad' : (phase === 'cooldown' ? 'Estiramiento' : (getCategoryNames()[0] || 'Espalda'));
    const catM = exRaw.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
    if (catM) {
      const matched = _matchCategoryName(catM[2]);
      if (matched) {
        exRaw = catM[1].trim();
        cat = matched;
        if (!hasExplicitPhase) {
          const cObj = getCatObj(cat);
          if (cObj && cObj.defaultPhase && PHASE_META[cObj.defaultPhase]) phase = cObj.defaultPhase;
        }
      }
    }
    if (!exRaw) return;

    let hasSetsSpec = false;
    let warmupCount = 0, count = 3, reps = 10, repRange = '', restSec = 90, ss = null, timeStr = null, note = '';
    let isUni = false, bwMode = 'none';
    let secList = [], explicitMetrics = null, dUnit = 'm', spdUnit = 'km/h', defaultDuration = '';

    parts.slice(1).forEach(p => {
      let pEff = p;
      const wPrefixM = pEff.match(/^(\d+)\s*W\s*\+\s*(.+)$/i);
      if (wPrefixM) {
        warmupCount = Math.min(6, Math.max(0, parseInt(wPrefixM[1], 10) || 0));
        pEff = wPrefixM[2].trim();
      }
      const wOnlyM = !wPrefixM ? pEff.match(/^(\d+)\s*W$/i) : null;
      const srClockM = pEff.match(/^(\d+)\s*[x×]\s*(\d+):(\d{2})$/i);
      const srM = pEff.match(/^(\d+)\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?)\s*(s|seg|m|min)?$/i);
      const ssM = p.match(/^SS[-\s]?([A-H])$/i);
      const restMinSecM = p.match(/^(?:desc(?:anso)?\s*:?\s*)?(\d+)\s*m(?:in)?\s*(\d+)\s*s(?:eg)?$/i);
      const restM = p.match(/^(?:desc(?:anso)?\s*:?\s*)?(\d+)\s*(s|seg|m|min)$/i);
      const noteM = p.match(/^nota\s*:\s*(.+)$/i);
      const secM = p.match(/^(?:sec|secundarios?)\s*:\s*(.+)$/i);
      const metM = p.match(/^m[eé]tricas?\s*:\s*(.+)$/i);
      const metaM = p.match(/^meta\s*:\s*(.+)$/i);
      const durM = p.match(/^dur(?:aci[oó]n)?\s*:\s*(.+)$/i);
      const unitM = p.match(/^unidad\s*:\s*(m|km)$/i);
      const spdUnitM = p.match(/^(?:vel(?:ocidad)?|unidad_?vel)\s*[:=]\s*(km\/h|esc\/min|nivel|rpm)$/i);
      const pLow = p.toLowerCase();

      if (wOnlyM) {
        warmupCount = Math.min(6, Math.max(0, parseInt(wOnlyM[1], 10) || 0));
      } else if (srClockM) {
        hasSetsSpec = true;
        count = parseInt(srClockM[1], 10) || 3;
        const totSec = (parseInt(srClockM[2], 10) || 0) * 60 + (parseInt(srClockM[3], 10) || 0);
        timeStr = secToFitNotesTime(Math.max(5, totSec));
        reps = null;
      } else if (srM) {
        hasSetsSpec = true;
        count = parseInt(srM[1], 10) || 3;
        if (srM[3]) {
          const val = parseInt(srM[2], 10) || 30;
          timeStr = secToFitNotesTime(/m/i.test(srM[3]) ? val * 60 : val);
          reps = null;
        } else {
          repRange = srM[2].replace(/\s+/g, '');
          reps = parseInt(srM[2], 10) || 10;
        }
      } else if (ssM) {
        ss = ssM[1].toUpperCase();
      } else if (secM) {
        secList = secM[1].split(/[,;]/).map(x => _matchCategoryName(x)).filter(x => x && x !== cat && volMuscles.has(x));
      } else if (metM) {
        explicitMetrics = _parseMetricsSpec(metM[1]);
      } else if (metaM) {
        repRange = metaM[1].trim().replace(/\s+/g, '');
      } else if (durM) {
        const dRaw = durM[1].trim();
        const dmM = dRaw.match(/^(\d+)\s*(s|seg|m|min)$/i);
        const secVal = dmM ? (parseInt(dmM[1], 10) * (/m/i.test(dmM[2]) ? 60 : 1)) : parseSmartTimeInput(dRaw);
        if (secVal > 0) defaultDuration = secToFitNotesTime(secVal);
      } else if (unitM) {
        dUnit = unitM[1].toLowerCase();
      } else if (spdUnitM) {
        spdUnit = spdUnitM[1].toLowerCase();
      } else if (restMinSecM) {
        restSec = (parseInt(restMinSecM[1], 10) || 0) * 60 + (parseInt(restMinSecM[2], 10) || 0);
      } else if (restM) {
        const rv = parseInt(restM[1], 10);
        restSec = isNaN(rv) ? 90 : (/m/i.test(restM[2]) ? rv * 60 : rv);
      } else if (noteM) {
        note = noteM[1].trim();
      } else if (/^(?:i\/d|izq\/der|uni|unilateral)$/.test(pLow)) {
        isUni = true;
      } else if (/^(?:lastre|lastrado|bw)$/.test(pLow)) {
        bwMode = 'weighted';
      } else if (/^(?:asistido|asistencia)$/.test(pLow)) {
        bwMode = 'assisted';
      } else if (/^(?:km\/h|esc\/min|nivel|rpm)$/.test(pLow)) {
        spdUnit = pLow;
      } else if (/^(?:temporizador(?:\s+autom[aá]tico)?|manos\s*libres|auto|autoseq)$/.test(pLow)) {
        // Legacy token accepted silently
      }
    });

    const isStandaloneExLine = (mode === 'exercises') || (mode === 'auto' && !hasSetsSpec && (!!explicitMetrics || secList.length > 0 || !!catM));
    const isMuscleCat = volMuscles.has(cat);
    const cleanSec = isMuscleCat ? [...new Set(secList.filter(s => s !== cat))] : [];

    let matchedName = state.exercises[exRaw] ? exRaw : null;
    if (!matchedName) {
      const lowEx = exRaw.toLowerCase();
      matchedName = Object.keys(state.exercises).find(k => k.toLowerCase() === lowEx) || null;
    }

    if (matchedName) {
      if (isStandaloneExLine) {
        if (!existingStandalone.includes(matchedName)) existingStandalone.push(matchedName);
      } else {
        reusedSet.add(matchedName);
      }
    } else if (!newExMap[exRaw]) {
      const metricsObj = explicitMetrics || typeToMetrics((timeStr || defaultDuration) ? 't' : 'wr');
      const tCode = metricsToLegacyType(metricsObj);
      const exObj = {
        name: exRaw, cat, type: tCode, metrics: metricsObj,
        dUnit, spdUnit, bw: bwMode === 'weighted', bwMode, uni: isUni,
        sec: cleanSec, rest: restSec, defaultPhase: phase,
        defaultDuration: defaultDuration || timeStr || '',
        repRange: (metricsObj.r && isMuscleCat) ? repRange : '',
        timeGoal: (metricsObj.t && !metricsObj.r && /(?:[:sm])/i.test(repRange)) ? repRange : '',
        distGoal: (metricsObj.d && /(?:km|m)$/i.test(repRange)) ? repRange.replace(/\s*(?:km|m)$/i, '') : '',
        note
      };
      newExMap[exRaw] = exObj;
      newExercises.push(exObj);
    }

    if (isStandaloneExLine) return;

    if (!curRt) {
      curRt = { id: 'rt_' + Date.now() + '_' + Math.floor(Math.random()*999), name: 'Rutina importada', archived: false, items: [] };
      routines.push(curRt);
    }
    const finalName = matchedName || exRaw;
    const exKnown = state.exercises[finalName] || newExMap[finalName];
    const useUni = exKnown ? !!exKnown.uni : isUni;
    const mkSet = (stCode) => ({
      w: timeStr ? null : (stCode === 'W' ? null : 0),
      r: stCode === 'W' ? null : reps,
      rL: (stCode !== 'W' && useUni && reps != null) ? reps : null,
      rR: (stCode !== 'W' && useUni && reps != null) ? reps : null,
      t: timeStr,
      tL: (useUni && timeStr) ? timeStr : null,
      tR: (useUni && timeStr) ? timeStr : null,
      d: null, st: stCode, com: ''
    });
    const sets = [
      ...Array.from({ length: warmupCount }, () => mkSet('W')),
      ...Array.from({ length: count }, () => mkSet('E'))
    ];
    curRt.items.push({ ex: finalName, phase, rest: restSec, ss, sets });
  });

  return {
    routines: routines.filter(r => r.items.length > 0),
    newExercises,
    reusedNames: Array.from(reusedSet),
    existingStandalone
  };
}

function executeImportRoutine() {
  const txt = document.getElementById('rtImportBox')?.value || '';
  const { routines, newExercises } = parseRoutineImportText(txt);
  if (!routines.length && !newExercises.length) {
    showToast('No se detectó ninguna rutina ni ejercicio nuevo');
    return;
  }
  const now = Date.now();
  let createdEx = 0;
  newExercises.forEach(ex => {
    if (ex.name && !state.exercises[ex.name]) {
      state.exercises[ex.name] = {
        ...ex,
        metrics: ex.metrics || typeToMetrics(ex.type || 'wr'),
        updatedAt: now
      };
      clearDeletion('exercises', ex.name);
      createdEx++;
    }
  });

  const archMode = document.getElementById('rtImportArchiveMode')?.value || 'none';
  let archivedCnt = 0;
  if (routines.length && archMode !== 'none') {
    const newNamesLow = new Set(routines.map(r => r.name.trim().toLowerCase()));
    state.routines.forEach(r => {
      if (r.archived) return;
      if (archMode === 'all' || (archMode === 'matching' && newNamesLow.has(r.name.trim().toLowerCase()))) {
        r.archived = true;
        r.updatedAt = now;
        archivedCnt++;
      }
    });
  }

  routines.forEach((rt, i) => {
    rt.updatedAt = now + i;
    clearDeletion('routines', rt.id);
    state.routines.unshift(rt);
  });
  persistState();
  closeModal();
  renderAll();
  const parts = [];
  if (routines.length) parts.push(`${routines.length} rutina${routines.length>1?'s':''}`);
  if (createdEx) parts.push(`+${createdEx} ejercicio${createdEx>1?'s':''}`);
  if (archivedCnt) parts.push(`${archivedCnt} archivada${archivedCnt>1?'s':''}`);
  showToast(`✓ Importado: ${parts.join(' · ')}`);
}

/* -------------------- Editable Categories (Muscle Groups & Activities) Manager (v2.21) -------------------- */
let _catDraft = null;

function openCategoryEditorModal(idx) {
  const cats = getCategories();
  const orig = idx != null ? cats[idx] : null;
  const curTarget = orig && orig.countVolume ? (state.settings?.volumeTargets?.[orig.name] || '') : '';
  _catDraft = orig
    ? { idx, origName: orig.name, name: orig.name, color: orig.color || '#3b82f6', countVolume: !!orig.countVolume, defaultPhase: orig.defaultPhase || 'main', volumeTarget: curTarget ? String(curTarget) : '' }
    : { idx: null, origName: null, name: '', color: '#38bdf8', countVolume: true, defaultPhase: 'main', volumeTarget: '' };
  renderCategoryEditorModal();
}

function setCatDraftKind(isMuscle) {
  _catDraft.countVolume = !!isMuscle;
  if (_catDraft.idx == null) {
    _catDraft.defaultPhase = isMuscle ? 'main' : 'sport';
  }
  renderCategoryEditorModal();
}

function renderCategoryEditorModal() {
  const d = _catDraft;
  const isEdit = d.idx != null;
  openModal(isEdit ? `Editar · ${d.origName}` : 'Nueva categoría', `
    <div style="margin-bottom:10px">
      <div class="field-lbl" style="margin-bottom:4px">Nombre</div>
      <input type="text" style="width:100%" value="${esc(d.name)}" placeholder="Ej: Natación, Boulder, cardio, aductores..." oninput="_catDraft.name=this.value" />
    </div>
    <div class="field-row">
      <div class="field-lbl">Tipo</div>
      <div class="seg-inline">
        <button class="seg-in-btn ${d.countVolume?'active':''}" onclick="setCatDraftKind(true)">Grupo muscular</button>
        <button class="seg-in-btn ${!d.countVolume?'active':''}" onclick="setCatDraftKind(false)">Actividad</button>
      </div>
    </div>
    <div class="field-row">
      <div class="field-lbl">Sección por defecto</div>
      <select onchange="_catDraft.defaultPhase=this.value;">
        ${PHASE_LIST.map(p => `<option value="${p}" ${d.defaultPhase===p?'selected':''}>${PHASE_META[p].label}</option>`).join('')}
      </select>
    </div>
    ${d.countVolume ? `
      <div class="field-row">
        <div>
          <div class="field-lbl">Meta semanal</div>
          <div class="field-help">Series efectivas</div>
        </div>
        <input type="text" inputmode="decimal" class="num-in" value="${esc(d.volumeTarget || '')}" placeholder="Sin meta" oninput="_catDraft.volumeTarget=this.value" />
      </div>
    ` : ''}
    <div style="padding:9px 0">
      <div class="field-lbl">Color</div>
      <div class="cat-swatch-grid">
        ${CAT_PALETTE.map(col => `<button class="cat-swatch ${d.color.toLowerCase()===col.toLowerCase()?'sel':''}" style="background:${col}" onclick="_catDraft.color='${col}';renderCategoryEditorModal();"></button>`).join('')}
        <input type="color" value="${esc(d.color)}" style="width:32px;height:28px;padding:1px;border-radius:6px" onchange="_catDraft.color=this.value;renderCategoryEditorModal();" title="Color personalizado" />
      </div>
    </div>
    <div class="modal-foot">
      ${isEdit ? `<button class="chip-btn red" onclick="openDeleteCategoryModal(${d.idx})">Eliminar</button>` : `<button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>`}
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="saveCategoryDraft()">Guardar</button>
    </div>
  `, { key: 'catEditor', reopen: () => renderCategoryEditorModal() });
}

function saveCategoryDraft() {
  const d = _catDraft;
  const newName = (d.name || '').trim();
  if (!newName) { showToast('Escribí un nombre'); return; }
  if (!Array.isArray(state.categories) || !state.categories.length) state.categories = defaultCategories();
  const conflict = state.categories.findIndex((c, i) => c.name.toLowerCase() === newName.toLowerCase() && i !== d.idx);
  if (conflict >= 0) { showToast(`Ya existe la categoría "${newName}"`); return; }

  const now = Date.now();
  const entry = {
    name: newName,
    color: d.color || '#64748b',
    countVolume: !!d.countVolume,
    defaultPhase: PHASE_META[d.defaultPhase] ? d.defaultPhase : 'main',
    updatedAt: now
  };
  clearDeletion('categories', newName);

  if (d.idx != null && state.categories[d.idx]) {
    const oldName = d.origName;
    state.categories[d.idx] = entry;
    if (oldName && oldName !== newName) {
      recordDeletion('categories', oldName);
      Object.values(state.exercises).forEach(ex => {
        let exChanged = false;
        if (ex.cat === oldName) { ex.cat = newName; exChanged = true; }
        if (Array.isArray(ex.sec) && ex.sec.includes(oldName)) {
          ex.sec = [...new Set(ex.sec.map(sm => sm === oldName ? newName : sm).filter(sm => sm !== ex.cat))];
          exChanged = true;
        }
        if (exChanged) ex.updatedAt = now;
      });
      if (state.settings.volumeTargets && state.settings.volumeTargets[oldName] != null) {
        state.settings.volumeTargets[newName] = state.settings.volumeTargets[oldName];
        delete state.settings.volumeTargets[oldName];
        markSettingsUpdated();
      }
      if (libraryCat === oldName) libraryCat = newName;
    }
  } else {
    state.categories.push(entry);
  }
  if (!state.settings.volumeTargets) state.settings.volumeTargets = {};
  if (entry.countVolume) {
    const tgtVal = parseDec(d.volumeTarget);
    if (tgtVal && tgtVal > 0) state.settings.volumeTargets[newName] = tgtVal;
    else delete state.settings.volumeTargets[newName];
  } else {
    delete state.settings.volumeTargets[newName];
  }
  markSettingsUpdated();
  persistState();
  closeModal();
  renderAll();
  showToast(`Categoría "${newName}" guardada ✓`);
}

function openDeleteCategoryModal(idx) {
  const cats = getCategories();
  if (cats.length <= 1) { showToast('Debe quedar al menos una categoría'); return; }
  const target = cats[idx];
  if (!target) return;
  const assignedCount = Object.values(state.exercises).filter(ex => ex.cat === target.name).length;
  const others = cats.filter((_, i) => i !== idx);

  if (assignedCount === 0) {
    openConfirmModal({
      title: 'Eliminar categoría',
      message: `¿Eliminar la categoría "${target.name}"?`,
      confirmLabel: 'Eliminar',
      danger: true,
      onConfirm: () => executeDeleteCategory(idx, null)
    });
    return;
  }

  openModal(`Eliminar · ${target.name}`, `
    <div style="font-size:12.5px;color:var(--muted);margin-bottom:10px;line-height:1.45">
      Hay <strong>${assignedCount} ejercicio${assignedCount === 1 ? '' : 's'}</strong> asignado${assignedCount === 1 ? '' : 's'} a <strong>${esc(target.name)}</strong>. Elegí a qué categoría moverlos antes de borrarla:
    </div>
    <select id="delCatReassign" style="width:100%;margin-bottom:14px">
      ${others.map(c => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('')}
    </select>
    <div class="modal-foot">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="modalGoBack()">Cancelar</button>
      <button class="chip-btn red" style="flex:2;justify-content:center;padding:10px" onclick="executeDeleteCategory(${idx}, document.getElementById('delCatReassign').value)">Mover y eliminar</button>
    </div>
  `);
}

function executeDeleteCategory(idx, moveToName) {
  const cats = state.categories;
  const removed = cats[idx];
  if (!removed) return;
  const now = Date.now();
  const moveIsMuscle = moveToName ? isVolumeCategory(moveToName) : false;
  Object.values(state.exercises).forEach(ex => {
    let exChanged = false;
    if (ex.cat === removed.name && moveToName) {
      ex.cat = moveToName;
      exChanged = true;
      if (!moveIsMuscle && Array.isArray(ex.sec) && ex.sec.length) {
        ex.sec = [];
      }
    }
    if (Array.isArray(ex.sec)) {
      const nextSec = ex.sec.filter(sm => sm !== removed.name && sm !== ex.cat);
      if (nextSec.length !== ex.sec.length) {
        ex.sec = nextSec;
        exChanged = true;
      }
    }
    if (exChanged) ex.updatedAt = now;
  });
  if (state.settings.volumeTargets && state.settings.volumeTargets[removed.name] != null) {
    delete state.settings.volumeTargets[removed.name];
    markSettingsUpdated();
  }
  if (libraryCat === removed.name) libraryCat = 'Todas';
  recordDeletion('categories', removed.name);
  cats.splice(idx, 1);
  persistState();
  closeModal();
  renderAll();
  showToast(`Categoría "${removed.name}" eliminada ✓`);
}
