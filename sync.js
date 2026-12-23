/* FitNotes+ v2.30.0 — sync.js (Settings, Changelog, CSV/JSON Backup & Google Drive FitNotes+ Folder Merge) */
/* -------------------- VIEW 5: SETTINGS, CSV EXPORT & GOOGLE DRIVE SYNC -------------------- */
function renderSettingsView() {
  const el = document.getElementById('view-settings');
  const prevScrollY = window.scrollY || 0;
  const s = state.settings;
  if (!['training', 'device', 'data'].includes(settingsSub)) settingsSub = 'training';
  const totalDays = Object.keys(state.workouts).length;
  let totalSets = 0, doneSets = 0;
  Object.values(state.workouts).forEach(bs => bs.forEach(b => b.sets.forEach(st => { totalSets++; if (st.done) doneSets++; })));

  let body = '';
  if (settingsSub === 'training') {
    const curBw = getBodyweightForDate(todayISO());
    body = `
      <div class="card">
        <div class="card-title">Sesión y estructura</div>
        <div class="field-row">
          <div style="display:flex;align-items:center;gap:6px">
            <div class="field-lbl">Escala de esfuerzo</div>
            <button class="help-q-btn" onclick="openEffortHelpModal()" title="Diferencia entre RIR y RPE">?</button>
          </div>
          <select onchange="state.settings.effortMode=this.value;markSettingsUpdated();persistState();renderWorkoutView();">
            <option value="RIR" ${s.effortMode==='RIR'?'selected':''}>RIR</option>
            <option value="RPE" ${s.effortMode==='RPE'?'selected':''}>RPE</option>
          </select>
        </div>
        <div class="field-row">
          <div>
            <div class="field-lbl">Tope de sesión</div>
            <div class="field-help">0 = sin tope</div>
          </div>
          <div class="unit-in-wrap">
            <input type="number" min="0" value="${s.sessionLimitMin || 0}" onchange="state.settings.sessionLimitMin=Math.max(0,+this.value||0);sessionWarnedDate='';markSettingsUpdated();persistState();tickSessionClock();" />
            <span class="unit-in-sfx">min</span>
          </div>
        </div>
        <div class="field-row">
          <div class="field-lbl">Peso corporal base (${fmtDec(curBw, 1)} kg)</div>
          <button class="chip-btn blue" onclick="openAddBodyMetricModal()">Actualizar</button>
        </div>
        <div class="field-row">
          <div class="field-lbl">Dividir en secciones</div>
          <button class="switch ${s.groupWarmupStretch?'on':''}" onclick="state.settings.groupWarmupStretch=!state.settings.groupWarmupStretch;markSettingsUpdated();persistState();renderSettingsView();renderWorkoutView();"></button>
        </div>
      </div>

      <div class="card">
        <div class="card-title">Descansos y temporizador</div>
        <div class="field-row">
          <div class="field-lbl">Descanso por defecto</div>
          <div class="unit-in-wrap">
            <input type="number" min="0" value="${s.defaultRestSec}" onchange="state.settings.defaultRestSec=Math.max(10,+this.value||90);markSettingsUpdated();persistState();" />
            <span class="unit-in-sfx">s</span>
          </div>
        </div>
        <div class="field-row">
          <div class="field-lbl">Aviso extra al pasarse</div>
          <div class="unit-in-wrap">
            <input type="number" min="0" value="${s.overtimeGraceSec}" onchange="state.settings.overtimeGraceSec=Math.max(5,+this.value||30);markSettingsUpdated();persistState();" />
            <span class="unit-in-sfx">s</span>
          </div>
        </div>
        <div class="field-row">
          <div class="field-lbl">Preparación del temporizador</div>
          <div class="unit-in-wrap">
            <input type="number" min="0" value="${s.exPrepSec ?? 5}" onchange="state.settings.exPrepSec=Math.max(0,+this.value||0);markSettingsUpdated();persistState();" />
            <span class="unit-in-sfx">s</span>
          </div>
        </div>
        <div class="field-row">
          <div class="field-lbl">Cambio de lado unilateral</div>
          <div class="unit-in-wrap">
            <input type="number" min="0" value="${s.uniSwitchSec ?? 5}" onchange="state.settings.uniSwitchSec=Math.max(0,+this.value||0);markSettingsUpdated();persistState();" />
            <span class="unit-in-sfx">s</span>
          </div>
        </div>
        <div class="field-row">
          <div class="field-lbl">Encadenar descanso tras temporizador</div>
          <button class="switch ${s.chainRestAfterExTimer?'on':''}" onclick="state.settings.chainRestAfterExTimer=!state.settings.chainRestAfterExTimer;markSettingsUpdated();persistState();renderSettingsView();"></button>
        </div>
      </div>
    `;
  } else if (settingsSub === 'device') {
    body = `
      <div class="card">
        <div class="card-title">Pantalla y alertas</div>
        <div class="field-row">
          <div class="field-lbl">Tema de la app</div>
          <div class="seg-inline">
            <button class="seg-in-btn ${(s.themeMode||'dark')==='dark'?'active':''}" onclick="setThemeMode('dark')">Oscuro</button>
            <button class="seg-in-btn ${s.themeMode==='light'?'active':''}" onclick="setThemeMode('light')">Claro</button>
            <button class="seg-in-btn ${s.themeMode==='auto'?'active':''}" onclick="setThemeMode('auto')">Auto</button>
          </div>
        </div>
        <div class="field-row">
          <div class="field-lbl">Contraste de texto</div>
          <div class="seg-inline">
            <button class="seg-in-btn ${s.contrastLevel==='soft'?'active':''}" onclick="setContrastLevel('soft')">Suave</button>
            <button class="seg-in-btn ${(s.contrastLevel||'normal')==='normal'?'active':''}" onclick="setContrastLevel('normal')">Normal</button>
            <button class="seg-in-btn ${s.contrastLevel==='high'?'active':''}" onclick="setContrastLevel('high')">Alto</button>
          </div>
        </div>
        <div class="field-row">
          <div class="field-lbl">Mantener pantalla encendida</div>
          <button class="switch ${s.wakeLockEnabled?'on':''}" onclick="toggleWakeLock();renderSettingsView();"></button>
        </div>
        ${(s.wakeLockEnabled && isEffectiveDarkTheme()) ? `
          <div class="field-row">
            <div class="field-lbl">Atenuación de pantalla (<span id="dimPctVal">${Math.round(s.oledDimOpacity*100)}%</span>)</div>
            <input type="range" min="0" max="0.72" step="0.01" value="${s.oledDimOpacity}" style="width:128px"
              oninput="state.settings.oledDimOpacity=+this.value;const lbl=document.getElementById('dimPctVal');if(lbl)lbl.textContent=Math.round(this.value*100)+'%';applyWakeLock();persistState(false);" />
          </div>
        ` : ''}
        <div class="field-row">
          <div class="field-lbl">Sonido y vibración</div>
          <button class="switch ${s.soundEnabled?'on':''}" onclick="state.settings.soundEnabled=!state.settings.soundEnabled;state.settings.vibrateEnabled=state.settings.soundEnabled;persistState(false);renderSettingsView();"></button>
        </div>
        <div class="field-row">
          <div class="field-lbl">Aviso de descanso en otra app</div>
          <button class="switch ${s.restNotifyEnabled?'on':''}" onclick="toggleRestBackgroundNotify();renderSettingsView();"></button>
        </div>
      </div>
    `;
  } else {
    body = `
      <div class="desktop-grid">
        <div class="card">
          <div class="card-title">
            <span>Google Drive (celular ↔ PC)</span>
            <button class="help-q-btn" onclick="openDriveGuideModal()" title="Cómo configurar Google Drive">?</button>
          </div>
          <div class="field-row">
            <div><div class="field-lbl">Sincronización automática</div><div class="field-help">Carpeta: FitNotes+ · Último: ${formatDateTimeAR(s.lastDriveSync)}</div></div>
            <button class="switch ${s.driveAutoSync?'on':''}" onclick="state.settings.driveAutoSync=!state.settings.driveAutoSync;persistState(false);renderSettingsView();"></button>
          </div>
          <div style="margin-top:8px">
            <div class="field-lbl" style="margin-bottom:4px">Gmail predeterminado</div>
            <input type="email" style="width:100%;font-size:12px" value="${esc(s.driveEmail||'')}" placeholder="tuemail@gmail.com"
              oninput="state.settings.driveEmail=this.value.trim();persistState(false);"
              onchange="state.settings.driveEmail=this.value.trim();persistState(false);" />
          </div>
          <div style="margin-top:8px">
            <div class="field-lbl" style="margin-bottom:4px">Google OAuth Client ID</div>
            <input type="text" style="width:100%;font-size:12px" value="${esc(s.driveClientId||'')}" placeholder="xxxxx.apps.googleusercontent.com"
              onchange="state.settings.driveClientId=this.value.trim();persistState(false);updateSyncBadge();" />
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
            <button class="chip-btn blue" onclick="connectAndSyncDrive('push')">${svgIcon('cloud', 14)} Subir</button>
            <button class="chip-btn" onclick="connectAndSyncDrive('pull')">${svgIcon('download', 14)} Descargar</button>
            <button class="chip-btn" onclick="openDriveSnapshotsModal()">${svgIcon('backup', 14)} Copias de seguridad</button>
            <button class="chip-btn red" onclick="resetDriveSyncLock()">${svgIcon('refresh', 14, 'current')} Reiniciar conexión</button>
          </div>
          ${lastDriveLog ? `<div id="driveStatusBox" style="margin-top:8px;padding:7px 9px;border-radius:8px;background:var(--surface2);border:1px solid var(--border);font-size:11.5px;color:var(--muted)">${esc(lastDriveLog)}</div>` : '<div id="driveStatusBox" style="display:none"></div>'}
        </div>

        <div class="card">
          <div class="card-title">Copia de seguridad local</div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:10px">
            <strong>${totalSets.toLocaleString('es-AR')} series</strong> (${doneSets.toLocaleString('es-AR')} ✓) · <strong>${totalDays} días</strong>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="chip-btn blue" onclick="exportCSV(false)">${svgIcon('download', 14)} Exportar CSV</button>
            <button class="chip-btn blue" onclick="exportBackupJSON()">${svgIcon('download', 14)} Exportar JSON</button>
            <label class="chip-btn" style="cursor:pointer">
              ${svgIcon('upload', 14)} Restaurar JSON
              <input type="file" accept=".json" style="display:none" onchange="restoreBackupJSON(this)" />
            </label>
          </div>
          <div id="safetyBackupRescueSlot"></div>
        </div>

        <div class="card span-2">
          <div class="card-title">
            <span>Aplicación</span>
            <span class="mini-tag" style="color:var(--ink-blue)">FitNotes+ v2.30.0</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="chip-btn blue" onclick="checkAppUpdateNow()">${svgIcon('refresh', 14)} Buscar actualización</button>
            <button class="chip-btn" onclick="openChangelogModal()">${svgIcon('changelog', 14)} Ver historial de versiones</button>
          </div>
        </div>
      </div>
    `;
  }

  el.innerHTML = `
    <div class="seg-tabs">
      <button class="seg-btn ${settingsSub==='training'?'active':''}" onclick="setSettingsSub('training')">Entrenamiento</button>
      <button class="seg-btn ${settingsSub==='device'?'active':''}" onclick="setSettingsSub('device')">Dispositivo</button>
      <button class="seg-btn ${settingsSub==='data'?'active':''}" onclick="setSettingsSub('data')">Datos</button>
    </div>
    ${body}
  `;
  if (settingsSub === 'data') populateSafetyBackupRescueSlot();
  if (prevScrollY > 0 && Math.abs((window.scrollY || 0) - prevScrollY) > 2) window.scrollTo(0, prevScrollY);
}

async function populateSafetyBackupRescueSlot() {
  const slot = document.getElementById('safetyBackupRescueSlot');
  if (!slot) return;
  try {
    const bk = await idbGet(IDB_BACKUP_KEY);
    if (!isValidStateObject(bk)) return;
    let bkSets = 0;
    Object.values(bk.workouts || {}).forEach(bs => bs.forEach(b => bkSets += (b.sets || []).length));
    const bkDate = bk._backupDate ? formatDateDMY4(bk._backupDate) : formatDateTimeAR(bk.updatedAt);
    slot.innerHTML = `
      <div style="margin-top:10px;padding-top:9px;border-top:1px solid var(--line-hair);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <div style="font-size:11.5px;color:var(--muted)">Copia de seguridad automática: <strong>${esc(bkDate)}</strong> (${bkSets.toLocaleString('es-AR')} series)</div>
        <button class="chip-btn amber" style="padding:5px 9px;font-size:11.5px" onclick="restoreSafetyBackupNow()">${svgIcon('undo', 13, 'current')} Restaurar copia</button>
      </div>
    `;
  } catch (e) {}
}

async function restoreSafetyBackupNow() {
  const bk = await idbGet(IDB_BACKUP_KEY).catch(() => null);
  if (!isValidStateObject(bk)) { showToast('No hay copia automática disponible'); return; }
  let bkSets = 0;
  Object.values(bk.workouts || {}).forEach(bs => bs.forEach(b => bkSets += (b.sets || []).length));
  const bkDate = bk._backupDate ? formatDateDMY4(bk._backupDate) : formatDateTimeAR(bk.updatedAt);
  openConfirmModal({
    title: 'Restaurar copia automática',
    icon: 'backup',
    message: `¿Restaurar la copia interna del ${bkDate} (${bkSets.toLocaleString('es-AR')} series)? Se conservará tu configuración local y de Google Drive.`,
    confirmLabel: 'Restaurar copia',
    danger: true,
    onConfirm: async () => {
      const prevLocalSettings = { ...(state?.settings || {}) };
      const next = migrateState(JSON.parse(JSON.stringify(bk)));
      preserveLocalDeviceSettings(prevLocalSettings, next);
      recalculateAllExercisePRs(next);
      state = next;
      await idbSet(IDB_KEY, state);
      saveLocalMeta();
      invalidatePrevCache();
      applyAppearance();
      applyWakeLock();
      renderAll();
      showToast(`Copia interna restaurada (${bkSets.toLocaleString('es-AR')} series) ✓`);
    }
  });
}

function setSettingsSub(sub) {
  settingsSub = sub;
  renderSettingsView();
  scrollToTopInstant();
}

function openChangelogModal() {
  const releases = [
    {
      v: 'v2.30.0',
      items: [
        'Íconos vectoriales unificados y colores coherentes en Modo entrenamiento (OLED): todos los controles de reproducción, pausa, parada, deshacer, reabrir, reemplazar, desvincular y progresión pasan a SVG monocromático fino (sin emojis azules de Android). En OLED, Iniciar / Reanudar queda en verde, Pausar en ámbar y Finalizar serie en rojo suave siguiendo la lógica del resto de la app.',
        'Barra de sesión, barra de descanso y tarjetas: botón Finalizar sesión completo con reloj apilado sobre el horario de inicio; barra de descanso sin rayito duplicado (tocá la cabecera del reloj para abrir OLED); ajuste de máquina sin ícono de alfiler; Pendiente y Velocidad en cardio con palabras completas en sublíneas indivisibles; botones rápidos de descanso (0 s–3:00) sumados al Editor de rutinas (en línea) y a Editar ejercicio.',
        'Metas ampliadas y PRs unilaterales independientes: se suman Meta de tiempo (conectada a Listos para subir carga cuando aplica) y Meta de distancia en ejercicios configurables; los ejercicios con Izq/der calculan y otorgan PR Carga, PR Reps y PR Tiempo por separado para cada lado.',
        'Diagnóstico, historiales y listados más livianos: se quitan los botones de editar en Diagnóstico, Asimetrías sube encima de Duración, Ejercicios más salteados muestra Top 5 (+ Ver todos) y Fatiga separa carga semanal del promedio en dos líneas. Historial del ejercicio (renombrado) y Últimas mediciones muestran 8 registros iniciales, Copiar día 8 días, Historial de versiones las últimas 4 y los buscadores 25 ejercicios iniciales.',
        'Correcciones técnicas: unilaterales por tiempo de un solo lado sin texto duplicado ni asimetría falsa del 100 %, carga network-first de index.html en el Service Worker, recálculo de PRs y metadatos en fusión silenciosa de Drive, corrección de margen inferior en modales con formulario interno y limpieza de restos de autoSeq.'
      ]
    },
    {
      v: 'v2.29.0',
      items: [
        'Nuevo modelo de temporizador y Modo entrenamiento OLED: se elimina el interruptor «Temporizador automático»; todo ejercicio por tiempo (excepto Natación y Boulder) corre cuenta regresiva en OLED y marca la serie completada (✓) automáticamente al llegar a 00:00. Encadena sin frenar en Elongación, en ejercicios con descanso 0 s y entre ejercicios por tiempo consecutivos dentro de una superserie, frenando al llegar a un ejercicio de peso o a un descanso (> 0 s). En unilaterales sin tiempo en el segundo lado se omite Cambio de lado.',
        'Superseries y controles en Modo entrenamiento: al tocar Finalizar serie en un ejercicio manual que no es el último de la ronda, arranca directo el siguiente ejercicio de esa ronda; corrección del contador repetido (muestra Ronda X/Y en ejercicios sueltos y directo pos/total en secuencias de 1 serie por ejercicio como Elongación); controles de peso, repeticiones y RIR/RPE apilados en 3 filas separadas.',
        'Barra superior y modales con pie fijo: se retira el badge de versión de la barra superior (queda en Ajustes → Datos → Aplicación), el acceso derecho pasa a la píldora Entrenar y el pie de acción de los modales (Guardar / Eliminar / Cancelar) queda fijo abajo al scrollear formularios largos.',
        'Métricas de cardio/deporte y PRs concretos: el bloque Más métricas se despliega automáticamente en Cardio y deportes, Velocidad suma selector de unidad (km/h, esc/min para escaladora, nivel y rpm) con soporte en Progreso y columna SpeedUnit en CSV, y se retira el PR de 1RM estimado dejando únicamente PR Carga, PR Reps y PR Tiempo (con recálculo automático del historial).'
      ]
    },
    {
      v: 'v2.28.2',
      items: [
        'Normalización del historial bajo versionado semántico estricto (MAYOR.MENOR.PARCHE): renumeración completa de las versiones previas (v2.1.0 a v2.28.1, equivalente a la anterior v2.21.5) para diferenciar versiones menores con funciones nuevas o rediseños (2.x.0) de parches de corrección, pulido o refactorización (2.x.y).'
      ]
    },
    {
      v: 'v2.28.1',
      items: [
        'Sesión, tacto y controles: corrección del solapamiento táctil entre ✓ y ••• (prioridad para completar serie y recorte del área superior de •••); barra rápida de peso/reps sin botón ✓ (se cierra al tocar afuera); menú ⋮ de ejercicio sin círculo de color y con Primario y Secundario(s) en líneas separadas; selector de RPE en orden ascendente (6 a 10) en Sesión y Modo entrenamiento.',
        'Modo entrenamiento OLED y temporizador de Elongación: Serie X: peso × reps en una sola línea, peso y reps juntos en la primera fila de controles y RIR/RPE en su propia línea abajo; corrección del fallo recursivo que dejaba el descanso de Elongación detenido en 00:00 sin iniciar el ejercicio siguiente, persistencia en todas las fases, pausa entre estiramientos tomada de Preparación del temporizador y descanso individual oculto en Elongación (Sesión, Rutinas y Editar ejercicio).',
        'Superseries y propagación: descanso unificado a nivel de superserie en el editor de rutinas (oculto en cada integrante y sincronizado también en Sesión, oculto en Natación/Boulder); corrección del botón Aplicar en ejercicios unilaterales y superseries (toque confiable al editar el lado D, preservado al marcar ✓ en superseries, protección del lado opuesto en el stepper y separación entre aproximaciones W y series efectivas).',
        'Glosario unificado en toda la app: Eliminar para borrados definitivos, Quitar para sacar del día o superserie, Agregar y Vincular sin sinónimos mezclados, Copiar y Traer a Extras, Subir / Descargar / Reiniciar conexión / Exportar JSON / Restaurar copia en Ajustes → Datos, y acciones Iniciar / Finalizar con avisos neutros (Preparación y Cambio de lado) en cronómetros y Modo entrenamiento.'
      ]
    },
    {
      v: 'v2.28.0',
      items: [
        'Sesión, tarjetas y descanso: descanso unificado en un único botón al pie (sin chip arriba y oculto en Natación/Boulder) que despliega Descanso de hoy justo debajo con botón Iniciar; cabeceras despejadas sin grupo muscular ni Izq/Der; menús ⋮ limpios con grupo principal y secundarios debajo del nombre; barra inferior simétrica (Editar sesión / Sesión + Nota del día) con modal organizado en Ejercicios y Rutinas y Borrar ejercicios del día con confirmación, sincronización en Drive y Deshacer; nota visible también en días pasados vacíos.',
        'Campos y formularios: unidades (s, min, kg, %) integradas adentro de los inputs en Ajustes, Editar ejercicio, Editor de rutina, Descanso de hoy y Corporal; etiquetas sin paréntesis redundantes; eliminación de prefijos (+, ?, ⋮, , ) en títulos de modales; paridad de buscadores (✕ en vivo, Mostrar todos y + Crear ejercicio) en Reemplazar ejercicio, Editor de rutina y Sumar a superserie.',
        'Correcciones funcionales y de datos: ±1 rep en Modo entrenamiento OLED ahora actualiza ambos lados en unilaterales; guardado atómico al final de toggleSetDone(); actualización de dayMeta.updatedAt al finalizar sesión; reloj en vivo oculto en días futuros; limpieza de motivo pendiente al terminar por temporizador automático; actualización de Progreso al eliminar ejercicio del catálogo y conteo de sesiones sin aproximaciones W; SupersetRound efectivo en CSV; historial completo para superseries musculares en Entrada en calor; importador IA con soporte para izq/der.',
        'Ortografía, vocabulario y pulido visual: unificación de mayúsculas/minúsculas según normas del español sin puntos en abreviaturas (izq, der, vs, Ej:), PRs con s minúscula, Boulder en toda la interfaz (compatible con historial en Escalada), piso tipográfico de 11,5 px, notas OLED sin emojis de color, últimos estilos inline migrados a CSS y pies de modal unificados con .modal-foot.'
      ]
    },
    {
      v: 'v2.27.1',
      items: [
        'Resumen del día y sesión: Faltaron sin contador en título ni (hechas/totales), con viñetas (•) tanto en Faltaron (rojo) como en PRs (ámbar); series efectivas numeradas desde 1 ignorando aproximaciones W en superseries, ejercicios sueltos, detalle, Modo entrenamiento e Historial; botón Nota siempre en su propia fila inferior; etiqueta Temporizador eliminada dejando solo Temporizador al pie; Motivo pendiente movido adentro del menú ⋮.',
        'Limpieza de pantallas y detalle funcional: se quitan contadores entre paréntesis en Tus rutinas, Catálogo, Categorías (y subtítulos), Progreso, Composición corporal, Resumen (Diagnóstico), Integrantes y orden, Aplicar a todos los pendientes e Importar con IA; Categorías muestra solo la cantidad de ejercicios; Sin usar se oculta cuando es 0; en Corporal el campo suelto Peso corporal base solo aparece cuando aún no hay mediciones.',
        'Coherencia visual, íconos y vocabulario: títulos de tarjetas sin ícono en formato oración, regla única de colores en botones, botones de acción sin tilde ✓, menús neutros, subtítulos internos unificados, tokens --ink-* y clases CSS semánticas; auditoría completa de íconos (changelog, clock vs. stopwatch, bolt exclusivo para Modo entrenamiento, upload/download, archive, refresh e history); unificación bajo Copia(s) de seguridad, Historial de versiones, Izq/Der, −1/+1 rep, Boulder y cierre del paréntesis en Modo entrenamiento OLED.',
        'Depuración interna: eliminación de código JavaScript sin uso, 9 clases CSS huérfanas y fusión de 3 selectores duplicados.'
      ]
    },
    {
      v: 'v2.27.0',
      items: [
        'Resumen del día: el bloque Faltaron (título, subtítulos de motivo y cada ejercicio en su propia línea, agrupados por motivo) se muestra completo en rojo, y PRs unifica título y récords en ámbar; además Vincular rutina respeta el candado en días pasados bloqueados.',
        'Pendientes vinculados e híbrido en Diagnóstico: al traer pendientes a Extras se vincula el origen para descontar esas series de las pendientes del día original dentro de la misma semana en Músculos (sin doble conteo), ocultar los ya traídos en el modal de Pendientes, evitar marcarlos como salteados si se completan después y mostrar el nuevo subbloque «Pasados de día con frecuencia (≥2)» en Diagnóstico y en el texto para la IA.',
        'Menús, accesos y orden: menús ⋮ reordenados (con «+ 1 serie solo a este ejercicio»), eliminación de botones redundantes (+ Serie en superserie, Nota al pie si ya existe nota arriba, Copiar día suelto en día pasado vacío, + Ejercicio por sección, Importar en Ejercicios, Borrar en editor de rutina y enlace CSV en Importar), switch «Precargar estructura y pesos previos» movido al selector de ejercicios, Meta semanal editable en Categorías, menú rápido en la píldora de Google Drive, botón Modo entrenamiento contextual, Ajustes → Entrenamiento dividido en 2 tarjetas y Atenuación de pantalla condicional.',
        'Estabilidad móvil, Drive y datos: gesto Volver de Android para modales y Modo entrenamiento, temporizador persistido si Android suspende la pestaña, notificaciones de descanso vía Service Worker, sw.js versionado con fallback offline, chequeo real de conexión en Buscar actualización, IndexedDB en cola sin condición de carrera, fusión automática previa al subir a Drive, respeto de notas/horarios borrados al sincronizar, rescate de copia automática en Ajustes → Datos, Opción B (casillas para incluir Extras/Otras) con tiempos I/D al guardar/actualizar rutinas, recálculo de PRs al editar propiedades, columnas LeftTime/RightTime en CSV y unificación interna de cálculos.'
      ]
    },
    {
      v: 'v2.26.0',
      items: [
        'Precarga fiel de rutinas y día vacío: en hoy o días futuros vacíos aparecen directo tus rutinas activas en 1 toque; al cargar una rutina se respeta la cantidad de series efectivas de la plantilla (completando o recortando según corresponda y conservando aproximaciones W aparte); Copiar día sale de la barra inferior y pasa al menú Rutinas.',
        'Regla unificada de series: en Sesión (barra superior, secciones, tarjetas y superseries) cuentan todas las series del checklist del día incluyendo W; en Análisis (Músculos, Diagnóstico, Progreso), PRs y RIR/RPE las series W, Movilidad y Elongación quedan excluidas, mientras que los ejercicios de grupos musculares en Entrada en calor (series E/D/M/F) pasan a contar igual que Entrenamiento.',
        'Scroll y buscadores: cambiar de fecha (‹, › o Hoy) vuelve siempre arriba de todo, interactuar en la misma pantalla preserva el scroll vertical, y los buscadores de + Agregar ejercicio, Reemplazar ejercicio y Editor de rutina suman botón ✕ en vivo, botón fijo + Crear ejercicio y Mostrar todos.',
        'Ajustes → Datos y catálogo: nueva tarjeta Aplicación (versión, Buscar actualización y Ver historial de versiones), rutinas sin círculos de colores, sección por defecto en Ejercicios, separación de archivadas en Vincular rutina, limpieza general de abreviaturas y piso de tipografía secundaria en 11,5 px.',
        'Persistencia y sincronización: guardado incremental reforzado en IndexedDB (PRs en fechas previas, cargar rutina, deportes, temporizador y superseries), orden de Rutinas y Categorías sincronizado en Google Drive, CSV en orden visual real y limpieza de código muerto.'
      ]
    },
    {
      v: 'v2.25.0',
      items: [
        'Sesión minimalista y controles inline: cabecera siempre fija arriba, bloque superior sin íconos internos con candado en la fila superior y faltantes agrupados por color, superseries sin contar series de aproximación (W), barra inferior reordenada (Rutinas · Copiar día · + Ejercicio · Pendientes · Nota) y tiras inline en tarjeta para descanso de hoy y motivo pendiente.',
        'Calendario simplificado: vista previa en 3 líneas (fecha + Ir al día ›, rutina o Sesión libre y actividades) con círculos llenos (●) para ejercicios completos y vacíos (○) para pendientes.',
        'Rutinas, Ejercicios y Categorías unificadas: tocar fila abre edición directa, arrastre (≡) en Rutinas y Categorías, archivado de rutinas (Archivadas) para conservar ciclos previos sin renombrar ni generar conflictos, bloques separados de Grupos musculares vs. Actividades, formulario de ejercicios en 3 bloques (con Temporizador automático y Descanso 0 s = continuo / EMOM) y corrección de bugs al renombrar/fusionar ejercicios o reasignar categorías.',
        'Importación y exportación con IA unificada (solo texto plano): un único modal accesible desde Rutinas y Ejercicios para copiar prompt + catálogo + historial condensado (Solo catálogo · 1M · 2M · 3M · 6M) y pegar en 1 toque rutinas y/o ejercicios nuevos con músculos secundarios (sec:), métricas y archivado automático opcional de rutinas anteriores.',
        'Análisis renovado: Músculos anclado a hoy con promedio móvil de 28 días desde el último día completo ÷ 4; Progreso con tope Epley en 1RM, tiempos I/D formateados en m:ss / h:mm y KPIs adaptados; Corporal en un solo gráfico con chips, deltas por período y edición táctil; Diagnóstico sin tarjeta duplicada de Alertas accionables, ventana en meses y 5 correcciones de cálculo.',
        'Ajustes en 3 subpestañas (Entrenamiento · Dispositivo · Datos), limpieza de microcopy redundante, guardado incremental por día en IndexedDB, PRs realistas en ejercicios con peso corporal y limpieza de código muerto.'
      ]
    },
    {
      v: 'v2.24.0',
      items: [
        'Cabecera única en Sesión (orden lógico: Rutina → Actividades y tiempo con distancia/tiempo en Natación y tiempo en Escalada → Series y porcentaje → Faltaron con motivo → PRs por línea → Nota): se eliminan la segunda tarjeta «Resumen del día» y el conteo/rutina repetidos al pie, y en sesiones finalizadas o pasadas el resumen scrollea con las tarjetas.',
        'Días vacíos rediseñados: los días pasados sin actividad muestran solo el aviso limpio (sin lista de rutinas), y hoy o días futuros vacíos arrancan con Copiar un día anterior en 1 toque; el menú Rutinas al pie queda simplificado en 3 opciones (Actualizar · Guardar como nueva · Cargar otra).',
        'Pendientes a Extras ahora incluye arriba una barra horizontal deslizable para recorrer únicamente fechas anteriores con ejercicios pendientes (y sale de adentro de Copiar día).',
        'Terminología y Modo entrenamiento: se reemplaza «Manos libres» por «Temporizador» en toda la app y «TRABAJO» en OLED por el nombre directo del ejercicio («En curso» en la barra superior).',
        'Orden visual real (secciones + drag & drop) unificado en Copiar día, Guardar/Actualizar rutina, Cargar rutina, Pendientes a Extras, vista previa de Calendario y fusión de Google Drive.',
        'Navegación y scroll sin fricción: preservación global de scroll en modales, tildes sin redibujar al copiar día o cargar rutina, preservación de búsqueda al cambiar sección en + Agregar ejercicio, reset simétrico (terminados colapsados / pendientes expandidos) al cambiar de fecha y re-bloqueo automático de días pasados al cambiar de fecha o salir de Sesión.',
        'Limpieza de duplicaciones: se quita + Serie del pie de superseries (queda solo + Ronda), se unifica el modal viejo de superserie con , se depuran Actualizar rutina, Horarios de la sesión, Ajustes de Drive, alertas de Diagnóstico y el ítem de ajuste repetido en ⋮.'
      ]
    },
    {
      v: 'v2.23.0',
      items: [
        'Paleta de modo oscuro rediseñada en 5 familias serenas + gris sobre fondo carbón (#0c0f14, reservando negro puro para Modo entrenamiento OLED) e íconos adaptativos; contraste Suave recalibrado para atenuar acentos sin bajar el brillo general.',
        'Barra superior y Resumen del día reorganizados: el horario (HH:MM–HH:MM) ahora vive arriba junto a Gym seguido de Natación/Escalada, y la tarjeta de resumen abajo queda compacta (series, actividad, PRs y nota sin duplicar el banner superior).',
        'Cabecera al scrollear sin rebote ni parpadeo: al bajar oculta título y fecha, y oculta también el tiempo general de sesión únicamente cuando hay un temporizador activo.',
        'Auto-foco al colapsar: al completar la última serie de un ejercicio o una superserie, la vista se desplaza suavemente al encabezado del siguiente bloque o superserie pendiente.',
        'Edición rápida de ajuste () y modales adaptados al teclado virtual (visualViewport) para que nunca tape el botón Guardar, con soporte para confirmar apretando Enter.',
        'Series de aproximación (W) sin selector ni marca de RIR/RPE (en tarjetas, historial y OLED) y corrección de escala RIR→RPE al copiar día, sumar series nuevas o vaciar un valor anterior.',
        'Historial y progreso sacado de ⋮ y movido al pie tocable de cada tarjeta (en Entrada en calor y Elongación sin Última/Máx, mostrando solo Historial ›).',
        'Diagnóstico y ergonomía: tope Epley de 15 reps en Estancados, criterio unificado con Meta (repRange) en Listos para subir carga, asimetrías I/D también para ejercicios unilaterales por tiempo, áreas táctiles ampliadas (~40–42 px) y pila de Deshacer de hasta 5 pasos (incluyendo horarios de deporte).'
      ]
    },
    {
      v: 'v2.22.0',
      items: [
        'Backups automáticos en Google Drive cada 3 días conservando las últimas 6 copias; al abrir Backups destaca el último por defecto arriba con fecha y hora exactas y ofrece los anteriores en una lista desplegable.',
        'Deshacer ampliado (guardando también horarios y metadatos del día): ahora protege cargar rutina, copiar día, traer Pendientes a Extras, reemplazar ejercicio y editar o borrar horarios de sesión.',
        'Diagnóstico calibrado a tu historial real: compara los últimos 7 días contra tu promedio semanal previo (últimas 6–7 semanas) en Tirón/Escalada y Empuje/Natación, mostrando el promedio al lado de cada dato.',
        'Tipografía secundaria más legible (piso subido a 11,5–12 px en ayudas, calendario, tarjetas y diagnósticos sin alterar las filas de carga de 1 línea).',
        'Menos modales encadenados: cambio de sección integrado en chips dentro del menú ⋮ y menú unificado de superserie con + Serie por integrante y cambio de sección inline.',
        'Modo entrenamiento (OLED): control compacto de peso [− | ±2,5 | +] en la misma fila que permite rotar el salto entre 1,25, 2,5 y 5 kg tocando el valor central.'
      ]
    },
    {
      v: 'v2.21.0',
      items: [
        'Barra de duración en formato legible (Opción A: Gym 1h 11m · Natación 20m / Escalada 2h), sin rango horario en el día de hoy finalizado y con ocultamiento automático del título al scrollear hacia abajo (Variante A).',
        'Tarjeta «Resumen del día» directa arriba al cerrarse la sesión (sin botón extra ni en la barra superior), mostrando duración, horario editable, series, actividades, PRs y nota.',
        'Limpieza automática de marcas PR duplicadas heredadas al iniciar en la nueva versión y parámetro de versión en scripts/estilos para evitar mezclas de caché.',
        'Atenuador de pantalla aplicado únicamente en Modo Oscuro, zoom habilitado en viewport, mejor ergonomía táctil, aviso opcional de descanso al cambiar de app y botón «Buscar actualización» en Ajustes.'
      ]
    },
    {
      v: 'v2.20.0',
      items: [
        'Sincronización granular con Google Drive: cada ejercicio tiene ID propio, marca de tiempo y tombstone de borrado; si editás pesas en el celular y natación o notas en la PC el mismo día, ambos bloques se combinan sin pisarse.',
        'Preferencias de entrenamiento sincronizadas (metas semanales de músculos, descansos, peso base, RIR/RPE) manteniendo tema, contraste, atenuación y pantalla encendida locales por dispositivo; token OAuth solo en sessionStorage.',
        'PRs consistentes y reactivos: se recalculan automáticamente al editar peso, reps, tiempo, tipo W/E o borrar series/sesiones (sin dejar trofeos falsos ni perder marcas) y se aplica tope de 15 repeticiones al 1RM estimado (Epley).',
        'CSV limpio para Excel: ActivityTotalTime se exporta únicamente en la primera fila de cada bloque de Natación o Escalada para evitar multiplicar duraciones al sumar.',
        'Detección de Natación y Escalada exclusivamente por categoría (se eliminan reglas por palabras en el nombre del ejercicio).',
        'Diagnóstico sin datos inventados: ya no rellena sesiones sin tiempo con 60 o 120 minutos ficticios; suma solo minutos reales e indica aparte cuántas sesiones no tenían tiempo cargado.',
        'Service Worker en modo stale-while-revalidate (apertura instantánea desde caché incluso sin señal en el gimnasio) y respaldo de seguridad interno automático en IndexedDB con recuperación automática.'
      ]
    },
    {
      v: 'v2.19.0',
      items: [
        'Pestaña Rutinas reordenada a Rutinas · Ejercicios · Categorías (abriendo directo en Rutinas) y formulario de ejercicio nuevo con todas las métricas destildadas por defecto.',
        'Ajuste de máquina () editable en 1 toque desde la tarjeta o desde ⋮; en superseries se muestra solo en el encabezado de cada integrante y nunca repetido en las rondas.',
        'Corrección de scroll automático en superseries: descuenta la altura real de la barra superior fija (sesión + descanso) para no tapar el ejercicio siguiente.',
        '+ Aproximación movido al menú ⋮ e inserta 1 sola serie W en blanco y editable al principio de todo; corrección de PR duplicados en la misma sesión.',
        'Natación y Escalada reemplazan Turno independiente por la caja Tiempo total (H:mm) independiente del gimnasio y exportada en columna propia del CSV (ActivityTotalTime); en Natación el selector de Estilo ahora comparte fila con Distancia y Tiempo.',
        'Días anteriores simplificados en la barra superior: muestran duración en H:mm (+ natación/escalada si hubo) y botón de candado cerrado/abierto.',
        'Cajas numéricas vacías completan automáticamente con 0 al salir del campo y corrección de pérdida de foco en el selector RIR/RPE en Modo entrenamiento.',
        'Código de colores unificado entre barra de temporizador y Modo entrenamiento OLED (Preparate ámbar · Trabajo verde · Descanso azul · Cambio de lado violeta · Excedido rojo), segundos en color apagado en OLED, texto simplificado "Descanso" y simplificación general a 5 familias cromáticas + gris.'
      ]
    },
    {
      v: 'v2.18.0',
      items: [
        'Modo claro y modo oscuro (Oscuro · Claro · Auto) en Ajustes → Pantalla y alertas, con paleta completa recalibrada para fondo claro (superficies, bordes, badges, barra de descanso, historial y gráficos SVG), manteniendo la pantalla de Modo entrenamiento siempre en negro OLED.',
        'Contraste de tipografía suavizado por defecto en ambos temas más selector de 3 niveles (Suave · Normal · Alto) en Ajustes → Pantalla y alertas.',
        'Deslizador fluido de 1 % en 1 % en Atenuación de pantalla (se eliminan los saltos de a 4 %).',
        'Scroll automático al inicio al cambiar entre pestañas principales y subpestañas internas.',
        'Botón "Nota" reubicado al final de la barra de acciones del día (después de "Pendientes a Extras") para separarlo de los controles de ejercicios y rutinas.',
        'En Categorías se reemplaza "Volumen semanal" por "Grupo muscular" (y se alinean las referencias residuales con la pestaña Músculos).'
      ]
    },
    {
      v: 'v2.17.2',
      items: [
        'Historial de ejercicios con diferenciación visual clara para registros no realizados (en el modal de Historial y en Análisis → Progreso): las sesiones sin completar muestran borde rojo atenuado, badge "No hecho", el motivo de omisión si fue cargado y las series tachadas con ✕; las sesiones parciales destacan el avance en ámbar y tachan solo las series sin hacer.'
      ]
    },
    {
      v: 'v2.17.1',
      items: [
        'Tarjetas de sesión más limpias: el acceso a "Historial y progreso" pasa al menú ⋮ en todos los ejercicios (sueltos y en superserie) y "+ Ejercicio" pasa al pie de cada sección desplegada.',
        'Fechas inteligentes en "Última" y "Máx": muestran dd/mm cuando corresponden al año en curso y dd/mm/aa cuando son de un año anterior.',
        'Análisis → Progreso y Diagnóstico: eje X en formato dd/mm/aaaa, selección automática del último ejercicio entrenado, buscador ocultando ejercicios sin registros por defecto (con opción de verlos) y filtro de recencia de 4 semanas en estancamientos y listos para subir carga.',
        'La pestaña Rutinas abre directamente en Ejercicios (primera subpestaña), y la exportación CSV mantiene todas las series con Completed (YES/NO) y el motivo legible en SkipReason.'
      ]
    },
    {
      v: 'v2.17.0',
      items: [
        'Vincular o cambiar rutina en días ya realizados (incluso días pasados bloqueados o huérfanos en "Sesión libre"): disponible en 1 toque desde el chip del pie de sesión, desde el menú Rutinas y directo desde la vista previa del Calendario, sugiriendo primero las rutinas con más ejercicios coincidentes y sin modificar los ejercicios del día ni la plantilla.',
        'Al usar "Copiar día", el día destino ahora hereda automáticamente la rutina del día origen cuando no tenía una asignada, evitando que queden sesiones huérfanas.'
      ]
    },
    {
      v: 'v2.16.0',
      items: [
        'Gráficos con ejes compactos de abscisas (X) y ordenadas (Y) en Músculos, Progreso y Corporal, rango inicial en 3M por defecto y selector temporal (1S a Todo) agregado también a Composición corporal.',
        'Tiradores de arrastre (≡) movidos al borde derecho en tarjetas de sesión, superseries (abiertas y colapsadas), orden interno de superseries y editor de rutinas.',
        'Importador de rutinas preparado para Gemini: botón para copiar las instrucciones exactas (con tus categorías activas, repeticiones, tiempos, descansos, superseries SS-A/SS-B, unilateral I/D, lastre/asistido y manos libres), limpieza de bloques de código y vista previa antes de importar sin sobrescribir datos ni cargar en un día.',
        'Navegación más limpia: pestaña "Volumen" renombrada a "Músculos", subpestañas de Rutinas reordenadas a Ejercicios · Categorías · Rutinas, acciones de rutina al pie de la sesión agrupadas en un único menú "Rutinas" y limpieza de abreviaturas residuales.'
      ]
    },
    {
      v: 'v2.15.0',
      items: [
        'Manos libres unificado: se retiran "Secuencia" y "Auto" en favor de "Modo manos libres" / "Manos libres" (rayo cian). El botón de una tarjeta corre solo ese ejercicio o superserie y frena; el botón del encabezado encadena todos los manos libres de la sección sin cortarse ante ejercicios manuales. En Elongación se quitan la etiqueta y el botón repetidos de cada tarjeta, manejando todo desde el encabezado.',
        'Controles −15s / +15s integrados directo en la pantalla negra OLED (Modo entrenamiento) durante descansos y cuentas regresivas activas, sin salir de la vista.',
        'Criterio unificado de Máx y comparación en ejercicios lastrados y asistidos usando peso efectivo (peso corporal ± lastre/asistencia) en tarjetas, historial, PRs, Progreso y Diagnóstico.',
        'Análisis renovado: gráfico táctil semanal de 8 semanas en Volumen (Total o por músculo con línea de meta) y tarjeta de Alertas accionables en Diagnóstico con accesos directos a Progreso, Historial, Edición y Volumen.',
        'Copia de seguridad semanal rotativa en Google Drive (últimos 4 snapshots en FitNotes+) con visor y restauración segura desde Ajustes → Datos y Drive, más protección contra doble toque en la píldora superior de Drive.',
        'Limpieza final de nombres de íconos (icon.svg, icon-192.png, icon-512.png) y manifiesto con entradas separadas any / maskable.'
      ]
    },
    {
      v: 'v2.14.2',
      items: [
        'Botón de Google Drive en la barra superior: ahora siempre sube a la nube en 1 toque cuando Drive ya está configurado (solo abre Ajustes si está en modo Local).',
        'Versión en la barra superior como texto fijo (el historial de cambios queda únicamente en Ajustes → Ver historial de versiones).',
        'Íconos de acceso a Modo entrenamiento (barra superior y barra de descanso) en amarillo claro (#fcd34d), manteniendo los indicadores Auto / manos libres en cian.',
        'Reordenamiento unificado 100 % con arrastre (≡): se quitaron todas las flechas subir / bajar de tarjetas de sesión, editor de rutinas y orden interno de superseries.'
      ]
    },
    {
      v: 'v2.14.1',
      items: [
        'Nuevo ícono de app instalable (opción 05: hexágono con pesa centrada, sin barras) en paleta Celeste → Esmeralda sobre fondo OLED limpio, con icon.svg, icon-05.svg y PNGs 192/512 adaptables en manifest.json.',
        'Relevamiento y limpieza integral de código: eliminación de funciones muertas y wrappers redundantes (cycleBlockSkipReason, updateInlineBwTot, liveUpdateCardioField, getSupersetKindLabel, getExWeightUnit/Short, openExConfigModal, openNewExerciseModal e íconos sin uso en ICON_DEFS).',
        'Consolidación de helpers compartidos (formatElapsedClock, saveLocalMeta, getCardMoveFlags y handleDriveAuthExpired), deduplicación de reglas y retiro de selectores CSS sin uso en styles.css, y recuperación ante 401/404 al descargar desde Google Drive.'
      ]
    },
    {
      v: 'v2.14.0',
      items: [
        'Migración completa a un sistema de íconos 100 % SVG en estilo Duotone semántico (trazo uniforme de 2 px con relleno sutil sobre la paleta OLED), resolviendo colisiones y diferencias entre Android y Mac, con ícono de Hoja con lupa en Diagnóstico.',
        'Tarjetas de ejercicio y superseries más limpias: se retiran «Ant:», «Copiar ant.» y «Total / Efectivo» de cada fila, se alinea «•••» al borde derecho en todas las filas (con o sin RIR/RPE) y se suma al pie de cada tarjeta «Última (dd/mm)» y «Máx (dd/mm/aa)» sobre series efectivas (mayor peso, desempate por repeticiones, excluyendo W).',
        'Modal «Finalizar sesión» rediseñado: al marcar un ejercicio desaparece de pendientes hacia el bloque colapsable «Ya marcados» sin saltar el foco arriba, permite aplicar cualquier motivo a todos los pendientes conservando excepciones, suma el 5.º motivo «No quiero hacerlo» y muestra los tags de motivo también en superseries.',
        'Formato de fechas argentino (dd/mm, dd/mm/aa y dd/mm/aaaa) en toda la interfaz, notación uniforme «RIR: » / «RPE: » en reemplazo de «@», limpieza de abreviaturas prioritarias y guardado automático en Google Drive dentro de la carpeta «FitNotes+».'
      ]
    },
    {
      v: 'v2.13.1',
      items: [
        'Separación modular completa en archivos planos (index.html, styles.css, core.js, timers.js, workout.js, library.js, analytics.js, sync.js y sw.js) sin herramientas de compilación y 100 % offline-first.',
        'Auditoría de sincronización y datos: actualización de dayMeta.updatedAt en copia de días, pendientes a Extras, copiar anterior y reemplazo; limpieza de marcas de borrado al usar Deshacer.',
        'Refactorización de controles internos en modales (detalle de serie y horarios deportivos) a funciones seguras con guardado en vivo y desglose de Análisis en 4 funciones dedicadas.',
        'Limpieza y deduplicación de estilos CSS (reglas duplicadas y selectores sin uso eliminados) y retiro de variables locales muertas y globales ad-hoc.'
      ]
    },
    {
      v: 'v2.13.0',
      items: [
        'Motor unificado en Modo entrenamiento: se retiran el Timer independiente, sus presets y la métrica Intervalos / Tabata; todo corre sobre filas normales con descanso desde 0 s (EMOM), reloj grande a distancia, controles ‹ / / › y el interruptor condicional «Secuencia manos libres» en Editar ejercicio (preactivado al migrar tus ejercicios de Elongación e Intervalos).',
        'Edición simplificada en superseries (Opción A): cada ejercicio dentro de la superserie muestra su propio ⋮ de 1 nivel (igual que una tarjeta normal + Sacar de la superserie), y el botón en la cabecera concentra acciones del grupo incluyendo sumar ejercicios directo desde el catálogo o desde el día.',
        'Auto-colapso inteligente por día: al completar la última serie de una sección se pliega sola, y al navegar entre días cada sección abre desplegada si tiene pendientes o colapsada si está terminada (sin arrastrar el estado manual de otra fecha).',
        'Etiquetas más claras en series (reps donde no aprieta la fila y m:ss / h:mm:ss en tiempo) y guardado instantáneo al tipear sin esperar a perder el foco ni redibujar la tarjeta.',
        'Reordenamiento por arrastre (≡) en Android y Mac (sesión y editor de rutinas), modales OLED propios en lugar de prompt()/confirm() nativos, botón Volver (←) en modales encadenados y registro de eliminaciones en Google Drive para evitar borrados zombi.'
      ]
    },
    {
      v: 'v2.12.0',
      items: [
        'Nueva sección Cardio antes de Elongación (ex Vuelta a la calma), con métricas configurables por ejercicio (Grado, Estilo de natación, Pendiente y Velocidad) apagadas por defecto.',
        'Superseries unificadas en una sola tarjeta por rondas con alineación al final en aproximaciones (W) y series efectivas, botón + Ronda y misma cola en Modo entrenamiento ().',
        'Modo entrenamiento editable directo en pantalla negra (peso, reps y RIR/RPE), secuencia continua de Elongación con Wake Lock dedicado, pitidos 3·2·1 y descanso por ejercicio migrado a 5 s.',
        'Estética intermedia para el Timer / Tabata integrada al Modo entrenamiento, gráficos táctiles interactivos en Progreso y Corporal, acordeón en Volumen y nota general del día (Nota).',
        'Sincronización con Google Drive por fusión (merge), cancelación de inicio accidental de sesión, acumulador de cambios en «Aplicar a las restantes», botones subir bajar ⋮ fijos al colapsar, borrado independiente en unilaterales I/D y retiro de notificaciones del sistema.'
      ]
    },
    {
      v: 'v2.11.0',
      items: [
        'Navegación simplificada: botón (Modo entrenamiento) y (abre directo el Timer de Intervalos y Cronómetro) arriba a la derecha; barra inferior más cómoda con 5 pestañas.',
        'Funciones manos libres: nueva métrica Intervalos / Tabata (Trabajo, Descanso y Rondas) en ejercicios y secuencia continua en Vuelta a la calma con pausa de transición configurable, cambio de lado I/D y tildado automático.',
        'Tarjetas de sesión más limpias: progreso arriba en la barra fija, colapso tocando el título (▾/▸), flechas subir/bajar siempre fijas con protección antirebote, menú ⋮ para acciones secundarias, + Ejercicio en modo Automático y accesos rápidos a rutinas en días vacíos.',
        'Calendario con 2 niveles de círculos (músculos arriba, actividades abajo, sin Movilidad ni Estiramiento), vista previa del día debajo del mes y leyenda de colores colapsable.',
        'Análisis en 4 pestañas (sin Cálculos ni Check-in): Progreso con buscador modal, rangos 1S–Todo, múltiples gráficos estilo FitNotes e historial unificado de 25 sesiones + Ver todas; Corporal centralizando peso corporal base y Femmto.',
        'Rutinas en 3 subpestañas (Rutinas, Ejercicios y Categorías, sin De hoy) con editor en 2 renglones; Ajustes en 2 subpestañas (Preferencias y Datos y Drive), corrección en vivo del % de Atenuación de pantalla y limpieza interna de código.'
      ]
    },
    {
      v: 'v2.10.0',
      items: [
        'Grupos musculares y Actividades editables desde Ajustes: arranque limpio con 11 grupos musculares (Pecho, Espalda, Hombros, Bíceps, Tríceps, Antebrazos, Abdominales, Cuádriceps, Isquiotibiales, Glúteos, Gemelos) + Movilidad y Estiramiento; migración segura que conserva todas tus categorías y actividades previas sin borrar nada.',
        'Nueva sección dinámica Extras entre Entrenamiento y Vuelta a la calma (mismo comportamiento que Entrenamiento), las 5 secciones se ocultan automáticamente cuando están vacías y atajo «Pendientes a Extras» con selección por casillas.',
        'Carga fiel de rutinas: prioriza la última vez que hiciste esa misma rutina y replica la estructura exacta serie por serie (pesos ascendentes, repeticiones descendentes y tipos W/E/D/M/F).',
        'Volumen semanal mejorado con promedio móvil de 4 semanas y meta semanal editable por músculo (con marca visual en la barra).',
        'Corrección definitiva del importador PDF de Femmto (reconstrucción de fechas y decimales partidos por cambio de fuente), aviso diferenciando pesajes nuevos vs. ya cargados y 3 columnas corporales (BodyWeightKg, BodyMMEKg, BodyFatPct) sumadas al CSV estándar.',
        'Coma decimal (,) en toda la interfaz aceptando tanto "." como "," al escribir, botón para duplicar rutinas en 1 toque, mover superseries en bloque con subir / bajar y textos estándar «Seleccionar todo» / «Deseleccionar todo».',
        'Modo Reposo OLED continuo (Empezar serie → ✓ Terminé la serie con descanso automático sin salir del reposo, botón con menos contraste y reloj más legible), barra rápida − / + flotando siempre por encima del teclado, botón movido solo a Ajustes, preparación/cambio unilateral configurable en Timer ej., confirmación (sin Deshacer) al quitar ejercicios y Deshacer (sin confirmación) al borrar series.'
      ]
    },
    {
      v: 'v2.9.0',
      items: [
        'Inicio y finalización de sesión con hora exacta (HH:MM) editables a mano, inicio automático al marcar la primera serie y cierre guiado para pendientes con motivo Imprevisto en 1 toque y resumen final con subida directa a Drive.',
        'Turnos independientes en el mismo día: la sesión principal de gimnasio y cada actividad en Otras actividades registran sus propios horarios de inicio y fin sin mezclarse.',
        'Timer de descanso automático en ámbar debajo del reloj de sesión (con mitad del descanso en series W, paso a rojo ascendente al pasarse y freno con Arranqué serie).',
        'Selección parcial con casillas al usar Cargar rutina y Copiar día, calendario con círculos llenos/vacíos, candado en días pasados, barra rápida − / +, atajo + Aprox., detección de PR y columna EffortScale en el CSV.'
      ]
    },
    {
      v: 'v2.8.0',
      items: [
        'Pestaña fija Timer (intervalos programables + cronómetro OLED), integración Femmto, importador rápido de rutinas, ranking de salteados y cruces de contexto, vista ancha de 2 columnas para PC y mejoras de Drive.'
      ]
    },
    {
      v: 'v2.1.0 – v2.7.0',
      items: [
        'Base PWA offline-first en IndexedDB, modo ahorro OLED, colapso automático, volumen fraccional semanal, superseries, reemplazo de ejercicios, Drive rápido y exportación CSV.'
      ]
    }
  ];

  const renderRelCard = (r, isLatest) => `
    <div class="card${isLatest?' accent-green':''}" style="padding:10px;margin-bottom:0">
      <div style="font-weight:800;font-size:13.5px;color:${isLatest?'var(--ink-green)':'var(--text)'};margin-bottom:5px">${r.v}</div>
      <ul style="margin:0;padding-left:17px;font-size:12px;color:var(--muted);line-height:1.45">
        ${r.items.map(it => `<li style="margin-bottom:3px">${esc(it)}</li>`).join('')}
      </ul>
    </div>
  `;
  const recentRels = releases.slice(0, 4);
  const olderRels = releases.slice(4);
  openModal('Historial de versiones', `
    <div style="display:flex;flex-direction:column;gap:8px">
      ${recentRels.map((r, i) => renderRelCard(r, i === 0)).join('')}
      ${olderRels.length ? `
        <details class="extra-metrics-det" style="margin-top:2px">
          <summary>Versiones anteriores (${olderRels.length})</summary>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
            ${olderRels.map(r => renderRelCard(r, false)).join('')}
          </div>
        </details>
      ` : ''}
    </div>
  `, { icon: 'changelog' });
}

function openDriveGuideModal() {
  openModal('Cómo obtener tu Google Client ID (gratis)', `
    <div style="font-size:12.5px;color:var(--muted);line-height:1.5">
      <p style="margin-top:0">Este código se configura una sola vez en tu cuenta de Google Cloud (plan gratuito, sin tarjeta) y te permite guardar <strong>FitNotesPlus_Export.csv</strong> y <strong>FitNotesPlus_State.json</strong> dentro de la carpeta automática <strong>FitNotes+</strong> en tu propio Drive.</p>
      <ol style="padding-left:18px;margin:8px 0">
        <li style="margin-bottom:6px">Entrá a <code>console.cloud.google.com</code> → creá un proyecto (ej: <em>FitNotesPlus</em>).</li>
        <li style="margin-bottom:6px">En <strong>APIs &amp; Services → Library</strong>, buscá y activá <strong>Google Drive API</strong>.</li>
        <li style="margin-bottom:6px">En <strong>OAuth consent screen → Audience</strong>, elegí <em>External</em> y tocá <strong>Publish app</strong> (o agregá tu Gmail en <em>Test users</em>).</li>
        <li style="margin-bottom:6px">En <strong>Clients / Credentials → Create OAuth client ID → Web application</strong>, agregá en <em>Authorized JavaScript origins</em> solo la base de tu enlace (ej: <code>https://tuusuario.github.io</code>, sin barra final).</li>
        <li style="margin-bottom:6px">Copiá el <strong>Client ID</strong> (termina en <code>.apps.googleusercontent.com</code>), pegalo en Ajustes junto con tu Gmail predeterminado y tocá <strong>Subir</strong>.</li>
      </ol>
      <button class="chip-btn blue" style="width:100%;justify-content:center;padding:9px;margin-top:8px" onclick="closeModal()">Entendido</button>
    </div>
  `);
}

/* -------------------- CSV Export (with Completed: YES/NO) & JSON Backup -------------------- */
function csvEsc(v) {
  const s = v == null ? '' : String(v);
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function buildCSVString() {
  const lines = [
    'Date,Exercise,Category,Weight,Weight Unit,Reps,Distance,Distance Unit,Time,Comment,Completed,SetType,Effort,EffortScale,LeftReps,RightReps,Partials,BodyweightAddedKg,SupersetGroup,SupersetOrder,SupersetRound,Phase,InclinePct,SpeedKmh,SportDetail,SkipReason,SessionStart,SessionEnd,BodyWeightKg,BodyMMEKg,BodyFatPct,ActivityTotalTime,LeftTime,RightTime,SpeedUnit'
  ];
  Object.keys(state.workouts).sort().forEach(dt => {
    const bm = getBodyMetricsForDate(dt);
    const bwKg = bm && Number(bm.weight) > 0 ? Number(bm.weight) : (Number(state.settings.bodyweightKg) || 70);
    const bmWeightCol = bm && bm.weight != null ? bm.weight : bwKg;
    const bmMmeCol = bm && bm.mme != null ? bm.mme : '';
    const bmFatCol = bm && bm.fatPct != null ? bm.fatPct : '';
    const dm = state.dayMeta?.[dt] || {};
    const mainStart = dm.sessionStartTs ? formatClockHHMM(dm.sessionStartTs) : '';
    const mainEnd = dm.sessionEndTs ? formatClockHHMM(dm.sessionEndTs) : '';
    const dayBlocks = state.workouts[dt] || [];
    const ssByIdx = getDaySupersetMeta(dayBlocks).byIdx;
    getOrderedDayBlocks(dayBlocks).forEach(({ block: b, idx: bIdx }) => {
      const cfg = state.exercises[b.ex] || { cat: '', type: 'wr', bw: false };
      const m = getExMetrics(cfg);
      const ssMeta = ssByIdx[bIdx] || null;
      const ssGroup = (ssMeta && ssMeta.size >= 2) ? ('SS-' + ssMeta.ss) : '';
      const ssOrder = (ssMeta && ssMeta.size >= 2) ? `${ssMeta.pos + 1}/${ssMeta.size}` : '';
      const ph = getBlockPhase(b);
      const phaseCsv = PHASE_META[ph].csv;
      const wu = 'kgs';
      const du = getExDistUnit(cfg);
      const bwMode = getExBwMode(cfg);
      const rowStart = ph === 'sport' ? (b.startTs ? formatClockHHMM(b.startTs) : '') : mainStart;
      const rowEnd = ph === 'sport' ? (b.endTs ? formatClockHHMM(b.endTs) : '') : mainEnd;
      const actTotCol = isActivityTotalTimeBlock(cfg, b) ? getBlockActivityTotalTimeStr(b, cfg) : '';
      b.sets.forEach((s, sIdx) => {
        const w = m.w && s.w != null ? s.w : (cfg.type === 'wr' ? '0.0' : '');
        const wUnit = w !== '' ? wu : '';
        const reps = m.r && s.r != null ? s.r : '';
        const dist = m.d && s.d != null ? s.d : (['dt','d'].includes(cfg.type) ? '0.0' : '');
        const dUnit = dist !== '' ? du : '';
        const tm = s.t || '';
        const ssRound = ssGroup ? ((s.st || 'E') === 'W' ? 'W' : getEffectiveSetDisplayNum(b.sets, sIdx)) : '';
        const bwCsv = bwMode === 'weighted' ? bwKg : (bwMode === 'assisted' ? -bwKg : '');
        const sportDet = [
          s.grade ? `Grado:${s.grade}` : '',
          s.routes != null && s.routes !== '' ? `Bloques:${s.routes}` : '',
          s.style ? `Estilo:${s.style}` : ''
        ].filter(Boolean).join(' | ');
        const effScale = (s.rir !== '' && s.rir != null) ? (getSetEffortScale(s) || 'RIR') : '';
        const skipVal = !s.done && b.skipReason ? (getSkipReasonMeta(b.skipReason)?.label || b.skipReason) : '';
        const row = [
          dt, b.ex, cfg.cat, w, wUnit, reps, dist, dUnit, tm, s.com || '',
          s.done ? 'YES' : 'NO',
          s.st || 'E',
          s.rir || '',
          effScale,
          s.rL != null ? s.rL : '',
          s.rR != null ? s.rR : '',
          s.p != null ? s.p : '',
          bwCsv,
          ssGroup,
          ssOrder,
          ssRound,
          phaseCsv,
          s.inc != null ? s.inc : '',
          s.spd != null ? s.spd : '',
          sportDet,
          skipVal,
          rowStart,
          rowEnd,
          bmWeightCol,
          bmMmeCol,
          bmFatCol,
          sIdx === 0 ? actTotCol : '',
          s.tL || '',
          s.tR || '',
          (s.spd != null && s.spd !== '') ? getExSpeedUnit(cfg) : ''
        ];
        lines.push(row.map(csvEsc).join(','));
      });
    });
  });
  return lines.join('\n');
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 300);
}

async function toggleRestBackgroundNotify() {
  if (!state.settings.restNotifyEnabled) {
    if ('Notification' in window && Notification.permission === 'default') {
      try {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          showToast('Permiso de notificaciones no concedido');
          return;
        }
      } catch (e) {}
    } else if ('Notification' in window && Notification.permission === 'denied') {
      showToast('Notificaciones bloqueadas en el navegador');
      return;
    }
    state.settings.restNotifyEnabled = true;
  } else {
    state.settings.restNotifyEnabled = false;
  }
  persistState(false);
}

async function checkAppUpdateNow() {
  if (navigator.onLine === false) {
    showToast('Sin conexión: no se borró la copia offline');
    return;
  }
  showToast('Verificando conexión y buscando actualización...');
  try {
    const probe = await fetchWithTimeout('./sw.js?probe=' + Date.now(), { cache: 'no-store' }, 8000);
    if (!probe || !probe.ok) throw new Error('offline');
  } catch (e) {
    showToast('Sin conexión al servidor: copia offline preservada');
    return;
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.update();
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
    const url = new URL(location.href);
    url.searchParams.set('v', '2.30.0_' + Date.now());
    location.replace(url.toString());
  } catch (e) {
    location.reload();
  }
}

function exportCSV(silent = false) {
  const csv = buildCSVString();
  const stamp = new Date().toISOString().slice(0,16).replace(/[:T]/g,'_');
  downloadFile(`FitNotesPlus_Export_${stamp}.csv`, csv, 'text/csv;charset=utf-8');
  if (!silent) showToast('CSV exportado (series completas y superseries) ✓');
}

function exportBackupJSON() {
  const stamp = new Date().toISOString().slice(0,10);
  downloadFile(`FitNotesPlus_Backup_${stamp}.json`, serializeStateCompact(state), 'application/json');
  showToast('Copia de seguridad JSON descargada ✓');
}

function restoreBackupJSON(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed || !parsed.workouts || !parsed.exercises) throw new Error('Formato inválido');
      openConfirmModal({
        title: 'Restaurar copia de seguridad JSON',
        icon: 'upload',
        message: '¿Restaurar esta copia de seguridad JSON de FitNotes+? Reemplazará el estado local actual.',
        confirmLabel: 'Restaurar copia',
        danger: true,
        onConfirm: async () => {
          const prevLocalSettings = { ...(state?.settings || {}) };
          await saveSafetyBackup(state);
          state = migrateState(parsed);
          preserveLocalDeviceSettings(prevLocalSettings, state);
          recalculateAllExercisePRs(state);
          await idbSet(IDB_KEY, state);
          saveLocalMeta();
          invalidatePrevCache();
          currentDate = todayISO();
          resetPhaseOverrideForDate(currentDate);
          const cd = parseISO(currentDate);
          calYear = cd.getFullYear(); calMonth = cd.getMonth();
          applyAppearance();
          applyWakeLock();
          switchTab('workout');
          let restoredSets = 0;
          Object.values(state.workouts).forEach(bs => bs.forEach(b => restoredSets += b.sets.length));
          showToast(`Historial cargado: ${restoredSets.toLocaleString('es-AR')} series ✓`);
        }
      });
    } catch (e) {
      showToast('Error al leer el archivo JSON');
    }
  };
  reader.readAsText(file);
  input.value = '';
}

/* -------------------- Google Drive Sync (v2.3 Fast & Resilient) -------------------- */
const SS_TOKEN_KEY = 'fitnotes_plus_gdrive_tok_v1';
let lastDriveLog = '';
let activeDriveAbort = null;

// Restore short-lived token (~1h) from sessionStorage only (never persisted in localStorage)
try {
  localStorage.removeItem(SS_TOKEN_KEY);
  const cachedTok = JSON.parse(sessionStorage.getItem(SS_TOKEN_KEY) || 'null');
  if (cachedTok && cachedTok.tok && cachedTok.exp > Date.now() + 60000) {
    driveToken = cachedTok.tok;
    driveTokenExp = cachedTok.exp;
  }
} catch (e) {}

function setDriveLog(msg, isError = false) {
  lastDriveLog = msg;
  const box = document.getElementById('driveStatusBox');
  if (box) {
    box.style.display = msg ? 'block' : 'none';
    box.textContent = msg;
    box.classList.toggle('is-error', !!isError);
  }
}

function updateSyncBadge(status, text) {
  const pill = document.getElementById('syncPillBtn');
  const dot = document.getElementById('syncDot');
  const lbl = document.getElementById('syncText');
  if (!dot || !lbl) return;
  dot.className = 'sync-dot';
  if (pill) pill.classList.remove('pending');
  if (status === 'ok') { dot.classList.add('ok'); lbl.textContent = text || 'Drive OK'; }
  else if (status === 'busy') { dot.classList.add('busy'); lbl.textContent = text || 'Sincronizando...'; }
  else if (status === 'err') { dot.classList.add('err'); lbl.textContent = text || 'Error'; }
  else if (state?.settings?.driveClientId && hasDrivePendingChanges) {
    dot.classList.add('pending');
    if (pill) pill.classList.add('pending');
    lbl.textContent = 'Sin subir';
  }
  else { lbl.textContent = state?.settings?.driveClientId ? 'Drive listo' : 'Local'; }
}

function onSyncPillClick() {
  if (driveSyncBusy) return;
  if (!state?.settings?.driveClientId) {
    settingsSub = 'data';
    switchTab('settings');
    return;
  }
  const lastTxt = state.settings.lastDriveSync ? formatDateTimeAR(state.settings.lastDriveSync) : 'Sin sincronizar aún';
  openModal('Google Drive', `
    <div style="font-size:12px;color:var(--muted);margin-bottom:10px">Última sincronización: <strong>${esc(lastTxt)}</strong></div>
    <button class="menu-sheet-btn" onclick="closeModal();connectAndSyncDrive('push');">
      <span>${svgIcon('cloud', 15)} Subir a Drive</span>
      <span style="color:var(--muted)">›</span>
    </button>
    <button class="menu-sheet-btn" onclick="closeModal();connectAndSyncDrive('pull');">
      <span>${svgIcon('download', 15)} Descargar de Drive</span>
      <span style="color:var(--muted)">›</span>
    </button>
    <button class="menu-sheet-btn" onclick="closeModal();openDriveSnapshotsModal();">
      <span>${svgIcon('backup', 15)} Ver copias de seguridad en Drive</span>
      <span style="color:var(--muted)">›</span>
    </button>
    <button class="menu-sheet-btn" onclick="closeModal();settingsSub='data';switchTab('settings');">
      <span>${svgIcon('settings', 15)} Ir a Ajustes → Datos</span>
      <span style="color:var(--muted)">›</span>
    </button>
  `, { icon: 'cloud', key: 'driveQuickMenu' });
}

function resetDriveSyncLock() {
  if (activeDriveAbort) {
    try { activeDriveAbort.abort(); } catch (e) {}
    activeDriveAbort = null;
  }
  driveSyncBusy = false;
  driveToken = null;
  driveTokenExp = 0;
  try { localStorage.removeItem(SS_TOKEN_KEY); sessionStorage.removeItem(SS_TOKEN_KEY); } catch (e) {}
  updateSyncBadge();
  setDriveLog('Conexión reiniciada. Tocá "Subir" para reintentar.');
  showToast('Conexión de Drive reiniciada ✓');
}

function loadGIS() {
  return new Promise((resolve, reject) => {
    if (gisLoaded && window.google?.accounts?.oauth2) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    const t = setTimeout(() => reject(new Error('Tiempo agotado cargando Google Sign-In')), 15000);
    s.onload = () => { clearTimeout(t); gisLoaded = true; resolve(); };
    s.onerror = () => { clearTimeout(t); reject(new Error('Sin conexión para cargar Google Sign-In')); };
    document.head.appendChild(s);
  });
}

async function ensureDriveToken(interactive = true) {
  if (driveToken && Date.now() < driveTokenExp - 60000) return driveToken;
  const cid = (state.settings.driveClientId || '').trim();
  if (!cid) throw new Error('Configurá tu Google Client ID en Ajustes');
  if (interactive) setDriveLog('1/3 Autorizando con Google...');
  await loadGIS();
  const timeoutMs = interactive ? 45000 : 7000;
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (ok, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timerId);
      if (ok) resolve(val);
      else reject(val);
    };
    const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    const timerId = setTimeout(() => {
      finish(false, new Error(
        interactive
          ? (isStandalone
              ? 'Google no devolvió la autorización en modo app instalada. Abrí el enlace en Chrome normal para autorizar la primera vez.'
              : 'Tiempo agotado esperando la ventana de Google. Tocá "Conectar y Subir ahora" de nuevo.')
          : 'Sin sesión silenciosa activa'
      ));
    }, timeoutMs);

    try {
      const emailHint = (state.settings.driveEmail || '').trim();
      const clientCfg = {
        client_id: cid,
        scope: 'https://www.googleapis.com/auth/drive.file',
        callback: resp => {
          if (!resp || resp.error) {
            return finish(false, new Error(resp?.error_description || resp?.error || 'Error de autorización'));
          }
          driveToken = resp.access_token;
          driveTokenExp = Date.now() + (resp.expires_in || 3500) * 1000;
          try { sessionStorage.setItem(SS_TOKEN_KEY, JSON.stringify({ tok: driveToken, exp: driveTokenExp })); } catch (e) {}
          finish(true, driveToken);
        },
        error_callback: err => {
          const et = err?.type || 'popup_error';
          if (et === 'popup_closed') {
            finish(false, new Error(
              isStandalone
                ? 'La ventana de Google se cerró sin devolver el permiso (limitación de Android en modo pantalla completa). Probá abriendo tu link directo en Chrome.'
                : 'Se cerró la ventana de Google antes de completar el permiso.'
            ));
          } else if (et === 'popup_failed_to_open') {
            finish(false, new Error('El navegador bloqueó la ventana de Google. Permití ventanas emergentes e intentá de nuevo.'));
          } else {
            finish(false, new Error(err?.message || ('Error de Google Sign-In: ' + et)));
          }
        }
      };
      if (emailHint) clientCfg.hint = emailHint;
      const client = google.accounts.oauth2.initTokenClient(clientCfg);
      const reqOpts = { prompt: interactive ? '' : 'none' };
      if (emailHint) reqOpts.hint = emailHint;
      client.requestAccessToken(reqOpts);
    } catch (e) {
      finish(false, e);
    }
  });
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 25000) {
  const ctrl = new AbortController();
  activeDriveAbort = ctrl;
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Tiempo agotado subiendo a Drive (>25s). Revisá tu conexión.');
    throw e;
  } finally {
    clearTimeout(id);
    if (activeDriveAbort === ctrl) activeDriveAbort = null;
  }
}

function serializeStateCompact(st) {
  // Strips null/default keys from sets -> ~3x smaller JSON (e.g. 2.4 MB -> ~850 KB), 100% lossless
  const compactWorkouts = {};
  Object.keys(st.workouts || {}).forEach(dt => {
    compactWorkouts[dt] = st.workouts[dt].map(b => {
      const cb = {
        id: b.id || makeBlockId(),
        ex: b.ex,
        sets: b.sets.map(s => {
          const cs = {};
          if (s.w != null) cs.w = s.w;
          if (s.r != null) cs.r = s.r;
          if (s.rL != null) cs.rL = s.rL;
          if (s.rR != null) cs.rR = s.rR;
          if (s.p != null) cs.p = s.p;
          if (s.d != null) cs.d = s.d;
          if (s.t) cs.t = s.t;
          if (s.tL) cs.tL = s.tL;
          if (s.tR) cs.tR = s.tR;
          if (s.inc != null) cs.inc = s.inc;
          if (s.spd != null) cs.spd = s.spd;
          if (s.grade) cs.grade = s.grade;
          if (s.routes != null) cs.routes = s.routes;
          if (s.style) cs.style = s.style;
          if (s.com) cs.com = s.com;
          if (s.done) cs.done = 1;
          if (s.st && s.st !== 'E') cs.st = s.st;
          if (s.rir) { cs.rir = s.rir; if (s.effScale) cs.effScale = s.effScale; }
          if (s.pr) cs.pr = s.pr;
          return cs;
        })
      };
      if (b.ss) cb.ss = b.ss;
      if (b.phase) cb.phase = b.phase;
      if (b.rest != null) cb.rest = b.rest;
      if (b.skipReason) cb.skipReason = b.skipReason;
      if (b.startTs) cb.startTs = b.startTs;
      if (b.endTs) cb.endTs = b.endTs;
      if (b.totalTime) cb.totalTime = b.totalTime;
      if (b.fromDate) cb.fromDate = b.fromDate;
      if (b.fromBlockId) cb.fromBlockId = b.fromBlockId;
      if (b.updatedAt) cb.updatedAt = b.updatedAt;
      return cb;
    });
  });
  return JSON.stringify({
    schemaVersion: st.schemaVersion,
    updatedAt: st.updatedAt,
    settings: st.settings,
    exercises: st.exercises,
    workouts: compactWorkouts,
    routines: st.routines,
    categories: st.categories || defaultCategories(),
    dayMeta: st.dayMeta || {},
    bodyMetrics: st.bodyMetrics || [],
    deleted: ensureDeletedMap(st)
  });
}

const DRIVE_FOLDER_NAME = 'FitNotes+';

function handleDriveAuthExpired(actionHint = 'Subir ahora') {
  driveToken = null;
  driveTokenExp = 0;
  try { localStorage.removeItem(SS_TOKEN_KEY); sessionStorage.removeItem(SS_TOKEN_KEY); } catch (e) {}
  throw new Error(`Sesión de Google vencida. Tocá "${actionHint}" de nuevo.`);
}

async function driveEnsureFolder(token) {
  let folderId = state.settings.driveFolderId || '';
  if (folderId) {
    try {
      const vr = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${folderId}?fields=id,trashed`, {
        headers: { Authorization: 'Bearer ' + token }
      }, 12000);
      if (vr.status === 401) handleDriveAuthExpired();
      if (vr.ok) {
        const vj = await vr.json().catch(() => ({}));
        if (vj.id && !vj.trashed) return vj.id;
      }
      folderId = '';
    } catch (e) {
      if (String(e?.message || '').includes('vencida')) throw e;
      folderId = '';
    }
  }

  const q = encodeURIComponent(`name='${DRIVE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const sr = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`, {
    headers: { Authorization: 'Bearer ' + token }
  }, 15000);
  if (sr.status === 401) handleDriveAuthExpired();
  if (sr.ok) {
    const sj = await sr.json().catch(() => ({}));
    if (sj.files && sj.files[0]?.id) {
      state.settings.driveFolderId = sj.files[0].id;
      return sj.files[0].id;
    }
  }

  const cr = await fetchWithTimeout('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: DRIVE_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder'
    })
  }, 15000);
  if (cr.status === 401) handleDriveAuthExpired();
  if (!cr.ok) {
    const txt = await cr.text().catch(() => '');
    throw new Error(`Error creando carpeta ${DRIVE_FOLDER_NAME} (${cr.status}): ${txt.slice(0, 120)}`);
  }
  const cj = await cr.json();
  state.settings.driveFolderId = cj.id;
  return cj.id;
}

async function driveFindFile(name, token, preferFolderId = '') {
  const q = encodeURIComponent(`name='${name}' and trashed=false`);
  const r = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime,parents)`, {
    headers: { Authorization: 'Bearer ' + token }
  }, 15000);
  if (r.status === 401) handleDriveAuthExpired();
  if (!r.ok) {
    const txt = await r.text().catch(() => '');
    throw new Error(`Error Drive (${r.status}): ${txt.slice(0, 120)}`);
  }
  const j = await r.json();
  const list = j.files || [];
  if (!list.length) return null;
  if (preferFolderId) {
    const inFolder = list.find(f => Array.isArray(f.parents) && f.parents.includes(preferFolderId));
    if (inFolder) return inFolder;
  }
  return list[0];
}

async function driveUploadText(name, content, mime, token, cachedIdKey, folderId = '') {
  let fileId = cachedIdKey ? (state.settings[cachedIdKey] || '') : '';
  let curParents = null;
  if (!fileId) {
    const existing = await driveFindFile(name, token, folderId);
    if (existing) {
      fileId = existing.id;
      curParents = Array.isArray(existing.parents) ? existing.parents : [];
    }
  } else if (folderId && state.settings[cachedIdKey + 'Folder'] !== folderId) {
    try {
      const pr = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,parents,trashed`, {
        headers: { Authorization: 'Bearer ' + token }
      }, 12000);
      if (pr.status === 401) handleDriveAuthExpired();
      if (pr.ok) {
        const pj = await pr.json().catch(() => ({}));
        if (pj.trashed) { fileId = ''; }
        else curParents = Array.isArray(pj.parents) ? pj.parents : [];
      } else if (pr.status === 404) {
        fileId = '';
      }
    } catch (e) {
      if (String(e?.message || '').includes('vencida')) throw e;
    }
  }

  const doUpload = async (idToPatch, parentsList) => {
    const metadata = idToPatch
      ? { name, mimeType: mime }
      : (folderId ? { name, mimeType: mime, parents: [folderId] } : { name, mimeType: mime });
    const boundary = 'fitnotes_boundary_' + Date.now() + '_' + Math.floor(Math.random()*1e6);
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\nContent-Type: ${mime}\r\n\r\n${content}\r\n--${boundary}--`;
    let url = idToPatch
      ? `https://www.googleapis.com/upload/drive/v3/files/${idToPatch}?uploadType=multipart&fields=id,parents`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,parents';
    if (idToPatch && folderId && Array.isArray(parentsList) && !parentsList.includes(folderId)) {
      url += `&addParents=${encodeURIComponent(folderId)}`;
      const toRemove = parentsList.filter(p => p && p !== folderId);
      if (toRemove.length) url += `&removeParents=${encodeURIComponent(toRemove.join(','))}`;
    }
    return fetchWithTimeout(url, {
      method: idToPatch ? 'PATCH' : 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body
    }, 30000);
  };

  let r = await doUpload(fileId, curParents);
  if (r.status === 404 && fileId) {
    fileId = '';
    r = await doUpload('', null);
  }
  if (r.status === 401) handleDriveAuthExpired();
  if (!r.ok) {
    const txt = await r.text().catch(() => '');
    throw new Error(`Error subiendo ${name} (${r.status}): ${txt.slice(0, 140)}`);
  }
  const resJson = await r.json().catch(() => ({}));
  if (cachedIdKey && resJson.id) {
    state.settings[cachedIdKey] = resJson.id;
    if (folderId) state.settings[cachedIdKey + 'Folder'] = folderId;
  }
}

const DRIVE_BACKUP_PREFIX = 'FitNotesPlus_Backup_';
const DRIVE_WEEKLY_PREFIX = 'FitNotesPlus_Weekly_'; // legacy read compatibility
const DRIVE_BACKUP_INTERVAL_DAYS = 3;
const DRIVE_BACKUP_KEEP = 6;

async function driveListBackups(token, folderId = '') {
  let qRaw = `(name contains '${DRIVE_BACKUP_PREFIX}' or name contains '${DRIVE_WEEKLY_PREFIX}') and trashed=false`;
  if (folderId) qRaw += ` and '${folderId}' in parents`;
  const q = encodeURIComponent(qRaw);
  const r = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime,size)`, {
    headers: { Authorization: 'Bearer ' + token }
  }, 15000);
  if (r.status === 401) handleDriveAuthExpired('Copias de seguridad');
  if (!r.ok) return [];
  const j = await r.json().catch(() => ({}));
  return (j.files || [])
    .filter(f => f.name && (f.name.startsWith(DRIVE_BACKUP_PREFIX) || f.name.startsWith(DRIVE_WEEKLY_PREFIX)))
    .sort((a, b) => (new Date(b.modifiedTime || 0).getTime()) - (new Date(a.modifiedTime || 0).getTime()));
}

async function runDrivePeriodicBackup(token, folderId, jsonStr) {
  const now = new Date();
  const iso = todayISO();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  const snapName = `${DRIVE_BACKUP_PREFIX}${iso}_${hhmm}.json`;
  await driveUploadText(snapName, jsonStr, 'application/json', token, '', folderId);
  const snaps = await driveListBackups(token, folderId);
  if (snaps.length > DRIVE_BACKUP_KEEP) {
    const stale = snaps.slice(DRIVE_BACKUP_KEEP);
    await Promise.all(stale.map(f =>
      fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${f.id}`, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ trashed: true })
      }, 12000).catch(() => {})
    ));
  }
  state.settings.lastBackupDate = iso;
  state.settings.lastWeeklyBackupTs = now.getTime();
  return iso;
}

async function openDriveSnapshotsModal() {
  if (!state.settings.driveClientId) {
    showToast('Configurá primero tu Google OAuth Client ID');
    return;
  }
  if (driveSyncBusy) {
    showToast('Esperá a que termine la sincronización actual');
    return;
  }
  driveSyncBusy = true;
  updateSyncBadge('busy', 'Leyendo...');
  try {
    const token = await ensureDriveToken(true);
    const folderId = await driveEnsureFolder(token);
    const snaps = await driveListBackups(token, folderId);

    const fmtSnapMeta = (f) => {
      const kb = f.size ? `${Math.round(Number(f.size) / 1024)} KB` : '';
      const dtTxt = f.modifiedTime ? formatDateTimeAR(new Date(f.modifiedTime).getTime()) : f.name.replace('.json', '');
      const isLegacy = f.name.startsWith(DRIVE_WEEKLY_PREFIX);
      return { kb, dtTxt, isLegacy };
    };

    let bodyHtml = `
      <div style="font-size:12px;color:var(--muted);margin-bottom:10px">
        Copias automáticas cada <strong>${DRIVE_BACKUP_INTERVAL_DAYS} días</strong> en <strong>Drive/${DRIVE_FOLDER_NAME}</strong> (se conservan las últimas ${DRIVE_BACKUP_KEEP}).
      </div>
    `;

    if (snaps.length) {
      const latest = snaps[0];
      const lm = fmtSnapMeta(latest);
      const older = snaps.slice(1);
      bodyHtml += `
        <div class="drive-latest-card">
          <div class="drive-latest-badge">Última copia de seguridad (por defecto)</div>
          <div class="drive-latest-dt">${esc(lm.dtTxt)}</div>
          <div class="drive-latest-meta">${lm.kb ? `${lm.kb}` : 'Copia completa'}${lm.isLegacy ? ' · semanal anterior' : ''}</div>
          <button class="chip-btn green" style="width:100%;justify-content:center;padding:10px;margin-top:9px" onclick="restoreDriveSnapshot(${jsArg(latest.id)}, ${jsArg(lm.dtTxt)})">${svgIcon('backup', 15)} Restaurar última</button>
        </div>
      `;
      if (older.length) {
        bodyHtml += `
          <details class="drive-prev-details">
            <summary>Ver copias anteriores (${older.length})</summary>
            <div class="drive-prev-list">
              ${older.map(f => {
                const fm = fmtSnapMeta(f);
                return `
                  <div class="list-item" style="margin-bottom:0">
                    <div style="min-width:0;flex:1">
                      <div style="font-weight:700;font-size:12.5px">${esc(fm.dtTxt)}</div>
                      <div style="font-size:11.5px;color:var(--muted)">${fm.kb || 'Copia completa'}${fm.isLegacy ? ' · semanal' : ''}</div>
                    </div>
                    <button class="chip-btn blue" onclick="restoreDriveSnapshot(${jsArg(f.id)}, ${jsArg(fm.dtTxt)})">Restaurar</button>
                  </div>
                `;
              }).join('')}
            </div>
          </details>
        `;
      }
    } else {
      bodyHtml += '<div class="empty-state">Todavía no hay copias de seguridad automáticas en Drive. Se genera la primera al tocar <strong>Subir ahora</strong>.</div>';
    }

    openModal('Copias de seguridad en Drive', bodyHtml, { icon: 'backup' });
    updateSyncBadge('ok', 'Drive OK');
  } catch (e) {
    updateSyncBadge('err', 'Sin conexión');
    showToast(e?.message || 'Error consultando copias de seguridad');
  } finally {
    driveSyncBusy = false;
  }
}

async function restoreDriveSnapshot(fileId, label) {
  if (!fileId || driveSyncBusy) return;
  driveSyncBusy = true;
  updateSyncBadge('busy', 'Leyendo...');
  try {
    const token = await ensureDriveToken(true);
    const r = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: 'Bearer ' + token }
    }, 25000);
    if (r.status === 401) handleDriveAuthExpired('Copias de seguridad');
    if (!r.ok) throw new Error(`Error leyendo copia de seguridad (${r.status})`);
    const remote = await r.json();
    openDrivePullConfirmModal({
      remote, fileId: null,
      title: 'Restaurar copia de seguridad de Drive',
      icon: 'backup',
      remoteHeading: `Copia de seguridad · ${label}`,
      remoteTsFallback: label,
      showLocalCard: false,
      replaceLabel: 'Reemplazar todo'
    });
    updateSyncBadge('ok', 'Drive OK');
  } catch (e) {
    updateSyncBadge('err', 'Sin conexión');
    showToast(e?.message || 'Error abriendo copia de seguridad');
  } finally {
    driveSyncBusy = false;
  }
}

function openDrivePullConfirmModal({ remote, fileId = null, title = 'Confirmar descarga desde Drive', icon = 'download', remoteHeading = 'Copia en Google Drive', remoteTsFallback = 'Desconocida', showLocalCard = true, replaceLabel = 'Reemplazar' }) {
  const countStats = (stObj) => {
    const days = Object.keys(stObj?.workouts || {}).length;
    let sets = 0;
    Object.values(stObj?.workouts || {}).forEach(bs => bs.forEach(b => sets += (b.sets || []).length));
    return {
      days, sets,
      rts: (stObj?.routines || []).length,
      bms: (stObj?.bodyMetrics || []).length,
      ts: stObj?.updatedAt ? formatDateTimeAR(stObj.updatedAt) : remoteTsFallback
    };
  };
  const locS = countStats(state);
  const remS = countStats(remote);
  _pendingDrivePull = { remote, fileId };
  openModal(title, `
    ${showLocalCard ? `
      <div class="card" style="padding:10px;background:var(--surface2);margin-bottom:8px">
        <div style="font-weight:800;font-size:12.5px;margin-bottom:4px;display:flex;align-items:center;gap:6px">${svgIcon('device', 14)} Copia local actual</div>
        <div style="font-size:12px;color:var(--muted)">
          Último cambio: <strong>${esc(locS.ts)}</strong><br/>
          ${locS.days} días · ${locS.sets.toLocaleString('es-AR')} series · ${locS.rts} rutinas · ${locS.bms} pesajes
        </div>
      </div>
    ` : ''}
    <div class="card accent-blue" style="padding:10px;background:var(--surface2);margin-bottom:12px">
      <div style="font-weight:800;font-size:12.5px;color:var(--ink-blue);margin-bottom:4px;display:flex;align-items:center;gap:6px">${svgIcon('cloud', 14)} ${esc(remoteHeading)}</div>
      <div style="font-size:12px;color:var(--muted)">
        Último cambio: <strong>${esc(remS.ts)}</strong><br/>
        ${remS.days} días · ${remS.sets.toLocaleString('es-AR')} series · ${remS.rts} rutinas · ${remS.bms} pesajes
      </div>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="confirmApplyDrivePull(true)">${svgIcon('merge', 15)} Fusionar con local</button>
      <button class="chip-btn blue" style="flex:1;justify-content:center;padding:10px" onclick="confirmApplyDrivePull(false)">${esc(replaceLabel)}</button>
    </div>
  `, { icon });
}

async function syncPushToDrive(interactive = false) {
  if (driveSyncBusy || !state.settings.driveClientId) return;
  driveSyncBusy = true;
  const t0 = Date.now();
  updateSyncBadge('busy', 'Subiendo...');
  try {
    const token = await ensureDriveToken(interactive);
    setDriveLog(`2/3 Preparando carpeta ${DRIVE_FOLDER_NAME} y verificando cambios en Drive...`);
    const folderId = await driveEnsureFolder(token);
    try {
      let remFileId = state.settings.driveJsonId || '';
      let remModMs = 0;
      if (remFileId) {
        const mr = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${remFileId}?fields=id,modifiedTime,trashed`, {
          headers: { Authorization: 'Bearer ' + token }
        }, 10000);
        if (mr.status === 401) handleDriveAuthExpired();
        if (mr.ok) {
          const mj = await mr.json().catch(() => ({}));
          if (mj.trashed) remFileId = '';
          else if (mj.modifiedTime) remModMs = Date.parse(mj.modifiedTime) || 0;
        } else if (mr.status === 404) {
          remFileId = '';
        }
      } else {
        const found = await driveFindFile('FitNotesPlus_State.json', token, folderId);
        if (found) {
          remFileId = found.id;
          state.settings.driveJsonId = found.id;
          if (found.modifiedTime) remModMs = Date.parse(found.modifiedTime) || 0;
        }
      }
      const lastSyncMs = Number(state.settings.lastDriveSync) || 0;
      if (remFileId && remModMs > lastSyncMs + 15000) {
        const dl = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${remFileId}?alt=media`, {
          headers: { Authorization: 'Bearer ' + token }
        }, 20000);
        if (dl.ok) {
          const remoteSt = await dl.json().catch(() => null);
          if (remoteSt && remoteSt.workouts && remoteSt.exercises) {
            state = mergeStates(state, remoteSt);
            recalculateAllExercisePRs(state);
            markAllWorkoutsDirty();
            invalidatePrevCache();
            renderAll();
          }
        }
      }
    } catch (preMergeErr) {
      if (String(preMergeErr?.message || '').includes('vencida')) throw preMergeErr;
      console.warn('Pre-push merge check skipped:', preMergeErr);
    }
    const csvStr = buildCSVString();
    const jsonStr = serializeStateCompact(state);
    const totalKB = Math.round((csvStr.length + jsonStr.length) / 1024);
    setDriveLog(`3/3 Subiendo a Drive/${DRIVE_FOLDER_NAME} (${totalKB} KB)...`);
    await Promise.all([
      driveUploadText('FitNotesPlus_Export.csv', csvStr, 'text/csv', token, 'driveCsvId', folderId),
      driveUploadText('FitNotesPlus_State.json', jsonStr, 'application/json', token, 'driveJsonId', folderId)
    ]);
    let weeklyNote = '';
    const today = todayISO();
    const lastBkDate = state.settings.lastBackupDate
      || (state.settings.lastWeeklyBackupTs ? toISO(new Date(state.settings.lastWeeklyBackupTs)) : '');
    if (!lastBkDate || daysBetweenISO(lastBkDate, today) >= DRIVE_BACKUP_INTERVAL_DAYS) {
      try {
        await runDrivePeriodicBackup(token, folderId, jsonStr);
        weeklyNote = ` + copia ${formatDateDM(today)}`;
      } catch (snapErr) {
        console.warn('Periodic backup skipped:', snapErr);
      }
    }
    state.settings.lastDriveSync = Date.now();
    hasDrivePendingChanges = false;
    await idbSet(IDB_KEY, state);
    saveLocalMeta();
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    updateSyncBadge('ok', 'Drive OK');
    setDriveLog(`✓ Guardado en Drive/${DRIVE_FOLDER_NAME}${weeklyNote} en ${secs}s (${totalKB} KB) · ${formatTimeAR(Date.now())}`);
    if (interactive) showToast(`Guardado en Drive/${DRIVE_FOLDER_NAME}${weeklyNote} en ${secs}s ✓`);
  } catch (e) {
    updateSyncBadge('err', 'Sin conexión');
    const msg = e?.message || 'Error al sincronizar con Drive';
    setDriveLog('Error: ' + msg, true);
    if (interactive) showToast(msg);
  } finally {
    driveSyncBusy = false;
  }
}

function mergeStates(localSt, remoteRaw) {
  const loc = migrateState(JSON.parse(JSON.stringify(localSt)));
  const rem = migrateState(JSON.parse(JSON.stringify(remoteRaw)));
  const merged = { ...loc, updatedAt: Math.max(loc.updatedAt || 0, rem.updatedAt || 0) };

  // Selective settings merge: keep appearance/device & Drive keys local per device, sync training prefs
  const mergedSettings = { ...loc.settings };
  const lSetTs = Number(loc.settings?.settingsUpdatedAt) || 0;
  const rSetTs = Number(rem.settings?.settingsUpdatedAt) || 0;
  const syncedPrefKeys = [
    'bodyweightKg', 'defaultRestSec', 'overtimeGraceSec', 'exPrepSec',
    'uniSwitchSec', 'effortMode', 'sessionLimitMin', 'chainRestAfterExTimer', 'groupWarmupStretch',
    'routinesOrderUpdatedAt', 'categoriesOrderUpdatedAt'
  ];
  if (rSetTs > lSetTs) {
    syncedPrefKeys.forEach(k => {
      if (rem.settings[k] !== undefined) mergedSettings[k] = rem.settings[k];
    });
    mergedSettings.volumeTargets = { ...(rem.settings.volumeTargets || {}) };
    mergedSettings.settingsUpdatedAt = rSetTs;
  } else if (lSetTs === 0 && rSetTs === 0) {
    mergedSettings.volumeTargets = { ...(rem.settings.volumeTargets || {}), ...(loc.settings.volumeTargets || {}) };
  }
  merged.settings = mergedSettings;

  // Merge deletion tombstones (including block-level tombstones; prune > 180 days)
  const pruneCutoff = Date.now() - 180 * 86400000;
  const mergedDel = { workouts: {}, blocks: {}, routines: {}, exercises: {}, categories: {}, bodyMetrics: {} };
  const locDel = ensureDeletedMap(loc);
  const remDel = ensureDeletedMap(rem);
  Object.keys(mergedDel).forEach(kind => {
    const allKeys = new Set([...Object.keys(locDel[kind] || {}), ...Object.keys(remDel[kind] || {})]);
    allKeys.forEach(k => {
      const ts = Math.max(Number(locDel[kind]?.[k]) || 0, Number(remDel[kind]?.[k]) || 0);
      if (ts > pruneCutoff) mergedDel[kind][k] = ts;
    });
  });
  merged.deleted = mergedDel;

  // Granular block-level workout merge per date (never drops one device's exercises when both edited the same day)
  const allDates = new Set([...Object.keys(loc.workouts || {}), ...Object.keys(rem.workouts || {}), ...Object.keys(loc.dayMeta || {}), ...Object.keys(rem.dayMeta || {})]);
  merged.workouts = {};
  merged.dayMeta = {};
  allDates.forEach(dt => {
    const lbArr = Array.isArray(loc.workouts?.[dt]) ? loc.workouts[dt] : [];
    const rbArr = Array.isArray(rem.workouts?.[dt]) ? rem.workouts[dt] : [];
    const lm = loc.dayMeta?.[dt] || {};
    const rm = rem.dayMeta?.[dt] || {};
    const lDayTs = lm.updatedAt || 0;
    const rDayTs = rm.updatedAt || 0;
    const dayDelTs = mergedDel.workouts[dt] || 0;

    const locMap = new Map();
    const remMap = new Map();
    lbArr.forEach(b => { if (b?.id) locMap.set(b.id, b); });
    rbArr.forEach(b => { if (b?.id) remMap.set(b.id, b); });
    const orderedIds = [];
    const seenIds = new Set();
    const primaryArr = rDayTs > lDayTs ? rbArr : lbArr;
    const secondaryArr = rDayTs > lDayTs ? lbArr : rbArr;
    primaryArr.forEach(b => { if (b?.id && !seenIds.has(b.id)) { seenIds.add(b.id); orderedIds.push(b.id); } });
    secondaryArr.forEach(b => { if (b?.id && !seenIds.has(b.id)) { seenIds.add(b.id); orderedIds.push(b.id); } });

    const outBlocks = [];
    orderedIds.forEach(id => {
      const lb = locMap.get(id) || null;
      const rb = remMap.get(id) || null;
      const blkDelTs = Math.max(mergedDel.blocks[`${dt}|${id}`] || 0, dayDelTs);
      const lTs = lb ? (lb.updatedAt || lDayTs || 0) : 0;
      const rTs = rb ? (rb.updatedAt || rDayTs || 0) : 0;
      if (blkDelTs > Math.max(lTs, rTs)) return;
      if (lb && !rb) {
        outBlocks.push(lb);
      } else if (rb && !lb) {
        outBlocks.push(rb);
      } else if (lb && rb) {
        const lDone = lb.sets.filter(s => s.done).length;
        const rDone = rb.sets.filter(s => s.done).length;
        const pickRemote = rTs > lTs || (rTs === lTs && rDone > lDone);
        outBlocks.push(pickRemote ? rb : lb);
      }
    });

    if (outBlocks.length) {
      if (typeof normalizeSupersets === 'function') normalizeSupersets(outBlocks);
      merged.workouts[dt] = outBlocks;
      const newerMeta = rDayTs > lDayTs ? { ...rm } : (lDayTs > rDayTs ? { ...lm } : { ...rm, ...lm });
      if (lDayTs === rDayTs) {
        if (!newerMeta.note && (lm.note || rm.note)) newerMeta.note = lm.note || rm.note;
        if (!newerMeta.sessionStartTs && (lm.sessionStartTs || rm.sessionStartTs)) {
          const src = lm.sessionStartTs ? lm : rm;
          newerMeta.sessionStartTs = src.sessionStartTs;
          if (src.sessionEndTs) newerMeta.sessionEndTs = src.sessionEndTs;
        }
      }
      newerMeta.updatedAt = Math.max(lDayTs, rDayTs);
      merged.dayMeta[dt] = newerMeta;
    } else if (dayDelTs <= Math.max(lDayTs, rDayTs) && (Object.keys(lm).length || Object.keys(rm).length)) {
      const newerMeta = rDayTs > lDayTs ? { ...rm } : (lDayTs > rDayTs ? { ...lm } : { ...rm, ...lm });
      newerMeta.updatedAt = Math.max(lDayTs, rDayTs);
      merged.dayMeta[dt] = newerMeta;
    } else {
      delete merged.dayMeta[dt];
    }
  });

  // Merge exercises (tombstone-aware, newest updatedAt wins)
  merged.exercises = {};
  const allExNames = new Set([...Object.keys(rem.exercises || {}), ...Object.keys(loc.exercises || {})]);
  allExNames.forEach(name => {
    const le = loc.exercises?.[name];
    const re = rem.exercises?.[name];
    const delTs = mergedDel.exercises[name] || 0;
    const lTs = le?.updatedAt || 0;
    const rTs = re?.updatedAt || 0;
    if (delTs > Math.max(lTs, rTs)) return;
    if (le && re) merged.exercises[name] = rTs > lTs ? re : le;
    else if (le) merged.exercises[name] = le;
    else if (re) merged.exercises[name] = re;
  });

  // Merge routines (tombstone-aware, newest updatedAt wins, preserving latest drag order)
  const rtById = {};
  const locRts = new Map((loc.routines || []).filter(r => r && r.id).map(r => [r.id, r]));
  const remRts = new Map((rem.routines || []).filter(r => r && r.id).map(r => [r.id, r]));
  const lRtOrdTs = Number(loc.settings?.routinesOrderUpdatedAt) || 0;
  const rRtOrdTs = Number(rem.settings?.routinesOrderUpdatedAt) || 0;
  const rtIdOrder = rRtOrdTs > lRtOrdTs
    ? new Set([...remRts.keys(), ...locRts.keys()])
    : new Set([...locRts.keys(), ...remRts.keys()]);
  rtIdOrder.forEach(id => {
    const lr = locRts.get(id), rr = remRts.get(id);
    const delTs = mergedDel.routines[id] || 0;
    const lTs = lr?.updatedAt || 0, rTs = rr?.updatedAt || 0;
    if (delTs > Math.max(lTs, rTs)) return;
    rtById[id] = (lr && rr) ? (rTs > lTs ? rr : lr) : (lr || rr);
  });
  merged.routines = Object.values(rtById);
  mergedSettings.routinesOrderUpdatedAt = Math.max(lRtOrdTs, rRtOrdTs);

  // Merge categories (tombstone-aware, newest updatedAt wins, preserving latest drag order)
  const catByName = {};
  const locCats = new Map((loc.categories || []).filter(c => c && c.name).map(c => [c.name, c]));
  const remCats = new Map((rem.categories || []).filter(c => c && c.name).map(c => [c.name, c]));
  const lCatOrdTs = Number(loc.settings?.categoriesOrderUpdatedAt) || 0;
  const rCatOrdTs = Number(rem.settings?.categoriesOrderUpdatedAt) || 0;
  const catNameOrder = rCatOrdTs > lCatOrdTs
    ? new Set([...remCats.keys(), ...locCats.keys()])
    : new Set([...locCats.keys(), ...remCats.keys()]);
  catNameOrder.forEach(name => {
    const lc = locCats.get(name), rc = remCats.get(name);
    const delTs = mergedDel.categories[name] || 0;
    const lTs = lc?.updatedAt || 0, rTs = rc?.updatedAt || 0;
    if (delTs > Math.max(lTs, rTs)) return;
    catByName[name] = (lc && rc) ? (rTs > lTs ? rc : lc) : (lc || rc);
  });
  merged.categories = Object.values(catByName);
  if (!merged.categories.length) merged.categories = defaultCategories();
  mergedSettings.categoriesOrderUpdatedAt = Math.max(lCatOrdTs, rCatOrdTs);

  // Merge bodyMetrics (tombstone-aware)
  const bmByDate = {};
  const locBm = new Map((loc.bodyMetrics || []).filter(x => x && x.date).map(x => [x.date, x]));
  const remBm = new Map((rem.bodyMetrics || []).filter(x => x && x.date).map(x => [x.date, x]));
  const allBmDates = new Set([...locBm.keys(), ...remBm.keys()]);
  allBmDates.forEach(dt => {
    const lb = locBm.get(dt), rb = remBm.get(dt);
    const delTs = mergedDel.bodyMetrics[dt] || 0;
    const lTs = lb?.updatedAt || 0, rTs = rb?.updatedAt || 0;
    if (delTs > Math.max(lTs, rTs)) return;
    if (lb && rb) bmByDate[dt] = rTs > lTs ? { ...lb, ...rb } : { ...rb, ...lb };
    else bmByDate[dt] = lb || rb;
  });
  merged.bodyMetrics = Object.values(bmByDate).sort((a, b) => a.date.localeCompare(b.date));

  return migrateState(merged);
}

async function syncPullFromDrive(interactive = false) {
  if (driveSyncBusy || !state.settings.driveClientId) return;
  driveSyncBusy = true;
  updateSyncBadge('busy', 'Leyendo...');
  try {
    const token = await ensureDriveToken(interactive);
    setDriveLog('2/3 Buscando copia de seguridad en Drive...');
    let fileId = state.settings.driveJsonId || '';
    if (!fileId) {
      const f = await driveFindFile('FitNotesPlus_State.json', token, state.settings.driveFolderId || '');
      if (f) fileId = f.id;
    }
    if (!fileId) {
      if (interactive) showToast('No hay copia de seguridad previa en Drive; subiendo actual...');
      driveSyncBusy = false;
      return syncPushToDrive(interactive);
    }
    setDriveLog('3/3 Descargando copia de seguridad desde Drive...');
    let r = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: 'Bearer ' + token }
    }, 25000);
    if (r.status === 404) {
      state.settings.driveJsonId = '';
      const f = await driveFindFile('FitNotesPlus_State.json', token, state.settings.driveFolderId || '');
      if (!f) {
        if (interactive) showToast('No hay copia de seguridad previa en Drive; subiendo actual...');
        driveSyncBusy = false;
        return syncPushToDrive(interactive);
      }
      fileId = f.id;
      r = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
        headers: { Authorization: 'Bearer ' + token }
      }, 25000);
    }
    if (r.status === 401) handleDriveAuthExpired('Descargar');
    if (!r.ok) throw new Error(`Error leyendo Drive (${r.status})`);
    const remote = await r.json();
    if (!interactive) {
      if (remote && remote.updatedAt && remote.updatedAt > state.updatedAt) {
        state = mergeStates(state, remote);
        state.settings.driveJsonId = fileId;
        recalculateAllExercisePRs(state);
        await idbSet(IDB_KEY, state);
        saveLocalMeta();
        invalidatePrevCache();
        renderAll();
        setDriveLog(`✓ Fusionado con Drive · ${formatTimeAR(Date.now())}`);
        showToast('Fusionado con Google Drive ✓');
      }
    } else {
      openDrivePullConfirmModal({
        remote, fileId,
        title: 'Confirmar descarga desde Drive',
        icon: 'download',
        remoteHeading: 'Copia en Google Drive',
        showLocalCard: true,
        replaceLabel: 'Reemplazar'
      });
    }
    updateSyncBadge('ok', 'Drive OK');
  } catch (e) {
    if (!interactive) {
      // Silent open check failed (normal when token expired) -> stay quietly ready without error badge
      updateSyncBadge();
    } else {
      updateSyncBadge('err', 'Sin conexión');
      const msg = e?.message || 'Error al leer Drive';
      setDriveLog('Error: ' + msg, true);
      showToast(msg);
    }
  } finally {
    driveSyncBusy = false;
  }
}

function connectAndSyncDrive(dir) {
  if (driveSyncBusy) {
    showToast('Sincronización en curso...');
    return;
  }
  if (dir === 'pull') syncPullFromDrive(true);
  else syncPushToDrive(true);
}
