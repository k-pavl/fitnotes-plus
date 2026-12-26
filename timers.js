/* FitNotes+ v2.32.0 — timers.js (OLED Training Mode, Hands-Free, Rest, Session & Sport Turns) */
/* -------------------- Wake Lock & Continuous OLED Sleep Mode (v2.10) -------------------- */
let oledActiveSet = null; // { bIdx, sIdx, startTs, date } while performing a set without exiting Modo enfoque
let oledPreferBlockIdx = null;
let oledInactiveStartTs = null; // timestamp when Modo inactivo started (carries over elapsed rest)
let oledPendingPhaseSeq = null; // { pKey, queue, date } when cooldown timer opens in standby
let oledLoopId = null;

function clearOledTransientState() {
  oledActiveSet = null;
  oledPreferBlockIdx = null;
  oledInactiveStartTs = null;
  oledPendingPhaseSeq = null;
}

function isEffectiveDarkTheme() {
  const t = document.documentElement.dataset.theme;
  if (t === 'light') return false;
  if (t === 'dark') return true;
  if (state?.settings?.themeMode === 'light') return false;
  if (state?.settings?.themeMode === 'auto') {
    return !(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
  }
  return true;
}

async function applyWakeLock() {
  const dim = document.getElementById('oledDimmer');
  if (dim) {
    const showDim = !!(state.settings.wakeLockEnabled && isEffectiveDarkTheme());
    dim.style.opacity = showDim ? String(state.settings.oledDimOpacity) : '0';
  }

  if (state.settings.wakeLockEnabled) {
    if ('wakeLock' in navigator) {
      try {
        if (!wakeLockSentinel) {
          wakeLockSentinel = await navigator.wakeLock.request('screen');
          wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
        }
      } catch (e) { /* browser restriction */ }
    }
  } else {
    if (wakeLockSentinel) {
      try { await wakeLockSentinel.release(); } catch(e) {}
      wakeLockSentinel = null;
    }
  }
}

function toggleWakeLock() {
  state.settings.wakeLockEnabled = !state.settings.wakeLockEnabled;
  persistState(false);
  applyWakeLock();
  showToast(state.settings.wakeLockEnabled
    ? `Pantalla activa + Atenuación (${Math.round(state.settings.oledDimOpacity*100)}%)`
    : 'Pantalla activa desactivada');
}

let oledWakeSentinel = null;
async function acquireOledWakeLock() {
  if ('wakeLock' in navigator) {
    try {
      if (!oledWakeSentinel) {
        oledWakeSentinel = await navigator.wakeLock.request('screen');
        oledWakeSentinel.addEventListener('release', () => { oledWakeSentinel = null; });
      }
    } catch (e) {}
  }
}
function releaseOledWakeLock() {
  if (oledWakeSentinel) {
    try { oledWakeSentinel.release(); } catch (e) {}
    oledWakeSentinel = null;
  }
}
function getNextPendingSetForOled(preferAfterBIdx = null) {
  const dayBlocks = state.workouts[currentDate] || [];
  if (!dayBlocks.length) return null;
  const ssByIdx = getDaySupersetMeta(dayBlocks).byIdx;

  const findInSuperset = (ssMeta) => {
    const sched = buildSupersetSchedule(ssMeta.idxs, dayBlocks);
    for (const rnd of sched) {
      for (const it of rnd.items) {
        const b = dayBlocks[it.bIdx];
        if (b && b.sets[it.sIdx] && !b.sets[it.sIdx].done) {
          return { bIdx: it.bIdx, sIdx: it.sIdx, block: b, set: b.sets[it.sIdx], cfg: state.exercises[b.ex] || { type: 'wr' } };
        }
      }
    }
    return null;
  };

  if (preferAfterBIdx != null && dayBlocks[preferAfterBIdx]) {
    const ssMeta = ssByIdx[preferAfterBIdx];
    if (ssMeta && ssMeta.size >= 2) {
      const hit = findInSuperset(ssMeta);
      if (hit) return hit;
    } else {
      const curB = dayBlocks[preferAfterBIdx];
      const curS = curB.sets.findIndex(s => !s.done);
      if (curS !== -1) return { bIdx: preferAfterBIdx, sIdx: curS, block: curB, set: curB.sets[curS], cfg: state.exercises[curB.ex] || { type: 'wr' } };
    }
  }

  const orderedIdxs = getOrderedDayBlocks(dayBlocks).map(x => x.idx);
  const seenSS = new Set();
  for (const bIdx of orderedIdxs) {
    const ssMeta = ssByIdx[bIdx];
    if (ssMeta && ssMeta.size >= 2) {
      if (seenSS.has(ssMeta.ss)) continue;
      seenSS.add(ssMeta.ss);
      const hit = findInSuperset(ssMeta);
      if (hit) return hit;
    } else {
      const b = dayBlocks[bIdx];
      const sIdx = b.sets.findIndex(s => !s.done);
      if (sIdx !== -1) return { bIdx, sIdx, block: b, set: b.sets[sIdx], cfg: state.exercises[b.ex] || { type: 'wr' } };
    }
  }
  return null;
}
function oledAdjustSet(bIdx, sIdx, field, delta) {
  const blk = (state.workouts[currentDate] || [])[bIdx];
  const s = blk?.sets?.[sIdx];
  if (!s) return;
  const cfg = state.exercises[blk.ex] || { type: 'wr' };
  if (field === 'w') {
    s.w = Math.max(0, Math.round(((Number(s.w) || 0) + delta) * 100) / 100);
  } else if (field === 'r') {
    if (cfg.uni) {
      const baseL = s.rL != null ? parseInt(s.rL, 10) : (parseInt(s.r, 10) || 0);
      const baseR = s.rR != null ? parseInt(s.rR, 10) : (parseInt(s.r, 10) || 0);
      s.rL = Math.max(0, baseL + delta);
      s.rR = Math.max(0, baseR + delta);
      s.r = Math.round((s.rL + s.rR) / 2);
    } else {
      s.r = Math.max(0, (parseInt(s.r, 10) || 0) + delta);
    }
  }
  if (s.done) recalculateExercisePRs(blk.ex);
  markDayUpdated(currentDate, bIdx);
  invalidatePrevCache();
  persistState();
  updateOledSleepDisplay();
  renderWorkoutView();
}
function oledSetRir(bIdx, sIdx, val) {
  const blk = (state.workouts[currentDate] || [])[bIdx];
  const s = blk?.sets?.[sIdx];
  if (!s) return;
  s.rir = val;
  s.effScale = val ? (parseFloat(val) >= 6 ? 'RPE' : 'RIR') : '';
  markDayUpdated(currentDate, bIdx);
  persistState();
  updateOledSleepDisplay();
  renderWorkoutView();
}
const OLED_WEIGHT_STEPS = [1.25, 2.5, 5];
function getOledWeightStep() {
  const v = Number(state?.settings?.oledWeightStep);
  return OLED_WEIGHT_STEPS.includes(v) ? v : 2.5;
}
function cycleOledWeightStep() {
  const cur = getOledWeightStep();
  const next = OLED_WEIGHT_STEPS[(OLED_WEIGHT_STEPS.indexOf(cur) + 1) % OLED_WEIGHT_STEPS.length];
  state.settings.oledWeightStep = next;
  persistState(false);
  updateOledSleepDisplay();
}
function renderOledEditRow(bIdx, sIdx) {
  const row = document.getElementById('sleepEditRow');
  if (!row) return;
  const blk = (state.workouts[currentDate] || [])[bIdx];
  const s = blk?.sets?.[sIdx];
  if (!blk || !s) { row.classList.remove('open'); row.innerHTML = ''; delete row.dataset.editKey; return; }
  const cfg = state.exercises[blk.ex] || { type: 'wr' };
  const m = getExMetrics(cfg);
  const setSt = s.st || 'E';
  const showRir = shouldShowRir(blk, cfg) && setSt !== 'W';
  if (!m.w && !m.r && !showRir) { row.classList.remove('open'); row.innerHTML = ''; delete row.dataset.editKey; return; }
  const effMode = state.settings.effortMode || 'RIR';
  const wStep = getOledWeightStep();
  const targetKey = `${currentDate}|${bIdx}|${sIdx}|${setSt}|${effMode}|${wStep}|${m.w?1:0}|${m.r?1:0}|${showRir?1:0}`;
  if (row.dataset.editKey === targetKey && row.classList.contains('open')) {
    const sel = row.querySelector('select.sleep-ed-sel');
    if (sel && document.activeElement !== sel) {
      const want = String(s.rir || '');
      if (sel.value !== want) sel.value = want;
    }
    return;
  }
  const rirOpts = effMode === 'RIR' ? ['', '0', '1', '2', '3', '4+'] : ['', '6', '7', '8', '9', '10'];
  let h = '';
  if (m.w) {
    h += `<div class="sleep-ed-row"><div class="sleep-w-grp"><button class="sleep-ed-btn" onclick="oledAdjustSet(${bIdx},${sIdx},'w',-${wStep})" aria-label="Restar peso">−</button><button class="sleep-ed-btn step-mid" onclick="cycleOledWeightStep()" title="Tocá para cambiar salto (1,25 / 2,5 / 5 kg)">±${esc(fmtDec(wStep))}</button><button class="sleep-ed-btn" onclick="oledAdjustSet(${bIdx},${sIdx},'w',${wStep})" aria-label="Sumar peso">+</button></div></div>`;
  }
  if (m.r) {
    h += `<div class="sleep-ed-row"><div class="sleep-r-grp"><button class="sleep-ed-btn" onclick="oledAdjustSet(${bIdx},${sIdx},'r',-1)">−1 rep</button><button class="sleep-ed-btn" onclick="oledAdjustSet(${bIdx},${sIdx},'r',1)">+1 rep</button></div></div>`;
  }
  if (showRir) {
    h += `<div class="sleep-ed-row"><select class="sleep-ed-sel" onchange="oledSetRir(${bIdx},${sIdx},this.value)">${rirOpts.map(v => `<option value="${v}" ${String(s.rir||'')===v?'selected':''}>${v===''?effMode:effMode+' '+v}</option>`).join('')}</select></div>`;
  }
  row.dataset.editKey = targetKey;
  row.innerHTML = h;
  row.classList.add('open');
}

function getOrderedDayWorkItems(dt = currentDate) {
  const dayBlocks = state.workouts[dt] || [];
  if (!dayBlocks.length) return [];
  const ssByIdx = getDaySupersetMeta(dayBlocks).byIdx;
  const orderedIdxs = getOrderedDayBlocks(dayBlocks).map(x => x.idx);
  const items = [];
  const seenSS = new Set();
  for (const bIdx of orderedIdxs) {
    const ssMeta = ssByIdx[bIdx];
    if (ssMeta && ssMeta.size >= 2) {
      if (seenSS.has(ssMeta.ss)) continue;
      seenSS.add(ssMeta.ss);
      const sched = buildSupersetSchedule(ssMeta.idxs, dayBlocks);
      sched.forEach(rnd => {
        rnd.items.forEach(it => items.push({ bIdx: it.bIdx, sIdx: it.sIdx }));
      });
    } else {
      const b = dayBlocks[bIdx];
      (b.sets || []).forEach((_, sIdx) => items.push({ bIdx, sIdx }));
    }
  }
  return items;
}

function getNextInSameSupersetRound(dayBlocks, bIdx, sIdx) {
  const ssMeta = getDaySupersetMeta(dayBlocks).byIdx[bIdx];
  if (!ssMeta || ssMeta.size < 2) return null;
  const sched = buildSupersetSchedule(ssMeta.idxs, dayBlocks);
  for (const rnd of sched) {
    const pos = rnd.items.findIndex(it => it.bIdx === bIdx && it.sIdx === sIdx);
    if (pos >= 0) {
      for (let j = pos + 1; j < rnd.items.length; j++) {
        const it = rnd.items[j];
        const b = dayBlocks[it.bIdx];
        if (b && b.sets[it.sIdx] && !b.sets[it.sIdx].done) {
          return { bIdx: it.bIdx, sIdx: it.sIdx, block: b, set: b.sets[it.sIdx], cfg: state.exercises[b.ex] || { type: 'wr' } };
        }
      }
      return null;
    }
  }
  return null;
}

function buildHandsFreeQueue(dt, startBIdx, startSIdx, restrictPhase = null) {
  const dayBlocks = state.workouts[dt] || [];
  const allItems = getOrderedDayWorkItems(dt);
  const queue = [];

  if (restrictPhase && startBIdx == null) {
    for (const it of allItems) {
      const blk = dayBlocks[it.bIdx];
      if (!blk || !blk.sets[it.sIdx] || blk.sets[it.sIdx].done) continue;
      if (getBlockPhase(blk) !== restrictPhase) continue;
      const cfg = state.exercises[blk.ex] || {};
      if (restrictPhase === 'cooldown' ? isTimedExercise(cfg, 'cooldown') : isBlockContinuousTimed(blk, cfg)) {
        queue.push({ bIdx: it.bIdx, sIdx: it.sIdx });
      }
    }
    return queue;
  }

  const startBlk = dayBlocks[startBIdx];
  if (!startBlk) return queue;
  const startCfg = state.exercises[startBlk.ex] || {};
  if (!isTimedExercise(startCfg, startBlk)) return queue;

  const ssMeta = getDaySupersetMeta(dayBlocks).byIdx[startBIdx] || null;
  if (ssMeta && ssMeta.size >= 2) {
    const ssItems = allItems.filter(it => dayBlocks[it.bIdx]?.ss === ssMeta.ss);
    let started = false;
    for (const it of ssItems) {
      const blk = dayBlocks[it.bIdx];
      if (!blk || !blk.sets[it.sIdx]) continue;
      if (!started) {
        if (it.bIdx === startBIdx && it.sIdx === startSIdx) {
          started = true;
          queue.push({ bIdx: it.bIdx, sIdx: it.sIdx });
        }
        continue;
      }
      if (blk.sets[it.sIdx].done) continue;
      const cfg = state.exercises[blk.ex] || {};
      if (!isTimedExercise(cfg, blk)) break;
      queue.push({ bIdx: it.bIdx, sIdx: it.sIdx });
    }
    return queue;
  }

  if (getBlockPhase(startBlk) === 'cooldown') {
    let started = false;
    for (const it of allItems) {
      const blk = dayBlocks[it.bIdx];
      if (!blk || !blk.sets[it.sIdx]) continue;
      if (!started) {
        if (it.bIdx === startBIdx && it.sIdx === startSIdx) started = true;
        else continue;
      }
      if (getBlockPhase(blk) !== 'cooldown') continue;
      if (blk.sets[it.sIdx].done) continue;
      const cfg = state.exercises[blk.ex] || {};
      if (isTimedExercise(cfg, 'cooldown')) queue.push({ bIdx: it.bIdx, sIdx: it.sIdx });
    }
    return queue;
  }

  for (let i = startSIdx; i < startBlk.sets.length; i++) {
    if (!startBlk.sets[i].done || i === startSIdx) {
      queue.push({ bIdx: startBIdx, sIdx: i });
    }
  }
  return queue.length ? queue : [{ bIdx: startBIdx, sIdx: startSIdx }];
}

function enterOledSleep() {
  const el = document.getElementById('oledSleep');
  const wasActive = el.classList.contains('active');
  if (timer.mode === 'idle' && !oledActiveSet && !oledPendingPhaseSeq && !oledInactiveStartTs) {
    oledInactiveStartTs = Date.now();
  }
  el.classList.add('active');
  if (!wasActive && typeof _pushOverlayHistory === 'function') _pushOverlayHistory('oled');
  acquireOledWakeLock();
  if (!oledLoopId) oledLoopId = setInterval(updateOledSleepDisplay, 250);
  updateOledSleepDisplay();
}

function enterOledInactiveMode() {
  const nowTs = timer.paused ? timer.pausedAt : Date.now();
  const carryMs = timer.mode === 'rest' ? Math.max(0, nowTs - timer.startTs) : 0;
  if (timer.blockIdx != null) oledPreferBlockIdx = timer.blockIdx;
  oledPendingPhaseSeq = null;
  oledInactiveStartTs = Date.now() - carryMs;
  if (timer.mode !== 'idle') stopTimer();
  updateOledSleepDisplay();
}

function wakeFromOledSleep(opts = {}) {
  const el = document.getElementById('oledSleep');
  const wasActive = el && el.classList.contains('active');
  if (el) el.classList.remove('active');
  oledActiveSet = null;
  oledPreferBlockIdx = null;
  oledInactiveStartTs = null;
  oledPendingPhaseSeq = null;
  if (oledLoopId) { clearInterval(oledLoopId); oledLoopId = null; }
  if (!timer.seqActive) releaseOledWakeLock();
  if (wasActive && !opts?.fromPop && typeof _popOverlayHistoryQuiet === 'function') _popOverlayHistoryQuiet();
}

function isHandsFreeTimerMode() {
  return ['prep', 'exercise', 'switch_side', 'exercise_r', 'seq_gap'].includes(timer.mode);
}

function toggleTimerPause() {
  if (timer.mode === 'idle') return;
  if (!timer.paused) {
    timer.paused = true;
    timer.pausedAt = Date.now();
  } else {
    const delta = Date.now() - timer.pausedAt;
    timer.startTs += delta;
    timer.paused = false;
    timer.pausedAt = 0;
  }
  persistActiveTimer();
  tickTimer();
  updateOledSleepDisplay();
}

function stepHandsFreePhase(dir) {
  if (!isHandsFreeTimerMode()) return;
  timer.paused = false;
  timer.pausedAt = 0;
  if (dir > 0) {
    if (timer.mode === 'prep' || timer.mode === 'switch_side' || timer.mode === 'seq_gap') {
      skipExercisePrep();
    } else if (timer.mode === 'exercise' && timer.isUniTimer && timer.exRightSec > 0) {
      beginSwitchSidePrep();
    } else {
      finishTimedExerciseSet();
    }
    updateOledSleepDisplay();
    return;
  }
  // dir < 0: if > 3s elapsed in current phase, restart current phase; else step back in queue
  const elapsed = (Date.now() - timer.startTs) / 1000;
  if (elapsed > 3 || !timer.seqActive || timer.seqPos <= 0) {
    timer.startTs = Date.now();
    timer.prepLastBeep = -1;
    tickTimer();
    updateOledSleepDisplay();
    return;
  }
  // Step back to previous item in sequence and unmark it so it can be repeated cleanly
  timer.seqPos = Math.max(0, timer.seqPos - 1);
  const prevItem = timer.seqQueue[timer.seqPos];
  const dt = timer.date || currentDate;
  const prevBlk = (state.workouts[dt] || [])[prevItem.bIdx];
  if (prevBlk && prevBlk.sets[prevItem.sIdx]) {
    prevBlk.sets[prevItem.sIdx].done = false;
    delete prevBlk.sets[prevItem.sIdx].pr;
    prevBlk._expanded = true;
    openPhaseForDate(dt, getBlockPhase(prevBlk));
    markDayUpdated(dt, prevItem.bIdx);
    invalidatePrevCache();
    persistState();
    renderAll();
    startExerciseTimer(prevItem.bIdx, { sIdx: prevItem.sIdx, date: dt, keepSequence: true, skipPrep: true });
  }
  updateOledSleepDisplay();
}

function onOledSleepActionBtn() {
  unlockAudioCtx();
  if (oledPendingPhaseSeq) {
    const pending = oledPendingPhaseSeq;
    oledPendingPhaseSeq = null;
    oledInactiveStartTs = null;
    if (pending.date === currentDate) {
      startPhaseHandsFreeSequence(pending.pKey, true, { standby: false });
    }
    updateOledSleepDisplay();
    return;
  }
  if (timer.mode === 'prep' || timer.mode === 'switch_side' || timer.mode === 'seq_gap') {
    skipExercisePrep();
    updateOledSleepDisplay();
    return;
  }
  if (timer.mode === 'exercise' || timer.mode === 'exercise_r') {
    if (timer.mode === 'exercise' && timer.isUniTimer && timer.exRightSec > 0) beginSwitchSidePrep();
    else finishTimedExerciseSet();
    updateOledSleepDisplay();
    return;
  }

  if (oledActiveSet) {
    if (oledActiveSet.date && oledActiveSet.date !== currentDate) {
      oledActiveSet = null;
    } else {
      const { bIdx, sIdx } = oledActiveSet;
      oledActiveSet = null;
      oledInactiveStartTs = null;
      const dayBlocks = state.workouts[currentDate] || [];
      const blk = dayBlocks[bIdx];
      const nextInRnd = getNextInSameSupersetRound(dayBlocks, bIdx, sIdx);
      oledPreferBlockIdx = bIdx;
      if (blk && blk.sets[sIdx] && !blk.sets[sIdx].done) {
        toggleSetDone(bIdx, sIdx, { fromOled: true });
      }
      if (nextInRnd && !nextInRnd.set.done) {
        if (isTimedExercise(nextInRnd.cfg, nextInRnd.block)) {
          startExerciseTimer(nextInRnd.bIdx, { sIdx: nextInRnd.sIdx, date: currentDate, openTrainingMode: true });
        } else {
          oledActiveSet = { bIdx: nextInRnd.bIdx, sIdx: nextInRnd.sIdx, startTs: Date.now(), date: currentDate };
          vibrate([60]);
        }
      }
      updateOledSleepDisplay();
      return;
    }
  }

  const preferBIdx = timer.blockIdx ?? oledPreferBlockIdx;
  oledInactiveStartTs = null;
  if (timer.mode === 'rest') stopTimer();
  const next = getNextPendingSetForOled(preferBIdx);
  if (!next) {
    oledPreferBlockIdx = null;
    updateOledSleepDisplay();
    return;
  }
  oledPreferBlockIdx = next.bIdx;
  if (isTimedExercise(next.cfg, next.block)) {
    if (getBlockPhase(next.block) === 'cooldown') {
      startPhaseHandsFreeSequence('cooldown', true, { standby: false });
    } else {
      startExerciseTimer(next.bIdx, { sIdx: next.sIdx, date: currentDate, openTrainingMode: true });
    }
    updateOledSleepDisplay();
    return;
  }
  oledActiveSet = { bIdx: next.bIdx, sIdx: next.sIdx, startTs: Date.now(), date: currentDate };
  vibrate([60]);
  updateOledSleepDisplay();
}

function buildOledContextNote(blk, setObj, cfg) {
  const parts = [];
  if (cfg?.note) parts.push(cfg.note);
  if (setObj?.com) parts.push(setObj.com);
  return parts.join(' · ');
}

function notifyRestFinishedIfBackground() {
  if (!state?.settings?.restNotifyEnabled) return;
  if (document.visibilityState === 'visible' && !document.getElementById('oledSleep')?.classList.contains('active')) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const payload = {
    body: `Descanso terminado · Sigue: ${timer.exerciseName || 'próxima serie'}`,
    tag: 'fitnotes-rest-done',
    renotify: true,
    icon: './icon-192.png'
  };
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(reg => {
      if (reg && typeof reg.showNotification === 'function') {
        return reg.showNotification('FitNotes+', payload);
      }
      new Notification('FitNotes+', payload);
    }).catch(() => {
      try { new Notification('FitNotes+', payload); } catch (e) {}
    });
  } else {
    try { new Notification('FitNotes+', payload); } catch (e) {}
  }
}

function updateOledSleepDisplay() {
  const el = document.getElementById('oledSleep');
  if (!el || !el.classList.contains('active')) return;
  const clk = document.getElementById('sleepClock');
  const st = document.getElementById('sleepStatus');
  const nxt = document.getElementById('sleepNext');
  const btn = document.getElementById('sleepActionBtn');
  const progWrap = document.getElementById('sleepProgWrap');
  const progFill = document.getElementById('sleepProgFill');
  const timeAdj = document.getElementById('sleepTimeAdj');
  const hfCtrls = document.getElementById('sleepHfControls');
  const hfPauseBtn = document.getElementById('sleepHfPauseBtn');
  const inactiveBtn = document.getElementById('sleepInactiveBtn');
  el.classList.remove('overtime', 'active-set', 'oled-rest', 'oled-inactive', 'oled-standby', 'handsfree', 'hf-prep', 'hf-work', 'hf-rest', 'hf-switch', 'hf-paused');
  if (progWrap) progWrap.classList.remove('open');
  if (timeAdj) timeAdj.classList.remove('open');
  if (hfCtrls) hfCtrls.classList.remove('open');
  if (inactiveBtn) inactiveBtn.style.display = 'none';

  if (oledActiveSet) {
    const sameDay = !oledActiveSet.date || oledActiveSet.date === currentDate;
    const blk = sameDay ? (state.workouts[currentDate] || [])[oledActiveSet.bIdx] : null;
    const setObj = blk?.sets?.[oledActiveSet.sIdx];
    if (!blk || !setObj || setObj.done) {
      oledActiveSet = null;
    } else {
      const cfg = state.exercises[blk.ex] || { type: 'wr' };
      const elapsed = (Date.now() - oledActiveSet.startTs) / 1000;
      el.classList.add('active-set');
      clk.textContent = formatSec(elapsed);
      st.textContent = `En serie · ${blk.ex}`;
      const setLbl = getSetDisplayLabel(blk.sets, oledActiveSet.sIdx);
      const briefCore = formatSetBrief(setObj, cfg, { hideEffort: true });
      const effLine = ((setObj.st || 'E') !== 'W' && setObj.rir !== '' && setObj.rir != null)
        ? `${getSetEffortScale(setObj) || (state?.settings?.effortMode || 'RIR')} ${setObj.rir}` : '';
      const ctxNote = buildOledContextNote(blk, setObj, cfg);
      nxt.innerHTML = `<div class="sleep-set-line">${esc(`${setLbl}: ${briefCore}`)}</div>${effLine ? `<div class="sleep-eff-line">${esc(effLine)}</div>` : ''}${ctxNote ? `<div class="sleep-ctx-note">${esc(ctxNote)}</div>` : ''}`;
      renderOledEditRow(oledActiveSet.bIdx, oledActiveSet.sIdx);
      if (btn) {
        btn.style.display = 'inline-flex';
        btn.className = 'sleep-btn finish-set';
        if (btn.dataset.state !== 'finish') {
          btn.dataset.state = 'finish';
          btn.innerHTML = `${svgIcon('stop', 14, 'current')}<span>Finalizar serie</span>`;
        }
      }
      return;
    }
  }

  const nextInfo = getNextPendingSetForOled(timer.blockIdx ?? oledPreferBlockIdx);
  const editRowEl = document.getElementById('sleepEditRow');
  const clearEditRow = () => { if (editRowEl) { editRowEl.classList.remove('open'); editRowEl.innerHTML = ''; delete editRowEl.dataset.editKey; } };

  const nowTs = timer.paused ? timer.pausedAt : Date.now();
  const isHf = isHandsFreeTimerMode();

  if (isHf) {
    clearEditRow();
    el.classList.add('handsfree');
    if (timer.paused) el.classList.add('hf-paused');
    if (progWrap) progWrap.classList.add('open');
    if (timeAdj && ['exercise', 'exercise_r', 'seq_gap'].includes(timer.mode)) timeAdj.classList.add('open');
    if (hfCtrls) hfCtrls.classList.add('open');
    if (hfPauseBtn) {
      const wantP = timer.paused ? 'resume' : 'pause';
      hfPauseBtn.className = timer.paused ? 'sleep-hf-btn primary' : 'sleep-hf-btn pause';
      if (hfPauseBtn.dataset.state !== wantP) {
        hfPauseBtn.dataset.state = wantP;
        hfPauseBtn.innerHTML = timer.paused
          ? `${svgIcon('play', 14, 'current')}<span>Reanudar</span>`
          : `${svgIcon('pause', 14, 'current')}<span>Pausar</span>`;
      }
    }
    if (btn) btn.style.display = 'none';

    const elapsed = Math.max(0, (nowTs - timer.startTs) / 1000);
    const rem = Math.max(0, timer.targetSec - elapsed);
    if (!timer.paused && rem <= 0) {
      tickTimer(true);
      return;
    }
    const pct = timer.targetSec > 0 ? Math.min(100, (elapsed / timer.targetSec) * 100) : 100;
    if (progFill) progFill.style.width = pct + '%';
    clk.textContent = formatSec(Math.ceil(rem));

    const blkCur = (state.workouts[timer.date || currentDate] || [])[timer.blockIdx];
    const curSIdx = timer.setIdx ?? 0;
    const curSetObj = blkCur?.sets?.[curSIdx];
    const isWarmupSet = (curSetObj?.st || 'E') === 'W';
    const effTotal = blkCur ? (blkCur.sets.filter(s => (s.st || 'E') !== 'W').length || blkCur.sets.length) : 1;
    const roundLbl = isWarmupSet
      ? getSetDisplayLabel(blkCur.sets, curSIdx)
      : `Ronda ${blkCur ? getEffectiveSetDisplayNum(blkCur.sets, curSIdx) : (curSIdx + 1)}/${effTotal}`;
    const uniqueSeqBlocks = timer.seqActive ? new Set(timer.seqQueue.map(x => x.bIdx)).size : 0;
    let progressLbl = roundLbl;
    if (timer.seqActive && uniqueSeqBlocks > 1 && timer.seqQueue.length > 1) {
      progressLbl = (!isWarmupSet && effTotal <= 1)
        ? `${timer.seqPos + 1}/${timer.seqQueue.length}`
        : `${roundLbl} · ${timer.seqPos + 1}/${timer.seqQueue.length}`;
    }
    const pauseTag = timer.paused ? ' (Pausa)' : '';
    const prepSideSuffix = timer.isUniTimer ? ' · izq' : (timer.uniSideTag === 'L' ? ' · izq' : (timer.uniSideTag === 'R' ? ' · der' : ''));

    if (timer.mode === 'prep') {
      el.classList.add('hf-prep');
      st.textContent = `Preparación${prepSideSuffix}${pauseTag}`;
      nxt.textContent = `${timer.exerciseName || ''} · ${progressLbl}`;
    } else if (timer.mode === 'seq_gap') {
      el.classList.add('hf-rest');
      st.textContent = `Descanso${pauseTag}`;
      nxt.textContent = `Sigue: ${timer.exerciseName || ''} · ${progressLbl}`;
    } else if (timer.mode === 'switch_side') {
      el.classList.add('hf-switch');
      st.textContent = `Cambio de lado · der${pauseTag}`;
      nxt.textContent = `${timer.exerciseName || ''} · ${progressLbl}`;
    } else {
      el.classList.add('hf-work');
      const sideLbl = timer.isUniTimer
        ? (timer.mode === 'exercise' ? 'Izq · ' : 'Der · ')
        : (timer.uniSideTag === 'L' ? 'Izq · ' : (timer.uniSideTag === 'R' ? 'Der · ' : ''));
      st.textContent = `${sideLbl}${timer.exerciseName || 'En curso'}${pauseTag}`;
      let nextHint = progressLbl;
      if (timer.seqActive && timer.seqPos + 1 < timer.seqQueue.length) {
        const nxtItem = timer.seqQueue[timer.seqPos + 1];
        const nxtBlk = (state.workouts[timer.date || currentDate] || [])[nxtItem.bIdx];
        if (nxtBlk && nxtBlk.ex !== timer.exerciseName) nextHint += ` · Luego: ${nxtBlk.ex}`;
      }
      nxt.textContent = nextHint;
    }
    return;
  }

  if (oledPendingPhaseSeq && timer.mode === 'idle') {
    if (oledPendingPhaseSeq.date !== currentDate) {
      oledPendingPhaseSeq = null;
    } else {
      const q = oledPendingPhaseSeq.queue || [];
      const first = q[0];
      const fBlk = first ? (state.workouts[currentDate] || [])[first.bIdx] : null;
      const fSet = fBlk?.sets?.[first.sIdx];
      if (!fBlk || !fSet || fSet.done) {
        oledPendingPhaseSeq = null;
      } else {
        clearEditRow();
        const fCfg = state.exercises[fBlk.ex] || {};
        const durSec = fCfg.uni
          ? Math.max(3, parseTimeToSec(fSet.tL || fSet.tR || fSet.t) || 30)
          : Math.max(3, parseTimeToSec(fSet.t) || 30);
        const phLabel = PHASE_META[oledPendingPhaseSeq.pKey]?.label || 'Temporizador';
        el.classList.add('oled-standby');
        clk.textContent = formatSec(durSec);
        st.textContent = `${phLabel} · Listo para iniciar`;
        const ctxNote = buildOledContextNote(fBlk, fSet, fCfg);
        const briefCore = formatSetBrief(fSet, fCfg, { hideEffort: true });
        nxt.innerHTML = `<div class="sleep-ex-line">${esc(`Primero: ${fBlk.ex}`)}</div><div class="sleep-set-line">${esc(`${briefCore} · ${q.length} ${q.length === 1 ? 'serie' : 'series'}`)}</div>${ctxNote ? `<div class="sleep-ctx-note">${esc(ctxNote)}</div>` : ''}`;
        if (btn) {
          btn.style.display = 'inline-flex';
          btn.className = 'sleep-btn';
          if (btn.dataset.state !== 'start_standby') {
            btn.dataset.state = 'start_standby';
            btn.innerHTML = `${svgIcon('play', 14, 'current')}<span>Iniciar</span>`;
          }
        }
        return;
      }
    }
  }

  if (timer.mode === 'rest') {
    const elapsed = Math.max(0, (nowTs - timer.startTs) / 1000);
    const rem = timer.targetSec - elapsed;
    if (progWrap && timer.targetSec > 0) {
      progWrap.classList.add('open');
      if (progFill) progFill.style.width = Math.min(100, (elapsed / timer.targetSec) * 100) + '%';
    }
    if (timeAdj) timeAdj.classList.add('open');
    if (inactiveBtn) inactiveBtn.style.display = 'inline-flex';
    if (rem <= 0) {
      el.classList.add('overtime');
      clk.textContent = '+' + formatSec(Math.abs(rem));
      st.textContent = 'Fin del descanso · Pasado de tiempo';
    } else {
      el.classList.add('oled-rest');
      clk.textContent = formatSec(Math.ceil(rem));
      st.textContent = timer.isWarmupRest ? 'Descanso (½)' : 'Descanso';
    }
  } else {
    if (!oledInactiveStartTs) oledInactiveStartTs = Date.now();
    const idleElapsed = Math.max(0, (Date.now() - oledInactiveStartTs) / 1000);
    el.classList.add('oled-inactive');
    clk.textContent = formatElapsedClock(idleElapsed);
    st.textContent = 'Modo inactivo';
  }

  if (nextInfo) {
    const setLbl = getSetDisplayLabel(nextInfo.block.sets, nextInfo.sIdx);
    const isTimed = isTimedExercise(nextInfo.cfg, nextInfo.block);
    const briefCore = formatSetBrief(nextInfo.set, nextInfo.cfg, { hideEffort: true });
    const effLine = ((nextInfo.set.st || 'E') !== 'W' && nextInfo.set.rir !== '' && nextInfo.set.rir != null)
      ? `${getSetEffortScale(nextInfo.set) || (state?.settings?.effortMode || 'RIR')} ${nextInfo.set.rir}` : '';
    const ctxNote = buildOledContextNote(nextInfo.block, nextInfo.set, nextInfo.cfg);
    nxt.innerHTML = `<div class="sleep-ex-line">${esc(`Siguiente: ${nextInfo.block.ex}`)}</div><div class="sleep-set-line">${esc(`${setLbl}: ${briefCore}`)}</div>${effLine ? `<div class="sleep-eff-line">${esc(effLine)}</div>` : ''}${ctxNote ? `<div class="sleep-ctx-note">${esc(ctxNote)}</div>` : ''}`;
    if (timer.mode === 'rest' || timer.mode === 'idle') renderOledEditRow(nextInfo.bIdx, nextInfo.sIdx);
    else clearEditRow();
    if (btn) {
      btn.style.display = 'inline-flex';
      btn.className = 'sleep-btn';
      const wantS = isTimed ? 'start_timed' : 'start_set';
      if (btn.dataset.state !== wantS) {
        btn.dataset.state = wantS;
        btn.innerHTML = `${svgIcon('play', 14, 'current')}<span>${isTimed ? 'Iniciar temporizador' : 'Iniciar serie'}</span>`;
      }
    }
  } else {
    clearEditRow();
    nxt.textContent = '¡Sesión del día completada!';
    if (btn) btn.style.display = 'none';
  }
}

/* -------------------- Rest, Unified Hands-Free & Session Timers -------------------- */
let audioCtx = null;

function unlockAudioCtx() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) {}
}

function playBeep(kind) {
  if (!state.settings.soundEnabled) return;
  try {
    unlockAudioCtx();
    const now = audioCtx.currentTime;
    const specs = {
      tick:       { type: 'sine',     notes: [[523, 0, 0.08, 0.16]] },
      ex_start:   { type: 'triangle', notes: [[659, 0, 0.12, 0.25], [880, 0.14, 0.18, 0.28]] },
      ex_switch:  { type: 'triangle', notes: [[784, 0, 0.11, 0.24], [659, 0.13, 0.14, 0.24]] },
      ex_done:    { type: 'triangle', notes: [[880, 0, 0.12, 0.28], [1046, 0.14, 0.12, 0.28], [1318, 0.28, 0.24, 0.30]] },
      seq_rest:   { type: 'triangle', notes: [[659, 0, 0.14, 0.26], [494, 0.16, 0.22, 0.26]] },
      seq_finish: { type: 'triangle', notes: [[523, 0, 0.12, 0.28], [659, 0.13, 0.12, 0.28], [784, 0.26, 0.14, 0.30], [1046, 0.42, 0.32, 0.34]] },
      overtime:   { type: 'sawtooth', notes: [[880, 0, 0.14, 0.24], [660, 0.16, 0.14, 0.24], [880, 0.32, 0.14, 0.24], [660, 0.48, 0.18, 0.24]] },
      ready:      { type: 'triangle', notes: [[587, 0, 0.13, 0.22], [880, 0.15, 0.20, 0.24]] }
    };
    const cfg = specs[kind] || specs.ready;
    cfg.notes.forEach(([freq, offset, dur, gainVal]) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = cfg.type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.exponentialRampToValueAtTime(gainVal, now + offset + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(g); g.connect(audioCtx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    });
  } catch (e) {}
}

function vibrate(pattern) {
  if (state.settings.soundEnabled && navigator.vibrate) {
    try { navigator.vibrate(pattern); } catch (e) {}
  }
}

function startRestTimer(sec, exName, blockIdx = null, isWarmupRest = false) {
  const target = resolveRestSec(sec, resolveRestSec(state.settings.defaultRestSec, 90));
  if (target <= 0) return;
  oledInactiveStartTs = null;
  oledPendingPhaseSeq = null;
  unlockAudioCtx();
  timer.mode = 'rest';
  timer.startTs = Date.now();
  timer.targetSec = target;
  timer.paused = false;
  timer.pausedAt = 0;
  timer.exerciseName = exName || '';
  timer.blockIdx = blockIdx;
  timer.setIdx = null;
  timer.date = currentDate;
  timer.isUniTimer = false;
  timer.uniSideTag = '';
  timer.seqActive = false;
  timer.seqQueue = [];
  timer.seqPos = 0;
  timer.isWarmupRest = !!isWarmupRest;
  timer.readyAlerted = false;
  timer.overtimeAlerted = false;
  timer.lastBeepTs = 0;
  persistActiveTimer();
  ensureTimerLoop();
  tickTimer();
}

function startHandsFreeSequence(startBIdx, opts = {}) {
  const dt = opts.date || currentDate;
  const blocks = state.workouts[dt] || [];
  const blk = blocks[startBIdx];
  if (!blk) return;
  let sIdx = (opts.sIdx != null) ? opts.sIdx : blk.sets.findIndex(s => !s.done);
  if (sIdx < 0) sIdx = 0;
  const queue = buildHandsFreeQueue(dt, startBIdx, sIdx, opts.restrictPhase || null);
  if (queue.length <= 1) {
    startExerciseTimer(startBIdx, { sIdx, date: dt, singleOnly: true, openTrainingMode: opts.openTrainingMode !== false });
    return;
  }
  unlockAudioCtx();
  acquireOledWakeLock();
  timer.seqActive = true;
  timer.seqQueue = queue;
  timer.seqPos = 0;
  startExerciseTimer(queue[0].bIdx, { sIdx: queue[0].sIdx, date: dt, keepSequence: true, openTrainingMode: opts.openTrainingMode !== false });
  showToast(`Temporizador iniciado (${queue.length} ${queue.length === 1 ? 'serie' : 'series'})`);
}

function startPhaseHandsFreeSequence(pKey, openTrainingMode = true, opts = {}) {
  const queue = buildHandsFreeQueue(currentDate, null, null, pKey);
  if (!queue.length) {
    showToast(`No hay series con temporizador pendientes en ${PHASE_META[pKey]?.label || pKey}`);
    return;
  }
  if (opts.standby) {
    if (timer.mode !== 'idle') stopTimer();
    oledActiveSet = null;
    oledInactiveStartTs = null;
    oledPendingPhaseSeq = { pKey, queue, date: currentDate };
    enterOledSleep();
    return;
  }
  oledPendingPhaseSeq = null;
  oledInactiveStartTs = null;
  unlockAudioCtx();
  acquireOledWakeLock();
  timer.seqActive = true;
  timer.seqQueue = queue;
  timer.seqPos = 0;
  startExerciseTimer(queue[0].bIdx, { sIdx: queue[0].sIdx, date: currentDate, keepSequence: true, openTrainingMode });
  showToast(`Temporizador · ${PHASE_META[pKey]?.label || pKey} (${queue.length} ${queue.length === 1 ? 'serie' : 'series'})`);
}

function startExerciseTimer(bIdx, opts = {}) {
  const dt = opts.date || currentDate;
  const blocks = state.workouts[dt] || [];
  const block = blocks[bIdx];
  if (!block) return;
  oledInactiveStartTs = null;
  oledPendingPhaseSeq = null;
  const cfg = state.exercises[block.ex] || {};
  unlockAudioCtx();
  let sIdx = (opts.sIdx != null) ? opts.sIdx : block.sets.findIndex(s => !s.done);
  if (sIdx < 0) sIdx = 0;
  const s = block.sets[sIdx];

  if (!opts.keepSequence) {
    if (!opts.singleOnly && isTimedExercise(cfg, block)) {
      const autoQueue = buildHandsFreeQueue(dt, bIdx, sIdx, null);
      if (autoQueue.length > 1) {
        startHandsFreeSequence(bIdx, { sIdx, date: dt, openTrainingMode: opts.openTrainingMode });
        return;
      }
    }
    timer.seqActive = false;
    timer.seqQueue = [];
    timer.seqPos = 0;
  }

  let isUniDual = false;
  let uniSideTag = '';
  let durL = 30, durR = 0;
  if (cfg.uni) {
    const rawL = (s?.tL !== undefined && s?.tL !== null) ? s.tL : (s?.t || '');
    const rawR = (s?.tR !== undefined && s?.tR !== null) ? s.tR : (s?.t || '');
    const secL = parseTimeToSec(rawL);
    const secR = parseTimeToSec(rawR);
    if (secL > 0 && secR > 0) {
      isUniDual = true;
      durL = Math.max(3, secL);
      durR = Math.max(3, secR);
    } else if (secL > 0) {
      isUniDual = false;
      uniSideTag = 'L';
      durL = Math.max(3, secL);
      durR = 0;
    } else if (secR > 0) {
      isUniDual = false;
      uniSideTag = 'R';
      durL = Math.max(3, secR);
      durR = 0;
    } else {
      isUniDual = false;
      durL = 30;
      durR = 0;
    }
  } else {
    durL = Math.max(3, parseTimeToSec(s?.t) || 30);
    durR = 0;
  }

  timer.exerciseName = block.ex;
  timer.blockIdx = bIdx;
  timer.setIdx = sIdx;
  timer.date = dt;
  timer.paused = false;
  timer.pausedAt = 0;
  timer.isWarmupRest = false;
  timer.chainRestSec = getBlockRestSec(block);
  timer.isUniTimer = isUniDual;
  timer.uniSideTag = uniSideTag;
  timer.exTargetSec = durL;
  timer.exRightSec = durR;
  timer.prepLastBeep = -1;
  timer.readyAlerted = false;
  timer.overtimeAlerted = false;

  ensureTimerLoop();
  if (opts.openTrainingMode) enterOledSleep();

  const prepSec = opts.skipPrep ? 0 : Math.max(0, Number(state.settings.exPrepSec ?? 5));
  if (prepSec === 0) {
    beginActiveTimedExercise();
  } else {
    timer.mode = 'prep';
    timer.startTs = Date.now();
    timer.targetSec = prepSec;
    persistActiveTimer();
    ensureTimerLoop();
    tickTimer(false);
  }
}

function skipExercisePrep() {
  timer.paused = false;
  timer.pausedAt = 0;
  if (timer.mode === 'prep') beginActiveTimedExercise();
  else if (timer.mode === 'switch_side') beginRightTimedExercise();
  else if (timer.mode === 'seq_gap') {
    const item = timer.seqQueue[timer.seqPos];
    if (item) startExerciseTimer(item.bIdx, { sIdx: item.sIdx, date: timer.date, keepSequence: true, skipPrep: true });
    else stopTimer();
  }
}

function beginActiveTimedExercise() {
  timer.mode = 'exercise';
  timer.startTs = Date.now();
  timer.paused = false;
  timer.pausedAt = 0;
  timer.targetSec = Math.max(3, timer.exTargetSec || 30);
  timer.prepLastBeep = -1;
  playBeep('ex_start');
  vibrate([120, 60, 180]);
  persistActiveTimer();
  ensureTimerLoop();
  tickTimer(false);
}

function beginSwitchSidePrep() {
  const swSec = Math.max(0, Number(state.settings.uniSwitchSec ?? 5));
  if (swSec === 0) {
    beginRightTimedExercise();
    return;
  }
  timer.mode = 'switch_side';
  timer.startTs = Date.now();
  timer.paused = false;
  timer.pausedAt = 0;
  timer.targetSec = swSec;
  timer.prepLastBeep = -1;
  playBeep('ex_switch');
  vibrate([140, 70, 140]);
  persistActiveTimer();
  ensureTimerLoop();
  tickTimer(false);
}

function beginRightTimedExercise() {
  timer.mode = 'exercise_r';
  timer.startTs = Date.now();
  timer.paused = false;
  timer.pausedAt = 0;
  timer.targetSec = Math.max(3, timer.exRightSec || timer.exTargetSec || 30);
  timer.prepLastBeep = -1;
  playBeep('ex_start');
  vibrate([120, 60, 180]);
  persistActiveTimer();
  ensureTimerLoop();
  tickTimer(false);
}

let _finishingTimedSet = false;
function finishTimedExerciseSet() {
  if (_finishingTimedSet) return;
  _finishingTimedSet = true;
  try {
    const bIdx = timer.blockIdx;
    const sIdx = timer.setIdx;
    const exName = timer.exerciseName;
    const dt = timer.date || currentDate;
    const baseRestSec = resolveRestSec(timer.chainRestSec, resolveRestSec(state.settings.defaultRestSec, 90));
    const wasSeq = !!timer.seqActive;

    let canChainRest = !!state.settings.chainRestAfterExTimer && baseRestSec > 0;
    let isW = false;
    let endedMidSuperset = false;
    if (dt && bIdx != null && sIdx != null && state.workouts[dt]?.[bIdx]?.sets?.[sIdx]) {
      const dayBlocks = state.workouts[dt];
      const blk = dayBlocks[bIdx];
      const stObj = blk.sets[sIdx];
      stObj.done = true;
      oledPreferBlockIdx = bIdx;
      isW = (stObj.st || 'E') === 'W';
      const ph = getBlockPhase(blk);
      const _blkCfg = state.exercises[blk.ex] || {};
      if (ph === 'sport') { if (!isActivityTotalTimeBlock(_blkCfg, blk)) startSportTurnIfNeeded(blk, dt); }
      else startSessionClockIfNeeded(dt);
      if (!isEffectiveWorkBlock(blk, _blkCfg)) canChainRest = false;
      if (isEffectiveWorkBlock(blk, _blkCfg) && !isW) {
        recalculateExercisePRs(blk.ex);
      }
      if (blk.sets.every(x => x.done)) { blk._expanded = false; delete blk.skipReason; }
      const ssMetaFin = getDaySupersetMeta(dayBlocks).byIdx[bIdx] || null;
      if (ssMetaFin && ssMetaFin.size >= 2) {
        const ssAllFin = ssMetaFin.idxs.every(i => dayBlocks[i]?.sets?.length > 0 && dayBlocks[i].sets.every(x => x.done));
        if (ssAllFin) ssMetaFin.idxs.forEach(i => { if (dayBlocks[i]) dayBlocks[i]._expanded = false; });
      }
      checkAutoCollapsePhase(dt, ph);
      if (!isLastInSupersetRound(dayBlocks, bIdx, sIdx)) {
        canChainRest = false;
        endedMidSuperset = true;
      } else {
        const hasMoreMainPending = dayBlocks.some(b => isEffectiveWorkBlock(b) && b.sets.some(x => !x.done));
        if (!isW && !hasMoreMainPending) canChainRest = false;
      }
      markDayUpdated(dt, bIdx);
      invalidatePrevCache();
      persistState();
    }
    const shouldChainRest = canChainRest;

    if (wasSeq) {
      timer.seqPos++;
      if (timer.seqPos < timer.seqQueue.length) {
        const nextItem = timer.seqQueue[timer.seqPos];
        const dayBlocks = state.workouts[dt] || [];
        const nextBlk = dayBlocks[nextItem.bIdx];
        const prevBlk = dayBlocks[bIdx];
        const isCooldownGap = prevBlk && getBlockPhase(prevBlk) === 'cooldown';
        const isSameSsRoundGap = prevBlk && nextBlk && prevBlk.ss && prevBlk.ss === nextBlk.ss && endedMidSuperset;
        const rawGap = prevBlk ? getBlockRestSec(prevBlk) : 0;
        const gapSec = (isCooldownGap || isSameSsRoundGap)
          ? Math.max(0, Number(state.settings.exPrepSec ?? 5))
          : (isW && rawGap > 0 ? Math.max(5, Math.round(rawGap / 2)) : rawGap);
        if (gapSec > 0 && nextBlk) {
          timer.mode = 'seq_gap';
          timer.startTs = Date.now();
          timer.paused = false;
          timer.pausedAt = 0;
          timer.targetSec = gapSec;
          timer.exerciseName = nextBlk.ex;
          timer.blockIdx = nextItem.bIdx;
          timer.setIdx = nextItem.sIdx;
          timer.prepLastBeep = -1;
          playBeep('seq_rest');
          vibrate([140, 70, 140]);
          persistActiveTimer();
          ensureTimerLoop();
          renderAll();
          tickTimer(false);
        } else if (nextBlk) {
          startExerciseTimer(nextItem.bIdx, { sIdx: nextItem.sIdx, date: dt, keepSequence: true, skipPrep: true });
          renderAll();
        } else {
          stopTimer();
          renderAll();
        }
        return;
      }
      if (shouldChainRest) {
        playBeep('ex_done');
        vibrate([200, 90, 200, 90, 320]);
        const restSec = isW ? Math.max(5, Math.round(baseRestSec / 2)) : baseRestSec;
        startRestTimer(restSec, exName, bIdx, isW);
        renderAll();
        showToast(`✓ Serie completada · Descanso ${formatSec(restSec)}`);
        return;
      }
      if (endedMidSuperset) {
        playBeep('ex_done');
        vibrate([200, 90, 200, 90, 320]);
        stopTimer();
        renderAll();
        showToast('✓ Serie completada');
        return;
      }
      playBeep('seq_finish');
      vibrate([220, 90, 220, 90, 380]);
      stopTimer();
      renderAll();
      showToast('✓ Temporizador completado');
      return;
    }

    playBeep('ex_done');
    vibrate([200, 90, 200, 90, 320]);

    if (shouldChainRest) {
      const restSec = isW ? Math.max(5, Math.round(baseRestSec / 2)) : baseRestSec;
      startRestTimer(restSec, exName, bIdx, isW);
      renderAll();
      showToast(`✓ Serie completada · Descanso ${formatSec(restSec)}`);
    } else {
      stopTimer();
      renderAll();
      showToast('✓ Serie completada');
    }
  } finally {
    _finishingTimedSet = false;
  }
}

function startNextSetFromTimer() {
  stopTimer();
  showToast('Serie en curso');
}

const SS_TIMER_KEY = 'fitnotes_plus_active_timer_v1';
function persistActiveTimer() {
  try {
    if (!timer || timer.mode === 'idle') {
      sessionStorage.removeItem(SS_TIMER_KEY);
      return;
    }
    sessionStorage.setItem(SS_TIMER_KEY, JSON.stringify({
      mode: timer.mode,
      startTs: timer.startTs,
      targetSec: timer.targetSec,
      paused: !!timer.paused,
      pausedAt: timer.pausedAt || 0,
      exerciseName: timer.exerciseName || '',
      blockIdx: timer.blockIdx,
      setIdx: timer.setIdx,
      date: timer.date || currentDate,
      exTargetSec: timer.exTargetSec || 30,
      exRightSec: timer.exRightSec || 0,
      isUniTimer: !!timer.isUniTimer,
      uniSideTag: timer.uniSideTag || '',
      isWarmupRest: !!timer.isWarmupRest,
      chainRestSec: timer.chainRestSec || 0,
      seqActive: !!timer.seqActive,
      seqQueue: Array.isArray(timer.seqQueue) ? timer.seqQueue : [],
      seqPos: timer.seqPos || 0
    }));
  } catch (e) {}
}

function restorePersistedTimer() {
  try {
    const raw = sessionStorage.getItem(SS_TIMER_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || !saved.mode || saved.mode === 'idle' || !saved.startTs) {
      sessionStorage.removeItem(SS_TIMER_KEY);
      return;
    }
    const refTs = saved.paused && saved.pausedAt ? saved.pausedAt : Date.now();
    const ageSec = (refTs - saved.startTs) / 1000;
    if (ageSec < -5 || ageSec > 3600) {
      sessionStorage.removeItem(SS_TIMER_KEY);
      return;
    }
    Object.assign(timer, {
      mode: saved.mode,
      startTs: saved.startTs,
      targetSec: saved.targetSec || 90,
      paused: !!saved.paused,
      pausedAt: saved.pausedAt || 0,
      exerciseName: saved.exerciseName || '',
      blockIdx: saved.blockIdx ?? null,
      setIdx: saved.setIdx ?? null,
      date: saved.date || todayISO(),
      exTargetSec: saved.exTargetSec || 30,
      exRightSec: saved.exRightSec || 0,
      isUniTimer: !!saved.isUniTimer,
      uniSideTag: saved.uniSideTag || '',
      isWarmupRest: !!saved.isWarmupRest,
      chainRestSec: saved.chainRestSec || 0,
      seqActive: !!saved.seqActive,
      seqQueue: Array.isArray(saved.seqQueue) ? saved.seqQueue : [],
      seqPos: saved.seqPos || 0,
      readyAlerted: saved.mode === 'rest' && ageSec >= (saved.targetSec || 90),
      overtimeAlerted: saved.mode === 'rest' && ageSec >= (saved.targetSec || 90) + (state?.settings?.overtimeGraceSec || 30),
      prepLastBeep: -1,
      lastBeepTs: (saved.mode === 'rest' && ageSec >= (saved.targetSec || 90)) ? Date.now() : 0
    });
    ensureTimerLoop();
    tickTimer();
  } catch (e) {}
}

function stopTimer() {
  timer.mode = 'idle';
  timer.paused = false;
  timer.pausedAt = 0;
  persistActiveTimer();
  if (!document.getElementById('oledSleep')?.classList.contains('active')) releaseOledWakeLock();
  timer.blockIdx = null;
  timer.setIdx = null;
  timer.isUniTimer = false;
  timer.uniSideTag = '';
  timer.seqActive = false;
  timer.seqQueue = [];
  timer.seqPos = 0;
  timer.isWarmupRest = false;
  if (timer.intervalId) { clearInterval(timer.intervalId); timer.intervalId = null; }
  const slot = document.getElementById('restTimerSlot');
  if (slot) { slot.style.display = 'none'; slot.innerHTML = ''; }
  syncTopbarTimerClass();
  updateOledSleepDisplay();
}

function adjustTimer(delta) {
  if (!['rest', 'exercise', 'exercise_r', 'seq_gap'].includes(timer.mode)) return;
  timer.targetSec = Math.max(3, timer.targetSec + delta);
  const nowTs = timer.paused ? timer.pausedAt : Date.now();
  if (timer.mode === 'rest' && (timer.targetSec - (nowTs - timer.startTs) / 1000) > 0) {
    timer.readyAlerted = false;
    timer.overtimeAlerted = false;
  }
  persistActiveTimer();
  tickTimer();
  updateOledSleepDisplay();
}

function ensureTimerLoop() {
  if (!timer.intervalId) {
    timer.intervalId = setInterval(() => tickTimer(true), 200);
  }
}

function renderRestBarHtml() {
  return `
    <div id="restTimerBar" class="rest-bar">
      <div class="rb-top">
        <button class="rb-open-oled" onclick="enterOledSleep()" title="Abrir Modo enfoque">
          <div class="rb-clock" id="rbClock">00:00</div>
          <div class="rb-info">
            <div class="rb-title" id="rbTitle">Descanso</div>
            <div class="rb-sub" id="rbSub"></div>
          </div>
        </button>
        <button class="rb-btn" onclick="stopTimer()" title="Cerrar">✕</button>
      </div>
      <div class="rb-prog"><div class="rb-bar" id="rbBar" style="width:0%"></div></div>
      <div class="rb-actions">
        <button class="rb-btn" id="rbMinusBtn" onclick="adjustTimer(-15)">−15s</button>
        <button class="rb-btn" id="rbPlusBtn" onclick="adjustTimer(15)">+15s</button>
        <button class="rb-btn" id="rbPauseBtn" style="display:none" onclick="toggleTimerPause()" title="Pausar / Reanudar">${svgIcon('pause', 13, 'current')}</button>
        <button class="rb-btn go" id="rbGoBtn" onclick="startNextSetFromTimer()">${svgIcon('play', 12, 'current')}<span>Iniciar serie</span></button>
      </div>
    </div>
  `;
}

function tickTimer(allowAdvance = true) {
  const slot = document.getElementById('restTimerSlot');
  syncTopbarTimerClass();
  if (timer.mode === 'idle') {
    if (slot) { slot.style.display = 'none'; slot.innerHTML = ''; }
    return;
  }

  if (slot) {
    slot.style.display = 'block';
    if (!document.getElementById('restTimerBar')) {
      slot.innerHTML = renderRestBarHtml();
    }
  }
  const barCard = document.getElementById('restTimerBar');
  if (!barCard) return;

  barCard.classList.remove('overtime','exercise-mode','prep-mode','switch-mode');

  const clk = document.getElementById('rbClock');
  const title = document.getElementById('rbTitle');
  const sub = document.getElementById('rbSub');
  const bar = document.getElementById('rbBar');
  const goBtn = document.getElementById('rbGoBtn');
  const pauseBtn = document.getElementById('rbPauseBtn');

  const isHf = isHandsFreeTimerMode();
  if (pauseBtn) {
    pauseBtn.style.display = isHf ? 'inline-flex' : 'none';
    const pKey = timer.paused ? 'play' : 'pause';
    if (pauseBtn.dataset.ic !== pKey) {
      pauseBtn.dataset.ic = pKey;
      pauseBtn.innerHTML = svgIcon(pKey, 13, 'current');
    }
  }

  const nowTs = timer.paused ? timer.pausedAt : Date.now();
  const elapsed = Math.max(0, (nowTs - timer.startTs) / 1000);
  const pauseTag = timer.paused ? ' (Pausa)' : '';

  if (timer.mode === 'prep' || timer.mode === 'switch_side' || timer.mode === 'seq_gap') {
    const rem = Math.max(0, timer.targetSec - elapsed);
    const ceilRem = Math.ceil(rem);
    if (timer.mode === 'prep') barCard.classList.add('prep-mode');
    else if (timer.mode === 'switch_side') barCard.classList.add('switch-mode');
    clk.textContent = formatSec(ceilRem);
    title.textContent = timer.mode === 'switch_side'
      ? `Cambio de lado (der)...${pauseTag}`
      : (timer.mode === 'seq_gap'
          ? `Descanso · sigue ${timer.seqPos + 1}/${timer.seqQueue.length}${pauseTag}`
          : `Preparación${timer.isUniTimer ? ' (izq)' : (timer.uniSideTag === 'L' ? ' (izq)' : (timer.uniSideTag === 'R' ? ' (der)' : ''))}...${pauseTag}`);
    const blkBar = (state.workouts[timer.date || currentDate] || [])[timer.blockIdx];
    sub.textContent = `${timer.exerciseName} · ${blkBar ? getSetDisplayLabel(blkBar.sets, timer.setIdx ?? 0) : `Serie ${(timer.setIdx ?? 0) + 1}`}`;
    bar.style.width = (timer.targetSec > 0 ? Math.min(100, (elapsed / timer.targetSec) * 100) : 100) + '%';
    goBtn.className = 'rb-btn go';
    if (goBtn.dataset.lbl !== 'start_now') {
      goBtn.dataset.lbl = 'start_now';
      goBtn.innerHTML = `${svgIcon('play', 12, 'current')}<span>Iniciar ahora</span>`;
    }
    goBtn.onclick = () => skipExercisePrep();
    if (!timer.paused && ceilRem <= 3 && ceilRem >= 1 && timer.prepLastBeep !== ceilRem) {
      timer.prepLastBeep = ceilRem;
      playBeep('tick');
    }
    if (allowAdvance && !timer.paused && rem <= 0) {
      skipExercisePrep();
      return;
    }
  } else if (timer.mode === 'exercise' || timer.mode === 'exercise_r') {
    const rem = Math.max(0, timer.targetSec - elapsed);
    const ceilRem = Math.ceil(rem);
    barCard.classList.add('exercise-mode');
    clk.textContent = formatSec(ceilRem);
    const sideLbl = timer.isUniTimer
      ? (timer.mode === 'exercise' ? 'Izq' : 'Der')
      : (timer.uniSideTag === 'L' ? 'Izq' : (timer.uniSideTag === 'R' ? 'Der' : 'En curso'));
    const uniqueSeqB = timer.seqActive ? new Set(timer.seqQueue.map(x => x.bIdx)).size : 0;
    const seqTxt = (timer.seqActive && uniqueSeqB > 1) ? ` (${timer.seqPos + 1}/${timer.seqQueue.length})` : '';
    title.textContent = sideLbl + seqTxt + pauseTag;
    sub.textContent = timer.exerciseName;
    bar.style.width = (timer.targetSec > 0 ? Math.min(100, (elapsed / timer.targetSec) * 100) : 100) + '%';
    goBtn.className = 'rb-btn go';
    const hasSecondSide = timer.mode === 'exercise' && timer.isUniTimer && timer.exRightSec > 0;
    const exLbl = hasSecondSide ? 'swap_r' : 'fin_ex';
    if (goBtn.dataset.lbl !== exLbl) {
      goBtn.dataset.lbl = exLbl;
      goBtn.innerHTML = hasSecondSide
        ? `${svgIcon('swap', 12, 'current')}<span>Pasar a der</span>`
        : `${svgIcon('stop', 12, 'current')}<span>Finalizar</span>`;
    }
    goBtn.onclick = () => {
      if (hasSecondSide) beginSwitchSidePrep();
      else finishTimedExerciseSet();
    };
    if (!timer.paused && ceilRem <= 3 && ceilRem >= 1 && timer.prepLastBeep !== ceilRem) {
      timer.prepLastBeep = ceilRem;
      playBeep('tick');
    }
    if (allowAdvance && !timer.paused && rem <= 0) {
      if (hasSecondSide) beginSwitchSidePrep();
      else finishTimedExerciseSet();
      return;
    }
  } else {
    const rem = timer.targetSec - elapsed;
    const grace = state.settings.overtimeGraceSec || 30;
    const pct = timer.targetSec > 0 ? Math.min(100, (elapsed / timer.targetSec) * 100) : 100;
    bar.style.width = pct + '%';
    goBtn.onclick = () => startNextSetFromTimer();

    if (rem <= 0) {
      const over = Math.abs(rem);
      barCard.classList.add('overtime');
      clk.textContent = '+' + formatSec(over);
      title.textContent = elapsed >= timer.targetSec + grace ? '¡Pasado de descanso!' : '✓ Fin del descanso';
      sub.textContent = `${timer.exerciseName || 'Serie'} · Objetivo ${formatSec(timer.targetSec)}`;
      goBtn.className = 'rb-btn go-urgent';
      if (goBtn.dataset.lbl !== 'start_set') {
        goBtn.dataset.lbl = 'start_set';
        goBtn.innerHTML = `${svgIcon('play', 12, 'current')}<span>Iniciar serie</span>`;
      }

      if (!timer.readyAlerted) {
        timer.readyAlerted = true;
        playBeep('ready');
        vibrate([180, 80, 180]);
        notifyRestFinishedIfBackground();
      }
      if (elapsed >= timer.targetSec + grace) {
        if (!timer.overtimeAlerted) {
          timer.overtimeAlerted = true;
          timer.lastBeepTs = Date.now();
          playBeep('overtime');
          vibrate([250, 120, 250, 120, 400]);
        } else if (Date.now() - timer.lastBeepTs > 20000) {
          timer.lastBeepTs = Date.now();
          playBeep('overtime');
          vibrate([200, 100, 200]);
        }
      }
    } else {
      clk.textContent = formatSec(Math.ceil(rem));
      title.textContent = timer.isWarmupRest ? 'Descanso aproximación (½)' : 'Descanso';
      sub.textContent = `${timer.exerciseName || 'Serie'} · ${formatSec(timer.targetSec)}`;
      goBtn.className = 'rb-btn go';
      if (goBtn.dataset.lbl !== 'start_set') {
        goBtn.dataset.lbl = 'start_set';
        goBtn.innerHTML = `${svgIcon('play', 12, 'current')}<span>Iniciar serie</span>`;
      }
    }
  }
  updateOledSleepDisplay();
}

/* -------------------- Main Session Start / End / Guided Closing & Independent Sport Turns (v2.9) -------------------- */
let sessionClockInterval = null;
let sessionWarnedDate = '';

function ensureDayMeta(iso) {
  if (!state.dayMeta) state.dayMeta = {};
  if (!state.dayMeta[iso]) state.dayMeta[iso] = {};
  return state.dayMeta[iso];
}
function markDayUpdated(iso = currentDate, bIdx = null) {
  const now = Date.now();
  markWorkoutDateDirty(iso);
  ensureDayMeta(iso).updatedAt = now;
  const arr = state.workouts[iso];
  if (arr && arr.length) {
    clearDeletion('workouts', iso);
    if (bIdx === 'all') {
      arr.forEach(b => {
        if (!b.id) b.id = makeBlockId();
        b.updatedAt = now;
        clearBlockDeletion(iso, b);
      });
    } else if (bIdx != null && arr[bIdx]) {
      const blk = arr[bIdx];
      if (!blk.id) blk.id = makeBlockId();
      blk.updatedAt = now;
      clearBlockDeletion(iso, blk);
    }
  }
}

function startSessionExplicit(iso = currentDate) {
  const dm = ensureDayMeta(iso);
  dm.sessionStartTs = Date.now();
  dm.autoStarted = false;
  delete dm.sessionEndTs;
  dm.updatedAt = Date.now();
  persistState();
  renderSessionBar();
  showToast(`Sesión iniciada (${formatClockHHMM(dm.sessionStartTs)})`);
}

function startSessionClockIfNeeded(iso) {
  if (!state || iso !== todayISO()) return;
  const dm = ensureDayMeta(iso);
  if (!dm.sessionStartTs) {
    dm.sessionStartTs = Date.now();
    dm.autoStarted = true;
    delete dm.sessionEndTs;
    dm.updatedAt = Date.now();
    persistState();
    renderSessionBar();
  }
}

function cancelAccidentalSession(iso = currentDate) {
  const dm = state.dayMeta?.[iso];
  if (!dm || !dm.sessionStartTs) return;
  const prevStart = dm.sessionStartTs;
  const prevAuto = dm.autoStarted;
  delete dm.sessionStartTs;
  delete dm.sessionEndTs;
  delete dm.autoStarted;
  dm.updatedAt = Date.now();
  if (timer.mode === 'rest') stopTimer();
  persistState();
  renderSessionBar();
  showToast('Inicio de sesión cancelado', {
    label: 'Deshacer',
    onClick: () => {
      const d = ensureDayMeta(iso);
      d.sessionStartTs = prevStart;
      d.autoStarted = prevAuto;
      d.updatedAt = Date.now();
      persistState();
      renderSessionBar();
    }
  }, 5000);
}

function openDayNoteModal(iso = currentDate) {
  const cur = state.dayMeta?.[iso]?.note || '';
  openModal(`Nota del día · ${formatDateDMY4(iso)}`, `
    <textarea id="dayNoteInput" rows="4" style="width:100%;font-size:13px" placeholder="Ej: Dormí 6h, molestia leve en hombro izquierdo, buena energía...">${esc(cur)}</textarea>
    <div class="modal-foot">
      ${cur ? `<button class="chip-btn red" onclick="saveDayNote('${iso}','')">Eliminar</button>` : `<button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>`}
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="saveDayNote('${iso}', document.getElementById('dayNoteInput').value)">Guardar nota</button>
    </div>
  `);
}

function saveDayNote(iso, text) {
  const dm = ensureDayMeta(iso);
  const clean = String(text || '').trim();
  if (clean) dm.note = clean;
  else delete dm.note;
  dm.updatedAt = Date.now();
  persistState();
  closeModal();
  renderAll();
  showToast(clean ? 'Nota guardada ✓' : 'Nota eliminada');
}

function reopenSession(iso = currentDate) {
  const dm = ensureDayMeta(iso);
  delete dm.sessionEndTs;
  if (!dm.sessionStartTs) dm.sessionStartTs = Date.now();
  dm.updatedAt = Date.now();
  persistState();
  renderAll();
  showToast('Sesión reabierta ✓');
}

function startSportTurn(bIdx) {
  const blk = (state.workouts[currentDate] || [])[bIdx];
  if (!blk) return;
  blk.startTs = Date.now();
  delete blk.endTs;
  markDayUpdated(currentDate, bIdx);
  persistState();
  renderWorkoutView();
  showToast(`${blk.ex} iniciado (${formatClockHHMM(blk.startTs)})`);
}

function startSportTurnIfNeeded(blk, iso) {
  if (!blk || iso !== todayISO()) return;
  if (!blk.startTs) {
    blk.startTs = Date.now();
    delete blk.endTs;
  }
}

function finishSportTurn(bIdx) {
  const blk = (state.workouts[currentDate] || [])[bIdx];
  if (!blk) return;
  if (!blk.startTs) blk.startTs = Date.now();
  blk.endTs = Date.now();
  // Mark sets done if none were marked yet so duration & activity count cleanly
  const anyDone = blk.sets.some(s => s.done);
  if (!anyDone && blk.sets.length) {
    blk.sets.forEach(s => { s.done = true; });
    blk._expanded = false;
  }
  const durMin = Math.max(1, Math.round((blk.endTs - blk.startTs) / 60000));
  if (blk.sets.length === 1 && getExMetrics(state.exercises[blk.ex]).t && !anyDone) {
    blk.sets[0].t = secToFitNotesTime(durMin * 60);
  }
  markDayUpdated(currentDate, bIdx);
  invalidatePrevCache();
  persistState();
  renderAll();
  showToast(`✓ ${blk.ex}: ${formatClockHHMM(blk.startTs)} – ${formatClockHHMM(blk.endTs)} (${durMin} min)`);
}

function openEditSportTimesModal(bIdx) {
  const blk = (state.workouts[currentDate] || [])[bIdx];
  if (!blk) return;
  const sVal = blk.startTs ? formatClockHHMM(blk.startTs) : '';
  const eVal = blk.endTs ? formatClockHHMM(blk.endTs) : '';
  openModal(`Horario · ${blk.ex}`, `
    <div class="field-row">
      <div class="field-lbl">Hora de inicio</div>
      <input type="time" id="spStartIn" value="${sVal}" />
    </div>
    <div class="field-row">
      <div class="field-lbl">Hora de fin</div>
      <input type="time" id="spEndIn" value="${eVal}" />
    </div>
    <div class="modal-foot">
      <button class="chip-btn red" onclick="clearSportTimes(${bIdx})">Eliminar</button>
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="saveSportTimes(${bIdx})">Guardar horario</button>
    </div>
  `);
}

function clearSportTimes(bIdx) {
  const blk = (state.workouts[currentDate] || [])[bIdx];
  if (!blk) return;
  saveUndoSnapshot(`Horario ${blk.ex}`, currentDate);
  delete blk.startTs;
  delete blk.endTs;
  markDayUpdated(currentDate, bIdx);
  persistState();
  closeModal();
  renderWorkoutView();
  showToast('Horario eliminado', { label: 'Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
}

function saveSportTimes(bIdx) {
  const blk = (state.workouts[currentDate] || [])[bIdx];
  if (!blk) return;
  saveUndoSnapshot(`Horario ${blk.ex}`, currentDate);
  const sv = document.getElementById('spStartIn')?.value || '';
  const ev = document.getElementById('spEndIn')?.value || '';
  const sTs = parseHHMMOnDate(currentDate, sv);
  let eTs = parseHHMMOnDate(currentDate, ev);
  if (sTs && eTs && eTs < sTs) eTs += 86400000; // crossed midnight
  if (sTs) blk.startTs = sTs; else delete blk.startTs;
  if (eTs) blk.endTs = eTs; else delete blk.endTs;
  markDayUpdated(currentDate, bIdx);
  persistState();
  closeModal();
  renderWorkoutView();
  showToast('Horario actualizado ✓', { label: 'Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
}

function openEditSessionTimesModal(iso = currentDate) {
  const dm = state.dayMeta?.[iso] || {};
  const sVal = dm.sessionStartTs ? formatClockHHMM(dm.sessionStartTs) : '';
  const eVal = dm.sessionEndTs ? formatClockHHMM(dm.sessionEndTs) : '';
  openModal('Horarios de la sesión', `
    <div class="field-row">
      <div class="field-lbl">Hora de inicio</div>
      <input type="time" id="sessStartIn" value="${sVal}" />
    </div>
    <div class="field-row">
      <div class="field-lbl">Hora de fin</div>
      <input type="time" id="sessEndIn" value="${eVal}" />
    </div>
    <div class="modal-foot">
      ${dm.sessionStartTs ? `<button class="chip-btn red" onclick="clearSessionTimes('${iso}')">Reiniciar</button>` : `<button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Cancelar</button>`}
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="saveSessionTimes('${iso}')">Guardar</button>
    </div>
  `);
}

function clearSessionTimes(iso) {
  saveUndoSnapshot('Horario de sesión', iso);
  const d = state.dayMeta?.[iso];
  if (d) {
    delete d.sessionStartTs;
    delete d.sessionEndTs;
    d.updatedAt = Date.now();
  }
  persistState();
  closeModal();
  renderAll();
  showToast('Horario eliminado', { label: 'Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
}

function saveSessionTimes(iso) {
  saveUndoSnapshot('Horario de sesión', iso);
  const dm = ensureDayMeta(iso);
  const sv = document.getElementById('sessStartIn')?.value || '';
  const ev = document.getElementById('sessEndIn')?.value || '';
  const sTs = parseHHMMOnDate(iso, sv);
  let eTs = parseHHMMOnDate(iso, ev);
  if (sTs && eTs && eTs < sTs) eTs += 86400000;
  if (sTs) dm.sessionStartTs = sTs; else delete dm.sessionStartTs;
  if (eTs) dm.sessionEndTs = eTs; else delete dm.sessionEndTs;
  dm.updatedAt = Date.now();
  persistState();
  closeModal();
  renderAll();
  showToast('Horario guardado ✓', { label: 'Deshacer', onClick: () => restoreUndoSnapshot() }, 6000);
}

/* ---- Guided Session Closing (checks ONLY main session: warmup, main, cooldown; excludes sport) ---- */
let _closeDraft = null;

function openFinishSessionModal(iso = currentDate) {
  const blocks = state.workouts[iso] || [];
  const pendingIdxs = [];
  blocks.forEach((b, i) => {
    if (getBlockPhase(b) === 'sport') return; // Sport turns are tracked independently!
    if (b.sets.some(s => !s.done)) pendingIdxs.push(i);
  });

  if (!pendingIdxs.length) {
    finalizeSessionNow(iso);
    return;
  }

  _closeDraft = {
    iso,
    showMarked: false,
    items: pendingIdxs.map(bIdx => ({
      bIdx,
      ex: blocks[bIdx].ex,
      doneCount: blocks[bIdx].sets.filter(s => s.done).length,
      totalCount: blocks[bIdx].sets.length,
      action: blocks[bIdx].skipReason ? 'reason' : 'none', // 'done' | 'reason' | 'none'
      reason: blocks[bIdx].skipReason || ''
    }))
  };
  renderFinishSessionModal();
}

function setFinishItemAction(idx, action, reason = '') {
  if (!_closeDraft || !_closeDraft.items[idx]) return;
  _closeDraft.items[idx].action = action;
  _closeDraft.items[idx].reason = reason;
  renderFinishSessionModal();
}

function applyReasonToAllPending(reasonKey) {
  if (!_closeDraft) return;
  _closeDraft.items.forEach(it => {
    if (it.action === 'none') {
      it.action = 'reason';
      it.reason = reasonKey;
    }
  });
  _closeDraft.showMarked = true;
  renderFinishSessionModal();
}

function renderFinishSessionModal() {
  const d = _closeDraft;
  if (!d) return;
  const prevListEl = document.getElementById('finishPendingList');
  const savedScroll = prevListEl ? prevListEl.scrollTop : 0;

  const unmarked = [];
  const marked = [];
  d.items.forEach((it, idx) => {
    if (it.action === 'none') unmarked.push({ it, idx });
    else marked.push({ it, idx });
  });
  const showMarkedOpen = d.showMarked || unmarked.length === 0;

  openModal('Finalizar sesión · Pendientes', `
    ${unmarked.length ? `
      <div class="finish-bulk-box">
        <div class="finish-bulk-lbl">Aplicar a todos los pendientes:</div>
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          ${SKIP_REASONS.map(r => `
            <button class="chip-btn" style="padding:6px 8px;font-size:11.5px;border-color:${r.bd};background:${r.bg};color:${r.color}"
              onclick="applyReasonToAllPending('${r.key}')">${esc(r.label)}</button>
          `).join('')}
        </div>
      </div>
      <div id="finishPendingList" style="max-height:42dvh;overflow-y:auto;margin-bottom:10px">
        ${unmarked.map(({ it, idx }) => `
          <div class="card" style="padding:9px;background:var(--surface2);margin-bottom:7px">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px">
              <div style="font-weight:700;font-size:13px">${esc(it.ex)}</div>
              <span class="mini-tag">${it.doneCount}/${it.totalCount} ✓</span>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap">
              <button class="chip-btn green" style="padding:5px 8px;font-size:11.5px" onclick="setFinishItemAction(${idx},'done','')">Finalizado</button>
              ${SKIP_REASONS.map(r => `
                <button class="chip-btn" style="padding:5px 8px;font-size:11.5px"
                  onclick="setFinishItemAction(${idx},'reason','${r.key}')">${esc(r.label)}</button>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    ` : `
      <div class="banner-ok">
        ✓ Todos los ejercicios pendientes quedaron clasificados
      </div>
    `}
    ${marked.length ? `
      <div class="finish-marked-sec">
        <button class="finish-marked-toggle" onclick="_closeDraft.showMarked=!_closeDraft.showMarked;renderFinishSessionModal();">
          <span>${showMarkedOpen ? '▾' : '▸'} Ya marcados (${marked.length})</span>
        </button>
        ${showMarkedOpen ? `
          <div class="finish-marked-list">
            ${marked.map(({ it, idx }) => {
              const rm = it.action === 'reason' ? getSkipReasonMeta(it.reason) : null;
              const badgeHtml = it.action === 'done'
                ? '<span class="mini-tag tag-ok">✓ Finalizado</span>'
                : renderSkipTagHtml(rm, { compact: true, size: 12 });
              return `
                <div class="finish-marked-row">
                  <div style="min-width:0;flex:1">
                    <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.ex)}</div>
                    <div style="margin-top:3px">${badgeHtml}</div>
                  </div>
                  <button class="chip-btn" style="padding:4px 8px;font-size:11.5px;flex-shrink:0" onclick="setFinishItemAction(${idx},'none','')">Cambiar</button>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
      </div>
    ` : ''}
    <div class="modal-foot">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="closeModal()">Seguir entrenando</button>
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="commitFinishSessionModal()">Finalizar sesión</button>
    </div>
  `, { key: 'finishSessionPending', replace: true });

  const nextListEl = document.getElementById('finishPendingList');
  if (nextListEl && savedScroll > 0) nextListEl.scrollTop = savedScroll;
}

function commitFinishSessionModal() {
  const d = _closeDraft;
  if (!d) return;
  const blocks = state.workouts[d.iso] || [];
  const touchedEx = new Set();
  d.items.forEach(it => {
    const blk = blocks[it.bIdx];
    if (!blk) return;
    if (it.action === 'done') {
      blk.sets.forEach(s => {
        if (!s.done) s.done = true;
      });
      touchedEx.add(blk.ex);
      blk._expanded = false;
      delete blk.skipReason;
      markDayUpdated(d.iso, it.bIdx);
    } else if (it.action === 'reason' && it.reason) {
      blk.skipReason = it.reason;
      markDayUpdated(d.iso, it.bIdx);
    }
  });
  touchedEx.forEach(ex => recalculateExercisePRs(ex));
  _closeDraft = null;
  closeModal();
  finalizeSessionNow(d.iso);
}

function finalizeSessionNow(iso) {
  const dm = ensureDayMeta(iso);
  if (!dm.sessionStartTs) dm.sessionStartTs = Date.now();
  dm.sessionEndTs = Date.now();
  dm.updatedAt = Date.now();
  if (timer.mode === 'rest') stopTimer();
  invalidatePrevCache();
  persistState();
  renderAll();
}

function isDayClosedSummary(iso = currentDate) {
  const blocks = state?.workouts?.[iso] || [];
  if (!blocks.length) return false;
  const dm = state?.dayMeta?.[iso] || {};
  return !!dm.sessionEndTs || iso < todayISO();
}

function buildActivityExtraLinesHtml(iso, extraCls = '') {
  const act = getDayActivityTotals(iso);
  const swimDistTxt = formatSwimDistance(act);
  const rows = [];
  if (swimDistTxt || act.swimMin > 0) {
    const parts = [swimDistTxt, act.swimMin > 0 ? formatDurationReadable(act.swimMin) : ''].filter(Boolean);
    rows.push(`<div class="dh-act-row ${extraCls}"><span><strong>Natación</strong>${parts.length ? ` · ${esc(parts.join(' · '))}` : ''}</span></div>`);
  }
  if (act.climbMin > 0) {
    rows.push(`<div class="dh-act-row ${extraCls}"><span><strong>Boulder</strong> · ${esc(formatDurationReadable(act.climbMin))}</span></div>`);
  }
  return rows.join('');
}

function renderDayTopSummaryHtml(iso = currentDate) {
  if (!state || !isDayClosedSummary(iso)) return '';
  const blocks = state.workouts[iso] || [];
  const dm = state.dayMeta?.[iso] || {};
  const isPast = iso < todayISO();
  const isLocked = isPast && !unlockedPastDates[iso];
  let totSets = 0, doneSets = 0;
  blocks.forEach(b => b.sets.forEach(s => { totSets++; if (s.done) doneSets++; }));
  const pct = totSets ? Math.round((doneSets / totSets) * 100) : 0;

  const dayRtId = dm.routineId || '';
  const dayRt = dayRtId ? state.routines.find(r => r.id === dayRtId) : null;

  const actionBtnHtml = isPast
    ? (isLocked
        ? `<button class="sb-btn lock-icon-btn" onclick="togglePastDateUnlock()" title="Bloqueado · Tocá para editar" aria-label="Desbloquear día">${svgIcon('lock', 15)}</button>`
        : `<button class="sb-btn unlock lock-icon-btn" onclick="togglePastDateUnlock()" title="Abierto para editar · Tocá para bloquear" aria-label="Bloquear día">${svgIcon('unlock', 15)}</button>`)
    : `<button class="sb-btn lock-icon-btn" onclick="reopenSession('${iso}')" title="Reabrir sesión" aria-label="Reabrir sesión">${svgIcon('refresh', 14, 'current')}</button>`;

  const rtCtrlHtml = isLocked
    ? (dayRt ? `<span class="dh-rt-static linked">${esc(dayRt.name)}</span>` : `<span class="dh-rt-static">Sesión libre</span>`)
    : `<button class="chip-btn ${dayRt ? 'blue' : ''} dh-rt-btn" onclick="openAssignRoutineModal('${iso}')" title="Vincular o cambiar rutina de este día"><span>${dayRt ? esc(dayRt.name) : 'Vincular rutina'}</span></button>`;
  const topRowHtml = `
    <div class="dh-top-row">
      ${rtCtrlHtml}
      <div class="sb-actions">${actionBtnHtml}</div>
    </div>
  `;

  const act = getDayActivityTotals(iso);
  const swimDistTxt = formatSwimDistance(act);
  const hasNonSport = blocks.some(b => getBlockPhase(b) !== 'sport');

  const actRows = [];
  if (act.gymMin > 0 || dm.sessionStartTs || hasNonSport) {
    let gymTxt = '';
    if (act.gymMin > 0) {
      const rangeStr = (dm.sessionStartTs && dm.sessionEndTs) ? ` (${formatClockHHMM(dm.sessionStartTs)}–${formatClockHHMM(dm.sessionEndTs)})` : '';
      gymTxt = `Gym ${formatDurationReadable(act.gymMin)}${rangeStr}`;
    } else if (dm.sessionStartTs) {
      gymTxt = `Gym · Inicio ${formatClockHHMM(dm.sessionStartTs)}`;
    } else {
      gymTxt = isLocked ? 'Gym · Sin horario' : 'Cargar horario de gym';
    }
    const leftHtml = isLocked
      ? `<span class="dh-gym-val"><span>${esc(gymTxt)}</span></span>`
      : `<button class="dh-gym-btn" onclick="openEditSessionTimesModal('${iso}')" title="Tocá para editar horarios"><span>${esc(gymTxt)}</span></button>`;
    actRows.push(leftHtml);
  }
  if (swimDistTxt || act.swimMin > 0) {
    const parts = [swimDistTxt, act.swimMin > 0 ? formatDurationReadable(act.swimMin) : ''].filter(Boolean);
    actRows.push(`<span class="dh-act-val"><span><strong>Natación</strong>${parts.length ? ` · ${esc(parts.join(' · '))}` : ''}</span></span>`);
  }
  if (act.climbMin > 0) {
    actRows.push(`<span class="dh-act-val"><span><strong>Boulder</strong> · ${esc(formatDurationReadable(act.climbMin))}</span></span>`);
  }
  if (!actRows.length) {
    actRows.push(`<span class="dh-gym-val"><span>Sin horario</span></span>`);
  }

  const actsHtml = `
    <div class="dh-act-list">
      ${actRows.map(rowHtml => `<div class="dh-act-line"><div class="dh-act-left">${rowHtml}</div></div>`).join('')}
    </div>
  `;

  const progHtml = `
    <div class="sb-prog-wrap dh-prog">
      <div class="sb-prog-track"><div class="sb-prog-fill" style="width:${pct}%"></div></div>
      <span class="sb-prog-txt" style="color:${doneSets===totSets?'var(--ink-green)':'var(--muted)'}">${doneSets}/${totSets} series · ${pct}%</span>
    </div>
  `;

  const ordered = getOrderedDayBlocks(blocks);
  const missingByReason = new Map();
  const prs = [];
  const prSeen = new Set();
  const reasonTone = (key) => {
    if (key === 'molestia') return 'red';
    if (key === 'tiempo' || key === 'fatiga' || key === 'imprevisto') return 'amber';
    return 'blue';
  };
  ordered.forEach(({ block: b }) => {
    const dCnt = b.sets.filter(s => s.done).length;
    const tCnt = b.sets.length;
    if (tCnt > 0 && dCnt < tCnt) {
      const rKey = b.skipReason || '__none__';
      const sm = b.skipReason ? getSkipReasonMeta(b.skipReason) : null;
      const lbl = sm ? sm.label : 'Sin motivo';
      if (!missingByReason.has(rKey)) missingByReason.set(rKey, { label: lbl, tone: reasonTone(rKey), items: [] });
      missingByReason.get(rKey).items.push(b.ex);
    }
    b.sets.forEach(s => {
      if (s.done && s.pr) {
        const prKey = `${b.ex}|${s.pr}`;
        if (!prSeen.has(prKey)) {
          prSeen.add(prKey);
          prs.push({ ex: b.ex, pr: s.pr });
        }
      }
    });
  });

  const missingTotal = Array.from(missingByReason.values()).reduce((a, g) => a + g.items.length, 0);
  const toneOrder = { red: 0, amber: 1, blue: 2 };
  const sortedMissGroups = Array.from(missingByReason.values()).sort((a, b) => (toneOrder[a.tone] ?? 9) - (toneOrder[b.tone] ?? 9));

  const missingHtml = missingTotal ? `
    <div class="dh-sub-block">
      <div class="dh-sec-lbl miss">Faltaron</div>
      <div class="dh-miss-list">
        ${sortedMissGroups.map(g => `
          <div class="dh-miss-grp">
            <div class="dh-miss-grp-lbl">${esc(g.label)}</div>
            ${g.items.map(item => `<div class="dh-miss-row"><span class="dh-bullet">•</span><span class="dh-miss-txt">${esc(item)}</span></div>`).join('')}
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  const prsHtml = prs.length ? `
    <div class="dh-sub-block">
      <div class="dh-sec-lbl pr">PRs</div>
      <div class="dh-pr-list">
        ${prs.map(p => `
          <div class="dh-pr-row"><span class="dh-bullet">•</span><span><strong>${esc(p.ex)}</strong> — ${esc(p.pr)}</span></div>
        `).join('')}
      </div>
    </div>
  ` : '';

  const noteTxt = String(dm.note || '').trim();
  const noteHtml = noteTxt
    ? (isLocked
        ? `<div class="dh-note-line"><span>${esc(noteTxt)}</span></div>`
        : `<button class="dh-note-btn" onclick="openDayNoteModal('${iso}')" title="Tocá para editar nota"><span>${esc(noteTxt)}</span></button>`)
    : '';

  return `
    <div class="card day-top-card ${isPast && isLocked ? 'locked' : 'done'}">
      ${topRowHtml}
      ${actsHtml}
      ${progHtml}
      ${missingHtml}
      ${prsHtml}
      ${noteHtml}
    </div>
  `;
}

function renderSessionBar() {
  const slot = document.getElementById('sessionBarSlot');
  if (!slot || !state) return;
  const iso = currentDate;
  const dm = state.dayMeta?.[iso] || {};
  const isPast = iso < todayISO();
  const isLocked = isCurrentDateLocked();
  const blocks = state.workouts[iso] || [];
  let totSets = 0, doneSets = 0;
  blocks.forEach(b => b.sets.forEach(s => { totSets++; if (s.done) doneSets++; }));
  const pct = totSets ? Math.round((doneSets / totSets) * 100) : 0;

  const topSlot = document.getElementById('dayTopSummarySlot');
  if (topSlot) topSlot.innerHTML = renderDayTopSummaryHtml(iso);

  if (isDayClosedSummary(iso)) {
    slot.innerHTML = '';
    return;
  }

  if (isPast) {
    const pastNoteTxt = String(dm.note || '').trim();
    const pastNoteHtml = pastNoteTxt
      ? (isLocked
          ? `<div class="dh-note-line sb-note-row"><span>${esc(pastNoteTxt)}</span></div>`
          : `<button class="dh-note-btn sb-note-row" onclick="openDayNoteModal('${iso}')" title="Tocá para editar nota"><span>${esc(pastNoteTxt)}</span></button>`)
      : '';
    slot.innerHTML = `
      <div class="session-bar ${isLocked ? 'locked' : 'done'}" style="flex-direction:column;align-items:stretch">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
          <div class="sb-left">
            <span class="sb-meta">${isLocked ? 'Día pasado bloqueado' : 'Día pasado abierto para editar'}</span>
          </div>
          <div class="sb-actions">
            <button class="sb-btn ${isLocked ? '' : 'unlock'} lock-icon-btn" onclick="togglePastDateUnlock()" title="${isLocked ? 'Bloqueado · Tocá para editar' : 'Abierto · Tocá para bloquear'}" aria-label="${isLocked ? 'Desbloquear día' : 'Bloquear día'}">${svgIcon(isLocked ? 'lock' : 'unlock', 15)}</button>
          </div>
        </div>
        ${pastNoteHtml}
      </div>
    `;
    return;
  }

  const dayRtId = dm.routineId || '';
  const dayRt = dayRtId ? state.routines.find(r => r.id === dayRtId) : null;
  const rtRowHtml = blocks.length ? `
    <div class="sb-rt-row">
      <button class="chip-btn ${dayRt ? 'blue' : ''} dh-rt-btn" onclick="openAssignRoutineModal('${iso}')" title="Vincular o cambiar rutina de este día">
        <span>${dayRt ? esc(dayRt.name) : 'Vincular rutina'}</span>
      </button>
    </div>
  ` : '';
  const extraActHtml = blocks.length ? buildActivityExtraLinesHtml(iso) : '';
  const progHtml = totSets ? `
    <div class="sb-prog-wrap">
      <div class="sb-prog-track"><div class="sb-prog-fill" style="width:${pct}%"></div></div>
      <span class="sb-prog-txt" style="color:${doneSets===totSets?'var(--ink-green)':'var(--muted)'}">${doneSets}/${totSets} series · ${pct}%</span>
    </div>
  ` : '';
  const noteTxt = String(dm.note || '').trim();
  const noteRowHtml = noteTxt ? `
    <button class="dh-note-btn sb-note-row" onclick="openDayNoteModal('${iso}')" title="Tocá para editar nota">
      <span>${esc(noteTxt)}</span>
    </button>
  ` : '';

  if (!dm.sessionStartTs) {
    const isFuture = iso > todayISO();
    if (isFuture && !rtRowHtml && !extraActHtml && !progHtml && !noteRowHtml) {
      slot.innerHTML = '';
      return;
    }
    slot.innerHTML = `
      <div class="session-bar" style="flex-direction:column;align-items:stretch">
        ${rtRowHtml}
        ${!isFuture ? `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
            <div class="sb-left">
              <span class="sb-meta">Sesión sin iniciar</span>
            </div>
            <div class="sb-actions">
              <button class="sb-btn start" onclick="startSessionExplicit('${iso}')">${svgIcon('play', 12, 'current')}<span>Iniciar sesión</span></button>
            </div>
          </div>
        ` : ''}
        ${extraActHtml}
        ${progHtml}
        ${noteRowHtml}
      </div>
    `;
  } else {
    const sec = Math.max(0, Math.floor((Date.now() - dm.sessionStartTs) / 1000));
    const elTxt = formatElapsedClock(sec);
    const limitMin = Number(state.settings.sessionLimitMin) || 0;
    let cls = 'running';
    if (limitMin > 0) {
      const remSec = limitMin * 60 - sec;
      if (remSec <= 0) cls = 'over';
      else if (remSec <= 600) cls = 'warn';
    }
    slot.innerHTML = `
      <div class="session-bar ${cls}" id="activeSessionBar" style="flex-direction:column;align-items:stretch">
        ${rtRowHtml}
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
          <button class="sb-left sb-left-stack" style="text-align:left" onclick="openEditSessionTimesModal('${iso}')" title="Tocá para editar hora de inicio">
            <span class="sb-clock" id="liveSessionClock" style="color:var(--ink-green)">${elTxt}</span>
            <span class="sb-meta">Inicio ${formatClockHHMM(dm.sessionStartTs)}${limitMin ? ` · Tope ${limitMin} min` : ''}</span>
          </button>
          <div class="sb-actions">
            ${doneSets === 0 ? `<button class="sb-btn cancel-x" onclick="cancelAccidentalSession('${iso}')" title="Cancelar inicio accidental">✕</button>` : ''}
            <button class="sb-btn finish" onclick="openFinishSessionModal('${iso}')">${svgIcon('stop', 12, 'current')}<span>Finalizar sesión</span></button>
          </div>
        </div>
        ${extraActHtml}
        ${progHtml}
        ${noteRowHtml}
      </div>
    `;
  }
}

function tickSessionClock() {
  if (!state) return;
  const iso = currentDate;
  const dm = state.dayMeta?.[iso];
  if (dm && dm.sessionStartTs && !dm.sessionEndTs && iso >= todayISO()) {
    const sec = Math.max(0, Math.floor((Date.now() - dm.sessionStartTs) / 1000));
    const elTxt = formatElapsedClock(sec);
    const clk = document.getElementById('liveSessionClock');
    if (clk) clk.textContent = elTxt;
    const bar = document.getElementById('activeSessionBar');
    const limitMin = Number(state.settings.sessionLimitMin) || 0;
    if (bar && limitMin > 0) {
      const remSec = limitMin * 60 - sec;
      bar.classList.remove('running','warn','over');
      if (remSec <= 0) {
        bar.classList.add('over');
      } else if (remSec <= 600) {
        bar.classList.add('warn');
        if (sessionWarnedDate !== `${iso}_${limitMin}`) {
          sessionWarnedDate = `${iso}_${limitMin}`;
          playBeep('ready');
          vibrate([160, 80, 160]);
          showToast(`Faltan ${Math.ceil(remSec / 60)} min para tu tope de ${limitMin} min`);
        }
      } else {
        bar.classList.add('running');
      }
    }
  }
  // Also tick any active independent sport turns on screen
  const blocks = state.workouts[iso] || [];
  blocks.forEach((b, idx) => {
    if (b.startTs && !b.endTs) {
      const spEl = document.getElementById('sportClock_' + idx);
      if (spEl) {
        spEl.textContent = formatElapsedClock((Date.now() - b.startTs) / 1000);
      }
    }
  });
}
