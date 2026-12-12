/* FitNotes+ v2.14 — core.js (State, Persistence, Migration, Helpers, Modals, Boot) */
/* ============================================================================
   FITNOTES+ v2 — Persistent, Offline-First Mobile PWA
   Storage guarantees:
   - Schema v2 stored in IndexedDB ('FitNotesPlusDB') + mirrored metadata in localStorage.
   - Embedded seed is ONLY imported on first run when no prior state exists.
   - Future HTML versions deployed to the same URL preserve all user data via non-destructive migration.
============================================================================ */

const SCHEMA_VERSION = 2;
const LS_META_KEY = 'fitnotes_plus_meta_v2';
const IDB_NAME = 'FitNotesPlusDB';
const IDB_STORE = 'state';
const IDB_KEY = 'main';

// Categorías por defecto (versión limpia: 11 grupos musculares + Movilidad + Estiramiento; todas editables)
const CAT_PALETTE = [
  '#ef4444','#f97316','#fb7185','#f59e0b','#eab308','#84cc16',
  '#10b981','#34d399','#14b8a6','#06b6d4','#38bdf8','#3b82f6',
  '#6366f1','#a855f7','#ec4899','#47768c'
];
const LEGACY_CAT_DEFAULTS = {
  'Piernas':  { color: '#3b82f6', countVolume: true,  defaultPhase: 'main' },
  'Cardio':   { color: '#eab308', countVolume: false, defaultPhase: 'cardio' },
  'Natación': { color: '#38bdf8', countVolume: false, defaultPhase: 'sport' },
  'Escalada': { color: '#47768c', countVolume: false, defaultPhase: 'sport' },
  'Desafíos': { color: '#d97706', countVolume: false, defaultPhase: 'main' }
};
function defaultCategories() {
  return [
    { name: 'Pecho',          color: '#ef4444', countVolume: true,  defaultPhase: 'main' },
    { name: 'Espalda',        color: '#10b981', countVolume: true,  defaultPhase: 'main' },
    { name: 'Hombros',        color: '#f97316', countVolume: true,  defaultPhase: 'main' },
    { name: 'Bíceps',         color: '#34d399', countVolume: true,  defaultPhase: 'main' },
    { name: 'Tríceps',        color: '#fb7185', countVolume: true,  defaultPhase: 'main' },
    { name: 'Antebrazos',     color: '#84cc16', countVolume: true,  defaultPhase: 'main' },
    { name: 'Abdominales',    color: '#06b6d4', countVolume: true,  defaultPhase: 'main' },
    { name: 'Cuádriceps',     color: '#3b82f6', countVolume: true,  defaultPhase: 'main' },
    { name: 'Isquiotibiales', color: '#6366f1', countVolume: true,  defaultPhase: 'main' },
    { name: 'Glúteos',        color: '#ec4899', countVolume: true,  defaultPhase: 'main' },
    { name: 'Gemelos',        color: '#14b8a6', countVolume: true,  defaultPhase: 'main' },
    { name: 'Movilidad',      color: '#f59e0b', countVolume: false, defaultPhase: 'warmup' },
    { name: 'Estiramiento',   color: '#a855f7', countVolume: false, defaultPhase: 'cooldown' }
  ];
}
function getCategories() {
  return (state && Array.isArray(state.categories) && state.categories.length) ? state.categories : defaultCategories();
}
function getCatObj(name) {
  if (!name) return null;
  return getCategories().find(c => c.name === name) || null;
}
function getCatColor(name) {
  const c = getCatObj(name);
  if (c && c.color) return c.color;
  return LEGACY_CAT_DEFAULTS[name]?.color || '#64748b';
}
function getCategoryNames() {
  return getCategories().map(c => c.name);
}
function getVolumeMuscles() {
  return getCategories().filter(c => c.countVolume).map(c => c.name);
}
function isVolumeCategory(name) {
  const c = getCatObj(name);
  return c ? !!c.countVolume : false;
}
const SET_TYPES = ['W','E','D','M','F'];
const SET_TYPE_INFO = {
  W: { label: 'Aproximación', short: 'W', desc: 'Series livianas para entrar en calor. Se excluyen del volumen semanal y récords.' },
  E: { label: 'Efectiva', short: 'E', desc: 'Series principales de trabajo (en pantalla se numeran 1, 2, 3...).' },
  D: { label: 'Drop Set', short: 'D', desc: 'Al terminar, bajás peso de inmediato y seguís sin descansar.' },
  M: { label: 'Myo-rep', short: 'M', desc: 'Serie exigente seguida de mini-series cortas con 10–15 s de pausa.' },
  F: { label: 'Al Fallo', short: 'F', desc: 'Serie llevada hasta no poder completar otra repetición con buena técnica.' }
};
const SKIP_REASONS = [
  { key: 'tiempo',     label: '⏱ Tiempo' },
  { key: 'fatiga',     label: '😮‍💨 Fatiga' },
  { key: 'molestia',   label: '🩹 Molestia' },
  { key: 'imprevisto', label: '🚪 Imprevisto' }
];
let unlockedPastDates = {};
let lastUndoSnapshot = null;
let activeStepperCtx = null;
const SS_LETTERS = ['A','B','C','D','E','F','G','H'];
const SS_COLORS = {
  A: '#06b6d4',
  B: '#a855f7',
  C: '#f59e0b',
  D: '#ec4899',
  E: '#3b82f6',
  F: '#84cc16',
  G: '#f97316',
  H: '#14b8a6'
};

let state = null;
let currentTab = 'workout';
let calPreviewDate = null;
let calLegendOpen = false;
let settingsSub = 'prefs';
let progressRange = 'ALL';
let progressChartMetric = 'auto';
let progressShowAllHist = false;
let histModalShowAll = false;
let _lastMoveBlockTs = 0;
const _nowInit = new Date();
let currentDate = `${_nowInit.getFullYear()}-${String(_nowInit.getMonth()+1).padStart(2,'0')}-${String(_nowInit.getDate()).padStart(2,'0')}`;
let calYear = _nowInit.getFullYear(), calMonth = _nowInit.getMonth();
let analyticsSub = 'volume';
let analyticsWeekOffset = 0;
let selectedChartEx = 'Press Plano';
let librarySub = 'routines';
let librarySearch = '';
let libraryCat = 'Todas';
const PHASE_LIST = ['warmup', 'main', 'extras', 'cardio', 'cooldown', 'sport'];
const PHASE_META = {
  warmup:   { label: 'Entrada en calor',  short: 'Calor',  icon: '🔥', color: '#f59e0b', csv: 'Warmup' },
  main:     { label: 'Entrenamiento',     short: 'Sesión', icon: '🏋️', color: '#10b981', csv: 'Workout' },
  extras:   { label: 'Extras',            short: 'Extras', icon: '➕', color: '#3b82f6', csv: 'Extras' },
  cardio:   { label: 'Cardio',            short: 'Cardio', icon: '🏃', color: '#eab308', csv: 'Cardio' },
  cooldown: { label: 'Elongación',        short: 'Elong.', icon: '🧘', color: '#a855f7', csv: 'Cooldown' },
  sport:    { label: 'Otras actividades', short: 'Otras',  icon: '🧗', color: '#38bdf8', csv: 'Sport' }
};
function isMainLikePhase(ph) { return ph === 'main' || ph === 'extras'; }
const METRIC_DEFS = [
  ['w',     'Peso (kg)'],
  ['r',     'Repeticiones'],
  ['t',     'Tiempo (mm:ss / hh:mm:ss)'],
  ['d',     'Distancia (m / km)'],
  ['inc',   'Pendiente (%)'],
  ['spd',   'Velocidad (km/h)'],
  ['grade', 'Grado'],
  ['style', 'Estilo (Natación)']
];
let sectionOverridesByDate = {};
let expandedVolMuscle = null;
let _addExPhase = 'auto';
let _addExCat = 'Todas';
let _ssAddTarget = null;
let _progExCat = 'Todas';
let _pendingDrivePull = null;
let pendingPropagate = null;
// Completed blocks auto-collapse by default unless block._expanded is toggled true
let pendingScrollBlockIdx = null;
const _debounceTimers = {};
function debounceFn(key, fn, wait = 280) {
  clearTimeout(_debounceTimers[key]);
  _debounceTimers[key] = setTimeout(fn, wait);
}

// Timer state (timestamp-based for background accuracy)
let timer = {
  mode: 'idle', // 'idle' | 'prep' | 'exercise' | 'switch_side' | 'exercise_r' | 'seq_gap' | 'rest'
  startTs: 0,
  targetSec: 90,
  paused: false,
  pausedAt: 0,
  exerciseName: '',
  blockIdx: null,
  setIdx: null,
  date: '',
  exTargetSec: 30,
  exRightSec: 0,
  isUniTimer: false,
  isWarmupRest: false,
  chainRestSec: 0,
  seqActive: false,
  seqQueue: [],
  seqPos: 0,
  prepLastBeep: -1,
  overtimeAlerted: false,
  readyAlerted: false,
  lastBeepTs: 0,
  intervalId: null
};

// Wake lock
let wakeLockSentinel = null;

// Google Drive state
let driveToken = null;
let driveTokenExp = 0;
let driveSyncBusy = false;
let gisLoaded = false;

/* -------------------- IndexedDB Persistence -------------------- */
function openIDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  const db = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key, val) {
  const db = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(val, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function defaultSettings() {
  return {
    bodyweightKg: 70,
    defaultRestSec: 90,
    overtimeGraceSec: 30,
    exPrepSec: 5,
    uniSwitchSec: 5,
    effortMode: 'RIR', // 'RIR' | 'RPE'
    sessionLimitMin: 0, // 0 = sin tope horario
    volumeTargets: {},
    wakeLockEnabled: true,
    oledDimOpacity: 0.22,
    soundEnabled: true,
    vibrateEnabled: true,
    chainRestAfterExTimer: true,
    groupWarmupStretch: true,
    driveClientId: '',
    driveEmail: '',
    driveAutoSync: true,
    driveCsvId: '',
    driveJsonId: '',
    lastDriveSync: null
  };
}

function unpackSeed() {
  const raw = JSON.parse(document.getElementById('embedded-seed').textContent);
  const exercises = {};
  const idxToName = [];
  raw.exercises.forEach((e, i) => {
    idxToName[i] = e.id;
    exercises[e.id] = {
      name: e.id,
      cat: e.c,
      type: e.t,
      metrics: typeToMetrics(e.t),
      bw: !!e.bw,
      uni: !!e.u,
      sec: e.s || [],
      rest: e.r != null ? e.r : 90,
      autoSeq: e.ph === 'cooldown',
      defaultPhase: e.ph || undefined,
      defaultDuration: e.defT || undefined
    };
  });

  // Workouts map: date -> array of exercise blocks { ex, sets: [...] }
  // Each set: { w, r, rL, rR, p, d, t, com, done, st, rir }
  const workouts = {};
  for (const [dt, rows] of raw.days) {
    const blocks = [];
    let lastBlock = null;
    for (const row of rows) {
      const exName = idxToName[row[0]];
      const setObj = {
        w: row[1],
        r: row[2],
        rL: null,
        rR: null,
        p: null,
        d: row[3],
        t: row[4],
        com: row[5] || '',
        done: row[6] === 1,
        st: 'E',
        rir: ''
      };
      if (lastBlock && lastBlock.ex === exName) {
        lastBlock.sets.push(setObj);
      } else {
        lastBlock = { ex: exName, sets: [setObj] };
        blocks.push(lastBlock);
      }
    }
    workouts[dt] = blocks;
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: Date.now(),
    settings: defaultSettings(),
    exercises,
    workouts,
    routines: raw.routines || [],
    categories: defaultCategories(),
    dayMeta: {},
    bodyMetrics: [],
    deleted: { workouts: {}, routines: {}, exercises: {}, categories: {}, bodyMetrics: {} }
  };
}

function ensureDeletedMap(st = state) {
  if (!st) return { workouts: {}, routines: {}, exercises: {}, categories: {}, bodyMetrics: {} };
  if (!st.deleted || typeof st.deleted !== 'object') st.deleted = {};
  ['workouts', 'routines', 'exercises', 'categories', 'bodyMetrics'].forEach(k => {
    if (!st.deleted[k] || typeof st.deleted[k] !== 'object') st.deleted[k] = {};
  });
  return st.deleted;
}
function recordDeletion(kind, key) {
  if (!key || !state) return;
  ensureDeletedMap(state)[kind][key] = Date.now();
}
function clearDeletion(kind, key) {
  if (!key || !state?.deleted?.[kind]) return;
  delete state.deleted[kind][key];
}
function resolveRestSec(val, fallback = 90) {
  if (val === 0 || val === '0') return 0;
  if (val != null && val !== '' && !isNaN(Number(val))) return Math.max(0, Number(val));
  return fallback;
}
function isExerciseHandsFree(cfg) {
  return !!(cfg && cfg.autoSeq && getExMetrics(cfg).t);
}

function migrateState(loaded) {
  if (!loaded.settings) loaded.settings = defaultSettings();
  const def = defaultSettings();
  for (const k of Object.keys(def)) {
    if (loaded.settings[k] === undefined) loaded.settings[k] = def[k];
  }
  if (!loaded.exercises) loaded.exercises = {};
  if (!loaded.workouts) loaded.workouts = {};
  if (!loaded.routines) loaded.routines = [];
  if (!loaded.dayMeta) loaded.dayMeta = {};
  if (!Array.isArray(loaded.bodyMetrics)) loaded.bodyMetrics = [];
  delete loaded.intervalPresets;
  ensureDeletedMap(loaded);
  delete loaded.settings.bgTimerKeepalive;
  delete loaded.settings.supersetRestAtEnd;
  delete loaded.settings.driveFolderName;
  delete loaded.settings.cooldownTransitionSec;
  if (!loaded.settings.volumeTargets || typeof loaded.settings.volumeTargets !== 'object') {
    loaded.settings.volumeTargets = {};
  }
  if (!Array.isArray(loaded.categories) || !loaded.categories.length) {
    loaded.categories = defaultCategories();
  }
  const catNamesSet = new Set(loaded.categories.map(c => c.name));
  const ensureCatPresent = (catName) => {
    if (!catName || catNamesSet.has(catName)) return;
    catNamesSet.add(catName);
    const leg = LEGACY_CAT_DEFAULTS[catName];
    loaded.categories.push({
      name: catName,
      color: leg ? leg.color : '#64748b',
      countVolume: leg ? leg.countVolume : true,
      defaultPhase: leg ? leg.defaultPhase : 'main'
    });
  };
  const usedExtraMetrics = {};
  Object.values(loaded.workouts || {}).forEach(blocks => {
    if (!Array.isArray(blocks)) return;
    blocks.forEach(b => {
      const u = usedExtraMetrics[b.ex] || (usedExtraMetrics[b.ex] = { inc: false, spd: false, grade: false, style: false });
      (b.sets || []).forEach(s => {
        if (s.inc != null && s.inc !== '') u.inc = true;
        if (s.spd != null && s.spd !== '') u.spd = true;
        if (s.grade) u.grade = true;
        if (s.style) u.style = true;
      });
    });
  });
  const runV213Mig = !loaded.settings._v213HandsFreeMigrated;
  Object.values(loaded.exercises).forEach(ex => {
    const u = usedExtraMetrics[ex.name] || {};
    if (!ex.metrics) ex.metrics = typeToMetrics(ex.type || 'wr');
    const hadIv = !!ex.metrics.iv || ex.type === 'iv';
    delete ex.metrics.iv;
    if (ex.metrics.grade === undefined) ex.metrics.grade = !!u.grade;
    if (ex.metrics.style === undefined) ex.metrics.style = !!u.style;
    if (u.inc) ex.metrics.inc = true;
    if (u.spd) ex.metrics.spd = true;
    if (hadIv) {
      ex.metrics.t = true;
      ex.type = metricsToLegacyType(ex.metrics);
      ex.autoSeq = true;
      if (!ex.defaultDuration && ex.ivWorkSec) ex.defaultDuration = ex.ivWorkSec;
      if (ex.ivRestSec != null) ex.rest = parseTimeToSec(ex.ivRestSec);
      delete ex.ivWorkSec;
      delete ex.ivRestSec;
      delete ex.ivRounds;
    }
    if (!loaded.settings._v212ElongRestMigrated) {
      const isElong = ex.defaultPhase === 'cooldown' || ex.cat === 'Estiramiento';
      if (isElong && (ex.rest === 30 || ex.rest == null)) ex.rest = 5;
    }
    if (runV213Mig) {
      const isElong = ex.defaultPhase === 'cooldown' || ex.cat === 'Estiramiento';
      if (isElong && ex.metrics.t && ex.autoSeq === undefined) ex.autoSeq = true;
    }
    if (ex.autoSeq === undefined) ex.autoSeq = false;
    ex.wUnit = 'kgs';
    if (ex.cat) ensureCatPresent(ex.cat);
    (ex.sec || []).forEach(sm => ensureCatPresent(sm));
  });
  loaded.settings._v212ElongRestMigrated = true;
  loaded.settings._v213HandsFreeMigrated = true;
  Object.keys(loaded.workouts).forEach(dt => {
    const blocks = loaded.workouts[dt];
    if (!Array.isArray(blocks)) return;
    blocks.forEach(b => {
      if (!Array.isArray(b.sets)) b.sets = [];
      b.sets = b.sets.map(s => ({
        w: s.w !== undefined ? s.w : null,
        r: s.r !== undefined ? s.r : null,
        rL: s.rL !== undefined ? s.rL : null,
        rR: s.rR !== undefined ? s.rR : null,
        p: s.p !== undefined ? s.p : null,
        d: s.d !== undefined ? s.d : null,
        t: (s.t !== undefined && s.t !== null) ? s.t : (s.ivW || null),
        tL: s.tL !== undefined ? s.tL : null,
        tR: s.tR !== undefined ? s.tR : null,
        inc: s.inc !== undefined ? s.inc : null,
        spd: s.spd !== undefined ? s.spd : null,
        grade: s.grade || '',
        routes: s.routes !== undefined ? s.routes : null,
        style: s.style || '',
        com: s.com || '',
        done: !!s.done,
        st: s.st || 'E',
        rir: s.rir != null ? String(s.rir) : '',
        effScale: s.effScale || (s.rir !== '' && s.rir != null ? (parseFloat(s.rir) >= 6 ? 'RPE' : 'RIR') : ''),
        pr: s.pr || ''
      }));
    });
  });
  loaded.schemaVersion = SCHEMA_VERSION;
  return loaded;
}

let saveDebounce = null;
let hasDrivePendingChanges = false;
async function flushPersist() {
  clearTimeout(saveDebounce);
  if (!state) return;
  try {
    await idbSet(IDB_KEY, state);
    localStorage.setItem(LS_META_KEY, JSON.stringify({
      schemaVersion: state.schemaVersion,
      updatedAt: state.updatedAt,
      daysCount: Object.keys(state.workouts).length
    }));
  } catch (e) { console.error('Flush save error', e); }
}
function persistState(triggerDrive = true) {
  state.updatedAt = Date.now();
  if (triggerDrive) {
    hasDrivePendingChanges = true;
    updateSyncBadge();
  }
  clearTimeout(saveDebounce);
  saveDebounce = setTimeout(async () => {
    try {
      await idbSet(IDB_KEY, state);
      localStorage.setItem(LS_META_KEY, JSON.stringify({
        schemaVersion: state.schemaVersion,
        updatedAt: state.updatedAt,
        daysCount: Object.keys(state.workouts).length
      }));
    } catch (e) {
      console.error('Save error', e);
    }
  }, 250);
}

/* -------------------- Date Helpers -------------------- */
function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function parseISO(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function toISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function addDaysISO(iso, delta) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + delta);
  return toISO(d);
}
function formatDateLong(iso) {
  const d = parseISO(iso);
  const dows = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
  const mons = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  return `${dows[d.getDay()]} ${d.getDate()} ${mons[d.getMonth()]} ${d.getFullYear()}`;
}
function getMondayOfWeek(iso) {
  const d = parseISO(iso);
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1 - day);
  d.setDate(d.getDate() + diff);
  return toISO(d);
}
function formatSec(s) {
  const neg = s < 0;
  s = Math.abs(Math.floor(s));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return (neg ? '-' : '') + `${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`;
}
function parseSmartTimeInput(raw) {
  if (raw == null) return 0;
  const str = String(raw).trim();
  if (!str) return 0;
  // Standard colon format: mm:ss or hh:mm:ss
  if (str.includes(':')) {
    const parts = str.split(':').map(Number);
    if (parts.some(isNaN)) return 0;
    if (parts.length === 3) return Math.max(0, Math.round(parts[0]*3600 + parts[1]*60 + parts[2]));
    if (parts.length === 2) return Math.max(0, Math.round(parts[0]*60 + parts[1]));
    return Math.max(0, Math.round(parts[0]));
  }
  // Decimal format with '.' or ',':
  //   0.02 or 0,02 => 2 seconds!
  //   1.30 or 1,30 => 1 min 30 sec!
  const norm = str.replace(',', '.');
  if (norm.includes('.')) {
    const [mStr, sStr] = norm.split('.');
    const mins = parseInt(mStr || '0', 10) || 0;
    let secs = 0;
    if (sStr) {
      secs = sStr.length === 1 ? parseInt(sStr, 10) * 10 : parseInt(sStr.slice(0, 2), 10);
      if (isNaN(secs)) secs = 0;
    }
    return Math.max(0, mins * 60 + secs);
  }
  // Plain integer without separator: "2" => 2 minutes (120s), "120" => 120 minutes (2h)
  const num = Number(norm);
  if (!isNaN(num) && num >= 0) {
    return Math.round(num * 60);
  }
  return 0;
}
function parseTimeToSec(str) {
  return parseSmartTimeInput(str);
}
function secToFitNotesTime(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}
function formatTimeForInput(tStr) {
  const sec = parseTimeToSec(tStr);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  return `${m}:${String(s).padStart(2,'0')}`;
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function jsArg(s) {
  return esc(JSON.stringify(String(s == null ? '' : s)));
}
function fmtDec(val, fixed = null) {
  if (val == null || val === '') return '';
  const n = Number(val);
  if (isNaN(n)) return '';
  const s = fixed != null ? n.toFixed(fixed) : String(n);
  return s.replace('.', ',');
}
function parseDec(raw) {
  if (raw == null) return null;
  const s = String(raw).trim().replace(',', '.');
  if (s === '') return null;
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}

/* -------------------- Previous Session Lookup (#1) -------------------- */
let prevCacheDate = null;
let prevCacheMap = {};
function invalidatePrevCache() { prevCacheDate = null; prevCacheMap = {}; }

function getPreviousCompleted(exName, beforeDate) {
  if (prevCacheDate !== beforeDate) {
    prevCacheDate = beforeDate;
    prevCacheMap = {};
  }
  if (prevCacheMap[exName] !== undefined) return prevCacheMap[exName];

  const dates = Object.keys(state.workouts).filter(d => d < beforeDate).sort().reverse();
  for (const dt of dates) {
    const blocks = state.workouts[dt];
    for (const b of blocks) {
      if (b.ex === exName) {
        const doneSets = b.sets.filter(s => s.done);
        if (doneSets.length > 0) {
          const res = { date: dt, sets: doneSets };
          prevCacheMap[exName] = res;
          return res;
        }
      }
    }
  }
  prevCacheMap[exName] = null;
  return null;
}

function getLatestCompletedForTemplate(exName, targetDate) {
  const allDates = Object.keys(state.workouts).sort().reverse();
  // First try latest completed strictly before or on targetDate
  for (const dt of allDates) {
    if (dt > targetDate) continue;
    for (const b of state.workouts[dt]) {
      if (b.ex === exName) {
        const doneSets = b.sets.filter(s => s.done);
        if (doneSets.length > 0) return { date: dt, sets: doneSets };
      }
    }
  }
  // Fallback: latest completed anywhere in history
  for (const dt of allDates) {
    for (const b of state.workouts[dt]) {
      if (b.ex === exName) {
        const doneSets = b.sets.filter(s => s.done);
        if (doneSets.length > 0) return { date: dt, sets: doneSets };
      }
    }
  }
  return null;
}

function typeToMetrics(t) {
  const base = { w:false, r:false, t:false, d:false, inc:false, spd:false, grade:false, style:false };
  switch (t) {
    case 'r':  return { ...base, r:true };
    case 't':
    case 'iv': return { ...base, t:true };
    case 'wt': return { ...base, w:true, t:true };
    case 'dt': return { ...base, d:true, t:true };
    case 'd':  return { ...base, d:true };
    case 'wd': return { ...base, w:true, d:true };
    case 'rt': return { ...base, r:true, t:true };
    case 'wrt':return { ...base, w:true, r:true, t:true };
    default:   return { ...base, w:true, r:true };
  }
}
function metricsToLegacyType(m) {
  if (m.w && m.r && m.t) return 'wrt';
  if (m.w && m.t) return 'wt';
  if (m.w && m.d) return 'wd';
  if (m.r && m.t) return 'rt';
  if (m.d && m.t) return 'dt';
  if (m.d) return 'd';
  if (m.t) return 't';
  if (m.r && !m.w) return 'r';
  return 'wr';
}
function getExMetrics(cfg) {
  if (!cfg) return typeToMetrics('wr');
  if (cfg.metrics) return cfg.metrics;
  return typeToMetrics(cfg.type || 'wr');
}
function getExWeightUnit() { return 'kgs'; }
function getExWeightShort() { return 'kg'; }
function getExDistUnit(cfg) { return (cfg && cfg.dUnit === 'km') ? 'km' : 'm'; }
function getBodyMetricsForDate(iso) {
  const list = state?.bodyMetrics;
  if (!Array.isArray(list) || !list.length) return null;
  const targetMs = parseISO(iso || todayISO()).getTime();
  let best = list[0];
  let bestDiff = Math.abs(parseISO(best.date).getTime() - targetMs);
  for (let i = 1; i < list.length; i++) {
    const dMs = parseISO(list[i].date).getTime();
    const diff = Math.abs(dMs - targetMs);
    if (diff < bestDiff || (diff === bestDiff && dMs <= targetMs)) {
      best = list[i];
      bestDiff = diff;
    }
  }
  return best || null;
}
function getBodyweightForDate(iso) {
  const bm = getBodyMetricsForDate(iso);
  if (bm && Number(bm.weight) > 0) return Number(bm.weight);
  return Number(state?.settings?.bodyweightKg) || 70;
}
function shouldShowRir(block, cfg) {
  if (!isMainLikePhase(getBlockPhase(block))) return false;
  return isVolumeCategory(cfg?.cat);
}
function formatClockHHMM(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}
function parseHHMMOnDate(iso, hhmm) {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return null;
  const [h, m] = hhmm.trim().split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  const d = parseISO(iso || todayISO());
  d.setHours(h, m, 0, 0);
  return d.getTime();
}
function isCurrentDateLocked() {
  return currentDate < todayISO() && !unlockedPastDates[currentDate];
}
function togglePastDateUnlock() {
  if (unlockedPastDates[currentDate]) {
    delete unlockedPastDates[currentDate];
    hideQuickStepper();
    showToast('Día pasado bloqueado 🔒');
  } else {
    unlockedPastDates[currentDate] = true;
    showToast('Edición habilitada para este día 🔓');
  }
  renderWeekStrip();
  renderWorkoutView();
}
function getSetEffortScale(s) {
  if (!s || s.rir === '' || s.rir == null) return '';
  if (s.effScale === 'RIR' || s.effScale === 'RPE') return s.effScale;
  const n = parseFloat(s.rir);
  if (!isNaN(n) && n >= 6) return 'RPE';
  return 'RIR';
}
function isReadyToProgress(block, cfg, prev) {
  if (!prev || !prev.sets || !prev.sets.length) return false;
  if (!shouldShowRir(block, cfg)) return false;
  const work = prev.sets.filter(s => (s.st || 'E') !== 'W');
  if (!work.length) return false;
  let lastRirStr = '', lastScale = '';
  work.forEach(s => {
    if (s.rir !== '' && s.rir != null) {
      lastRirStr = String(s.rir);
      lastScale = getSetEffortScale(s) || (state?.settings?.effortMode || 'RIR');
    }
  });
  if (!lastRirStr) return false;
  const numR = parseFloat(lastRirStr);
  if (isNaN(numR)) return false;

  const rr = (cfg?.repRange || '').trim();
  if (rr) {
    const nums = rr.match(/\d+/g);
    if (nums && nums.length) {
      const topTarget = parseInt(nums[nums.length - 1], 10);
      const lastReps = Number(work[work.length - 1].r) || 0;
      const comfy = lastScale === 'RIR' ? numR >= 2 : numR <= 8;
      if (lastReps >= topTarget && comfy) return true;
    }
  }
  return lastScale === 'RIR' ? numR >= 3 : numR <= 7;
}
function evaluateSetPR(exName, s, targetDate) {
  if (!s || !s.done || (s.st || 'E') === 'W') return '';
  const cfg = state.exercises[exName];
  if (!cfg) return '';
  const m = getExMetrics(cfg);
  const bwMode = getExBwMode(cfg);
  const curBw = getBodyweightForDate(targetDate);

  let priorSessions = 0;
  let bestE1rm = 0, bestLoad = 0, bestReps = 0, bestSec = 0, bestRepsAtLoad = 0;

  const calcLoad = (setObj, bw) => {
    const rawW = Number(setObj.w) || 0;
    if (bwMode === 'weighted') return bw + rawW;
    if (bwMode === 'assisted') return Math.max(0, bw - rawW);
    return rawW;
  };
  const curLoad = m.w ? calcLoad(s, curBw) : 0;
  const curReps = Number(s.r) || 0;
  const curSec = m.t ? parseTimeToSec(cfg.uni ? (s.tL || s.t) : s.t) : 0;

  Object.keys(state.workouts).forEach(dt => {
    if (dt >= targetDate) return;
    const bw = getBodyweightForDate(dt);
    let foundDay = false;
    (state.workouts[dt] || []).forEach(b => {
      if (b.ex !== exName) return;
      b.sets.forEach(ps => {
        if (!ps.done || (ps.st || 'E') === 'W') return;
        foundDay = true;
        if (m.w) {
          const pl = calcLoad(ps, bw);
          const pr = Number(ps.r) || 0;
          const e1 = pr > 0 ? pl * (1 + pr / 30) : pl;
          if (e1 > bestE1rm) bestE1rm = e1;
          if (pl > bestLoad) bestLoad = pl;
          if (pl >= curLoad - 0.01 && pr > bestRepsAtLoad) bestRepsAtLoad = pr;
        } else if (m.r) {
          const pr = Number(ps.r) || 0;
          if (pr > bestReps) bestReps = pr;
        } else if (m.t) {
          const psec = parseTimeToSec(cfg.uni ? (ps.tL || ps.t) : ps.t);
          if (psec > bestSec) bestSec = psec;
        }
      });
    });
    if (foundDay) priorSessions++;
  });

  if (priorSessions < 1) return '';
  if (m.w) {
    const curE1rm = curReps > 0 ? curLoad * (1 + curReps / 30) : curLoad;
    if (curLoad > bestLoad + 0.01 && bestLoad > 0) return 'Carga';
    if (curE1rm > bestE1rm * 1.005 && bestE1rm > 0) return '1RM';
    if (curReps > bestRepsAtLoad && bestRepsAtLoad > 0) return 'Reps';
  } else if (m.r) {
    if (curReps > bestReps && bestReps > 0) return 'Reps';
  } else if (m.t) {
    if (curSec > bestSec && bestSec > 0) return 'Tiempo';
  }
  return '';
}
function getExBwMode(cfg) {
  if (!cfg) return 'none';
  if (cfg.bwMode) return cfg.bwMode;
  return cfg.bw ? 'weighted' : 'none';
}
function getBlockPhase(block) {
  if (block && block.phase && PHASE_META[block.phase]) return block.phase;
  const cfg = state.exercises[block?.ex];
  if (cfg && cfg.defaultPhase && PHASE_META[cfg.defaultPhase]) return cfg.defaultPhase;
  const catObj = cfg ? getCatObj(cfg.cat) : null;
  if (catObj && catObj.defaultPhase && PHASE_META[catObj.defaultPhase]) return catObj.defaultPhase;
  if (cfg && (cfg.cat === 'Escalada' || cfg.cat === 'Natación')) return 'sport';
  if (cfg && cfg.cat === 'Movilidad') return 'warmup';
  if (cfg && cfg.cat === 'Estiramiento') return 'cooldown';
  return 'main';
}
function getBlockRestSec(block) {
  if (block && block.rest != null && block.rest !== '' && !isNaN(Number(block.rest))) return Math.max(0, Number(block.rest));
  const cfg = state.exercises[block?.ex];
  if (cfg && cfg.rest != null && cfg.rest !== '' && !isNaN(Number(cfg.rest))) return Math.max(0, Number(cfg.rest));
  return resolveRestSec(state.settings.defaultRestSec, 90);
}
function isClimbingEx(cfg, block) {
  const n = (block?.ex || cfg?.name || '').toLowerCase();
  return cfg?.cat === 'Escalada' || n.includes('escalad') || n.includes('boulder');
}
function isSwimmingEx(cfg, block) {
  const n = (block?.ex || cfg?.name || '').toLowerCase();
  return cfg?.cat === 'Natación' || n.includes('nataci') || n.includes('crol') || n.includes('pileta');
}

function formatSetBrief(s, exCfg) {
  if (!s) return '';
  const m = getExMetrics(exCfg);
  const wu = getExWeightShort(exCfg);
  const du = getExDistUnit(exCfg);
  const tDisp = s.t ? formatTimeForInput(s.t) : '0:00';
  const parts = [];
  if (m.w && m.r) {
    const repsTxt = (exCfg.uni && (s.rL != null || s.rR != null))
      ? `${s.rL ?? s.r ?? 0}/${s.rR ?? s.r ?? 0}`
      : `${s.r ?? 0}`;
    const pTxt = s.p ? `+${s.p}p` : '';
    parts.push(`${fmtDec(s.w ?? 0)}${wu} × ${repsTxt}${pTxt}`);
  } else {
    if (m.w) parts.push(`${fmtDec(s.w ?? 0)}${wu}`);
    if (m.r) {
      const repsTxt = (exCfg.uni && (s.rL != null || s.rR != null))
        ? `${s.rL ?? s.r ?? 0}/${s.rR ?? s.r ?? 0}`
        : `${s.r ?? 0}`;
      const pTxt = s.p ? `+${s.p}p` : '';
      parts.push(`${repsTxt}${pTxt} reps`);
    }
  }
  if (m.d) parts.push(`${fmtDec(s.d ?? 0)}${du}`);
  if (m.t) {
    if (exCfg?.uni && (s.tL || s.tR)) {
      parts.push(`I:${formatTimeForInput(s.tL||s.t||'0:00')} / D:${formatTimeForInput(s.tR||s.t||'0:00')}`);
    } else {
      parts.push(tDisp);
    }
  }
  if (m.inc && s.inc != null && s.inc !== '') parts.push(`${fmtDec(s.inc)}%`);
  if (m.spd && s.spd != null && s.spd !== '') parts.push(`${fmtDec(s.spd)}km/h`);
  if (s.grade) parts.push(s.grade);
  if (s.routes != null && s.routes !== '') parts.push(`${s.routes} blq`);
  if (s.style) parts.push(s.style);
  const rirTxt = s.rir !== '' && s.rir != null ? ` @${s.rir}` : '';
  return (parts.join(' · ') || '0') + rirTxt;
}

/* -------------------- Navigation, Modal Stack (←) & Custom OLED Dialogs -------------------- */
function switchTab(tab) {
  hideQuickStepper();
  if (!['workout','calendar','analytics','library','settings'].includes(tab)) tab = 'workout';
  currentTab = tab;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + tab).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.getElementById('workoutDateControls').style.display = tab === 'workout' ? 'block' : 'none';
  if (tab === 'calendar') calPreviewDate = currentDate;
  renderAll();
}

let _modalStack = [];
let _currentModalEntry = null;
let _modalNavBack = false;
let _oledConfirmCb = null;
let _oledPromptCb = null;
let _oledPromptCancelCb = null;

function _updateModalBackBtn() {
  const b = document.getElementById('modalBackBtn');
  if (b) b.style.display = _modalStack.length > 0 ? 'inline-flex' : 'none';
}

function openModal(title, html, opts = {}) {
  const bg = document.getElementById('modalBg');
  const isOpen = bg.classList.contains('open');
  const key = opts.key || title;
  if (!_modalNavBack && isOpen && _currentModalEntry && !opts.replace) {
    const sameModal = _currentModalEntry.key === key;
    if (!sameModal && opts.push !== false) {
      _modalStack.push(_currentModalEntry);
    }
  }
  _modalNavBack = false;
  _currentModalEntry = { title, html, key, reopen: opts.reopen || null };
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = html;
  bg.classList.add('open');
  _updateModalBackBtn();
}

function modalGoBack() {
  if (!_modalStack.length) { closeModal(); return; }
  const prev = _modalStack.pop();
  _updateModalBackBtn();
  if (prev && typeof prev.reopen === 'function') {
    _modalNavBack = true;
    prev.reopen();
  } else if (prev) {
    _currentModalEntry = prev;
    document.getElementById('modalTitle').textContent = prev.title;
    document.getElementById('modalBody').innerHTML = prev.html;
    document.getElementById('modalBg').classList.add('open');
    _updateModalBackBtn();
  }
}

function closeModal(e) {
  if (e && e.target !== document.getElementById('modalBg')) return;
  document.getElementById('modalBg').classList.remove('open');
  _modalStack = [];
  _currentModalEntry = null;
  _oledConfirmCb = null;
  _oledPromptCb = null;
  _oledPromptCancelCb = null;
  _updateModalBackBtn();
}

function openConfirmModal({ title = 'Confirmar', message = '', confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', danger = true, onConfirm }) {
  _oledConfirmCb = onConfirm;
  const hasBack = document.getElementById('modalBg').classList.contains('open');
  openModal(title, `
    <div style="font-size:13px;color:var(--muted);line-height:1.5;margin-bottom:14px">${esc(message)}</div>
    <div style="display:flex;gap:8px">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="${hasBack ? 'modalGoBack()' : 'closeModal()'}">${esc(cancelLabel)}</button>
      <button class="chip-btn ${danger ? 'red' : 'green'}" style="flex:1.4;justify-content:center;padding:10px" onclick="runOledConfirm()">${esc(confirmLabel)}</button>
    </div>
  `, { key: 'oledConfirm_' + Date.now(), push: hasBack });
}
function runOledConfirm() {
  const cb = _oledConfirmCb;
  _oledConfirmCb = null;
  closeModal();
  if (cb) cb();
}

function openPromptModal({ title = 'Ingresar valor', label = '', placeholder = '', defaultValue = '', inputType = 'text', inputMode = 'text', confirmLabel = 'Guardar ✓', cancelLabel = 'Cancelar', reopenAfter = null, onConfirm }) {
  _oledPromptCb = onConfirm;
  _oledPromptCancelCb = reopenAfter;
  const hasBack = document.getElementById('modalBg').classList.contains('open');
  openModal(title, `
    ${label ? `<div class="field-lbl" style="margin-bottom:6px">${esc(label)}</div>` : ''}
    <input id="oledPromptInput" type="${esc(inputType)}" inputmode="${esc(inputMode)}" style="width:100%;padding:10px;font-size:14px;margin-bottom:14px"
      value="${esc(defaultValue)}" placeholder="${esc(placeholder)}"
      onkeydown="if(event.key==='Enter'){event.preventDefault();runOledPrompt();}" />
    <div style="display:flex;gap:8px">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="cancelOledPrompt()">${esc(cancelLabel)}</button>
      <button class="chip-btn green" style="flex:1.5;justify-content:center;padding:10px" onclick="runOledPrompt()">${esc(confirmLabel)}</button>
    </div>
  `, { key: 'oledPrompt_' + Date.now(), push: hasBack });
  setTimeout(() => {
    const inp = document.getElementById('oledPromptInput');
    if (inp) { inp.focus(); inp.select(); }
  }, 40);
}
function cancelOledPrompt() {
  const reopen = _oledPromptCancelCb;
  _oledPromptCb = null;
  _oledPromptCancelCb = null;
  if (_modalStack.length) modalGoBack();
  else if (reopen) reopen();
  else closeModal();
}
function runOledPrompt() {
  const val = document.getElementById('oledPromptInput')?.value ?? '';
  const cb = _oledPromptCb;
  const reopen = _oledPromptCancelCb;
  _oledPromptCb = null;
  _oledPromptCancelCb = null;
  if (reopen) {
    if (_modalStack.length) _modalStack.pop();
    _modalNavBack = true;
  } else {
    closeModal();
  }
  if (cb) cb(val);
}

let toastTimer = null;
async function confirmApplyDrivePull(doMerge = true) {
  const p = _pendingDrivePull;
  _pendingDrivePull = null;
  if (!p || !p.remote) { closeModal(); return; }
  state = doMerge ? mergeStates(state, p.remote) : migrateState(p.remote);
  state.settings.driveJsonId = p.fileId;
  hasDrivePendingChanges = false;
  await idbSet(IDB_KEY, state);
  invalidatePrevCache();
  closeModal();
  applyWakeLock();
  renderAll();
  updateSyncBadge('ok', 'Drive OK');
  setDriveLog(`✓ Datos traídos desde Drive · ${new Date().toLocaleTimeString()}`);
  showToast('Datos actualizados desde Google Drive ✓');
}

let _toastActionCb = null;
function runToastAction() {
  const cb = _toastActionCb;
  _toastActionCb = null;
  const el = document.getElementById('toast');
  if (el) el.classList.remove('show', 'has-action');
  if (cb) cb();
}
function showToast(msg, action = null, durationMs = null) {
  const el = document.getElementById('toast');
  clearTimeout(toastTimer);
  _toastActionCb = null;
  el.classList.remove('has-action');
  if (action && action.label && action.onClick) {
    _toastActionCb = action.onClick;
    el.innerHTML = `<span>${esc(msg)}</span><button class="toast-action-btn" onclick="runToastAction()">${esc(action.label)}</button>`;
    el.classList.add('has-action', 'show');
    toastTimer = setTimeout(() => { el.classList.remove('show', 'has-action'); _toastActionCb = null; pendingPropagate = null; }, durationMs || 4800);
  } else {
    el.textContent = msg;
    el.classList.add('show');
    toastTimer = setTimeout(() => el.classList.remove('show'), durationMs || 2600);
  }
}

function renderAll() {
  renderWeekStrip();
  if (currentTab === 'workout') renderWorkoutView();
  else if (currentTab === 'calendar') renderCalendarView();
  else if (currentTab === 'analytics') renderAnalyticsView();
  else if (currentTab === 'library') renderLibraryView();
  else if (currentTab === 'settings') renderSettingsView();
}

/* -------------------- Boot Sequence -------------------- */
async function boot() {
  try {
    const saved = await idbGet(IDB_KEY);
    if (saved && saved.exercises && saved.schemaVersion) {
      state = migrateState(saved);
    } else {
      state = unpackSeed();
      await idbSet(IDB_KEY, state);
      localStorage.setItem(LS_META_KEY, JSON.stringify({
        schemaVersion: state.schemaVersion,
        updatedAt: state.updatedAt,
        daysCount: Object.keys(state.workouts).length
      }));
    }
  } catch (e) {
    console.error('Boot IDB fallback:', e);
    state = unpackSeed();
  }

  // Always open on TODAY's date, regardless of whether exercises are scheduled
  currentDate = todayISO();
  const cd = parseISO(currentDate);
  calYear = cd.getFullYear(); calMonth = cd.getMonth();

  updateSyncBadge();
  applyWakeLock();
  renderAll();

  // Register Service Worker if hosted over HTTPS / localhost
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Preload Google Sign-In script if Drive is configured (zero polling, only script fetch on open)
  if (state.settings.driveClientId && navigator.onLine) {
    loadGIS().catch(() => {});
  }
  // Auto-sync on open only if an active session token exists (avoids popup hang on mobile PWA)
  if (state.settings.driveAutoSync && state.settings.driveClientId && driveToken) {
    syncPullFromDrive(false);
  }

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', positionQuickStepper);
    window.visualViewport.addEventListener('scroll', positionQuickStepper);
  }
  // Lifecycle listeners: re-acquire wake lock, recalculate timer accurately, auto-export on hide/close only when changed
  if (!sessionClockInterval) sessionClockInterval = setInterval(tickSessionClock, 1000);
  tickSessionClock();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      applyWakeLock();
      tickTimer();
      tickSessionClock();
      if (document.getElementById('oledSleep')?.classList.contains('active') || timer.seqActive) {
        acquireOledWakeLock();
        updateOledSleepDisplay();
      }
    } else {
      flushPersist();
      if (state.settings.driveAutoSync && state.settings.driveClientId && driveToken && hasDrivePendingChanges) {
        syncPushToDrive(false);
      }
    }
  });
  window.addEventListener('pagehide', () => {
    flushPersist();
    if (state.settings.driveAutoSync && state.settings.driveClientId && driveToken && hasDrivePendingChanges) {
      syncPushToDrive(false);
    }
  });
}

