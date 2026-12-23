/* FitNotes+ v2.30.0 — core.js (State, SVG Duotone Icons, Persistence, Migration, Helpers, Modals, Boot) */
/* ============================================================================
   FITNOTES+ v2 — Persistent, Offline-First Mobile PWA
   Storage guarantees:
   - Schema v2 stored in IndexedDB ('FitNotesPlusDB') + mirrored metadata in localStorage.
   - Embedded seed is ONLY imported on first run when no prior state exists.
   - Future HTML versions deployed to the same URL preserve all user data via non-destructive migration.
============================================================================ */

const SCHEMA_VERSION = 2;
const LS_META_KEY = 'fitnotes_plus_meta_v2';
const LS_APPEARANCE_KEY = 'fitnotes_plus_appearance_v1';
const IDB_NAME = 'FitNotesPlusDB';
const IDB_DB_VERSION = 2;
const IDB_STORE = 'state';
const IDB_DAYS_STORE = 'workout_days';
const IDB_KEY = 'main';
const IDB_META_KEY = 'meta';
const IDB_BACKUP_KEY = 'backup_prev';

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
function getCatObj(name, st = state) {
  if (!name) return null;
  const list = (st && Array.isArray(st.categories) && st.categories.length) ? st.categories : getCategories();
  return list.find(c => c.name === name) || null;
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
function isVolumeCategory(name, st = state) {
  const c = getCatObj(name, st);
  return c ? !!c.countVolume : false;
}
const SET_TYPES = ['W','E','D','M','F'];
const SET_TYPE_INFO = {
  W: { label: 'Aproximación', short: 'W', desc: 'Series livianas para entrar en calor. Se excluyen de Músculos y récords.' },
  E: { label: 'Efectiva', short: 'E', desc: 'Series principales de trabajo (en pantalla se numeran 1, 2, 3...).' },
  D: { label: 'Drop set', short: 'D', desc: 'Al terminar, bajás peso de inmediato y seguís sin descansar.' },
  M: { label: 'Myo-rep', short: 'M', desc: 'Serie exigente seguida de mini-series cortas con 10–15 s de pausa.' },
  F: { label: 'Al fallo', short: 'F', desc: 'Serie llevada hasta no poder completar otra repetición con buena técnica.' }
};
/* -------------------- Duotone Semantic SVG Icon Registry (v2.15) -------------------- */
const _WARN_ICON_P = '<path d="M10.3 3.9 2.2 17.8A2 2 0 0 0 3.9 20.8h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" fill="currentColor" fill-opacity="0.2"/><line x1="12" y1="9.5" x2="12" y2="13.8"/><circle cx="12" cy="17.1" r="1.05" fill="currentColor" stroke="none"/>';
const ICON_DEFS = {
  dumbbell:        { c: 'var(--green)', p: '<rect x="2.5" y="9" width="3" height="6" rx="1" fill="currentColor" fill-opacity="0.2"/><rect x="5.5" y="7" width="3" height="10" rx="1" fill="currentColor" fill-opacity="0.2"/><line x1="8.5" y1="12" x2="15.5" y2="12"/><rect x="15.5" y="7" width="3" height="10" rx="1" fill="currentColor" fill-opacity="0.2"/><rect x="18.5" y="9" width="3" height="6" rx="1" fill="currentColor" fill-opacity="0.2"/>' },
  routines:        { c: 'var(--blue)', p: '<rect x="5" y="4" width="14" height="17" rx="2" fill="currentColor" fill-opacity="0.2"/><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1"/><line x1="8.5" y1="10" x2="15.5" y2="10"/><line x1="8.5" y1="14" x2="15.5" y2="14"/><line x1="8.5" y1="17.5" x2="12.5" y2="17.5"/>' },
  settings:        { c: 'var(--muted)', p: '<circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>' },
  warmup:          { c: 'var(--amber)', p: '<path d="M12 2.8c.5 3.2-2.6 4.8-2.6 7.4 0 1.5 1.1 2.6 2.6 2.6 1.8 0 2.9-1.7 2.4-3.7 2.3 1.5 3.6 3.9 3.6 6.3A6 6 0 0 1 6 15.4c0-3.8 2.8-6.4 4.4-8.8.6-1 1.2-2.2 1.6-3.8Z" fill="currentColor" fill-opacity="0.2"/>' },
  extras:          { c: 'var(--blue)', p: '<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.2"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>' },
  cardio:          { c: 'var(--amber)', p: '<path d="M3 12h4l2.5-6.5 4.5 13 2.5-6.5H21"/>' },
  cooldown:        { c: 'var(--purple)', p: '<circle cx="12" cy="5.5" r="2" fill="currentColor" fill-opacity="0.2"/><path d="M12 9.5v4.5"/><path d="M7.5 12c1.8-1.5 7.2-1.5 9 0"/><path d="M6.5 18.5c1.5-2.5 3.5-3.5 5.5-3.5s4 1 5.5 3.5"/><path d="M5.5 19h13"/>' },
  sport:           { c: 'var(--blue)', p: '<path d="M3 19L9.5 6.5L14 14l2.5-4L21 19H3Z" fill="currentColor" fill-opacity="0.2"/><path d="M7.4 10.6 9.5 12l2.1-1.4"/>' },
  auto_spark:      { c: 'var(--blue)', p: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" fill="currentColor" fill-opacity="0.2"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/>' },
  skip_time:       { c: 'var(--amber)', p: '<path d="M8.5 4.2A8.5 8.5 0 0 1 19.8 15.5"/><path d="M15.5 19.8A8.5 8.5 0 0 1 4.2 8.5"/><path d="M12 7.5V12h3.5"/><line x1="3" y1="3" x2="21" y2="21"/>' },
  skip_fatigue:    { c: 'var(--amber)', p: '<rect x="2" y="7" width="16.5" height="10" rx="2.2" fill="currentColor" fill-opacity="0.2"/><line x1="21.5" y1="10.2" x2="21.5" y2="13.8"/><line x1="6" y1="10.2" x2="6" y2="13.8"/>' },
  skip_pain:       { c: 'var(--red)', p: '<path d="M7.5 17.5 L5.5 12.2 L7.8 11.4 L5.2 6"/><path d="M13 18.5 L11 13.2 L13.3 12.4 L10.7 7"/><path d="M18.5 17.5 L16.5 12.2 L18.8 11.4 L16.2 6"/>' },
  skip_unexpected: { c: 'var(--amber)', p: _WARN_ICON_P },
  skip_nope:       { c: 'var(--muted)', p: '<path d="M17 2.5h2.5A1.5 1.5 0 0 1 21 4v8a1.5 1.5 0 0 1-1.5 1.5H17"/><path d="M17 13.5l-3.2 6.6a1.8 1.8 0 0 1-3.3-.8V14.5H5.4a2 2 0 0 1-1.95-2.45l1.3-6A2 2 0 0 1 6.7 4.5H17v9Z" fill="currentColor" fill-opacity="0.2"/>' },
  link:            { c: 'var(--blue)', p: '<path d="M10 13a4.5 4.5 0 0 0 6.4.4l2.4-2.4a4.5 4.5 0 0 0-6.4-6.4L11 6"/><path d="M14 11a4.5 4.5 0 0 0-6.4-.4L5.2 13a4.5 4.5 0 0 0 6.4 6.4L13 18"/>' },
  unlink:          { c: 'var(--muted)', p: '<path d="M14.5 9.5l3.5-3.5a3.5 3.5 0 0 0-5-5L10.5 3.5"/><path d="M9.5 14.5L6 18a3.5 3.5 0 0 0 5 5l2.5-2.5"/><line x1="7" y1="7" x2="4.5" y2="4.5"/><line x1="17" y1="17" x2="19.5" y2="19.5"/><line x1="16" y1="6" x2="18.5" y2="4"/><line x1="8" y1="18" x2="5.5" y2="20"/>' },
  stopwatch:       { c: 'var(--amber)', p: '<circle cx="12" cy="13.5" r="7.5" fill="currentColor" fill-opacity="0.2"/><line x1="12" y1="13.5" x2="15" y2="10.5"/><line x1="9.5" y1="3" x2="14.5" y2="3"/><line x1="12" y1="3" x2="12" y2="6"/>' },
  hourglass:       { c: 'var(--amber)', p: '<line x1="6" y1="3" x2="18" y2="3"/><line x1="6" y1="21" x2="18" y2="21"/><path d="M7.5 3v3.5a4.5 4.5 0 0 0 4.5 4.5 4.5 4.5 0 0 0 4.5-4.5V3" fill="currentColor" fill-opacity="0.2"/><path d="M7.5 21v-3.5a4.5 4.5 0 0 1 4.5-4.5 4.5 4.5 0 0 1 4.5 4.5V21" fill="currentColor" fill-opacity="0.2"/>' },
  note:            { c: 'var(--muted)', p: '<path d="M14.5 3.5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-5.5-5.5Z" fill="currentColor" fill-opacity="0.2"/><polyline points="14 3.5 14 9 19.5 9"/><line x1="8" y1="13" x2="15" y2="13"/><line x1="8" y1="16.5" x2="13" y2="16.5"/>' },
  pin:             { c: 'var(--amber)', p: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6a1 1 0 0 1 1-1h.5V3h-9v2H8a1 1 0 0 1 1 1v4.76Z" fill="currentColor" fill-opacity="0.2"/>' },
  comment:         { c: 'var(--blue)', p: '<path d="M20 11.5a7.5 7.5 0 0 1-10.7 6.8L4 20l1.7-4.8A7.5 7.5 0 1 1 20 11.5Z" fill="currentColor" fill-opacity="0.2"/><line x1="8.5" y1="10.5" x2="15.5" y2="10.5"/><line x1="8.5" y1="13.8" x2="13" y2="13.8"/>' },
  trophy:          { c: 'var(--amber)', p: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" fill="currentColor" fill-opacity="0.2"/><path d="M7 6H4.5a1.5 1.5 0 0 0-1.5 1.5V8a3 3 0 0 0 3 3h1"/><path d="M17 6h2.5A1.5 1.5 0 0 1 21 7.5V8a3 3 0 0 1-3 3h-1"/><line x1="12" y1="14" x2="12" y2="18.5"/><path d="M8 20.5h8"/><path d="M9.5 18.5h5"/>' },
  lock:            { c: 'var(--muted)', p: '<rect x="5" y="11" width="14" height="9.5" rx="2" fill="currentColor" fill-opacity="0.2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>' },
  unlock:          { c: 'var(--blue)', p: '<rect x="5" y="11" width="14" height="9.5" rx="2" fill="currentColor" fill-opacity="0.2"/><path d="M8 11V7.5a4 4 0 0 1 7.7-1.5"/>' },
  star:            { c: 'var(--amber)', p: '<polygon points="12 3 14.9 8.8 21.3 9.7 16.6 14.2 17.7 20.6 12 17.6 6.3 20.6 7.4 14.2 2.7 9.7 9.1 8.8 12 3" fill="currentColor" fill-opacity="0.2"/>' },
  copy:            { c: 'var(--muted)', p: '<rect x="9" y="9" width="11" height="11" rx="2" fill="currentColor" fill-opacity="0.2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>' },
  pending_pull:    { c: 'var(--blue)', p: '<polyline points="15 10 20 15 15 20"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/>' },
  tag:             { c: 'var(--amber)', p: '<path d="M12.6 3H5a2 2 0 0 0-2 2v7.6a2 2 0 0 0 .6 1.4l7.4 7.4a2 2 0 0 0 2.8 0l6.6-6.6a2 2 0 0 0 0-2.8L14 3.6a2 2 0 0 0-1.4-.6Z" fill="currentColor" fill-opacity="0.2"/><circle cx="7.8" cy="7.8" r="1.1" fill="currentColor" stroke="none"/>' },
  edit:            { c: 'var(--muted)', p: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4.5 1.5L5 15 16.5 3.5Z" fill="currentColor" fill-opacity="0.2"/>' },
  trash:           { c: 'var(--red)', p: '<polyline points="4 6.5 20 6.5"/><path d="M18.5 6.5l-1 13a2 2 0 0 1-2 1.8h-7a2 2 0 0 1-2-1.8l-1-13" fill="currentColor" fill-opacity="0.2"/><path d="M9.5 6.5V4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2.5"/>' },
  trend:           { c: 'var(--green)', p: '<polyline points="3 17 9 11 13 15 21 7"/><polyline points="16 7 21 7 21 12"/>' },
  clock:           { c: 'var(--blue)', p: '<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.2"/><polyline points="12 7.5 12 12 15.5 14"/>' },
  scale:           { c: 'var(--blue)', p: '<rect x="3.5" y="4" width="17" height="16" rx="3" fill="currentColor" fill-opacity="0.2"/><path d="M7.5 11.5a5 5 0 0 1 9 0"/><line x1="12" y1="11.5" x2="14.2" y2="8.5"/>' },
  volume_bar:      { c: 'var(--green)', p: '<path d="M5 17.5V11"/><path d="M9.5 17.5V6.5"/><path d="M14.5 17.5V9.5"/><path d="M19 17.5V13"/><line x1="3" y1="19.5" x2="21" y2="19.5"/>' },
  search:          { c: 'var(--blue)', p: '<circle cx="10.8" cy="10.8" r="6.8" fill="currentColor" fill-opacity="0.2"/><line x1="16" y1="16" x2="20.5" y2="20.5"/>' },
  cloud:           { c: 'var(--blue)', p: '<path d="M6.8 18.5h10.7a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.7 8.8 4.2 4.2 0 0 0 6.8 18.5Z" fill="currentColor" fill-opacity="0.2"/>' },
  backup:          { c: 'var(--green)', p: '<path d="M5 4h11l3 3v12a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 19V5.5A1.5 1.5 0 0 1 5 4Z" fill="currentColor" fill-opacity="0.2"/><rect x="8" y="4" width="7" height="4.5" rx="0.5"/><rect x="7.5" y="13" width="9" height="7.5" rx="0.8"/>' },
  merge:           { c: 'var(--green)', p: '<circle cx="6.5" cy="6" r="2.2" fill="currentColor" fill-opacity="0.2"/><circle cx="17.5" cy="6" r="2.2" fill="currentColor" fill-opacity="0.2"/><circle cx="12" cy="18.5" r="2.2" fill="currentColor" fill-opacity="0.2"/><path d="M6.5 8.2v2.3a4 4 0 0 0 4 4h1.5v1.8"/><path d="M17.5 8.2v2.3a4 4 0 0 1-4 4H12"/>' },
  device:          { c: 'var(--muted)', p: '<rect x="6.5" y="2.8" width="11" height="18.4" rx="2.2" fill="currentColor" fill-opacity="0.2"/><line x1="10.5" y1="17.8" x2="13.5" y2="17.8"/>' },
  changelog:       { c: 'var(--muted)', p: '<rect x="4" y="3.5" width="16" height="17" rx="2" fill="currentColor" fill-opacity="0.2"/><line x1="8" y1="8.5" x2="16" y2="8.5"/><line x1="8" y1="12.5" x2="16" y2="12.5"/><line x1="8" y1="16.5" x2="13" y2="16.5"/>' },
  upload:          { c: 'var(--green)', p: '<path d="M12 16V4"/><polyline points="7 9 12 4 17 9"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>' },
  download:        { c: 'var(--blue)', p: '<path d="M12 4v12"/><polyline points="7 11 12 16 17 11"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>' },
  warn:            { c: 'var(--amber)', p: _WARN_ICON_P },
  archive:         { c: 'var(--muted)', p: '<rect x="3" y="4" width="18" height="4.5" rx="1.2" fill="currentColor" fill-opacity="0.2"/><path d="M5 8.5v9.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5"/><line x1="9.5" y1="13" x2="14.5" y2="13"/>' },
  refresh:         { c: 'var(--blue)', p: '<path d="M20 11a8 8 0 0 0-14.6-4.5L3.5 8.5"/><polyline points="3.5 4 3.5 8.5 8 8.5"/><path d="M4 13a8 8 0 0 0 14.6 4.5l1.9-2"/><polyline points="20.5 20 20.5 15.5 16 15.5"/>' },
  history:         { c: 'var(--muted)', p: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5"/><polyline points="3.5 4 3.5 8.5 8 8.5"/><polyline points="12 7.5 12 12 15 13.8"/>' },
  play:            { c: 'currentColor', p: '<polygon points="6.5 4.5 19.5 12 6.5 19.5 6.5 4.5" fill="currentColor" fill-opacity="0.22"/>' },
  pause:           { c: 'currentColor', p: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" fill-opacity="0.22"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" fill-opacity="0.22"/>' },
  stop:            { c: 'currentColor', p: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" fill-opacity="0.22"/>' },
  undo:            { c: 'currentColor', p: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>' },
  swap:            { c: 'currentColor', p: '<polyline points="17 4 21 8 17 12"/><line x1="3" y1="8" x2="21" y2="8"/><polyline points="7 20 3 16 7 12"/><line x1="21" y1="16" x2="3" y2="16"/>' },
  arrow_up:        { c: 'currentColor', p: '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="6 11 12 5 18 11"/>' }
};

function svgIcon(name, size = 15, color = null, extraCls = '') {
  const def = ICON_DEFS[name];
  if (!def) return '';
  const colStyle = color === 'current' ? '' : ` style="color:${color || def.c}"`;
  const cls = extraCls ? `svg-ic ${extraCls}` : 'svg-ic';
  return `<svg class="${cls}"${colStyle} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${def.p}</svg>`;
}

const SKIP_REASONS = [
  { key: 'tiempo',     label: 'Falta de tiempo',   icon: 'skip_time',       color: 'var(--skip-c-tiempo)',     iconCol: 'var(--amber)', bg: 'var(--amber-bg)', bd: 'rgba(245,158,11,.42)' },
  { key: 'fatiga',     label: 'Fatiga',            icon: 'skip_fatigue',    color: 'var(--skip-c-fatiga)',     iconCol: 'var(--amber)', bg: 'var(--amber-bg)', bd: 'rgba(245,158,11,.42)' },
  { key: 'molestia',   label: 'Molestia',          icon: 'skip_pain',       color: 'var(--skip-c-molestia)',   iconCol: 'var(--red)', bg: 'var(--red-bg)',  bd: 'rgba(239,68,68,.42)'  },
  { key: 'imprevisto', label: 'Imprevisto',        icon: 'skip_unexpected', color: 'var(--skip-c-imprevisto)', iconCol: 'var(--amber)', bg: 'var(--amber-bg)', bd: 'rgba(245,158,11,.42)' },
  { key: 'no_quiero',  label: 'No quiero hacerlo', icon: 'skip_nope',       color: 'var(--skip-c-no_quiero)',  iconCol: '#64748b', bg: 'rgba(148,163,184,.14)',bd: 'rgba(148,163,184,.38)'}
];

function getSkipReasonMeta(key) {
  return SKIP_REASONS.find(r => r.key === key) || null;
}
function renderSkipTagHtml(meta, opts = {}) {
  if (!meta) return '';
  const sz = opts.size || 13;
  const cls = opts.compact ? 'skip-tag compact' : 'skip-tag';
  const style = `--skip-bg:${meta.bg};--skip-bd:${meta.bd};--skip-col:${meta.color}`;
  const inner = `${svgIcon(meta.icon, sz, meta.iconCol)}<span>${esc(meta.label)}</span>`;
  if (opts.onclick) {
    return `<button class="${cls} lock-guard" style="${style}" onclick="${opts.onclick}" title="Cambiar motivo pendiente">${inner}</button>`;
  }
  return `<span class="${cls}" style="${style}">${inner}</span>`;
}
let unlockedPastDates = {};
let undoStack = [];
const MAX_UNDO_STACK = 5;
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
let settingsSub = 'training';
let progressRange = '3M';
let bodyRange = '3M';
let bodyChartMetric = 'weight';
let bodyShowAllList = false;
let diagShowAllSkipped = false;
const REST_PRESET_SECS = [0, 15, 30, 45, 60, 75, 90, 120, 150, 180];
let diagMonths = 3;
let progressChartMetric = 'auto';
let progressShowAllHist = false;
let histModalShowAll = false;
let libraryExSort = 'az';
let libraryExShowAll = false;
let libraryShowArchived = false;
let _importHistMonths = 3;
let _inlineCardPanel = null;
let _progShowAll = false;
let _addExShowAll = false;
const _nowInit = new Date();
let currentDate = `${_nowInit.getFullYear()}-${String(_nowInit.getMonth()+1).padStart(2,'0')}-${String(_nowInit.getDate()).padStart(2,'0')}`;
let calYear = _nowInit.getFullYear(), calMonth = _nowInit.getMonth();
let analyticsSub = 'volume';
let analyticsWeekOffset = 0;
let selectedChartEx = '';
let _progShowZero = false;
let librarySub = 'routines';
let librarySearch = '';
let libraryCat = 'Todas';
const PHASE_LIST = ['warmup', 'main', 'extras', 'cardio', 'cooldown', 'sport'];
const PHASE_META = {
  warmup:   { label: 'Entrada en calor',  short: 'Calor',  iconKey: 'warmup',   color: 'var(--amber)', csv: 'Warmup' },
  main:     { label: 'Entrenamiento',     short: 'Sesión', iconKey: 'dumbbell', color: 'var(--green)', csv: 'Workout' },
  extras:   { label: 'Extras',            short: 'Extras', iconKey: 'extras',   color: 'var(--blue)', csv: 'Extras' },
  cardio:   { label: 'Cardio',            short: 'Cardio', iconKey: 'cardio',   color: 'var(--amber)', csv: 'Cardio' },
  cooldown: { label: 'Elongación',        short: 'Elongación', iconKey: 'cooldown', color: 'var(--purple)', csv: 'Cooldown' },
  sport:    { label: 'Otras actividades', short: 'Otras',  iconKey: 'sport',    color: 'var(--blue)', csv: 'Sport' }
};
function phaseIcon(ph, size = 14) {
  const pm = PHASE_META[ph] || PHASE_META.main;
  return svgIcon(pm.iconKey, size, pm.color);
}
function getEffectiveSetDisplayNum(sets, sIdx) {
  if (!Array.isArray(sets) || sIdx < 0 || sIdx >= sets.length) return (sIdx || 0) + 1;
  let eff = 0;
  for (let i = 0; i <= sIdx; i++) {
    if ((sets[i]?.st || 'E') !== 'W') eff++;
  }
  return eff || 1;
}
function getSetDisplayLabel(sets, sIdx) {
  const s = Array.isArray(sets) ? sets[sIdx] : null;
  const st = s?.st || 'E';
  if (st === 'W') {
    let wNum = 0;
    for (let i = 0; i <= sIdx; i++) {
      if ((sets[i]?.st || 'E') === 'W') wNum++;
    }
    return `Aproximación ${wNum || 1}`;
  }
  const num = getEffectiveSetDisplayNum(sets, sIdx);
  return st === 'E' ? `Serie ${num}` : `Serie ${num} [${st}]`;
}
function isEffectiveWorkBlock(block, cfg = null, st = state) {
  const ph = getBlockPhase(block, st);
  if (ph === 'main' || ph === 'extras') return true;
  if (ph === 'warmup') {
    const exCfg = cfg || st?.exercises?.[block?.ex];
    return isVolumeCategory(exCfg?.cat, st);
  }
  return false;
}
const METRIC_DEFS = [
  ['w',     'Peso (kg)'],
  ['r',     'Repeticiones'],
  ['t',     'Tiempo (mm:ss / hh:mm:ss)'],
  ['d',     'Distancia (m / km)'],
  ['inc',   'Pendiente (%)'],
  ['spd',   'Velocidad'],
  ['grade', 'Grado'],
  ['style', 'Estilo (Natación)']
];
let sectionOverridesByDate = {};
let expandedVolMuscle = null;
let volumeChartMuscle = 'ALL';
let _addExPhase = 'auto';
let _addExCat = 'Todas';
let _ssAddTarget = null;
let _progExCat = 'Todas';
let _pendingDrivePull = null;
let pendingPropagate = null;
// Completed blocks auto-collapse by default unless block._expanded is toggled true
let pendingScrollBlockIdx = null;
let pendingScrollMode = 'row';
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

/* -------------------- IndexedDB Incremental Persistence (v2.21) -------------------- */
let _dirtyWorkoutDates = new Set();
let _fullWorkoutsDirty = false;
let _idbKnownDates = new Set();

function markWorkoutDateDirty(dt) {
  if (dt) {
    _dirtyWorkoutDates.add(dt);
    _idbDirtySeq++;
  }
}
function markAllWorkoutsDirty() {
  _fullWorkoutsDirty = true;
  _idbDirtySeq++;
}

let _idbConnPromise = null;
let _idbWriteChain = Promise.resolve();
let _idbDirtySeq = 0;

function openIDB() {
  if (_idbConnPromise) return _idbConnPromise;
  _idbConnPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
      if (!db.objectStoreNames.contains(IDB_DAYS_STORE)) {
        db.createObjectStore(IDB_DAYS_STORE);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => { _idbConnPromise = null; };
      db.onversionchange = () => { try { db.close(); } catch (e) {} _idbConnPromise = null; };
      resolve(db);
    };
    req.onerror = () => {
      _idbConnPromise = null;
      reject(req.error);
    };
  });
  return _idbConnPromise;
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

async function idbLoadState() {
  const db = await openIDB();
  const meta = await new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(IDB_META_KEY);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
  if (meta && meta._splitDays && meta.exercises && meta.schemaVersion && db.objectStoreNames.contains(IDB_DAYS_STORE)) {
    const workouts = await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_DAYS_STORE, 'readonly');
      const store = tx.objectStore(IDB_DAYS_STORE);
      const out = {};
      const curReq = store.openCursor();
      curReq.onsuccess = (ev) => {
        const cur = ev.target.result;
        if (cur) {
          out[cur.key] = cur.value;
          cur.continue();
        } else {
          resolve(out);
        }
      };
      curReq.onerror = () => reject(curReq.error);
    });
    const rebuilt = { ...meta, workouts };
    delete rebuilt._splitDays;
    _idbKnownDates = new Set(Object.keys(workouts));
    _dirtyWorkoutDates.clear();
    _fullWorkoutsDirty = false;
    return rebuilt;
  }
  const legacy = await idbGet(IDB_KEY);
  if (isValidStateObject(legacy)) {
    _idbKnownDates = new Set();
    _fullWorkoutsDirty = true;
    return legacy;
  }
  return null;
}

function isValidStateObject(st) {
  return !!(st && typeof st === 'object' && st.exercises && typeof st.exercises === 'object' && st.workouts && typeof st.workouts === 'object' && st.schemaVersion);
}

async function _idbSaveStateIncrementalNow(st, forceFull = false) {
  if (!isValidStateObject(st)) {
    throw new Error('Blocked invalid state write to IndexedDB');
  }
  const db = await openIDB();
  const seqBefore = _idbDirtySeq;
  const useFull = forceFull || _fullWorkoutsDirty || !db.objectStoreNames.contains(IDB_DAYS_STORE);
  const meta = { ...st, _splitDays: true };
  delete meta.workouts;

  const curKeys = Object.keys(st.workouts || {});
  const curKeySet = new Set(curKeys);
  const datesToWrite = new Set();
  const datesToDelete = new Set();
  const handledDirty = new Set();

  if (useFull) {
    curKeys.forEach(dt => datesToWrite.add(dt));
    _idbKnownDates.forEach(dt => { if (!curKeySet.has(dt)) datesToDelete.add(dt); });
    _dirtyWorkoutDates.forEach(dt => handledDirty.add(dt));
  } else {
    _dirtyWorkoutDates.forEach(dt => {
      handledDirty.add(dt);
      if (curKeySet.has(dt)) datesToWrite.add(dt);
      else datesToDelete.add(dt);
    });
    if (typeof currentDate === 'string' && currentDate) {
      if (curKeySet.has(currentDate)) datesToWrite.add(currentDate);
      else if (_idbKnownDates.has(currentDate)) datesToDelete.add(currentDate);
    }
    curKeys.forEach(dt => { if (!_idbKnownDates.has(dt)) datesToWrite.add(dt); });
    _idbKnownDates.forEach(dt => { if (!curKeySet.has(dt)) datesToDelete.add(dt); });
  }

  return new Promise((resolve, reject) => {
    const stores = db.objectStoreNames.contains(IDB_DAYS_STORE) ? [IDB_STORE, IDB_DAYS_STORE] : [IDB_STORE];
    const tx = db.transaction(stores, 'readwrite');
    if (stores.length === 2) {
      const metaStore = tx.objectStore(IDB_STORE);
      metaStore.put(meta, IDB_META_KEY);
      if (useFull) {
        try { metaStore.delete(IDB_KEY); } catch (e) {}
      }
      const dayStore = tx.objectStore(IDB_DAYS_STORE);
      if (useFull) {
        dayStore.clear();
        curKeys.forEach(dt => dayStore.put(st.workouts[dt], dt));
      } else {
        datesToWrite.forEach(dt => dayStore.put(st.workouts[dt], dt));
        datesToDelete.forEach(dt => dayStore.delete(dt));
      }
    } else {
      tx.objectStore(IDB_STORE).put(st, IDB_KEY);
    }
    tx.oncomplete = () => {
      _idbKnownDates = curKeySet;
      if (_idbDirtySeq === seqBefore) {
        handledDirty.forEach(dt => _dirtyWorkoutDates.delete(dt));
        if (useFull) _fullWorkoutsDirty = false;
      }
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
}

function idbSaveStateIncremental(st, forceFull = false) {
  const next = _idbWriteChain.then(() => _idbSaveStateIncrementalNow(st, forceFull));
  _idbWriteChain = next.catch(() => {});
  return next;
}

async function idbSet(key, val) {
  if (key === IDB_KEY) {
    return idbSaveStateIncremental(val, true);
  }
  const db = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(val, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function saveSafetyBackup(snapshot = state) {
  if (!isValidStateObject(snapshot)) return;
  try {
    const copy = JSON.parse(JSON.stringify(snapshot));
    copy._backupDate = todayISO();
    copy._backupAt = Date.now();
    await idbSet(IDB_BACKUP_KEY, copy);
  } catch (e) {
    console.warn('Safety backup skipped:', e);
  }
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
    settingsUpdatedAt: 0,
    themeMode: 'dark', // 'dark' | 'light' | 'auto'
    contrastLevel: 'normal', // 'soft' | 'normal' | 'high'
    wakeLockEnabled: true,
    oledDimOpacity: 0.22,
    oledWeightStep: 2.5,
    soundEnabled: true,
    vibrateEnabled: true,
    restNotifyEnabled: false,
    chainRestAfterExTimer: true,
    groupWarmupStretch: true,
    driveClientId: '',
    driveEmail: '',
    driveAutoSync: true,
    driveFolderId: '',
    driveCsvId: '',
    driveJsonId: '',
    lastDriveSync: null,
    lastWeeklyBackupTs: null,
    lastBackupDate: ''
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
  if (!st) return { workouts: {}, blocks: {}, routines: {}, exercises: {}, categories: {}, bodyMetrics: {} };
  if (!st.deleted || typeof st.deleted !== 'object') st.deleted = {};
  ['workouts', 'blocks', 'routines', 'exercises', 'categories', 'bodyMetrics'].forEach(k => {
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
function makeBlockId() {
  return 'blk_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
}
function recordBlockDeletion(dt, blk) {
  if (!dt || !blk || !blk.id) return;
  recordDeletion('blocks', `${dt}|${blk.id}`);
}
function clearBlockDeletion(dt, blk) {
  if (!dt || !blk || !blk.id) return;
  clearDeletion('blocks', `${dt}|${blk.id}`);
}
function markSettingsUpdated() {
  if (!state?.settings) return;
  state.settings.settingsUpdatedAt = Date.now();
}
function resolveRestSec(val, fallback = 90) {
  if (val === 0 || val === '0') return 0;
  if (val != null && val !== '' && !isNaN(Number(val))) return Math.max(0, Number(val));
  return fallback;
}
function isTimedExercise(cfg, blockOrPhase = null) {
  if (!cfg || !getExMetrics(cfg).t) return false;
  const ph = typeof blockOrPhase === 'string'
    ? blockOrPhase
    : (blockOrPhase ? getBlockPhase(blockOrPhase) : (cfg.defaultPhase || 'main'));
  if (ph === 'sport' || cfg.cat === 'Natación' || cfg.cat === 'Escalada' || cfg.cat === 'Boulder') return false;
  return true;
}
function isBlockContinuousTimed(blk, cfg = null) {
  if (!blk) return false;
  const c = cfg || state.exercises[blk.ex] || {};
  const ph = getBlockPhase(blk);
  if (!isTimedExercise(c, ph)) return false;
  return ph === 'cooldown' || getBlockRestSec(blk) === 0;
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
    delete ex.autoSeq;
    ex.wUnit = 'kgs';
    if (ex.cat) ensureCatPresent(ex.cat);
    (ex.sec || []).forEach(sm => ensureCatPresent(sm));
  });
  loaded.settings._v212ElongRestMigrated = true;
  Object.keys(loaded.workouts).forEach(dt => {
    const blocks = loaded.workouts[dt];
    if (!Array.isArray(blocks)) return;
    const dayMetaTs = loaded.dayMeta?.[dt]?.updatedAt || 0;
    const exOcc = {};
    blocks.forEach(b => {
      if (!b.id) {
        const occ = exOcc[b.ex] || 0;
        exOcc[b.ex] = occ + 1;
        b.id = `leg_${dt}_${b.ex}_${occ}`;
      }
      if (!b.updatedAt && dayMetaTs) b.updatedAt = dayMetaTs;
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
function saveLocalMeta() {
  if (!state) return;
  localStorage.setItem(LS_META_KEY, JSON.stringify({
    schemaVersion: state.schemaVersion,
    updatedAt: state.updatedAt,
    daysCount: Object.keys(state.workouts).length
  }));
}
async function flushPersist() {
  clearTimeout(saveDebounce);
  if (!state) return;
  try {
    await idbSaveStateIncremental(state, false);
    saveLocalMeta();
  } catch (e) { console.error('Flush save error', e); }
}
function persistState(triggerDrive = true, opts = null) {
  state.updatedAt = Date.now();
  if (opts && opts.date) markWorkoutDateDirty(opts.date);
  if (opts && opts.full) markAllWorkoutsDirty();
  if (triggerDrive) {
    hasDrivePendingChanges = true;
    updateSyncBadge();
  }
  clearTimeout(saveDebounce);
  saveDebounce = setTimeout(async () => {
    try {
      await idbSaveStateIncremental(state, false);
      saveLocalMeta();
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
function daysBetweenISO(fromIso, toIso) {
  if (!fromIso || !toIso) return 999;
  const a = parseISO(fromIso), b = parseISO(toIso);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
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
function formatDateDM(iso) {
  if (!iso || iso.length < 10) return iso || '';
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}
function formatDateDMY2(iso) {
  if (!iso || iso.length < 10) return iso || '';
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
}
function formatDateSmartYear(iso) {
  if (!iso || iso.length < 10) return iso || '';
  return iso.slice(0, 4) === todayISO().slice(0, 4) ? formatDateDM(iso) : formatDateDMY2(iso);
}
function formatDateDMY4(iso) {
  if (!iso || iso.length < 10) return iso || '';
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}
function formatDateTimeAR(ts) {
  if (!ts) return 'Nunca';
  return new Date(ts).toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false
  });
}
function formatTimeAR(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString('es-AR', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  });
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
function formatElapsedClock(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
    : `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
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
let prevBestCacheDate = null;
let prevBestCacheMap = {};
let maxCacheMap = {};
function invalidatePrevCache() {
  prevCacheDate = null; prevCacheMap = {};
  prevBestCacheDate = null; prevBestCacheMap = {};
  maxCacheMap = {};
}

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

function getEffectiveLoad(setObj, exCfg, dateIso = null, st = state) {
  const rawW = Number(setObj?.w) || 0;
  const bwMode = getExBwMode(exCfg);
  if (bwMode === 'weighted') return getBodyweightForDate(dateIso || todayISO(), st) + rawW;
  if (bwMode === 'assisted') return Math.max(0, getBodyweightForDate(dateIso || todayISO(), st) - rawW);
  return rawW;
}

function compareEffectiveSets(a, b, exCfg, dateA = null, dateB = null) {
  const m = getExMetrics(exCfg);
  if (m.w) {
    const wa = getEffectiveLoad(a, exCfg, dateA), wb = getEffectiveLoad(b, exCfg, dateB);
    if (Math.abs(wa - wb) > 0.001) return wa - wb;
    if (m.r) {
      const ra = exCfg?.uni ? Math.max(Number(a.rL) || 0, Number(a.rR) || 0, Number(a.r) || 0) : (Number(a.r) || 0);
      const rb = exCfg?.uni ? Math.max(Number(b.rL) || 0, Number(b.rR) || 0, Number(b.r) || 0) : (Number(b.r) || 0);
      if (ra !== rb) return ra - rb;
    }
  }
  if (m.r) {
    const ra = exCfg?.uni ? Math.max(Number(a.rL) || 0, Number(a.rR) || 0, Number(a.r) || 0) : (Number(a.r) || 0);
    const rb = exCfg?.uni ? Math.max(Number(b.rL) || 0, Number(b.rR) || 0, Number(b.r) || 0) : (Number(b.r) || 0);
    if (ra !== rb) return ra - rb;
  }
  if (m.t) {
    const ta = parseTimeToSec(exCfg?.uni ? (a.tL || a.t) : a.t);
    const tb = parseTimeToSec(exCfg?.uni ? (b.tL || b.t) : b.t);
    if (ta !== tb) return ta - tb;
  }
  if (m.d) {
    const da = Number(a.d) || 0, db = Number(b.d) || 0;
    if (Math.abs(da - db) > 0.001) return da - db;
  }
  return 0;
}

function getBestEffectiveSet(sets, exCfg, dateIso = null) {
  if (!Array.isArray(sets)) return null;
  const eff = sets.filter(s => s && s.done && (s.st || 'E') !== 'W');
  if (!eff.length) return null;
  let best = eff[0];
  for (let i = 1; i < eff.length; i++) {
    if (compareEffectiveSets(eff[i], best, exCfg, dateIso, dateIso) > 0) best = eff[i];
  }
  return best;
}

function getPreviousBestEffective(exName, beforeDate) {
  if (prevBestCacheDate !== beforeDate) {
    prevBestCacheDate = beforeDate;
    prevBestCacheMap = {};
  }
  if (prevBestCacheMap[exName] !== undefined) return prevBestCacheMap[exName];

  const cfg = state.exercises[exName] || { type: 'wr' };
  const dates = Object.keys(state.workouts).filter(d => d < beforeDate).sort().reverse();
  for (const dt of dates) {
    let daySets = [];
    for (const b of (state.workouts[dt] || [])) {
      if (b.ex === exName) daySets = daySets.concat(b.sets || []);
    }
    const best = getBestEffectiveSet(daySets, cfg, dt);
    if (best) {
      const res = { date: dt, set: best };
      prevBestCacheMap[exName] = res;
      return res;
    }
  }
  prevBestCacheMap[exName] = null;
  return null;
}

function getAllTimeMaxEffective(exName) {
  if (maxCacheMap[exName] !== undefined) return maxCacheMap[exName];
  const cfg = state.exercises[exName] || { type: 'wr' };
  const dates = Object.keys(state.workouts).sort();
  let best = null;
  let bestDate = '';
  for (const dt of dates) {
    let daySets = [];
    for (const b of (state.workouts[dt] || [])) {
      if (b.ex === exName) daySets = daySets.concat(b.sets || []);
    }
    const dayBest = getBestEffectiveSet(daySets, cfg, dt);
    if (dayBest && (!best || compareEffectiveSets(dayBest, best, cfg, dt, bestDate) >= 0)) {
      best = dayBest;
      bestDate = dt;
    }
  }
  const res = best ? { date: bestDate, set: best } : null;
  maxCacheMap[exName] = res;
  return res;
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
function getExDistUnit(cfg) { return (cfg && cfg.dUnit === 'km') ? 'km' : 'm'; }
const SPEED_UNITS = ['km/h', 'esc/min', 'nivel', 'rpm'];
function getExSpeedUnit(cfg) { return (cfg && SPEED_UNITS.includes(cfg.spdUnit)) ? cfg.spdUnit : 'km/h'; }
function getBodyMetricsForDate(iso, st = state) {
  const list = st?.bodyMetrics;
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
function getBodyweightForDate(iso, st = state) {
  const bm = getBodyMetricsForDate(iso, st);
  if (bm && Number(bm.weight) > 0) return Number(bm.weight);
  return Number(st?.settings?.bodyweightKg) || 70;
}
function shouldShowRir(block, cfg) {
  if (!isEffectiveWorkBlock(block, cfg)) return false;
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
    showToast('Día pasado bloqueado');
  } else {
    unlockedPastDates[currentDate] = true;
    showToast('Edición habilitada para este día');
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
function evaluateReadyToProgress(sets, cfg, blockOrPhase = 'main') {
  if (!sets || !sets.length) return { ready: false, effTxt: '', lastRir: '', lastScale: '' };
  const fakeBlk = typeof blockOrPhase === 'string' ? { phase: blockOrPhase, ex: cfg?.name } : blockOrPhase;
  if (!shouldShowRir(fakeBlk, cfg)) return { ready: false, effTxt: '', lastRir: '', lastScale: '' };
  const work = sets.filter(s => (s.st || 'E') !== 'W');
  if (!work.length) return { ready: false, effTxt: '', lastRir: '', lastScale: '' };
  let lastRirStr = '', lastScale = '';
  work.forEach(s => {
    if (s.rir !== '' && s.rir != null) {
      lastRirStr = String(s.rir);
      lastScale = getSetEffortScale(s) || (state?.settings?.effortMode || 'RIR');
    }
  });
  if (!lastRirStr) return { ready: false, effTxt: '', lastRir: '', lastScale: '' };
  const numR = parseFloat(lastRirStr);
  if (isNaN(numR)) return { ready: false, effTxt: '', lastRir: '', lastScale: '' };
  const effTxt = `${lastScale}: ${lastRirStr}`;

  const m = getExMetrics(cfg);
  const comfy = lastScale === 'RIR' ? numR >= 2 : numR <= 8;
  const rr = (cfg?.repRange || '').trim();
  if (m.r && rr) {
    const nums = rr.match(/\d+/g);
    if (nums && nums.length) {
      const topTarget = parseInt(nums[nums.length - 1], 10);
      const lastReps = Number(work[work.length - 1].r) || 0;
      return { ready: lastReps >= topTarget && comfy, effTxt, lastRir: lastRirStr, lastScale };
    }
  }
  const tg = (cfg?.timeGoal || '').trim();
  if (m.t && !m.r && tg) {
    const topTargetSec = parseTimeGoalTopSec(tg);
    if (topTargetSec > 0) {
      const lastSet = work[work.length - 1];
      let lastSec = parseTimeToSec(lastSet.t);
      if (cfg?.uni) {
        const sL = parseTimeToSec(lastSet.tL);
        const sR = parseTimeToSec(lastSet.tR);
        if (sL > 0 && sR > 0) lastSec = Math.min(sL, sR);
        else if (sL > 0 || sR > 0) lastSec = Math.max(sL, sR);
      }
      return { ready: lastSec >= topTargetSec && comfy, effTxt, lastRir: lastRirStr, lastScale };
    }
  }
  const easy = lastScale === 'RIR' ? numR >= 3 : numR <= 7;
  return { ready: easy, effTxt, lastRir: lastRirStr, lastScale };
}
function parseTimeGoalTopSec(raw) {
  if (!raw) return 0;
  const parts = String(raw).split(/[-–—]/).map(p => p.trim()).filter(Boolean);
  let best = 0;
  parts.forEach(p => {
    let sec = 0;
    const msM = p.match(/^(\d+)\s*m(?:in)?\s*(\d+)\s*s(?:eg)?$/i);
    const mOnly = p.match(/^(\d+)\s*m(?:in)?$/i);
    const sOnly = p.match(/^(\d+)\s*s(?:eg)?$/i);
    if (msM) sec = parseInt(msM[1], 10) * 60 + parseInt(msM[2], 10);
    else if (mOnly) sec = parseInt(mOnly[1], 10) * 60;
    else if (sOnly) sec = parseInt(sOnly[1], 10);
    else if (p.includes(':')) sec = parseTimeToSec(p);
    else if (/^\d+$/.test(p)) sec = parseInt(p, 10);
    if (sec > best) best = sec;
  });
  return best;
}
function getExerciseGoalLabels(cfg) {
  if (!cfg) return [];
  const m = getExMetrics(cfg);
  const out = [];
  if (m.r && isVolumeCategory(cfg.cat) && (cfg.repRange || '').trim()) {
    out.push(`Meta ${cfg.repRange.trim()}`);
  }
  if (m.t && !m.r && (cfg.timeGoal || '').trim()) {
    out.push(`Meta ${cfg.timeGoal.trim()}`);
  }
  if (m.d && (cfg.distGoal || '').trim()) {
    const dg = cfg.distGoal.trim();
    const du = getExDistUnit(cfg);
    out.push(/(?:km|m)$/i.test(dg) ? `Meta ${dg}` : `Meta ${dg} ${du}`);
  }
  return out;
}
function isReadyToProgress(block, cfg, prev) {
  if (!prev || !prev.sets || !prev.sets.length) return false;
  return evaluateReadyToProgress(prev.sets, cfg, block).ready;
}
const EPLEY_MAX_REPS = 15;
const CHART_RANGES = [
  ['1W', '1S', 7],
  ['1M', '1M', 30],
  ['3M', '3M', 90],
  ['6M', '6M', 180],
  ['1Y', '1A', 365],
  ['ALL', 'Todo', 0]
];

function calcEpley1RM(load, reps) {
  const l = Number(load) || 0;
  const r = Number(reps) || 0;
  if (l <= 0) return 0;
  if (r > 0 && r <= EPLEY_MAX_REPS) return l * (1 + r / 30);
  if (r === 0) return l;
  return 0;
}

function preserveLocalDeviceSettings(prevSettings, nextState) {
  if (!prevSettings || !nextState?.settings) return;
  const localKeys = [
    'themeMode', 'contrastLevel', 'wakeLockEnabled', 'oledDimOpacity',
    'soundEnabled', 'vibrateEnabled', 'restNotifyEnabled',
    'driveAutoSync', 'driveEmail', 'driveClientId',
    'driveFolderId', 'driveJsonId', 'driveJsonIdFolder', 'driveCsvId', 'driveCsvIdFolder'
  ];
  localKeys.forEach(k => {
    if (prevSettings[k] !== undefined && prevSettings[k] !== '') {
      nextState.settings[k] = prevSettings[k];
    }
  });
}

function renderSearchInputHtml({ id, clearId, value = '', placeholder = 'Buscar...', onInputExpr, onClearExpr, wrapStyle = '' }) {
  const hasVal = !!String(value || '');
  return `
    <div class="search-wrap"${wrapStyle ? ` style="${wrapStyle}"` : ''}>
      <input type="text" id="${id}" value="${esc(value)}" placeholder="${esc(placeholder)}"
        oninput="const _b=document.getElementById('${clearId}');if(_b)_b.style.display=this.value?'inline-flex':'none';${onInputExpr}" />
      <button id="${clearId}" class="search-clear-btn" style="display:${hasVal?'inline-flex':'none'}"
        onclick="const _i=document.getElementById('${id}');if(_i){_i.value='';_i.focus();}this.style.display='none';${onClearExpr}">✕</button>
    </div>
  `;
}

function createPointerListDrag(ev, opts) {
  if (ev.button && ev.button !== 0) return;
  const rowEl = ev.currentTarget.closest(opts.rowSelector);
  if (!rowEl) return;
  ev.preventDefault();
  ev.stopPropagation();
  const rect = rowEl.getBoundingClientRect();
  const ghost = document.createElement('div');
  ghost.className = 'drag-ghost';
  ghost.textContent = '≡ ' + (opts.label || '');
  ghost.style.left = Math.max(8, rect.left) + 'px';
  ghost.style.top = (ev.clientY - 20) + 'px';
  document.body.appendChild(ghost);
  rowEl.classList.add('dragging-card');

  let targetIdx = opts.fromIdx;
  let side = 'after';
  const clearHighlights = () => {
    document.querySelectorAll(`${opts.rowSelector}.drag-over-before,${opts.rowSelector}.drag-over-after`).forEach(el => {
      el.classList.remove('drag-over-before', 'drag-over-after');
    });
  };
  const onMove = (e) => {
    ghost.style.top = (e.clientY - 20) + 'px';
    clearHighlights();
    const rows = Array.from(document.querySelectorAll(opts.containerSelector ? `${opts.containerSelector} ${opts.rowSelector}` : opts.rowSelector));
    for (const r of rows) {
      if (r === rowEl) continue;
      if (opts.filterRow && !opts.filterRow(r)) continue;
      const b = r.getBoundingClientRect();
      if (e.clientY >= b.top - 6 && e.clientY <= b.bottom + 6) {
        const mid = b.top + b.height / 2;
        side = e.clientY < mid ? 'before' : 'after';
        targetIdx = parseInt(r.dataset[opts.idxAttr], 10);
        r.classList.add(side === 'before' ? 'drag-over-before' : 'drag-over-after');
        break;
      }
    }
  };
  const onEnd = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onEnd);
    window.removeEventListener('pointercancel', onEnd);
    ghost.remove();
    rowEl.classList.remove('dragging-card');
    clearHighlights();
    if (!Number.isNaN(targetIdx) && targetIdx !== opts.fromIdx) {
      opts.onDrop(opts.fromIdx, targetIdx, side);
    }
  };
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onEnd);
  window.addEventListener('pointercancel', onEnd);
}

function getTransferredPendingMap(startIso = null, endIso = null, st = state) {
  const byOrigin = {};
  Object.entries(st?.workouts || {}).forEach(([destDt, blocks]) => {
    if (startIso && destDt < startIso) return;
    if (endIso && destDt > endIso) return;
    (blocks || []).forEach(b => {
      if (!b || !b.fromDate || !b.fromBlockId) return;
      if (startIso && b.fromDate < startIso) return;
      if (endIso && b.fromDate > endIso) return;
      const key = `${b.fromDate}|${b.fromBlockId}`;
      const effCnt = (b.sets || []).filter(s => (s.st || 'E') !== 'W').length;
      const allCnt = (b.sets || []).length;
      if (!byOrigin[key]) byOrigin[key] = { effSets: 0, allSets: 0, destDates: [] };
      byOrigin[key].effSets += effCnt;
      byOrigin[key].allSets += allCnt;
      byOrigin[key].destDates.push(destDt);
    });
  });
  return byOrigin;
}

function recalculateExercisePRs(exName, st = state) {
  if (!exName || !st?.workouts) return;
  const cfg = st.exercises?.[exName];
  if (!cfg) return;
  const m = getExMetrics(cfg);
  const bwMode = getExBwMode(cfg);
  const refBw = Number(st?.settings?.bodyweightKg) || 70;
  const getPrLoad = (setObj) => {
    const rawW = Number(setObj?.w) || 0;
    if (bwMode === 'weighted') return refBw + rawW;
    if (bwMode === 'assisted') return Math.max(0, refBw - rawW);
    return rawW;
  };
  const getPrSec = (setObj) => {
    if (cfg.uni) return Math.max(parseTimeToSec(setObj?.tL), parseTimeToSec(setObj?.tR), parseTimeToSec(setObj?.t));
    return parseTimeToSec(setObj?.t);
  };
  const dates = Object.keys(st.workouts).sort();

  const makeRec = () => ({ priorDays: 0, bestLoad: 0, bestReps: 0, bestSec: 0, priorLoadReps: [], priorLoadSecs: [] });
  const recGlobal = makeRec();
  const recL = makeRec();
  const recR = makeRec();

  const evalAgainst = (rec, curLoad, curReps, curSec) => {
    if (rec.priorDays < 1) return '';
    if (m.w) {
      if (curLoad > rec.bestLoad + 0.01 && rec.bestLoad > 0) return 'Carga';
      if (m.r) {
        let bestRepsAtLoad = 0;
        for (let i = 0; i < rec.priorLoadReps.length; i++) {
          if (rec.priorLoadReps[i].l >= curLoad - 0.01 && rec.priorLoadReps[i].r > bestRepsAtLoad) {
            bestRepsAtLoad = rec.priorLoadReps[i].r;
          }
        }
        if (curReps > bestRepsAtLoad && bestRepsAtLoad > 0) return 'Reps';
      } else if (m.t) {
        let bestSecAtLoad = 0;
        for (let i = 0; i < rec.priorLoadSecs.length; i++) {
          if (rec.priorLoadSecs[i].l >= curLoad - 0.01 && rec.priorLoadSecs[i].t > bestSecAtLoad) {
            bestSecAtLoad = rec.priorLoadSecs[i].t;
          }
        }
        if (curSec > bestSecAtLoad && bestSecAtLoad > 0) return 'Tiempo';
      }
      return '';
    }
    if (m.r) {
      return (curReps > rec.bestReps && rec.bestReps > 0) ? 'Reps' : '';
    }
    if (m.t) {
      return (curSec > rec.bestSec && rec.bestSec > 0) ? 'Tiempo' : '';
    }
    return '';
  };

  const updateRec = (rec, curLoad, curReps, curSec) => {
    if (m.w) {
      if (curLoad > rec.bestLoad) rec.bestLoad = curLoad;
      if (m.r && (curLoad > 0 || curReps > 0)) rec.priorLoadReps.push({ l: curLoad, r: curReps });
      else if (m.t && (curLoad > 0 || curSec > 0)) rec.priorLoadSecs.push({ l: curLoad, t: curSec });
    } else if (m.r) {
      if (curReps > rec.bestReps) rec.bestReps = curReps;
    } else if (m.t) {
      if (curSec > rec.bestSec) rec.bestSec = curSec;
    }
  };

  dates.forEach(dt => {
    const blocks = st.workouts[dt];
    if (!Array.isArray(blocks)) return;
    let dayHasEff = false, dayHasL = false, dayHasR = false;
    let dtChanged = false;

    blocks.forEach(b => {
      if (b.ex !== exName || !Array.isArray(b.sets)) return;
      const isMain = isEffectiveWorkBlock(b, cfg, st);
      b.sets.forEach(s => {
        const prevPr = s.pr || '';
        if (!s.done || (s.st || 'E') === 'W') {
          if (s.pr) { delete s.pr; dtChanged = true; }
          return;
        }
        dayHasEff = true;
        const curLoad = m.w ? getPrLoad(s) : 0;
        let prTag = '';

        if (cfg.uni) {
          let hasL = false, hasR = false;
          let rL = 0, rR = 0, secL = 0, secR = 0;
          if (m.r) {
            if (s.rL != null || s.rR != null) {
              rL = Number(s.rL) || 0;
              rR = Number(s.rR) || 0;
              hasL = rL > 0;
              hasR = rR > 0;
              if (!hasL && !hasR && curLoad > 0) { hasL = true; hasR = true; }
            } else {
              rL = rR = Number(s.r) || 0;
              hasL = hasR = (rL > 0 || curLoad > 0);
            }
          }
          if (m.t) {
            if (s.tL || s.tR) {
              secL = parseTimeToSec(s.tL);
              secR = parseTimeToSec(s.tR);
              if (!m.r) { hasL = secL > 0; hasR = secR > 0; }
            } else {
              secL = secR = parseTimeToSec(s.t);
              if (!m.r) { hasL = hasR = (secL > 0 || curLoad > 0); }
            }
          }
          if (!m.r && !m.t && m.w && curLoad > 0) { hasL = true; hasR = true; }

          if (hasL) dayHasL = true;
          if (hasR) dayHasR = true;

          if (isMain) {
            const prL = hasL ? evalAgainst(recL, curLoad, rL, secL) : '';
            const prR = hasR ? evalAgainst(recR, curLoad, rR, secR) : '';
            if (prL === 'Carga' || prR === 'Carga') prTag = 'Carga';
            else if (prL === 'Reps' || prR === 'Reps') prTag = 'Reps';
            else if (prL === 'Tiempo' || prR === 'Tiempo') prTag = 'Tiempo';
          }
          if (hasL) updateRec(recL, curLoad, rL, secL);
          if (hasR) updateRec(recR, curLoad, rR, secR);
        } else {
          const curReps = Number(s.r) || 0;
          const curSec = getPrSec(s);
          if (isMain) prTag = evalAgainst(recGlobal, curLoad, curReps, curSec);
          updateRec(recGlobal, curLoad, curReps, curSec);
        }

        if (prTag) s.pr = prTag;
        else delete s.pr;
        if (prevPr !== (s.pr || '')) dtChanged = true;
      });
    });

    if (dtChanged && st === state) markWorkoutDateDirty(dt);
    if (dayHasEff) recGlobal.priorDays++;
    if (dayHasL) recL.priorDays++;
    if (dayHasR) recR.priorDays++;
  });
}

function recalculateAllExercisePRs(st = state) {
  if (!st?.workouts) return;
  const exNames = new Set();
  Object.values(st.workouts).forEach(bs => {
    if (!Array.isArray(bs)) return;
    bs.forEach(b => { if (b?.ex) exNames.add(b.ex); });
  });
  exNames.forEach(ex => recalculateExercisePRs(ex, st));
}
function getExBwMode(cfg) {
  if (!cfg) return 'none';
  if (cfg.bwMode) return cfg.bwMode;
  return cfg.bw ? 'weighted' : 'none';
}
function getBlockPhase(block, st = state) {
  if (block && block.phase && PHASE_META[block.phase]) return block.phase;
  const cfg = st?.exercises?.[block?.ex];
  if (cfg && cfg.defaultPhase && PHASE_META[cfg.defaultPhase]) return cfg.defaultPhase;
  const cats = (st && Array.isArray(st.categories) && st.categories.length) ? st.categories : defaultCategories();
  const catObj = cfg ? cats.find(c => c.name === cfg.cat) : null;
  if (catObj && catObj.defaultPhase && PHASE_META[catObj.defaultPhase]) return catObj.defaultPhase;
  if (cfg && (cfg.cat === 'Escalada' || cfg.cat === 'Boulder' || cfg.cat === 'Natación')) return 'sport';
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
  const c = cfg || (block?.ex ? state?.exercises?.[block.ex] : null);
  return c?.cat === 'Escalada' || c?.cat === 'Boulder';
}
function isSwimmingEx(cfg, block) {
  const c = cfg || (block?.ex ? state?.exercises?.[block.ex] : null);
  return c?.cat === 'Natación';
}
function isActivityTotalTimeBlock(cfg, block) {
  return isSwimmingEx(cfg, block) || isClimbingEx(cfg, block);
}
function parseHHMMDurationMin(raw) {
  if (raw == null) return 0;
  const str = String(raw).trim();
  if (!str) return 0;
  if (str.includes(':')) {
    const parts = str.split(':').map(x => parseInt(x, 10));
    if (parts.some(isNaN)) return 0;
    if (parts.length >= 2) return Math.max(0, parts[0] * 60 + parts[1]);
    return Math.max(0, parts[0]);
  }
  const norm = str.replace(',', '.');
  if (norm.includes('.')) {
    const [hStr, mStr] = norm.split('.');
    const h = parseInt(hStr || '0', 10) || 0;
    let m = 0;
    if (mStr) m = mStr.length === 1 ? parseInt(mStr, 10) * 10 : parseInt(mStr.slice(0, 2), 10);
    if (isNaN(m)) m = 0;
    return Math.max(0, h * 60 + m);
  }
  const num = parseInt(norm, 10);
  return (!isNaN(num) && num >= 0) ? num : 0;
}
function formatMinAsHHMM(mins) {
  const mTot = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(mTot / 60);
  const m = mTot % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}
function getBlockActivityMinutes(block, cfg) {
  if (!block) return 0;
  if (block.totalTime) return parseHHMMDurationMin(block.totalTime);
  if (block.startTs && block.endTs && block.endTs > block.startTs) {
    return Math.max(1, Math.round((block.endTs - block.startTs) / 60000));
  }
  return 0;
}
function getBlockActivityTotalTimeStr(block, cfg) {
  const mins = getBlockActivityMinutes(block, cfg);
  return mins > 0 ? formatMinAsHHMM(mins) : '';
}
function getDayActivityTotals(iso) {
  const dm = state?.dayMeta?.[iso] || {};
  const gymMin = (dm.sessionStartTs && dm.sessionEndTs && dm.sessionEndTs > dm.sessionStartTs)
    ? Math.max(1, Math.round((dm.sessionEndTs - dm.sessionStartTs) / 60000))
    : 0;
  let swimMin = 0, swimDistM = 0, swimDistKm = 0, climbMin = 0;
  (state?.workouts?.[iso] || []).forEach(b => {
    const cfg = state.exercises?.[b.ex] || {};
    const isSwim = isSwimmingEx(cfg, b);
    const isClimb = isClimbingEx(cfg, b);
    if (!isSwim && !isClimb) return;
    let mins = getBlockActivityMinutes(b, cfg);
    if (mins <= 0) {
      let sumSec = 0;
      (b.sets || []).forEach(s => { if (s.done) sumSec += parseTimeToSec(s.t); });
      if (sumSec > 0) mins = Math.max(1, Math.round(sumSec / 60));
    }
    if (isSwim) {
      swimMin += mins;
      const du = getExDistUnit(cfg);
      (b.sets || []).forEach(s => {
        if (!s.done) return;
        const dv = Number(s.d) || 0;
        if (dv > 0) {
          if (du === 'km') swimDistKm += dv;
          else swimDistM += dv;
        }
      });
    } else if (isClimb) {
      climbMin += mins;
    }
  });
  return { gymMin, swimMin, swimDistM, swimDistKm, climbMin };
}
function formatSwimDistance(act) {
  if (!act) return '';
  const m = Number(act.swimDistM) || 0;
  const km = Number(act.swimDistKm) || 0;
  if (m <= 0 && km <= 0) return '';
  if (m <= 0 && km > 0) return `${fmtDec(Math.round(km * 100) / 100)} km`;
  const totM = Math.round((m + km * 1000) * 10) / 10;
  return `${totM.toLocaleString('es-AR', { maximumFractionDigits: 1 })} m`;
}
function formatDurationReadable(mins) {
  const mTot = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(mTot / 60);
  const m = mTot % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}
function buildDayDurationSummary(iso, opts = {}) {
  const act = getDayActivityTotals(iso);
  const { gymMin, swimMin, climbMin } = act;
  const swimDistTxt = formatSwimDistance(act);
  const dm = state?.dayMeta?.[iso] || {};
  const parts = [];
  if (gymMin > 0) {
    const rangeStr = (opts.includeRange !== false && dm.sessionStartTs && dm.sessionEndTs)
      ? ` (${formatClockHHMM(dm.sessionStartTs)}–${formatClockHHMM(dm.sessionEndTs)})`
      : '';
    parts.push(`Gym ${formatDurationReadable(gymMin)}${rangeStr}`);
  }
  if (swimDistTxt || swimMin > 0) {
    const sParts = [swimDistTxt, swimMin > 0 ? formatDurationReadable(swimMin) : ''].filter(Boolean);
    parts.push(`Natación ${sParts.join(' · ')}`);
  }
  if (climbMin > 0) parts.push(`Boulder ${formatDurationReadable(climbMin)}`);
  return parts.join(' · ');
}
function getOrderedDayBlocks(blocks, st = state) {
  if (!Array.isArray(blocks) || !blocks.length) return [];
  const groupByPhase = !!(st?.settings?.groupWarmupStretch ?? true);
  const ssGroups = {};
  blocks.forEach((b, idx) => {
    if (b && b.ss) {
      if (!ssGroups[b.ss]) ssGroups[b.ss] = [];
      ssGroups[b.ss].push(idx);
    }
  });
  const orderedIdxList = [];
  if (groupByPhase) {
    const byPhase = { warmup: [], main: [], extras: [], cardio: [], cooldown: [], sport: [] };
    blocks.forEach((b, idx) => {
      const ph = getBlockPhase(b, st);
      (byPhase[ph] || byPhase.main).push(idx);
    });
    PHASE_LIST.forEach(pKey => {
      const phIdxs = byPhase[pKey];
      const seenSS = new Set();
      phIdxs.forEach(idx => {
        const b = blocks[idx];
        if (b && b.ss && ssGroups[b.ss] && ssGroups[b.ss].length >= 2) {
          if (seenSS.has(b.ss)) return;
          seenSS.add(b.ss);
          ssGroups[b.ss].filter(i => phIdxs.includes(i)).forEach(i => orderedIdxList.push(i));
        } else {
          orderedIdxList.push(idx);
        }
      });
    });
  } else {
    const seenSS = new Set();
    blocks.forEach((b, idx) => {
      if (b && b.ss && ssGroups[b.ss] && ssGroups[b.ss].length >= 2) {
        if (seenSS.has(b.ss)) return;
        seenSS.add(b.ss);
        ssGroups[b.ss].forEach(i => orderedIdxList.push(i));
      } else {
        orderedIdxList.push(idx);
      }
    });
  }
  return orderedIdxList.map(idx => ({ block: blocks[idx], idx }));
}
function getOrderedRoutineItems(items, st = state) {
  if (!Array.isArray(items) || !items.length) return [];
  const groupByPhase = !!(st?.settings?.groupWarmupStretch ?? true);
  if (!groupByPhase) return items.map((item, idx) => ({ item, idx }));
  const byPhase = { warmup: [], main: [], extras: [], cardio: [], cooldown: [], sport: [] };
  items.forEach((it, idx) => {
    const ph = getBlockPhase(it, st);
    (byPhase[ph] || byPhase.main).push(idx);
  });
  const out = [];
  PHASE_LIST.forEach(pKey => {
    byPhase[pKey].forEach(idx => out.push({ item: items[idx], idx }));
  });
  return out;
}


function formatSetBrief(s, exCfg, opts = {}) {
  if (!s) return '';
  const m = getExMetrics(exCfg);
  const wu = 'kg';
  const du = getExDistUnit(exCfg);
  const bwMode = getExBwMode(exCfg);
  const fmtWeightTxt = () => {
    const rawW = Number(s.w) || 0;
    if (opts.date && (bwMode === 'weighted' || bwMode === 'assisted')) {
      const eff = getEffectiveLoad(s, exCfg, opts.date);
      const tag = rawW > 0 ? (bwMode === 'weighted' ? `+${fmtDec(rawW)}` : `−${fmtDec(rawW)}`) : 'PC';
      return `${fmtDec(eff)}${wu} (${tag})`;
    }
    return `${fmtDec(s.w ?? 0)}${wu}`;
  };
  const tDisp = s.t ? formatTimeForInput(s.t) : '0:00';
  const parts = [];
  if (m.w && m.r) {
    const repsTxt = (exCfg.uni && (s.rL != null || s.rR != null))
      ? `${s.rL ?? s.r ?? 0}/${s.rR ?? s.r ?? 0}`
      : `${s.r ?? 0}`;
    const pTxt = s.p ? `+${s.p}p` : '';
    parts.push(`${fmtWeightTxt()} × ${repsTxt}${pTxt}`);
  } else {
    if (m.w) parts.push(fmtWeightTxt());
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
      const secL = parseTimeToSec(s.tL);
      const secR = parseTimeToSec(s.tR);
      if (secL > 0 && secR > 0) parts.push(`izq ${formatTimeForInput(s.tL)} / der ${formatTimeForInput(s.tR)}`);
      else if (secL > 0) parts.push(`izq ${formatTimeForInput(s.tL)}`);
      else if (secR > 0) parts.push(`der ${formatTimeForInput(s.tR)}`);
      else parts.push(tDisp);
    } else {
      parts.push(tDisp);
    }
  }
  if (m.inc && s.inc != null && s.inc !== '') parts.push(`${fmtDec(s.inc)}%`);
  if (m.spd && s.spd != null && s.spd !== '') parts.push(`${fmtDec(s.spd)} ${getExSpeedUnit(exCfg)}`);
  if (s.grade) parts.push(s.grade);
  if (s.routes != null && s.routes !== '') parts.push(`${s.routes} bloques`);
  if (s.style) parts.push(s.style);
  if (!opts.hideEffort && (s.st || 'E') !== 'W' && s.rir !== '' && s.rir != null) {
    const sc = getSetEffortScale(s) || (state?.settings?.effortMode || 'RIR');
    parts.push(`${sc}: ${s.rir}`);
  }
  return parts.join(' · ') || '0';
}

/* -------------------- Clipboard & Scroll Preservation Helpers (v2.21) -------------------- */
function fallbackCopyText(text, okMsg = 'Copiado ✓', modalTitle = 'Copiar texto') {
  try {
    const ta = document.createElement('textarea');
    ta.value = String(text || '');
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (ok) { showToast(okMsg); return; }
  } catch (e) {}
  openModal(modalTitle, `<textarea rows="12" style="width:100%;font-size:12px" onfocus="this.select()">${esc(text)}</textarea>`, { icon: 'copy' });
}

function copyTextToClipboard(text, okMsg = 'Copiado ✓', modalTitle = 'Copiar texto') {
  const str = String(text || '');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(str)
      .then(() => showToast(okMsg))
      .catch(() => fallbackCopyText(str, okMsg, modalTitle));
  } else {
    fallbackCopyText(str, okMsg, modalTitle);
  }
}

function captureHScrolls(root) {
  const map = {};
  if (!root) return map;
  root.querySelectorAll('[data-keep-hscroll], #libCatStrip, .vol-chart-chips, .metric-pill-bar, #progCatStrip, #addExCatStrip, #pendDateStrip').forEach((el, idx) => {
    const k = el.id || el.dataset.keepHscroll || (el.className + '_' + idx);
    map[k] = el.scrollLeft || 0;
  });
  return map;
}

function restoreHScrolls(root, map) {
  if (!root || !map) return;
  root.querySelectorAll('[data-keep-hscroll], #libCatStrip, .vol-chart-chips, .metric-pill-bar, #progCatStrip, #addExCatStrip, #pendDateStrip').forEach((el, idx) => {
    const k = el.id || el.dataset.keepHscroll || (el.className + '_' + idx);
    if (map[k] != null && map[k] > 0) el.scrollLeft = map[k];
  });
}

/* -------------------- Navigation, Modal Stack (←) & Custom OLED Dialogs -------------------- */
function applyAppearance() {
  const mode = state?.settings?.themeMode || 'dark';
  const contrast = ['soft', 'normal', 'high'].includes(state?.settings?.contrastLevel) ? state.settings.contrastLevel : 'normal';
  const prefersLight = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
  const resolved = mode === 'auto' ? (prefersLight ? 'light' : 'dark') : (mode === 'light' ? 'light' : 'dark');
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.contrast = contrast;
  const metaTc = document.getElementById('metaThemeColor') || document.querySelector('meta[name="theme-color"]');
  if (metaTc) metaTc.setAttribute('content', resolved === 'light' ? '#f1f5f9' : '#0c0f14');
  try {
    localStorage.setItem(LS_APPEARANCE_KEY, JSON.stringify({ themeMode: mode, contrastLevel: contrast }));
  } catch (e) {}
}

function setThemeMode(mode) {
  if (!['dark', 'light', 'auto'].includes(mode)) return;
  state.settings.themeMode = mode;
  applyAppearance();
  persistState(false);
  renderSettingsView();
}

function setContrastLevel(level) {
  if (!['soft', 'normal', 'high'].includes(level)) return;
  state.settings.contrastLevel = level;
  applyAppearance();
  persistState(false);
  renderSettingsView();
}

function scrollToTopInstant() {
  try { window.scrollTo({ top: 0, left: 0, behavior: 'auto' }); } catch (e) { window.scrollTo(0, 0); }
  if (document.documentElement) document.documentElement.scrollTop = 0;
  if (document.body) document.body.scrollTop = 0;
}

function switchTab(tab) {
  hideQuickStepper();
  if (!['workout','calendar','analytics','library','settings'].includes(tab)) tab = 'workout';
  if (currentTab === 'workout' && tab !== 'workout') {
    unlockedPastDates = {};
  }
  currentTab = tab;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + tab).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.getElementById('workoutDateControls').style.display = tab === 'workout' ? 'block' : 'none';
  syncTopbarTimerClass();
  if (tab === 'calendar') calPreviewDate = currentDate;
  renderAll();
  scrollToTopInstant();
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

function _renderModalTitle(title, icon = null, iconColor = null) {
  const el = document.getElementById('modalTitle');
  if (!el) return;
  el.innerHTML = `${icon ? svgIcon(icon, 16, iconColor) : ''}<span>${esc(title)}</span>`;
}

function _collectModalScrollState(sheet, bodyEl) {
  const byId = {};
  const byIdx = [];
  if (bodyEl) {
    const nodes = bodyEl.querySelectorAll('[data-keep-scroll], [style*="overflow-y"]');
    nodes.forEach((el, idx) => {
      const top = el.scrollTop || 0;
      if (el.id) byId[el.id] = top;
      byIdx.push(top);
    });
  }
  return { sheetTop: sheet ? (sheet.scrollTop || 0) : 0, byId, byIdx };
}
function _restoreModalScrollState(sheet, bodyEl, saved) {
  if (!saved) return;
  if (sheet) sheet.scrollTop = saved.sheetTop || 0;
  if (bodyEl) {
    const nodes = bodyEl.querySelectorAll('[data-keep-scroll], [style*="overflow-y"]');
    nodes.forEach((el, idx) => {
      if (el.id && saved.byId[el.id] !== undefined) el.scrollTop = saved.byId[el.id];
      else if (saved.byIdx[idx] !== undefined) el.scrollTop = saved.byIdx[idx];
    });
  }
}

function openModal(title, html, opts = {}) {
  const bg = document.getElementById('modalBg');
  const sheet = bg?.querySelector('.modal-sheet');
  const bodyEl = document.getElementById('modalBody');
  const isOpen = bg.classList.contains('open');
  const key = opts.key || title;
  const sameModal = isOpen && _currentModalEntry && _currentModalEntry.key === key;
  const savedScroll = (sameModal && !opts.resetScroll) ? _collectModalScrollState(sheet, bodyEl) : null;

  if (!_modalNavBack && isOpen && _currentModalEntry && !opts.replace) {
    if (!sameModal && opts.push !== false) {
      _modalStack.push(_currentModalEntry);
    }
  }
  _modalNavBack = false;
  const wasOpen = isOpen;
  _currentModalEntry = { title, html, key, icon: opts.icon || null, iconColor: opts.iconColor || null, reopen: opts.reopen || null };
  _renderModalTitle(title, opts.icon || null, opts.iconColor || null);
  bodyEl.innerHTML = html;
  bg.classList.add('open');
  if (!wasOpen) _pushOverlayHistory('modal');
  _updateModalBackBtn();
  positionModalForViewport();
  if (savedScroll) {
    _restoreModalScrollState(sheet, bodyEl, savedScroll);
  } else if (sheet) {
    sheet.scrollTop = 0;
  }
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
    _renderModalTitle(prev.title, prev.icon || null, prev.iconColor || null);
    document.getElementById('modalBody').innerHTML = prev.html;
    document.getElementById('modalBg').classList.add('open');
    _updateModalBackBtn();
  }
}

function positionModalForViewport() {
  const bg = document.getElementById('modalBg');
  const sheet = bg?.querySelector('.modal-sheet');
  if (!bg || !sheet) return;
  if (!bg.classList.contains('open')) {
    bg.style.top = '';
    bg.style.height = '';
    bg.style.bottom = '';
    sheet.style.maxHeight = '';
    return;
  }
  const vv = window.visualViewport;
  if (vv) {
    bg.style.top = Math.max(0, Math.round(vv.offsetTop)) + 'px';
    bg.style.height = Math.max(180, Math.round(vv.height)) + 'px';
    bg.style.bottom = 'auto';
    sheet.style.maxHeight = Math.max(160, Math.round(vv.height - 14)) + 'px';
  }
}

let _overlayHistoryDepth = 0;
let _suppressNextPop = false;
function _pushOverlayHistory(kind) {
  try {
    history.pushState({ fitnotesOverlay: kind, depth: ++_overlayHistoryDepth }, '');
  } catch (e) {}
}
function _popOverlayHistoryQuiet() {
  if (_overlayHistoryDepth > 0) {
    _overlayHistoryDepth--;
    _suppressNextPop = true;
    try { history.back(); } catch (e) { _suppressNextPop = false; }
  }
}

function closeModal(e, opts = {}) {
  if (e && e.target !== document.getElementById('modalBg')) return;
  const bg = document.getElementById('modalBg');
  const wasOpen = bg && bg.classList.contains('open');
  if (bg) bg.classList.remove('open');
  positionModalForViewport();
  _modalStack = [];
  _currentModalEntry = null;
  _oledConfirmCb = null;
  _oledPromptCb = null;
  _oledPromptCancelCb = null;
  _updateModalBackBtn();
  if (wasOpen && !opts.fromPop) _popOverlayHistoryQuiet();
}

function openConfirmModal({ title = 'Confirmar', icon = null, message = '', confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', danger = true, onConfirm }) {
  _oledConfirmCb = onConfirm;
  const hasBack = document.getElementById('modalBg').classList.contains('open');
  openModal(title, `
    <div style="font-size:13px;color:var(--muted);line-height:1.5;margin-bottom:2px">${esc(message)}</div>
    <div class="modal-foot">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="${hasBack ? 'modalGoBack()' : 'closeModal()'}">${esc(cancelLabel)}</button>
      <button class="chip-btn ${danger ? 'red' : 'green'}" style="flex:1.4;justify-content:center;padding:10px" onclick="runOledConfirm()">${esc(confirmLabel)}</button>
    </div>
  `, { key: 'oledConfirm_' + Date.now(), icon, push: hasBack });
}
function runOledConfirm() {
  const cb = _oledConfirmCb;
  _oledConfirmCb = null;
  closeModal();
  if (cb) cb();
}

function openPromptModal({ title = 'Ingresar valor', icon = null, label = '', help = '', unit = '', placeholder = '', defaultValue = '', inputType = 'text', inputMode = 'text', confirmLabel = 'Guardar', cancelLabel = 'Cancelar', reopenAfter = null, onConfirm }) {
  _oledPromptCb = onConfirm;
  _oledPromptCancelCb = reopenAfter;
  const hasBack = document.getElementById('modalBg').classList.contains('open');
  const inpHtml = unit
    ? `<div class="unit-in-wrap prompt-unit-wrap"><input id="oledPromptInput" type="${esc(inputType)}" inputmode="${esc(inputMode)}" value="${esc(defaultValue)}" placeholder="${esc(placeholder)}" onkeydown="if(event.key==='Enter'){event.preventDefault();runOledPrompt();}" /><span class="unit-in-sfx">${esc(unit)}</span></div>`
    : `<input id="oledPromptInput" type="${esc(inputType)}" inputmode="${esc(inputMode)}" style="width:100%;padding:10px;font-size:14px" value="${esc(defaultValue)}" placeholder="${esc(placeholder)}" onkeydown="if(event.key==='Enter'){event.preventDefault();runOledPrompt();}" />`;
  openModal(title, `
    ${label ? `<div class="field-lbl" style="margin-bottom:${help ? '2px' : '6px'}">${esc(label)}</div>` : ''}
    ${help ? `<div class="field-help" style="margin-bottom:8px">${esc(help)}</div>` : ''}
    ${inpHtml}
    <div class="modal-foot">
      <button class="chip-btn" style="flex:1;justify-content:center;padding:10px" onclick="cancelOledPrompt()">${esc(cancelLabel)}</button>
      <button class="chip-btn green" style="flex:1.5;justify-content:center;padding:10px" onclick="runOledPrompt()">${esc(confirmLabel)}</button>
    </div>
  `, { key: 'oledPrompt_' + Date.now(), icon, push: hasBack });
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
  const prevLocalSettings = { ...(state?.settings || {}) };
  await saveSafetyBackup(state);
  state = doMerge ? mergeStates(state, p.remote) : migrateState(p.remote);
  if (!doMerge) preserveLocalDeviceSettings(prevLocalSettings, state);
  recalculateAllExercisePRs(state);
  if (p.fileId) state.settings.driveJsonId = p.fileId;
  hasDrivePendingChanges = false;
  await idbSet(IDB_KEY, state);
  saveLocalMeta();
  invalidatePrevCache();
  closeModal();
  applyAppearance();
  applyWakeLock();
  renderAll();
  updateSyncBadge('ok', 'Drive OK');
  setDriveLog(`✓ Datos descargados desde Drive · ${formatTimeAR(Date.now())}`);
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
  if (action && action.label && action.onClick) {
    _toastActionCb = action.onClick;
    const existingSpan = el.classList.contains('has-action') ? el.querySelector('span') : null;
    const existingBtn = el.classList.contains('has-action') ? el.querySelector('button.toast-action-btn') : null;
    const btnHtml = `${action.icon ? svgIcon(action.icon, 13, 'current') : ''}<span>${esc(action.label)}</span>`;
    if (existingSpan && existingBtn) {
      existingSpan.textContent = msg;
      existingBtn.innerHTML = btnHtml;
    } else {
      el.innerHTML = `<span>${esc(msg)}</span><button class="toast-action-btn" onclick="runToastAction()">${btnHtml}</button>`;
    }
    el.classList.add('has-action', 'show');
    toastTimer = setTimeout(() => { el.classList.remove('show', 'has-action'); _toastActionCb = null; pendingPropagate = null; }, durationMs || 5200);
  } else {
    _toastActionCb = null;
    el.classList.remove('has-action');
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
  let recoveredFromBackup = false;
  try {
    const saved = await idbLoadState();
    if (isValidStateObject(saved)) {
      state = migrateState(saved);
      try {
        const prevBk = await idbGet(IDB_BACKUP_KEY);
        if (!prevBk || prevBk._backupDate !== todayISO()) {
          saveSafetyBackup(state);
        }
      } catch (bkErr) {}
      let needBootSave = _fullWorkoutsDirty;
      if (!state.settings._v218PrCleaned || !state.settings._v221PrCleaned || !state.settings._v2211PrCleaned || !state.settings._v229PrNo1rmCleaned || !state.settings._v230UniPrCleaned) {
        recalculateAllExercisePRs(state);
        state.settings._v218PrCleaned = true;
        state.settings._v221PrCleaned = true;
        state.settings._v2211PrCleaned = true;
        state.settings._v229PrNo1rmCleaned = true;
        state.settings._v230UniPrCleaned = true;
        needBootSave = true;
      }
      if (needBootSave) {
        await idbSaveStateIncremental(state, true);
        saveLocalMeta();
      }
    } else {
      const bk = await idbGet(IDB_BACKUP_KEY).catch(() => null);
      if (isValidStateObject(bk)) {
        state = migrateState(bk);
        recoveredFromBackup = true;
        await idbSet(IDB_KEY, state);
        saveLocalMeta();
      } else {
        state = unpackSeed();
        await idbSet(IDB_KEY, state);
        saveLocalMeta();
      }
    }
  } catch (e) {
    console.error('Boot IDB fallback:', e);
    try {
      const bk = await idbGet(IDB_BACKUP_KEY);
      if (isValidStateObject(bk)) {
        state = migrateState(bk);
        recoveredFromBackup = true;
      } else {
        state = unpackSeed();
      }
    } catch (e2) {
      state = unpackSeed();
    }
  }

  // Always open on TODAY's date, regardless of whether exercises are scheduled
  currentDate = todayISO();
  window._lastKnownTodayISO = currentDate;
  const cd = parseISO(currentDate);
  calYear = cd.getFullYear(); calMonth = cd.getMonth();

  applyAppearance();
  if (window.matchMedia) {
    const mqLight = window.matchMedia('(prefers-color-scheme: light)');
    const onSysThemeChange = () => { if (state?.settings?.themeMode === 'auto') applyAppearance(); };
    if (mqLight.addEventListener) mqLight.addEventListener('change', onSysThemeChange);
    else if (mqLight.addListener) mqLight.addListener(onSysThemeChange);
  }
  updateSyncBadge();
  applyWakeLock();
  if (typeof restorePersistedTimer === 'function') restorePersistedTimer();
  renderAll();
  if (recoveredFromBackup) showToast('Datos recuperados desde copia de seguridad interna ✓', null, 4500);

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
    const _onVV = () => { positionQuickStepper(); positionModalForViewport(); };
    window.visualViewport.addEventListener('resize', _onVV);
    window.visualViewport.addEventListener('scroll', _onVV);
  }
  // Lifecycle listeners: re-acquire wake lock, recalculate timer accurately, auto-export on hide/close only when changed
  if (!sessionClockInterval) sessionClockInterval = setInterval(tickSessionClock, 1000);
  tickSessionClock();

  window.addEventListener('popstate', () => {
    if (_suppressNextPop) { _suppressNextPop = false; return; }
    if (_overlayHistoryDepth > 0) _overlayHistoryDepth--;
    const oledEl = document.getElementById('oledSleep');
    if (oledEl && oledEl.classList.contains('active')) {
      wakeFromOledSleep({ fromPop: true });
      return;
    }
    const bg = document.getElementById('modalBg');
    if (bg && bg.classList.contains('open')) {
      if (_modalStack.length > 0) {
        modalGoBack();
        _pushOverlayHistory('modal');
      } else {
        closeModal(null, { fromPop: true });
      }
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      const nowToday = todayISO();
      const prevToday = window._lastKnownTodayISO || nowToday;
      if (nowToday !== prevToday) {
        window._lastKnownTodayISO = nowToday;
        if (currentDate === prevToday) {
          currentDate = nowToday;
          unlockedPastDates = {};
          const nd = parseISO(nowToday);
          calYear = nd.getFullYear(); calMonth = nd.getMonth();
          renderAll();
        }
      }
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

function syncTopbarTimerClass() {
  const topbar = document.querySelector('.topbar');
  if (!topbar) return;
  const active = typeof timer !== 'undefined' && timer.mode !== 'idle';
  topbar.classList.toggle('has-timer', active);
  const sleepBtn = document.getElementById('btnSleep');
  if (sleepBtn) {
    const showSleep = (currentTab === 'workout') || active;
    sleepBtn.style.display = showSleep ? '' : 'none';
  }
}

