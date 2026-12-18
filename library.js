/* FitNotes+ v2.20.1 — library.js (Routines, Catalog, Categories, Importer & Exercise Modals) */
/* -------------------- Modals: Set Detail, Rest, Ex Config, Reemplazar ejercicio, Add Ex -------------------- */
function openSetDetailModal(bIdx, sIdx) {
  const block = (state.workouts[currentDate] || [])[bIdx];
  const s = block?.sets?.[sIdx];
  if (!block || !s) return;
  openModal(`Serie ${sIdx+1} · ${block.ex}`, `
    <div class="field-row">
      <div style="display:flex;align-items:center;gap:6px"><div class="field-lbl">Tipo de serie</div><button class="help-q-btn" onclick="openSetTypesHelpModal()" title="¿Qué significa W · E · D · M · F?">?</button></div>
      <div style="display:flex;gap:4px">
        ${SET_TYPES.map(t => `<button class="stype-btn ${t}" style="${(s.st||'E')===t?'outline:2px solid var(--blue)':''}" onclick="updateSetDetailProp(${bIdx},${sIdx},'st','${t}',true)">${t}</button>`).join('')}
      </div>
    </div>
    <div class="field-row">
      <div class="field-lbl">Parciales (+p)</div>
      <input type="number" class="num-in sm" value="${s.p ?? ''}" placeholder="0" oninput="updateSetDetailProp(${bIdx},${sIdx},'p',this.value)" />
    </div>
    <div style="margin-top:10px">
      <div class="field-lbl" style="margin-bottom:4px">Comentario / Nota de serie</div>
      <textarea rows="2" style="width:100%" placeholder="Ej: 3'' bajada, 1'' pausa..." oninput="updateSetDetailProp(${bIdx},${sIdx},'com',this.value)">${esc(s.com||'')}</textarea>
    </div>
    <div style="display:flex;gap:8px;margin-top:14px">
      <button class="chip-btn red" style="flex:1;justify-content:center" onclick="deleteSet(${bIdx},${sIdx})">${svgIcon('trash', 14)} Borrar serie</button>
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
  saveUndoSnapshot(`Serie ${sIdx + 1}`);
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
  showToast('Serie borrada', { label: '↩ Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
}

function openRestEditModal(bIdx) {
  const block = (state.workouts[currentDate] || [])[bIdx];
  if (!block) return;
  const curRest = getBlockRestSec(block);
  const presets = [0, 5, 10, 15, 20, 30, 45, 60, 75, 90, 120, 150, 180];
  openModal(`Descanso (solo hoy) · ${block.ex}`, `
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
      ${presets.map(s => `<button class="chip-btn ${curRest===s?'green':'blue'}" onclick="setDayBlockRest(${bIdx},${s})">${s === 0 ? '0:00 (EMOM)' : formatSec(s)}</button>`).join('')}
    </div>
    <div class="field-row">
      <div class="field-lbl">Segundos personalizados (0 = continuo)</div>
      <input type="number" min="0" class="num-in" value="${curRest}" onchange="setDayBlockRest(${bIdx}, this.value)" />
    </div>
  `, { key: `restEdit_${bIdx}`, icon: 'stopwatch' });
}
function setDayBlockRest(bIdx, sec) {
  const block = (state.workouts[currentDate] || [])[bIdx];
  if (!block) return;
  block.rest = resolveRestSec(sec, 90);
  markDayUpdated(currentDate);
  persistState();
  closeModal();
  renderWorkoutView();
  showToast(`Descanso de hoy: ${formatSec(block.rest)} ✓`);
}

let _exFormDraft = null;

function openExerciseFormModal(exName, addToPhaseAfterCreate = null, prefillName = '') {
  const isEdit = !!(exName && state.exercises[exName]);
  const orig = isEdit ? state.exercises[exName] : null;
  const defaultPh = (addToPhaseAfterCreate && addToPhaseAfterCreate !== 'auto') ? addToPhaseAfterCreate : (orig ? (orig.defaultPhase || ((orig.cat==='Escalada'||orig.cat==='Natación')?'sport':(orig.cat==='Movilidad'?'warmup':(orig.cat==='Estiramiento'?'cooldown':'main')))) : 'main');
  const initMetrics = isEdit
    ? { w:false, r:false, t:false, d:false, inc:false, spd:false, grade:false, style:false, ...getExMetrics(orig) }
    : { w:false, r:false, t:false, d:false, inc:false, spd:false, grade:false, style:false };

  _exFormDraft = {
    origName: isEdit ? exName : null,
    addToPhase: addToPhaseAfterCreate,
    name: isEdit ? orig.name : (prefillName || ''),
    cat: isEdit ? orig.cat : (defaultPh === 'sport' ? 'Escalada' : (defaultPh === 'warmup' ? 'Movilidad' : (defaultPh === 'cooldown' ? 'Estiramiento' : 'Espalda'))),
    metrics: initMetrics,
    wUnit: 'kgs',
    dUnit: isEdit ? getExDistUnit(orig) : 'm',
    bwMode: isEdit ? getExBwMode(orig) : 'none',
    uni: isEdit ? !!orig.uni : false,
    autoSeq: isEdit ? !!orig.autoSeq : false,
    rest: isEdit ? resolveRestSec(orig.rest, 90) : (defaultPh === 'cooldown' ? 5 : (defaultPh === 'warmup' ? 30 : 90)),
    defaultPhase: defaultPh,
    defaultDuration: isEdit ? (orig.defaultDuration || '') : (defaultPh === 'sport' ? '2:00:00' : ''),
    repRange: isEdit ? (orig.repRange || '') : '',
    note: isEdit ? (orig.note || '') : '',
    sec: isEdit ? [...(orig.sec || [])] : []
  };
  renderExerciseFormModal();
}

function toggleDraftMetric(key) {
  const m = _exFormDraft.metrics;
  m[key] = !m[key];
  if (key === 't' && !m.t) _exFormDraft.autoSeq = false;
  renderExerciseFormModal();
}

function onDraftCatChange(newCat) {
  _exFormDraft.cat = newCat;
  const cObj = getCatObj(newCat);
  if (cObj && cObj.defaultPhase && PHASE_META[cObj.defaultPhase]) {
    _exFormDraft.defaultPhase = cObj.defaultPhase;
  }
  if (newCat === 'Escalada') {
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
  const addLbl = d.addToPhase === 'auto'
    ? 'Crear y agregar ✓'
    : (d.addToPhase && PHASE_META[d.addToPhase] ? `Crear y agregar a ${PHASE_META[d.addToPhase].short} ✓` : 'Crear ejercicio ✓');

  openModal(isEdit ? 'Editar ejercicio' : '+ Crear ejercicio nuevo', `
    <div style="margin-bottom:8px">
      <div class="field-lbl" style="margin-bottom:4px">Nombre del ejercicio</div>
      <input type="text" id="exfName" style="width:100%" value="${esc(d.name)}" placeholder="Ej: Bouldering, Dominadas Lastradas, EMOM..."
        oninput="_exFormDraft.name=this.value" />
    </div>
    <div class="field-row">
      <div class="field-lbl">Categoría principal (1,0 serie)</div>
      <select onchange="onDraftCatChange(this.value)">
        ${getCategoryNames().map(c => `<option value="${esc(c)}" ${d.cat===c?'selected':''}>${esc(c)}</option>`).join('')}
      </select>
    </div>
    <div class="field-row">
      <div class="field-lbl">Sección por defecto</div>
      <select onchange="_exFormDraft.defaultPhase=this.value;renderExerciseFormModal();">
        ${PHASE_LIST.map(p => `<option value="${p}" ${d.defaultPhase===p?'selected':''}>${PHASE_META[p].label}</option>`).join('')}
      </select>
    </div>
    <div style="padding:9px 0;border-bottom:1px solid var(--line-hair)">
      <div class="field-lbl">Métricas a registrar</div>
      <div class="metric-grid">
        ${METRIC_DEFS.map(([k, lbl]) => `
          <label class="metric-chk ${m[k] ? 'on' : ''}">
            <input type="checkbox" ${m[k] ? 'checked' : ''} onchange="toggleDraftMetric('${k}')" />
            <span>${lbl}</span>
          </label>
        `).join('')}
      </div>
    </div>
    ${m.w ? `
      <div class="field-row">
        <div class="field-lbl">Peso corporal (${fmtDec(getBodyweightForDate(currentDate))} kg)</div>
        <select onchange="_exFormDraft.bwMode=this.value;">
          <option value="none" ${d.bwMode==='none'?'selected':''}>No aplica</option>
          <option value="weighted" ${d.bwMode==='weighted'?'selected':''}>+ Lastre (PC + carga)</option>
          <option value="assisted" ${d.bwMode==='assisted'?'selected':''}>− Asistencia (PC − ayuda)</option>
        </select>
      </div>
    ` : ''}
    ${(m.r || m.t) ? `
      <div class="field-row">
        <div class="field-lbl">Unilateral (Izq / Der)</div>
        <button class="switch ${d.uni?'on':''}" onclick="_exFormDraft.uni=!_exFormDraft.uni;renderExerciseFormModal();"></button>
      </div>
    ` : ''}
    ${m.t ? `
      <div class="field-row">
        <div>
          <div class="field-lbl" style="display:flex;align-items:center;gap:5px">${svgIcon('bolt', 14)} Temporizador automático</div>
          <div class="field-help">Encadena series y descansos solos en Modo entrenamiento (descanso 0 s = continuo / EMOM)</div>
        </div>
        <button class="switch ${d.autoSeq?'on':''}" onclick="_exFormDraft.autoSeq=!_exFormDraft.autoSeq;renderExerciseFormModal();"></button>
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
    ${m.t ? `
      <div class="field-row">
        <div class="field-lbl">Duración inicial</div>
        <input type="text" style="width:95px;text-align:center" value="${esc(d.defaultDuration)}" placeholder="0:30" oninput="_exFormDraft.defaultDuration=this.value" />
      </div>
    ` : ''}
    <div class="field-row">
      <div class="field-lbl">Descanso base entre series (seg · 0 = continuo)</div>
      <input type="number" min="0" class="num-in" value="${d.rest}" onchange="_exFormDraft.rest=resolveRestSec(this.value,90);" />
    </div>
    <div class="field-row">
      <div class="field-lbl">Meta (ej: 8-12)</div>
      <input type="text" style="width:110px;text-align:center" value="${esc(d.repRange)}" placeholder="8-12" oninput="_exFormDraft.repRange=this.value" />
    </div>
    <div style="margin-top:8px">
      <div class="field-lbl" style="margin-bottom:4px">Nota técnica fija (equipo / posición)</div>
      <input type="text" style="width:100%" value="${esc(d.note)}" placeholder="Ej: Banco 30°, asiento en 5, polea altura 13" oninput="_exFormDraft.note=this.value" />
    </div>
    <div style="margin-top:10px">
      <div class="field-lbl" style="margin-bottom:6px">Músculos secundarios (0,5 serie c/u)</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        ${getVolumeMuscles().filter(mName => mName !== d.cat).map(mName => {
          const on = (d.sec||[]).includes(mName);
          return `<button class="chip-btn ${on?'green':''}" onclick="toggleDraftSecMuscle('${mName}')">${on?'✓ ':''}${mName}</button>`;
        }).join('')}
      </div>
    </div>
    <div style="display:flex;gap:8px;margin-top:14px;padding-top:10px;border-top:1px solid var(--border)">
      ${isEdit ? `<button class="chip-btn red" onclick="deleteExerciseFromCatalog(${jsArg(d.origName)})">${svgIcon('trash', 14)} Borrar</button>` : ''}
      <button class="chip-btn green" style="flex:1;justify-content:center;padding:10px" onclick="saveExerciseForm()">
        ${isEdit ? 'Guardar cambios ✓' : addLbl}
      </button>
    </div>
  `, { key: 'exForm', icon: isEdit ? 'settings' : null, reopen: () => renderExerciseFormModal() });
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
  if (isEdit && newName !== d.origName) {
    if (state.exercises[newName] && !forceOverwrite) {
      openConfirmModal({
        title: 'Reemplazar ejercicio',
        message: `Ya existe "${newName}" en tu catálogo. ¿Querés reemplazarlo?`,
        confirmLabel: 'Reemplazar',
        danger: true,
        onConfirm: () => saveExerciseForm(true)
      });
      return;
    }
    Object.values(state.workouts).forEach(blocks => {
      blocks.forEach(b => { if (b.ex === d.origName) b.ex = newName; });
    });
    state.routines.forEach(r => {
      r.items.forEach(it => { if (it.ex === d.origName) it.ex = newName; });
    });
    delete state.exercises[d.origName];
    recordDeletion('exercises', d.origName);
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
  state.exercises[newName] = {
    name: newName,
    cat: d.cat,
    type: metricsToLegacyType(cleanMetrics),
    metrics: cleanMetrics,
    wUnit: d.wUnit,
    dUnit: d.dUnit,
    bw: d.bwMode === 'weighted',
    bwMode: d.bwMode,
    uni: !!d.uni,
    autoSeq: !!(cleanMetrics.t && d.autoSeq),
    sec: (d.sec || []).filter(mName => mName !== d.cat),
    rest: resolveRestSec(d.rest, 90),
    defaultPhase: d.defaultPhase || 'main',
    defaultDuration: defDurSec > 0 ? secToFitNotesTime(defDurSec) : '',
    repRange: (d.repRange || '').trim(),
    note: (d.note || '').trim(),
    updatedAt: Date.now()
  };
  clearDeletion('exercises', newName);

  const phaseToAdd = d.addToPhase;
  invalidatePrevCache();
  persistState();
  closeModal();
  if (!isEdit && phaseToAdd) {
    addExerciseToDay(newName, phaseToAdd === 'auto' ? null : phaseToAdd);
  } else {
    renderAll();
    showToast(isEdit ? `Ejercicio "${newName}" actualizado ✓` : `Ejercicio "${newName}" creado ✓`);
  }
}

function deleteExerciseFromCatalog(exName) {
  openConfirmModal({
    title: 'Eliminar del catálogo',
    icon: 'trash',
    message: `¿Eliminar "${exName}" de tu catálogo local? (Las sesiones pasadas que ya registraste no se borran).`,
    confirmLabel: 'Eliminar',
    danger: true,
    onConfirm: () => {
      delete state.exercises[exName];
      recordDeletion('exercises', exName);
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
      ${nextB ? `<button class="chip-btn green" style="justify-content:center;padding:10px" onclick="quickPairSuperset(${bIdx},${bIdx + 1})">${svgIcon('link', 14)} Unir con el siguiente: ${esc(nextB.ex)}</button>` : ''}
      ${prevB ? `<button class="chip-btn blue" style="justify-content:center;padding:10px" onclick="quickPairSuperset(${bIdx - 1},${bIdx})">${svgIcon('link', 14)} Unir con el anterior: ${esc(prevB.ex)}</button>` : ''}
    </div>
    ${existingLetters.length ? `
      <div style="margin-bottom:12px">
        <div style="font-size:11px;font-weight:700;color:var(--muted);margin-bottom:6px">O agregar a una superserie ya creada hoy:</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${existingLetters.map(L => `<button class="chip-btn" style="border-color:${getSupersetColor(L)};color:${getSupersetColor(L)}" onclick="addIdxToSuperset(${bIdx},${jsArg(L)})">+ Agregar a Superserie ${esc(L)}</button>`).join('')}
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
              ${b.ss ? `<span class="mini-tag">SS-${esc(b.ss)}</span>` : ''}
            </label>
          `).join('')}
        </div>
        <button class="chip-btn green" style="width:100%;justify-content:center;padding:9px;margin-top:8px" onclick="createSupersetFromPicker(${bIdx})">Crear superserie con seleccionados</button>
      </div>
    ` : '<div class="empty-state">Necesitás al menos 2 ejercicios cargados hoy para armar una superserie.</div>'}
  `, { icon: 'link' });
}

function quickPairSuperset(idxA, idxB) {
  const blocks = state.workouts[currentDate] || [];
  if (!blocks[idxA] || !blocks[idxB]) return;
  const targetSS = blocks[idxA].ss || blocks[idxB].ss || nextFreeSupersetLetter(blocks);
  blocks[idxA].ss = targetSS;
  blocks[idxB].ss = targetSS;
  bringSupersetTogether(blocks, targetSS);
  normalizeSupersets(blocks);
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
  persistState();
  closeModal();
  renderWorkoutView();
  showToast(`Agregado a Superserie ${ss} ✓`);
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
  persistState();
  closeModal();
  renderWorkoutView();
  showToast('Ejercicio desvinculado de la superserie');
}

function dissolveSuperset(ss) {
  const blocks = state.workouts[currentDate] || [];
  blocks.forEach(b => { if (b.ss === ss) b.ss = null; });
  persistState();
  closeModal();
  renderWorkoutView();
  showToast(`Superserie ${ss} desarmada`);
}

/* -------------------- Reemplazar ejercicio (#9) -------------------- */
function openSmartSwapModal(bIdx) {
  const block = state.workouts[currentDate][bIdx];
  const cfg = state.exercises[block.ex] || { cat: 'Espalda' };
  const candidates = Object.values(state.exercises)
    .filter(e => e.cat === cfg.cat && e.name !== block.ex)
    .map(e => ({ e, prev: getPreviousCompleted(e.name, currentDate) }))
    .sort((a, b) => (b.prev ? b.prev.date : '').localeCompare(a.prev ? a.prev.date : ''));

  openModal(`⇄ Reemplazar · ${block.ex}`, `
    <input type="text" id="swapSearchIn" style="width:100%;margin-bottom:10px" placeholder="Filtrar alternativa..." oninput="debounceFn('swapEx',()=>filterSwapList(this.value),260)" />
    <div id="swapList">
      ${candidates.slice(0, 35).map(({e, prev}) => `
        <div class="list-item swap-row" data-name="${esc(e.name.toLowerCase())}">
          <div style="min-width:0">
            <div style="font-weight:700;font-size:13px">${esc(e.name)}</div>
            <div style="font-size:11px;color:var(--muted)">${prev ? `Última (${formatDateDM(prev.date)}): ${formatSetBrief(prev.sets[0], e)}` : 'Sin historial previo'}</div>
          </div>
          <button class="chip-btn blue" onclick="applySmartSwap(${bIdx},${jsArg(e.name)})">Elegir</button>
        </div>
      `).join('')}
    </div>
  `);
}
function filterSwapList(q) {
  q = q.trim().toLowerCase();
  document.querySelectorAll('.swap-row').forEach(el => {
    el.style.display = el.dataset.name.includes(q) ? 'flex' : 'none';
  });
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
  showToast(`Reemplazado por ${newExName}`, { label: '↩ Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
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
  document.querySelectorAll('#addExCatStrip .chip-btn').forEach(b => {
    b.classList.toggle('blue', b.dataset.acat === _addExCat);
  });
  renderAddExList();
}

function openAddExerciseModal(targetPhase = 'auto') {
  _addExPhase = (targetPhase === 'auto' || PHASE_META[targetPhase]) ? targetPhase : 'auto';
  _addExCat = 'Todas';
  const cats = ['Todas', ...getCategoryNames()];
  const phaseChoices = [['auto', 'auto_spark', 'Auto', '#06b6d4'], ...PHASE_LIST.map(p => [p, PHASE_META[p].iconKey, PHASE_META[p].short, PHASE_META[p].color])];
  openModal('+ Agregar ejercicio', `
    <div style="margin-bottom:10px">
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px" id="addExPhaseTabs">
        ${phaseChoices.map(([p, icKey, sh, col]) => {
          const active = _addExPhase === p;
          return `<button class="chip-btn" data-ph="${p}" data-col="${col}" style="justify-content:center;flex-direction:column;gap:2px;padding:5px 1px;font-size:9.5px;${active?`border-color:${col};color:${col};background:var(--surface3)`:''}" onclick="setAddExPhase('${p}')">${svgIcon(icKey, 13, col)}<span>${sh}</span></button>`;
        }).join('')}
      </div>
    </div>
    <button class="chip-btn green" style="width:100%;justify-content:center;padding:9px;margin-bottom:10px" onclick="openExerciseFormModal(null, _addExPhase, document.getElementById('addExSearch')?.value || '')">
      + Crear ejercicio nuevo
    </button>
    <input type="text" id="addExSearch" style="width:100%;margin-bottom:8px" placeholder="Buscar entre tus ${Object.keys(state.exercises).length} ejercicios..." oninput="debounceFn('addEx', renderAddExList, 260)" />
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
    <div class="list-item" style="border-color:rgba(16,185,129,.45)">
      <div style="min-width:0">
        <div style="font-weight:700;font-size:13px;color:var(--ink-green)">Crear "${esc(rawQ)}"</div>
        <div style="font-size:11px;color:var(--muted)">Elegí métricas y agregalo a ${phTargetLbl}</div>
      </div>
      <button class="chip-btn green" onclick="openExerciseFormModal(null, _addExPhase||'auto', ${jsArg(rawQ)})">+ Crear</button>
    </div>
  ` : '';
  el.innerHTML = createHint + (list.slice(0, 60).map(e => {
    const autoPhKey = getBlockPhase({ ex: e.name });
    const autoPh = PHASE_META[autoPhKey];
    return `
      <div class="list-item">
        <div style="min-width:0">
          <div style="font-weight:700;font-size:13px"><span class="cat-dot" style="background:${getCatColor(e.cat)};margin-right:6px"></span>${esc(e.name)}</div>
          <div style="font-size:11px;color:var(--muted)">${esc(e.cat)} · ${phaseIcon(autoPhKey, 11)} ${autoPh.short} · ${svgIcon('stopwatch', 11)} ${formatSec(resolveRestSec(e.rest,90))}${isExerciseHandsFree(e)?` · ${svgIcon('bolt', 11)} Temporizador`:''}</div>
        </div>
        <button class="chip-btn blue" onclick="addExerciseToDay(${jsArg(e.name)}, _addExPhase==='auto'?null:_addExPhase)">+ Agregar</button>
      </div>
    `;
  }).join('') || (!createHint ? '<div class="empty-state">Sin coincidencias</div>' : ''));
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
  const out = [];
  for (const dt of dates) {
    const ordered = getOrderedDayBlocks(state.workouts[dt] || []);
    const pend = [];
    ordered.forEach(({ block: b, idx }) => {
      if (getBlockPhase(b) === 'sport') return;
      const doneN = b.sets.filter(s => s.done).length;
      if (doneN < b.sets.length) {
        pend.push({ idx, block: b, doneN, totalN: b.sets.length });
      }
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
  openModal('Cargar rutina en ' + formatDateDMY4(currentDate), `
    <div class="field-row" style="padding-top:0;margin-bottom:10px">
      <div class="field-lbl">Precargar estructura y pesos previos</div>
      <button class="switch ${routineUseLatest?'on':''}" onclick="routineUseLatest=!routineUseLatest;openLoadRoutineModal();"></button>
    </div>
    ${state.routines.map(r => `
      <div class="list-item">
        <div style="min-width:0">
          <div style="font-weight:700">${esc(r.name)}</div>
          <div style="font-size:11px;color:var(--muted)">${r.items.length} ejercicios · ${r.items.reduce((a,x)=>a+(x.sets?x.sets.length:(x.count||3)),0)} series</div>
        </div>
        <button class="chip-btn green" onclick="openRoutineSelectModal(${jsArg(r.id)})">Elegir ›</button>
      </div>
    `).join('') || `
      <div class="empty-state">
        <div style="margin-bottom:10px">Todavía no tenés rutinas guardadas.</div>
        <button class="chip-btn blue" onclick="closeModal();openRoutineEditorModal(null);">+ Crear primera rutina</button>
      </div>
    `}
  `, { key: 'loadRoutineModal', icon: 'routines' });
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
      ? `Mandar a Extras (${selCount}/${ctx.items.length}) ✓`
      : `Cargar (${selCount}/${ctx.items.length}) ✓`;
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
  const titleIcon = ctx.kind === 'routine' ? 'routines' : (ctx.kind === 'pending_extras' ? 'pending_pull' : 'copy');
  const dowsShort = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
  const pendStripHtml = (ctx.kind === 'pending_extras' && Array.isArray(ctx.pendingDates) && ctx.pendingDates.length) ? `
    <div id="pendDateStrip" class="pend-date-strip">
      ${ctx.pendingDates.map(pd => {
        const dObj = parseISO(pd.date);
        const lbl = `${dowsShort[dObj.getDay()]} ${formatDateSmartYear(pd.date)} (${pd.count})`;
        const isAct = pd.date === ctx.srcDate;
        return `<button class="pend-date-chip ${isAct ? 'active' : ''}" onclick="selectPendingExtrasDate('${pd.date}')">${esc(lbl)}</button>`;
      }).join('')}
    </div>
  ` : '';

  openModal(titleTxt, `
    ${pendStripHtml}
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
      <span style="font-size:12px;color:var(--muted)">${ctx.kind === 'pending_extras' ? `Pendientes del ${formatDateDMY4(ctx.srcDate)} → Extras:` : 'Elegí qué ejercicios incluir:'}</span>
      <button id="selImportToggleAllBtn" class="chip-btn" style="padding:4px 8px;font-size:11px" onclick="toggleAllSelectiveImport()">
        ${allChecked ? 'Deseleccionar todo' : 'Seleccionar todo'}
      </button>
    </div>
    <div id="selImportList" style="max-height:48dvh;overflow-y:auto;margin-bottom:12px">
      ${ctx.items.map((it, i) => {
        const pm = PHASE_META[it.phase] || PHASE_META.main;
        const subMeta = ctx.kind === 'pending_extras'
          ? `${phaseIcon('extras', 11)} Extras · ${it.setsCount} ${it.setsCount===1?'pendiente':'pendientes'} (${it.doneN}/${it.totalN} hechas)`
          : `${phaseIcon(it.phase, 11)} ${pm.short} · ${it.setsCount} series${it.ss ? ` · <span style="color:${getSupersetColor(it.ss)};font-weight:700">SS-${esc(it.ss)}</span>` : ''}`;
        return `
          <label class="list-item" style="cursor:pointer;${it.ss ? `border-left:3px solid ${getSupersetColor(it.ss)}` : ''}">
            <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1">
              <input type="checkbox" ${it.checked?'checked':''} style="width:18px;height:18px;accent-color:var(--green);flex-shrink:0"
                onchange="onSelectiveImportToggle(${i}, this.checked)" />
              <div style="min-width:0">
                <div style="font-weight:700;font-size:13px">${esc(it.ex)}</div>
                <div style="font-size:11px;color:var(--muted)">${subMeta}</div>
              </div>
            </div>
          </label>
        `;
      }).join('')}
    </div>
    <div style="display:flex;gap:8px">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>
      <button id="selImportCommitBtn" class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="commitSelectiveImport()" ${selCount===0?'disabled':''}>
        ${ctx.kind === 'pending_extras' ? `Mandar a Extras (${selCount}/${ctx.items.length}) ✓` : `Cargar (${selCount}/${ctx.items.length}) ✓`}
      </button>
    </div>
  `, { key: 'selImportModal', icon: titleIcon, replace: true, resetScroll: !!opts.resetListScroll });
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
    dest.push({
      id: makeBlockId(),
      updatedAt: Date.now(),
      ex: b.ex,
      phase: 'extras',
      rest: b.rest != null ? b.rest : null,
      ss: validSS,
      sets: setsToCopy.map(s => ({ ...s, done: false, rir: '', effScale: '', pr: '' }))
    });
  });
  openPhaseForDate(currentDate, 'extras');
  markDayUpdated(currentDate);
  persistState();
  closeModal();
  renderAll();
  showToast(`${selected.length} ${selected.length===1?'ejercicio cargado':'ejercicios cargados'} en Extras ✓`, { label: '↩ Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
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

    let newSets = [];
    if (srcHistory && srcHistory.sets && srcHistory.sets.length) {
      newSets = srcHistory.sets.map(ref => cloneCleanSet(ref, 'E'));
    } else if (it.sets && it.sets.length) {
      newSets = it.sets.map(s => cloneCleanSet(s, s.st || 'E'));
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
  resetPhaseOverrideForDate(currentDate);
  persistState();
  closeModal();
  renderAll();
  const detailTxt = useLatest
    ? (matchedSameRt ? `${matchedSameRt} con tu última vez en esta rutina` : `${matchedGeneral} con últimos pesos`)
    : 'valores base';
  showToast(`"${r.name}" (${filteredItems.length} ${filteredItems.length===1?'ejercicio':'ejercicios'} · ${detailTxt}) ✓`, { label: '↩ Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
}

function buildRoutineItemsFromDay(blocks) {
  return getOrderedDayBlocks(blocks).map(({ block: b }) => ({
    ex: b.ex,
    phase: getBlockPhase(b),
    rest: getBlockRestSec(b),
    ss: b.ss || null,
    sets: b.sets.map(s => ({
      w: s.w, r: s.r, rL: s.rL ?? null, rR: s.rR ?? null,
      d: s.d, t: s.t, inc: s.inc ?? null, spd: s.spd ?? null,
      grade: s.grade || '', routes: s.routes ?? null, style: s.style || '',
      com: s.com, st: s.st || 'E'
    }))
  }));
}

function saveDayAsRoutine() {
  const blocks = state.workouts[currentDate] || [];
  if (!blocks.length) return;
  openPromptModal({
    title: 'Guardar nueva rutina',
    icon: 'star',
    label: 'Nombre para esta rutina',
    defaultValue: `Rutina ${formatDateDMY4(currentDate)}`,
    confirmLabel: 'Guardar rutina ✓',
    onConfirm: (raw) => {
      const name = String(raw || '').trim();
      if (!name) return;
      const newId = 'rt_' + Date.now();
      state.routines.unshift({
        id: newId,
        name,
        updatedAt: Date.now(),
        items: buildRoutineItemsFromDay(blocks)
      });
      clearDeletion('routines', newId);
      if (!state.dayMeta) state.dayMeta = {};
      state.dayMeta[currentDate] = { ...(state.dayMeta[currentDate] || {}), routineId: newId, updatedAt: Date.now() };
      persistState();
      renderAll();
      showToast('Nueva rutina guardada ✓');
    }
  });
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
  const scored = state.routines.map(r => {
    const rtExSet = new Set((r.items || []).map(it => it.ex));
    let matches = 0;
    dayExSet.forEach(ex => { if (rtExSet.has(ex)) matches++; });
    return { r, matches, totalRt: rtExSet.size };
  }).sort((a, b) => (b.r.id === curId ? 1 : 0) - (a.r.id === curId ? 1 : 0) || b.matches - a.matches || a.r.name.localeCompare(b.r.name));

  openModal(`Vincular rutina · ${formatDateDMY4(dt)}`, `
    <div style="font-size:11.5px;color:var(--muted);margin-bottom:10px;line-height:1.45">
      Asocia este día a una rutina existente para Calendario y Diagnóstico. <strong>No modifica tus ejercicios del día ni la plantilla.</strong>
    </div>
    ${curRt ? `
      <div style="margin-bottom:10px">
        <button class="menu-sheet-btn" style="border-color:rgba(245,158,11,.45);color:var(--ink-amber)" onclick="setDayRoutineLink('${dt}', '')">
          <span>${svgIcon('unlink', 15)} Quitar vínculo (dejar como Sesión libre)</span>
          <span>✕</span>
        </button>
      </div>
    ` : ''}
    ${scored.map(({ r, matches, totalRt }) => {
      const isCur = r.id === curId;
      const matchTxt = dayExSet.size > 0 && matches > 0 ? ` · ${matches}/${dayExSet.size} coincidencias` : '';
      return `
        <div class="list-item" style="${isCur ? 'border-color:var(--blue);background:var(--blue-bg)' : ''}">
          <div style="min-width:0;flex:1">
            <div style="font-weight:700;font-size:13px">${esc(r.name)}${isCur ? ' <span class="mini-tag" style="color:var(--ink-blue);border-color:var(--blue);margin-left:4px">Actual</span>' : ''}</div>
            <div style="font-size:11px;color:var(--muted)">${totalRt} ejercicios${matchTxt}</div>
          </div>
          <button class="chip-btn ${isCur ? '' : 'green'}" onclick="setDayRoutineLink('${dt}', ${jsArg(r.id)})">${isCur ? 'Mantener' : 'Asignar'}</button>
        </div>
      `;
    }).join('')}
  `, { icon: 'link' });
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

  const otherRts = linkedRt ? state.routines.filter(r => r.id !== linkedRt.id) : state.routines;
  openModal('↻ Actualizar rutina', `
    ${linkedRt ? `
      <button class="chip-btn green" style="width:100%;justify-content:center;padding:11px;margin-bottom:${otherRts.length ? '12px' : '2px'}" onclick="executeUpdateTemplate(${jsArg(linkedRt.id)})">
        ↻ Sobrescribir "${esc(linkedRt.name)}" (rutina activa hoy)
      </button>
    ` : ''}
    ${otherRts.length ? `
      <div style="font-size:11px;font-weight:700;color:var(--muted);margin-bottom:6px">${linkedRt ? 'O elegí otra rutina para actualizar:' : 'Elegí qué rutina sobrescribir:'}</div>
      ${otherRts.map(r => `
        <div class="list-item">
          <div style="min-width:0;flex:1">
            <div style="font-weight:700">${esc(r.name)}</div>
            <div style="font-size:11px;color:var(--muted)">${r.items.length} ejercicios</div>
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
  const rtName = state.routines[idx].name;
  state.routines[idx].items = buildRoutineItemsFromDay(blocks);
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

function openRoutineEditorModal(rtId) {
  if (rtId) {
    const orig = state.routines.find(r => r.id === rtId);
    if (!orig) return;
    editingRoutineDraft = {
      id: orig.id,
      name: orig.name,
      items: orig.items.map(it => ({
        ex: it.ex,
        phase: it.phase || null,
        rest: resolveRestSec(it.rest, resolveRestSec(state.exercises[it.ex]?.rest, 90)),
        ss: it.ss || null,
        sets: (it.sets && it.sets.length) ? it.sets.map(s => ({ ...s })) : Array.from({ length: it.count || 3 }, () => ({ w: 0, r: 10 }))
      }))
    };
  } else {
    editingRoutineDraft = { id: null, name: '', items: [] };
  }
  renderRoutineEditorModal();
}

function renderRoutineEditorModal() {
  const d = editingRoutineDraft;
  const isNew = !d.id;
  openModal(isNew ? '+ Nueva rutina' : 'Editar rutina', `
    <div style="margin-bottom:10px">
      <div class="field-lbl" style="margin-bottom:4px">Nombre de la rutina</div>
      <input type="text" id="rtEditName" style="width:100%" value="${esc(d.name)}" placeholder="Ej: Día 1 · Empuje + Piernas"
        oninput="editingRoutineDraft.name=this.value" />
    </div>

    <div style="margin-bottom:10px">
      ${d.items.map((it, idx) => `
        <div class="rt-edit-item" data-rtidx="${idx}" style="${it.ss ? `border-left:3px solid ${getSupersetColor(it.ss)}` : ''}">
          <div class="rt-edit-top">
            <div style="font-weight:700;font-size:13.5px;min-width:0;flex:1">${esc(it.ex)}</div>
            <button style="color:var(--ink-amber);font-weight:700;font-size:11.5px;white-space:nowrap;display:inline-flex;align-items:center;gap:4px" onclick="promptDraftRest(${idx})">${svgIcon('stopwatch', 12)} ${formatSec(resolveRestSec(it.rest,90))}</button>
            <button class="drag-handle" onpointerdown="startRoutineItemDrag(event, ${idx})" title="Arrastrar para reordenar">≡</button>
          </div>
          <div class="rt-edit-ctrls">
            <button class="ex-tbtn" style="color:${PHASE_META[getBlockPhase(it)].color};border-color:${PHASE_META[getBlockPhase(it)].color}" onclick="cycleDraftPhase(${idx})" title="Cambiar sección">${phaseIcon(getBlockPhase(it), 14)}</button>
            <button class="ex-tbtn ${it.ss ? 'ss-active' : ''}" style="${it.ss ? `--ss-color:${getSupersetColor(it.ss)}` : ''}" onclick="cycleDraftSuperset(${idx})" title="Asignar / cambiar superserie">${it.ss ? esc(it.ss) : svgIcon('link', 14)}</button>
            <button class="ex-tbtn" onclick="changeDraftSets(${idx},-1)" title="Menos series">−</button>
            <span style="min-width:22px;text-align:center;font-weight:700;font-size:12.5px">${it.sets.length}s</span>
            <button class="ex-tbtn" onclick="changeDraftSets(${idx},1)" title="Más series">+</button>
            <div style="margin-left:auto;display:flex;gap:4px">
              <button class="ex-tbtn" onclick="editingRoutineDraft.items.splice(${idx},1);renderRoutineEditorModal();" title="Quitar">✕</button>
            </div>
          </div>
        </div>
      `).join('') || '<div class="empty-state" style="padding:18px">Agregá ejercicios abajo para armar tu rutina.</div>'}
    </div>
    <div class="card" style="padding:10px;background:var(--surface2)">
      <div style="font-weight:700;font-size:12px;margin-bottom:6px">+ Agregar ejercicio a la rutina</div>
      <input type="text" id="rtAddExQ" style="width:100%;margin-bottom:6px" placeholder="Buscar ejercicio de tu catálogo..." oninput="debounceFn('draftEx', renderDraftExPicker, 260)" />
      <div id="rtDraftPicker" style="max-height:170px;overflow-y:auto"></div>
    </div>
    <div style="display:flex;gap:8px;margin-top:10px">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="saveRoutineDraft()">Guardar rutina ✓</button>
    </div>
  `, { key: 'routineEditor', icon: isNew ? null : 'edit', reopen: () => renderRoutineEditorModal() });
  renderDraftExPicker();
}

function promptDraftRest(idx) {
  const it = editingRoutineDraft.items[idx];
  if (!it) return;
  openPromptModal({
    title: `Descanso · ${it.ex}`,
    icon: 'stopwatch',
    label: 'Descanso en segundos para esta rutina (0 = continuo / EMOM)',
    defaultValue: String(resolveRestSec(it.rest, 90)),
    inputType: 'number',
    inputMode: 'numeric',
    confirmLabel: 'Aplicar ✓',
    reopenAfter: () => renderRoutineEditorModal(),
    onConfirm: (val) => {
      it.rest = resolveRestSec(val, 90);
      renderRoutineEditorModal();
    }
  });
}

function renderDraftExPicker() {
  const q = (document.getElementById('rtAddExQ')?.value || '').trim().toLowerCase();
  const list = Object.values(state.exercises)
    .filter(e => e.name.toLowerCase().includes(q))
    .sort((a,b) => a.name.localeCompare(b.name));
  const el = document.getElementById('rtDraftPicker');
  if (!el) return;
  el.innerHTML = list.slice(0, 40).map(e => `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 4px;border-bottom:1px solid var(--line-hair)">
      <span style="font-size:12px"><span class="cat-dot" style="background:${getCatColor(e.cat)};margin-right:5px"></span>${esc(e.name)}</span>
      <button class="chip-btn blue" style="padding:4px 8px;font-size:11px" onclick="addExToDraft(${jsArg(e.name)})">+ Agregar</button>
    </div>
  `).join('') || '<div style="font-size:11px;color:var(--muted);padding:8px">Sin resultados</div>';
}

function addExToDraft(exName) {
  const cfg = state.exercises[exName] || { type: 'wr' };
  const prev = getLatestCompletedForTemplate(exName, currentDate);
  const count = (prev && prev.sets.length) ? prev.sets.length : 4;
  const sets = Array.from({ length: count }, (_, i) => {
    if (prev && prev.sets[i]) return { w: prev.sets[i].w, r: prev.sets[i].r, d: prev.sets[i].d, t: prev.sets[i].t, com: prev.sets[i].com };
    return makeDefaultSetForType(cfg);
  });
  editingRoutineDraft.items.push({ ex: exName, phase: getBlockPhase({ ex: exName }), rest: resolveRestSec(cfg.rest, 90), ss: null, sets });
  renderRoutineEditorModal();
}
function cycleDraftPhase(idx) {
  const it = editingRoutineDraft.items[idx];
  const cur = getBlockPhase(it);
  const next = PHASE_LIST[(PHASE_LIST.indexOf(cur) + 1) % PHASE_LIST.length];
  it.phase = next;
  renderRoutineEditorModal();
}
function cycleDraftSuperset(idx) {
  const it = editingRoutineDraft.items[idx];
  const opts = [null, 'A', 'B', 'C', 'D', 'E'];
  const cur = opts.indexOf(it.ss || null);
  it.ss = opts[(cur + 1) % opts.length];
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
  editingRoutineDraft.items.forEach(it => { if (it.ss) ssCounts[it.ss] = (ssCounts[it.ss] || 0) + 1; });
  const lonely = Object.entries(ssCounts).filter(([,c]) => c < 2).map(([k]) => k);
  if (lonely.length) {
    showToast(`La superserie ${lonely.join(', ')} tiene un solo ejercicio: poné la misma letra en 2 o más`);
    return;
  }
  if (editingRoutineDraft.id) {
    const idx = state.routines.findIndex(r => r.id === editingRoutineDraft.id);
    if (idx >= 0) state.routines[idx] = { id: editingRoutineDraft.id, name, updatedAt: Date.now(), items: editingRoutineDraft.items };
    clearDeletion('routines', editingRoutineDraft.id);
  } else {
    const newId = 'rt_' + Date.now();
    state.routines.unshift({ id: newId, name, updatedAt: Date.now(), items: editingRoutineDraft.items });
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
    .slice(0, 15);
  const defaultSrc = recentDates[0] || addDaysISO(currentDate, -7);

  openModal('Copiar un día anterior a hoy', `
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
                <div style="font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${blks.length} ${blks.length===1?'ejercicio':'ejercicios'}: ${esc(names)}</div>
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
        <button class="chip-btn blue" onclick="executeCopyDay()">Traer</button>
      </div>
    </div>
  `, { icon: 'copy' });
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
  showToast(`Traído desde ${formatDateDMY4(srcDate)} (${src.length} ${src.length===1?'ejercicio':'ejercicios'}) ✓`, { label: '↩ Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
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
  const visible = showAll ? entries : entries.slice(0, 25);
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
            ${e.ss ? `<span class="mini-tag" style="color:${getSupersetColor(e.ss)};border-color:${getSupersetColor(e.ss)}">${svgIcon('link', 11, getSupersetColor(e.ss))} SS-${esc(e.ss)}</span>` : ''}
          </div>
          <button style="color:var(--blue);font-size:11px;font-weight:700;flex-shrink:0" onclick="closeModal();selectDate('${e.dt}')">Ir al día ›</button>
        </div>
        ${skipMeta ? `<div class="hist-skip-row">${renderSkipTagHtml(skipMeta, { compact: true, size: 11 })}</div>` : ''}
        <div class="hist-sets-list">
          ${e.sets.map((s, i) => {
            const brief = esc(formatSetBrief(s, cfg, { date: e.dt }));
            const comHtml = s.com ? ` <em>(${esc(s.com)})</em>` : '';
            if (s.done) {
              return `<div class="hist-set-row done"><span class="hist-set-mark ok">✓</span><span>Serie ${i + 1}: ${brief}${comHtml}</span></div>`;
            }
            if (isClosedDay) {
              return `<div class="hist-set-row skipped"><span class="hist-set-mark no">✕</span><span class="hist-set-txt">Serie ${i + 1}: ${brief}${comHtml}</span></div>`;
            }
            return `<div class="hist-set-row pending"><span class="hist-set-mark pend">○</span><span class="hist-set-txt">Serie ${i + 1}: ${brief}${comHtml}</span></div>`;
          }).join('')}
        </div>
      </div>
    `;
  }).join('') + (!showAll && entries.length > 25 ? `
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
  `, { key: 'exHist_' + exName, icon: 'trend' });
}

/* -------------------- VIEW 4: LIBRARY (ROUTINES + EXERCISES) -------------------- */
function renderLibraryView() {
  const el = document.getElementById('view-library');
  let body = '';
  if (librarySub === 'routines') {
    body = `
      <div class="card">
        <div class="card-title">
          <span>Tus rutinas (${state.routines.length})</span>
          <div style="display:flex;gap:5px;flex-wrap:wrap">
            <button class="chip-btn green" onclick="openImportRoutineModal()">${svgIcon('download', 14)} Importar</button>
            <button class="chip-btn blue" onclick="openRoutineEditorModal(null)">+ Nueva</button>
          </div>
        </div>

        ${state.routines.map((r, i) => `
          <div class="list-item">
            <div style="min-width:0;flex:1">
              <div style="font-weight:700">${esc(r.name)}</div>
              <div style="font-size:11px;color:var(--muted)">${r.items.length} ejercicios · ${r.items.reduce((a,x)=>a+(x.sets?x.sets.length:(x.count||3)),0)} series</div>
            </div>
            <div style="display:flex;gap:5px">
              <button class="chip-btn green" onclick="switchTab('workout');openRoutineSelectModal(${jsArg(r.id)},true)">Cargar</button>
              <button class="ex-tbtn" onclick="duplicateRoutine(${jsArg(r.id)})" title="Duplicar rutina">${svgIcon('copy', 14)}</button>
              <button class="ex-tbtn" onclick="openRoutineEditorModal(${jsArg(r.id)})" title="Editar rutina">${svgIcon('edit', 14)}</button>
              <button class="ex-tbtn" onclick="deleteRoutine(${i})" title="Eliminar rutina">${svgIcon('trash', 14)}</button>
            </div>
          </div>
        `).join('') || '<div class="empty-state">Todavía no tenés rutinas. Tocá <strong>+ Nueva</strong> o <strong>Importar</strong>.</div>'}
      </div>
    `;
  } else if (librarySub === 'exercises') {
    const cats = ['Todas', ...getCategoryNames()];
    body = `
      <div class="card">
        <div class="card-title">
          <span>Catálogo (${Object.keys(state.exercises).length} ejercicios)</span>
          <button class="chip-btn blue" onclick="openExerciseFormModal(null)">+ Nuevo</button>
        </div>
        <input type="text" id="libExSearchInput" style="width:100%;margin-bottom:8px" value="${esc(librarySearch)}" placeholder="Buscar ejercicio..."
          oninput="librarySearch=this.value;debounceFn('libEx', renderLibraryExerciseList, 260)" />
        <div id="libCatStrip" style="display:flex;gap:5px;overflow-x:auto;margin-bottom:10px;padding-bottom:2px">
          ${cats.map(c => `<button class="chip-btn ${libraryCat===c?'blue':''}" data-cat="${esc(c)}" onclick="setLibraryCategory('${c}')">${c}</button>`).join('')}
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
    const muscCount = cats.filter(c => c.countVolume).length;
    const actCount = cats.length - muscCount;
    body = `
      <div class="card">
        <div class="card-title">
          <span>Categorías (${muscCount} músculos · ${actCount} actividades)</span>
          <button class="chip-btn green" onclick="openCategoryEditorModal(null)">+ Nueva</button>
        </div>
        ${cats.map((c, idx) => {
          const pm = PHASE_META[c.defaultPhase] || PHASE_META.main;
          const cnt = usage[c.name] || 0;
          return `
            <div class="list-item">
              <div style="min-width:0;flex:1">
                <div style="font-weight:700;font-size:13px">
                  <span class="cat-dot" style="background:${c.color};margin-right:6px"></span>${esc(c.name)}
                </div>
                <div style="font-size:11px;color:var(--muted)">
                  ${c.countVolume ? `${svgIcon('volume_bar', 11)} Grupo muscular` : `${svgIcon('tag', 11)} Actividad`} · ${phaseIcon(c.defaultPhase, 11)} ${pm.short} · ${cnt} ${cnt===1?'ejercicio':'ejercicios'}
                </div>
              </div>
              <div style="display:flex;gap:4px">
                <button class="ex-tbtn" onclick="openCategoryEditorModal(${idx})" title="Editar">${svgIcon('edit', 14)}</button>
                <button class="ex-tbtn" onclick="openDeleteCategoryModal(${idx})" title="Eliminar">${svgIcon('trash', 14)}</button>
              </div>
            </div>
          `;
        }).join('')}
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
  if (librarySub === 'exercises') renderLibraryExerciseList();
}

function setLibrarySub(sub) {
  librarySub = sub;
  renderLibraryView();
  scrollToTopInstant();
}

function setLibraryCategory(cat) {
  libraryCat = cat;
  document.querySelectorAll('#libCatStrip .chip-btn').forEach(b => {
    b.classList.toggle('blue', b.dataset.cat === cat);
  });
  renderLibraryExerciseList();
}

function renderLibraryExerciseList() {
  const container = document.getElementById('libExList');
  if (!container) return;
  const q = librarySearch.trim().toLowerCase();
  const list = Object.values(state.exercises)
    .filter(e => (libraryCat === 'Todas' || e.cat === libraryCat) && e.name.toLowerCase().includes(q))
    .sort((a,b) => a.name.localeCompare(b.name));
  container.innerHTML = list.slice(0, 80).map(e => `
    <div class="list-item">
      <div style="min-width:0">
        <div style="font-weight:700;font-size:13px"><span class="cat-dot" style="background:${getCatColor(e.cat)};margin-right:6px"></span>${esc(e.name)}</div>
        <div style="font-size:11px;color:var(--muted)">${esc(e.cat)} · ${svgIcon('stopwatch', 11)} ${formatSec(resolveRestSec(e.rest,90))}${isExerciseHandsFree(e)?` · ${svgIcon('bolt', 11)} Temporizador`:''} ${getExBwMode(e)==='weighted'?'· Lastre':(getExBwMode(e)==='assisted'?'· Asistido':'')} ${e.uni?'· I/D':''}</div>
      </div>
      <div style="display:flex;gap:5px">
        <button class="ex-tbtn" onclick="openExerciseFormModal(${jsArg(e.name)})" title="Editar ejercicio">${svgIcon('settings', 14)}</button>
        <button class="ex-tbtn" onclick="openExerciseHistoryModal(${jsArg(e.name)})" title="Historial">${svgIcon('trend', 14)}</button>
      </div>
    </div>
  `).join('') || '<div class="empty-state">Sin coincidencias</div>';
}

function duplicateRoutine(rtId) {
  const orig = state.routines.find(r => r.id === rtId);
  if (!orig) return;
  const copy = JSON.parse(JSON.stringify(orig));
  copy.id = 'rt_' + Date.now();
  copy.name = `${orig.name} (copia)`;
  copy.updatedAt = Date.now();
  clearDeletion('routines', copy.id);
  const idx = state.routines.findIndex(r => r.id === rtId);
  state.routines.splice(idx + 1, 0, copy);
  persistState();
  renderLibraryView();
  showToast(`Rutina "${copy.name}" creada ✓`);
}
function deleteRoutine(idx) {
  const rt = state.routines[idx];
  if (!rt) return;
  openConfirmModal({
    title: 'Eliminar rutina',
    icon: 'trash',
    message: `¿Eliminar la rutina guardada "${rt.name}"?`,
    confirmLabel: 'Eliminar',
    danger: true,
    onConfirm: () => {
      const rm = state.routines.splice(idx, 1)[0];
      if (rm && rm.id) recordDeletion('routines', rm.id);
      persistState();
      renderLibraryView();
      showToast('Rutina eliminada');
    }
  });
}

/* -------------------- Fast Routine Importer (JSON or Plain Text, v2.8) -------------------- */
function buildGeminiRoutinePrompt() {
  const cats = getCategoryNames().join(', ');
  return [
    'Necesito que redactes la rutina (o los días de rutina) en el formato exacto de importación de FitNotes+.',
    '',
    'Reglas obligatorias:',
    '1. Empezá cada día con una línea: Rutina: Nombre del día',
    '2. Cada ejercicio va en una sola línea con campos separados por "|":',
    '   [Sección] Nombre del ejercicio (Categoría) | SeriesxReps o SeriesxTiempo | Descanso | Opcionales',
    '3. Secciones válidas: [Calor], [Sesión], [Extras], [Cardio], [Elongación], [Otras].',
    `4. Categorías disponibles en mi app: ${cats}.`,
    '5. Series y repeticiones o tiempo: usá "4x8", "3x8-12" (meta de rango), "3x45s" o "2x1m".',
    '6. Descanso: en segundos o minutos (ej: "120s", "90s", "1m30s", "5s").',
    '7. Superseries: poné los ejercicios de la misma superserie en líneas consecutivas y agregá "| SS-A", "| SS-B", etc. en cada uno.',
    '8. Opcionales separados por "|": I/D (unilateral), Lastre, Asistido, Temporizador, nota: indicación breve.',
    '',
    'Ejemplo exacto:',
    'Rutina: Día 1 · Empuje + Tirón',
    '[Calor] Movilidad de Hombros (Movilidad) | 2x10 | 30s',
    '[Sesión] Dominadas (Espalda) | 4x6-8 | 150s | SS-A | Lastre',
    '[Sesión] Press Inclinado con Mancuernas (Pecho) | 4x8-10 | 120s | SS-A',
    '[Sesión] Remo a 1 Brazo (Espalda) | 3x10-12 | 90s | I/D | nota: pausa 1s arriba',
    '[Sesión] Plancha Isométrica (Abdominales) | 3x45s | 45s | Temporizador',
    '[Elongación] Estiramiento de Pectoral (Estiramiento) | 2x40s | 5s | Temporizador',
    '',
    'Devolveme ÚNICAMENTE el bloque de texto listo para copiar y pegar, sin texto introductorio ni explicaciones.'
  ].join('\n');
}

function copyGeminiRoutinePrompt() {
  const txt = buildGeminiRoutinePrompt();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt)
      .then(() => showToast('Instrucciones para Gemini copiadas ✓'))
      .catch(() => fallbackCopyText(txt, 'Instrucciones para Gemini copiadas ✓'));
  } else {
    fallbackCopyText(txt, 'Instrucciones para Gemini copiadas ✓');
  }
}

function openImportRoutineModal() {
  openModal('Importar rutina nueva', `
    <div style="font-size:11.5px;color:var(--muted);margin-bottom:8px;line-height:1.45">
      Solo agrega plantillas nuevas a tu lista de <strong>Rutinas</strong>. No sobrescribe tus rutinas existentes ni carga nada en ningún día.
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
      <button class="chip-btn amber" style="flex:1;justify-content:center;padding:9px" onclick="copyGeminiRoutinePrompt()">
        ${svgIcon('copy', 14)} Copiar instrucciones para Gemini
      </button>
      <label class="chip-btn blue" style="cursor:pointer;justify-content:center;padding:9px">
        ${svgIcon('folder', 14)} Archivo
        <input type="file" accept=".json,.txt,application/json,text/plain" style="display:none" onchange="handleRoutineImportFile(this)" />
      </label>
    </div>
    <div class="field-lbl" style="margin-bottom:4px">Pegá el bloque que te devolvió Gemini</div>
    <textarea id="rtImportBox" rows="8" style="width:100%;font-size:11.5px;font-family:monospace"
      oninput="debounceFn('rtImpPrev', updateRoutineImportPreview, 220)"
      placeholder="Rutina: Empuje A&#10;[Calor] Movilidad Hombros (Movilidad) | 2x10 | 30s&#10;[Sesión] Dominadas (Espalda) | 4x6-8 | 150s | SS-A | Lastre&#10;[Sesión] Press Inclinado (Pecho) | 4x8-10 | 120s | SS-A"></textarea>
    <div id="rtImportPreview" class="rt-import-preview" style="display:none"></div>
    <div style="display:flex;gap:8px;margin-top:10px">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="executeImportRoutine()">Importar rutina ✓</button>
    </div>
  `, { icon: 'download' });
}

function updateRoutineImportPreview() {
  const box = document.getElementById('rtImportBox');
  const prevEl = document.getElementById('rtImportPreview');
  if (!box || !prevEl) return;
  const raw = (box.value || '').trim();
  if (!raw) { prevEl.style.display = 'none'; prevEl.innerHTML = ''; return; }
  const { routines, newExercises } = parseRoutineImportText(raw);
  prevEl.style.display = 'block';
  if (!routines.length) {
    prevEl.innerHTML = '<span style="color:var(--amber)">No se detectó todavía ninguna línea válida de rutina.</span>';
    return;
  }
  prevEl.innerHTML = `
    <div style="font-weight:700;color:var(--ink-green);margin-bottom:4px">
      Vista previa: ${routines.length} rutina${routines.length === 1 ? '' : 's'}${newExercises.length ? ` · +${newExercises.length} ${newExercises.length === 1 ? 'ejercicio nuevo' : 'ejercicios nuevos'}` : ''}
    </div>
    ${routines.map(rt => {
      const ssSet = [...new Set(rt.items.map(i => i.ss).filter(Boolean))];
      const totalSets = rt.items.reduce((a, x) => a + (x.sets ? x.sets.length : 0), 0);
      return `<div style="font-size:11px;color:var(--muted)">• <strong style="color:var(--text)">${esc(rt.name)}</strong>: ${rt.items.length} ejercicios, ${totalSets} series${ssSet.length ? ` · Superseries ${ssSet.join(', ')}` : ''}</div>`;
    }).join('')}
  `;
}

function handleRoutineImportFile(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    const box = document.getElementById('rtImportBox');
    if (box) {
      box.value = String(r.result || '');
      updateRoutineImportPreview();
    }
  };
  r.readAsText(f);
  input.value = '';
}

function parseRoutineImportText(rawText) {
  let txt = String(rawText || '').trim();
  if (!txt) return { routines: [], newExercises: [] };

  const fenceMatch = txt.match(/```(?:json|txt|text|markdown)?\s*\n([\s\S]*?)\n```/i);
  if (fenceMatch) txt = fenceMatch[1].trim();
  else txt = txt.replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/i, '').trim();

  if (txt.startsWith('{') || txt.startsWith('[')) {
    try {
      const obj = JSON.parse(txt);
      const routines = [];
      const newExercises = [];
      const queuedNewEx = new Set();
      if (obj.exercises && typeof obj.exercises === 'object') {
        Object.values(obj.exercises).forEach(ex => {
          if (ex && ex.name && !state.exercises[ex.name] && !queuedNewEx.has(ex.name)) {
            queuedNewEx.add(ex.name);
            newExercises.push(ex);
          }
        });
      }
      const list = Array.isArray(obj) ? obj : (Array.isArray(obj.routines) ? obj.routines : (obj.items ? [obj] : []));
      list.forEach(rt => {
        if (!rt || !rt.name || !Array.isArray(rt.items)) return;
        const items = rt.items.map(it => {
          const exName = (it.ex || it.name || '').trim();
          const cnt = Math.max(1, parseInt(it.count || (it.sets ? it.sets.length : 3), 10) || 3);
          const sets = Array.isArray(it.sets) && it.sets.length
            ? it.sets.map(s => ({ w: s.w ?? null, r: s.r ?? null, t: s.t ?? null, d: s.d ?? null, st: s.st || 'E', com: s.com || '' }))
            : Array.from({ length: cnt }, () => ({ w: it.w ?? 0, r: it.reps ?? 10, t: it.time || null, st: 'E', com: '' }));
          if (it.cat && !state.exercises[exName] && !queuedNewEx.has(exName)) {
            queuedNewEx.add(exName);
            newExercises.push({
              name: exName, cat: getCatObj(it.cat) ? it.cat : (getCategoryNames()[0] || 'Espalda'),
              type: it.type || (it.time ? 't' : 'wr'), rest: resolveRestSec(it.rest, 90),
              defaultPhase: it.phase || 'main', uni: !!it.uni, bw: !!it.bw, bwMode: it.bwMode || (it.bw ? 'weighted' : 'none'),
              autoSeq: !!it.autoSeq, repRange: it.repRange || '', note: it.note || '', sec: it.sec || []
            });
          }
          return { ex: exName, phase: it.phase || null, rest: it.rest != null ? resolveRestSec(it.rest, 90) : null, ss: it.ss || null, sets };
        }).filter(x => x.ex);
        if (items.length) routines.push({ id: 'rt_' + Date.now() + '_' + Math.floor(Math.random()*999), name: rt.name.trim(), items });
      });
      return { routines, newExercises };
    } catch (e) {}
  }

  const routines = [];
  const newExercises = [];
  const queuedNewEx = new Set();
  let curRt = null;
  const phaseAlias = {
    'calor': 'warmup', 'warmup': 'warmup', 'entrada en calor': 'warmup', 'calentamiento': 'warmup',
    'sesión': 'main', 'sesion': 'main', 'entrenamiento': 'main', 'main': 'main',
    'extras': 'extras', 'extra': 'extras',
    'cardio': 'cardio', 'calma': 'cooldown', 'cooldown': 'cooldown', 'vuelta a la calma': 'cooldown', 'elongación': 'cooldown', 'elongacion': 'cooldown', 'elong.': 'cooldown',
    'otras': 'sport', 'otras actividades': 'sport', 'sport': 'sport'
  };

  txt.split(/\r?\n/).forEach(line => {
    const l = line.trim();
    if (!l || l.startsWith('#') || l.startsWith('//') || l.startsWith('```')) return;
    const rtHdr = l.match(/^(?:rutina|día|dia)\s*[:\-]\s*(.+)$/i);
    if (rtHdr) {
      curRt = { id: 'rt_' + Date.now() + '_' + Math.floor(Math.random()*999), name: rtHdr[1].trim(), items: [] };
      routines.push(curRt);
      return;
    }
    if (!curRt) {
      curRt = { id: 'rt_' + Date.now(), name: 'Rutina importada', items: [] };
      routines.push(curRt);
    }
    let restLine = l.replace(/^[-*•]\s*/, '');
    let phase = 'main';
    const phM = restLine.match(/^\[([^\]]+)\]\s*(.*)$/);
    if (phM) {
      phase = phaseAlias[phM[1].trim().toLowerCase()] || 'main';
      restLine = phM[2].trim();
    }
    const parts = restLine.split('|').map(p => p.trim()).filter(Boolean);
    if (!parts.length) return;
    let exRaw = parts[0];
    let cat = phase === 'warmup' ? 'Movilidad' : (phase === 'cooldown' ? 'Estiramiento' : 'Espalda');
    const catM = exRaw.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
    if (catM && getCatObj(catM[2].trim())) {
      exRaw = catM[1].trim();
      cat = catM[2].trim();
    }
    let count = 3, reps = 10, repRange = '', restSec = 90, ss = null, timeStr = null, note = '';
    let isUni = false, bwMode = 'none', isAutoSeq = (phase === 'cooldown');
    parts.slice(1).forEach(p => {
      const srClockM = p.match(/^(\d+)\s*[x×]\s*(\d+):(\d{2})$/i);
      const srM = p.match(/^(\d+)\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?)\s*(s|seg|m|min)?$/i);
      const ssM = p.match(/^SS[-\s]?([A-H])$/i);
      const restMinSecM = p.match(/^(?:desc(?:anso)?\s*)?(\d+)\s*m(?:in)?\s*(\d+)\s*s(?:eg)?$/i);
      const restM = p.match(/^(?:desc(?:anso)?\s*)?(\d+)\s*(s|seg|m|min)$/i);
      const noteM = p.match(/^nota\s*:\s*(.+)$/i);
      const pLow = p.toLowerCase();
      if (srClockM) {
        count = parseInt(srClockM[1], 10) || 3;
        const totSec = (parseInt(srClockM[2], 10) || 0) * 60 + (parseInt(srClockM[3], 10) || 0);
        timeStr = secToFitNotesTime(Math.max(5, totSec));
        reps = null;
      } else if (srM) {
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
      } else if (restMinSecM) {
        restSec = (parseInt(restMinSecM[1], 10) || 0) * 60 + (parseInt(restMinSecM[2], 10) || 0);
      } else if (restM) {
        const rv = parseInt(restM[1], 10) || 90;
        restSec = /m/i.test(restM[2]) ? rv * 60 : rv;
      } else if (noteM) {
        note = noteM[1].trim();
      } else if (/^(?:i\/d|uni|unilateral)$/.test(pLow)) {
        isUni = true;
      } else if (/^(?:lastre|lastrado|bw)$/.test(pLow)) {
        bwMode = 'weighted';
      } else if (/^(?:asistido|asistencia)$/.test(pLow)) {
        bwMode = 'assisted';
      } else if (/^(?:temporizador|manos\s*libres|auto|autoseq)$/.test(pLow)) {
        isAutoSeq = true;
      }
    });

    if (!state.exercises[exRaw] && !queuedNewEx.has(exRaw)) {
      queuedNewEx.add(exRaw);
      const tCode = timeStr ? 't' : 'wr';
      newExercises.push({
        name: exRaw, cat, type: tCode, metrics: typeToMetrics(tCode),
        wUnit: 'kgs', dUnit: 'm', bw: bwMode === 'weighted', bwMode, uni: isUni,
        autoSeq: !!(timeStr && isAutoSeq),
        sec: [], rest: restSec, defaultPhase: phase, repRange, note
      });
    }
    const exKnown = state.exercises[exRaw];
    const useUni = exKnown ? !!exKnown.uni : isUni;
    const sets = Array.from({ length: count }, () => ({
      w: timeStr ? null : 0,
      r: reps,
      rL: (useUni && reps != null) ? reps : null,
      rR: (useUni && reps != null) ? reps : null,
      t: timeStr,
      tL: (useUni && timeStr) ? timeStr : null,
      tR: (useUni && timeStr) ? timeStr : null,
      d: null, st: 'E', com: ''
    }));
    curRt.items.push({ ex: exRaw, phase, rest: restSec, ss, sets });
  });

  return { routines: routines.filter(r => r.items.length > 0), newExercises };
}

function executeImportRoutine() {
  const txt = document.getElementById('rtImportBox')?.value || '';
  const { routines, newExercises } = parseRoutineImportText(txt);
  if (!routines.length) { showToast('No se detectó ninguna rutina válida'); return; }
  let createdEx = 0;
  newExercises.forEach(ex => {
    if (ex.name && !state.exercises[ex.name]) {
      state.exercises[ex.name] = {
        ...ex,
        metrics: ex.metrics || typeToMetrics(ex.type || 'wr'),
        autoSeq: !!ex.autoSeq,
        wUnit: 'kgs',
        updatedAt: Date.now()
      };
      clearDeletion('exercises', ex.name);
      createdEx++;
    }
  });
  routines.forEach(rt => {
    rt.updatedAt = Date.now();
    clearDeletion('routines', rt.id);
    state.routines.unshift(rt);
  });
  persistState();
  closeModal();
  renderAll();
  showToast(`✓ ${routines.length} rutina${routines.length>1?'s':''} importada${routines.length>1?'s':''}${createdEx ? ` (+${createdEx} ${createdEx===1?'ejercicio nuevo':'ejercicios nuevos'})` : ''}`);
}

/* -------------------- Editable Categories (Muscle Groups & Activities) Manager (v2.10) -------------------- */
let _catDraft = null;

function openCategoryEditorModal(idx) {
  const cats = getCategories();
  const orig = idx != null ? cats[idx] : null;
  _catDraft = orig
    ? { idx, origName: orig.name, name: orig.name, color: orig.color || '#3b82f6', countVolume: !!orig.countVolume, defaultPhase: orig.defaultPhase || 'main' }
    : { idx: null, origName: null, name: '', color: '#38bdf8', countVolume: false, defaultPhase: 'sport' };
  renderCategoryEditorModal();
}

function renderCategoryEditorModal() {
  const d = _catDraft;
  openModal(d.idx != null ? `Editar · ${d.origName}` : '+ Nueva categoría / actividad', `
    <div style="margin-bottom:10px">
      <div class="field-lbl" style="margin-bottom:4px">Nombre</div>
      <input type="text" style="width:100%" value="${esc(d.name)}" placeholder="Ej: Natación, Escalada, Cardio, Aductores..." oninput="_catDraft.name=this.value" />
    </div>
    <div class="field-row">
      <div>
        <div class="field-lbl">Grupo muscular (cuenta en Músculos)</div>
        <div class="field-help">Activado = grupo muscular · Desactivado = actividad</div>
      </div>
      <button class="switch ${d.countVolume?'on':''}" onclick="_catDraft.countVolume=!_catDraft.countVolume;renderCategoryEditorModal();"></button>
    </div>
    <div class="field-row">
      <div class="field-lbl">Sección por defecto</div>
      <select onchange="_catDraft.defaultPhase=this.value;">
        ${PHASE_LIST.map(p => `<option value="${p}" ${d.defaultPhase===p?'selected':''}>${PHASE_META[p].label}</option>`).join('')}
      </select>
    </div>
    <div style="padding:9px 0">
      <div class="field-lbl">Color</div>
      <div class="cat-swatch-grid">
        ${CAT_PALETTE.map(col => `<button class="cat-swatch ${d.color.toLowerCase()===col.toLowerCase()?'sel':''}" style="background:${col}" onclick="_catDraft.color='${col}';renderCategoryEditorModal();"></button>`).join('')}
        <input type="color" value="${esc(d.color)}" style="width:32px;height:28px;padding:1px;border-radius:6px" onchange="_catDraft.color=this.value;renderCategoryEditorModal();" title="Color personalizado" />
      </div>
    </div>
    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="saveCategoryDraft()">Guardar ✓</button>
    </div>
  `, { key: 'catEditor', icon: d.idx != null ? 'edit' : null, reopen: () => renderCategoryEditorModal() });
}

function saveCategoryDraft() {
  const d = _catDraft;
  const newName = (d.name || '').trim();
  if (!newName) { showToast('Escribí un nombre'); return; }
  if (!Array.isArray(state.categories) || !state.categories.length) state.categories = defaultCategories();
  const conflict = state.categories.findIndex((c, i) => c.name.toLowerCase() === newName.toLowerCase() && i !== d.idx);
  if (conflict >= 0) { showToast(`Ya existe la categoría "${newName}"`); return; }

  const entry = {
    name: newName,
    color: d.color || '#64748b',
    countVolume: !!d.countVolume,
    defaultPhase: PHASE_META[d.defaultPhase] ? d.defaultPhase : 'main',
    updatedAt: Date.now()
  };
  clearDeletion('categories', newName);

  if (d.idx != null && state.categories[d.idx]) {
    const oldName = d.origName;
    state.categories[d.idx] = entry;
    if (oldName && oldName !== newName) {
      recordDeletion('categories', oldName);
      Object.values(state.exercises).forEach(ex => {
        if (ex.cat === oldName) ex.cat = newName;
        if (Array.isArray(ex.sec)) ex.sec = ex.sec.map(sm => sm === oldName ? newName : sm);
      });
      if (state.settings.volumeTargets && state.settings.volumeTargets[oldName] != null) {
        state.settings.volumeTargets[newName] = state.settings.volumeTargets[oldName];
        delete state.settings.volumeTargets[oldName];
      }
      if (libraryCat === oldName) libraryCat = newName;
    }
  } else {
    state.categories.push(entry);
  }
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
      icon: 'trash',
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
    <div style="display:flex;gap:8px">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>
      <button class="chip-btn red" style="flex:2;justify-content:center;padding:10px" onclick="executeDeleteCategory(${idx}, document.getElementById('delCatReassign').value)">Mover y eliminar</button>
    </div>
  `, { icon: 'trash' });
}

function executeDeleteCategory(idx, moveToName) {
  const cats = state.categories;
  const removed = cats[idx];
  if (!removed) return;
  Object.values(state.exercises).forEach(ex => {
    if (ex.cat === removed.name && moveToName) ex.cat = moveToName;
    if (Array.isArray(ex.sec)) ex.sec = ex.sec.filter(sm => sm !== removed.name);
  });
  if (state.settings.volumeTargets) delete state.settings.volumeTargets[removed.name];
  if (libraryCat === removed.name) libraryCat = 'Todas';
  recordDeletion('categories', removed.name);
  cats.splice(idx, 1);
  persistState();
  closeModal();
  renderAll();
  showToast(`Categoría "${removed.name}" eliminada ✓`);
}
