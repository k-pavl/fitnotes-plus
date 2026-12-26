/* FitNotes+ v2.32.0 — sync.js (Settings, Changelog, CSV/JSON Backup & Google Drive FitNotes+ Folder Merge) */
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
        <div class="card-title">Pantalla</div>
        <div class="field-row">
          <div class="field-lbl">Tema de la app</div>
          <div class="seg-inline">
            <button class="seg-in-btn ${(s.themeMode||'dark')==='dark'?'active':''}" onclick="setThemeMode('dark')">Oscuro</button>
            <button class="seg-in-btn ${s.themeMode==='light'?'active':''}" onclick="setThemeMode('light')">Claro</button>
            <button class="seg-in-btn ${s.themeMode==='auto'?'active':''}" onclick="setThemeMode('auto')">Automático</button>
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
      </div>

      <div class="card">
        <div class="card-title">Alertas</div>
        <div class="field-row">
          <div class="field-lbl">Sonido y vibración</div>
          <button class="switch ${s.soundEnabled?'on':''}" onclick="state.settings.soundEnabled=!state.settings.soundEnabled;persistState(false);renderSettingsView();"></button>
        </div>
        <div class="field-row">
          <div class="field-lbl">Aviso de descanso en otra app</div>
          <button class="switch ${s.restNotifyEnabled?'on':''}" onclick="toggleRestBackgroundNotify();renderSettingsView();"></button>
        </div>
      </div>

      <div class="card">
        <div class="card-title">
          <span>Aplicación</span>
          <span class="mini-tag" style="color:var(--ink-blue)">FitNotes+ v2.32.0</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="chip-btn blue" onclick="checkAppUpdateNow()">Buscar actualización</button>
          <button class="chip-btn" onclick="openChangelogModal()">Ver historial de versiones</button>
        </div>
      </div>
    `;
  } else {
    body = `
      <div class="desktop-grid">
        <div class="card">
          <div class="card-title">
            <span>Google Drive</span>
            <button class="help-q-btn" onclick="openDriveGuideModal()" title="Cómo configurar Google Drive">?</button>
          </div>
          <div class="field-row">
            <div><div class="field-lbl">Sincronización automática</div><div class="field-help">Carpeta: FitNotes+ · Última: ${formatDateTimeAR(s.lastDriveSync)}</div></div>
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
            <button class="chip-btn blue" onclick="connectAndSyncDrive('push')">Subir</button>
            <button class="chip-btn" onclick="connectAndSyncDrive('pull')">Descargar</button>
            <button class="chip-btn" onclick="openDriveSnapshotsModal()">Copias de seguridad</button>
            <button class="chip-btn red" onclick="resetDriveSyncLock()">Reiniciar conexión</button>
          </div>
          ${lastDriveLog ? `<div id="driveStatusBox" style="margin-top:8px;padding:7px 9px;border-radius:8px;background:var(--surface2);border:1px solid var(--border);font-size:11.5px;color:var(--muted)">${esc(lastDriveLog)}</div>` : '<div id="driveStatusBox" style="display:none"></div>'}
        </div>

        <div class="card">
          <div class="card-title">Copia de seguridad local</div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:10px">
            <strong>${totalSets.toLocaleString('es-AR')} series</strong> (${doneSets.toLocaleString('es-AR')} ✓) · <strong>${totalDays} días</strong>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="chip-btn blue" onclick="exportCSV(false)">Exportar CSV</button>
            <button class="chip-btn blue" onclick="exportBackupJSON()">Exportar JSON</button>
            <label class="chip-btn" style="cursor:pointer">
              Restaurar JSON
              <input type="file" accept=".json" style="display:none" onchange="restoreBackupJSON(this)" />
            </label>
          </div>
          <div id="safetyBackupRescueSlot"></div>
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
        <button class="chip-btn amber" style="padding:5px 9px;font-size:11.5px" onclick="restoreSafetyBackupNow()">Restaurar copia</button>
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
      v: 'v2.32.0',
      items: [
        'Modo enfoque, Modo inactivo y Elongación: el acceso superior pasa a «Modo enfoque» (sin rayo); durante el descanso se suma el botón gris «Modo inactivo» que detiene la cuenta regresiva y las alertas manteniendo un cronómetro ascendente silencioso que acumula el descanso previo (o arranca en 00:00 si no había descanso activo). Al tocar Temporizador en Elongación, abre en espera hasta que toques Iniciar (y ahí corre la preparación).',
        'Tarjetas más compactas y formularios: en superseries el nombre ocupa todo el ancho arriba con «•••» a la derecha y se oculta la sublínea vacía cuando no hay nota ni PR; el PR aparece siempre en su propia línea debajo de la nota; corrección del doble salto/rebote al auto-colapsar tarjetas y superseries; auto-formato de tiempo al salir del campo y sección «Qué registra» plegable en Editar ejercicio.',
        'Exportación para IA y CSV por período: «Copiar para la IA» incluye rutinas activas completas (con superseries, descansos, metas y series W), horarios habituales, alertas de progresión, ejercicios incompletos/omitidos con motivo, comentarios deduplicados y notas del día, con casilla opcional para catálogo completo (apagada por defecto cuando hay historial) y nombres reales de secciones. Se suma «Exportar CSV» filtrado por el mismo período y 7 columnas nuevas (RoutineName, DayNote, ExerciseNote, RestSec, SecondaryMuscles, PR y RescheduledFrom).',
        'Semanas D–S en toda la app y auditoría técnica: Calendario, Volumen semanal, Diagnóstico y exportaciones unificados de domingo a sábado; protección de «Sin subir» si editás mientras sube a Drive, preservación segura de RIR 0 en JSON/Drive, corrección del badge al cancelar descarga de Drive, reinicio de alerta al sumar +15s en descanso vencido, limpieza de Modo enfoque al cruzar medianoche, colapso completo de superseries por temporizador, sellos de fecha local en archivos exportados y PR Carga habilitado desde 0 kg previos.'
      ]
    },
    {
      v: 'v2.31.0',
      items: [
        'Temporizador automático en ejercicios por tiempo (Opción A) y cierre de sesión: todo ejercicio por tiempo encadena automáticamente todas sus series pendientes (y rondas completas en superseries por tiempo) con preparación una sola vez al inicio y descanso integrado sin pasar a «pasado de tiempo»; se corrige además el modal de «Finalizar sesión · Pendientes» que quedaba abierto tras confirmar.',
        'Diagnóstico rediseñado y gráficos más limpios: nuevo orden (Resumen → Duración por rutina → Progresión y estancamientos → Ejercicios más salteados → Asimetrías izq / der → Carga semanal y deportes) con período visible en cada tarjeta; Progresión filtra solo sección Entrenamiento, suma interruptor en Editar ejercicio para excluir ejercicios de mantenimiento, oculta el bloque vacío de margen alto, usa subtítulo neutro y tope de 5 + Ver todos; Salteados y Pasados integran las series dentro del texto sin pastillas flotantes. En los gráficos de Corporal y Progreso, mínimo y máximo pasan a líneas punteadas en el eje y la barra superior muestra la última fecha y el valor actual.',
        'Palabras completas, concordancia y títulos coherentes: Cargar rutina y Copiar día agrupan ejercicios bajo subtítulos de sección con renglones limpios; palabras completas en toda la app (Entrada en calor, Entrenamiento, Otras actividades, Automática/Automático, 7 días, semanas y Superserie A, manteniendo izq / der y reps); concordancia en femenino para Última / Máxima al pie de tarjetas y Última en sincronización; subtítulos en minúscula normal; tarjetas y modales unificados (Elegir rutina, Agregar / Rutinas, Series por grupo muscular, Progreso directo al selector, Grasa (%) / Grasa (kg), Rutinas / Ejercicios / Categorías, Peso corporal base retirado de Ajustes, Pantalla y Alertas separadas, Aplicación movida a Dispositivo, Google Drive simplificado y títulos de modales con «·»).',
        'Limpieza integral de íconos y depuración técnica: se retiran los íconos decorativos en títulos de modales, menús, listas con texto, botones secundarios, secciones, motivos, barras de descanso y Deshacer (conservando navegación, controles de tiempo, botones solo-ícono, comentarios, PR, cronómetro al pie de tarjetas y el rayo de Entrenar); consolidación de migraciones de PR en prSchemaVersion, retiro de wUnit, vibrateEnabled duplicado y lectura de copias Weekly viejas, centralización de días de la semana, poda de íconos SVG sin uso y resumen del historial antiguo (v2.1–v2.20).'
      ]
    },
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
      v: 'v2.16.0 – v2.20.0',
      items: [
        'Sincronización granular por bloque en Google Drive, respaldo automático interno en IndexedDB, PRs reactivos con tope Epley, tema claro/oscuro con 3 niveles de contraste, edición rápida de ajuste de máquina, Tiempo total (H:mm) para natación y boulder, vinculación de rutinas a días realizados, gráficos con ejes X/Y y rangos 1S–Todo, reordenamiento por arrastre (≡) e importador con IA.'
      ]
    },
    {
      v: 'v2.11.0 – v2.15.0',
      items: [
        'Separación modular en archivos planos PWA, sistema de íconos SVG Duotone y nuevo ícono instalable, motor unificado en Modo entrenamiento OLED (cuentas regresivas, edición en pantalla negra, ±15 s y secuencia de Elongación), superseries unificadas por rondas, sección Cardio, gráficos semanales de 8 semanas, calendario en 2 niveles, análisis en 4 pestañas, cierre guiado con motivos y pie Última/Máx.'
      ]
    },
    {
      v: 'v2.1.0 – v2.10.0',
      items: [
        'Base PWA offline-first en IndexedDB, categorías editables, sección Extras con Pendientes, carga fiel de rutinas, volumen fraccional semanal con metas, importador PDF de Femmto, coma decimal, barra rápida ± sobre el teclado, inicio/fin de sesión, turnos independientes, selección parcial al cargar/copiar, superseries, Drive rápido y exportación CSV.'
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
  `);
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

function formatLocalFileStamp(withTime = true) {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  const datePart = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return withTime ? `${datePart}_${p(d.getHours())}_${p(d.getMinutes())}` : datePart;
}

function buildCSVString(opts = {}) {
  const lines = [
    'Date,Exercise,Category,Weight,Weight Unit,Reps,Distance,Distance Unit,Time,Comment,Completed,SetType,Effort,EffortScale,LeftReps,RightReps,Partials,BodyweightAddedKg,SupersetGroup,SupersetOrder,SupersetRound,Phase,InclinePct,SpeedKmh,SportDetail,SkipReason,SessionStart,SessionEnd,BodyWeightKg,BodyMMEKg,BodyFatPct,ActivityTotalTime,LeftTime,RightTime,SpeedUnit,RoutineName,DayNote,ExerciseNote,RestSec,SecondaryMuscles,PR,RescheduledFrom'
  ];
  const months = Number(opts?.months) || 0;
  const today = todayISO();
  const cutoff = months > 0 ? addDaysISO(today, -Math.round(months * 30.4)) : null;
  const dates = Object.keys(state.workouts || {}).filter(dt => !cutoff || (dt >= cutoff && dt <= today)).sort();
  const rtNameById = new Map((state.routines || []).map(r => [r.id, r.name]));

  dates.forEach(dt => {
    const bm = getBodyMetricsForDate(dt);
    const bwKg = bm && Number(bm.weight) > 0 ? Number(bm.weight) : (Number(state.settings.bodyweightKg) || 70);
    const bmWeightCol = bm && bm.weight != null ? bm.weight : bwKg;
    const bmMmeCol = bm && bm.mme != null ? bm.mme : '';
    const bmFatCol = bm && bm.fatPct != null ? bm.fatPct : '';
    const dm = state.dayMeta?.[dt] || {};
    const mainStart = dm.sessionStartTs ? formatClockHHMM(dm.sessionStartTs) : '';
    const mainEnd = dm.sessionEndTs ? formatClockHHMM(dm.sessionEndTs) : '';
    const routineNameCol = dm.routineId ? (rtNameById.get(dm.routineId) || '') : '';
    const dayNoteCol = dm.note || '';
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
      const exNoteCol = cfg.note || '';
      const restSecCol = (ph === 'cooldown' || ph === 'sport') ? '' : getBlockRestSec(b);
      const secMusclesCol = Array.isArray(cfg.sec) && cfg.sec.length ? cfg.sec.join(' | ') : '';
      const reschedFromCol = b.fromDate || '';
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
        const hasRir = s.rir !== '' && s.rir != null;
        const effScale = hasRir ? (getSetEffortScale(s) || 'RIR') : '';
        const skipVal = !s.done && b.skipReason ? (getSkipReasonMeta(b.skipReason)?.label || b.skipReason) : '';
        const prCol = (s.done && s.pr) ? s.pr : '';
        const row = [
          dt, b.ex, cfg.cat, w, wUnit, reps, dist, dUnit, tm, s.com || '',
          s.done ? 'YES' : 'NO',
          s.st || 'E',
          hasRir ? s.rir : '',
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
          (s.spd != null && s.spd !== '') ? getExSpeedUnit(cfg) : '',
          routineNameCol,
          dayNoteCol,
          exNoteCol,
          restSecCol,
          secMusclesCol,
          prCol,
          reschedFromCol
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
    url.searchParams.set('v', '2.32.0_' + Date.now());
    location.replace(url.toString());
  } catch (e) {
    location.reload();
  }
}

function exportCSV(silent = false, months = 0) {
  const m = Number(months) || 0;
  const csv = buildCSVString({ months: m });
  const stamp = formatLocalFileStamp(true);
  const tag = m > 0 ? `${m}M_` : '';
  downloadFile(`FitNotesPlus_Export_${tag}${stamp}.csv`, csv, 'text/csv;charset=utf-8');
  if (!silent) showToast(m > 0 ? `CSV exportado (últimos ${m} ${m === 1 ? 'mes' : 'meses'}) ✓` : 'CSV exportado (historial completo) ✓');
}

function exportBackupJSON() {
  const stamp = formatLocalFileStamp(false);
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
      <span>Subir a Drive</span>
      <span style="color:var(--muted)">›</span>
    </button>
    <button class="menu-sheet-btn" onclick="closeModal();connectAndSyncDrive('pull');">
      <span>Descargar de Drive</span>
      <span style="color:var(--muted)">›</span>
    </button>
    <button class="menu-sheet-btn" onclick="closeModal();openDriveSnapshotsModal();">
      <span>Ver copias de seguridad en Drive</span>
      <span style="color:var(--muted)">›</span>
    </button>
    <button class="menu-sheet-btn" onclick="closeModal();settingsSub='data';switchTab('settings');">
      <span>Ir a Ajustes → Datos</span>
      <span style="color:var(--muted)">›</span>
    </button>
  `, { key: 'driveQuickMenu' });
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
          if (s.rir !== '' && s.rir != null) { cs.rir = s.rir; if (s.effScale) cs.effScale = s.effScale; }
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
const DRIVE_BACKUP_INTERVAL_DAYS = 3;
const DRIVE_BACKUP_KEEP = 6;

async function driveListBackups(token, folderId = '') {
  let qRaw = `name contains '${DRIVE_BACKUP_PREFIX}' and trashed=false`;
  if (folderId) qRaw += ` and '${folderId}' in parents`;
  const q = encodeURIComponent(qRaw);
  const r = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime,size)`, {
    headers: { Authorization: 'Bearer ' + token }
  }, 15000);
  if (r.status === 401) handleDriveAuthExpired('Copias de seguridad');
  if (!r.ok) return [];
  const j = await r.json().catch(() => ({}));
  return (j.files || [])
    .filter(f => f.name && f.name.startsWith(DRIVE_BACKUP_PREFIX))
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
      return { kb, dtTxt };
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
          <div class="drive-latest-meta">${lm.kb ? `${lm.kb}` : 'Copia completa'}</div>
          <button class="chip-btn green" style="width:100%;justify-content:center;padding:10px;margin-top:9px" onclick="restoreDriveSnapshot(${jsArg(latest.id)}, ${jsArg(lm.dtTxt)})">Restaurar última</button>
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
                      <div style="font-size:11.5px;color:var(--muted)">${fm.kb || 'Copia completa'}</div>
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

    openModal('Copias de seguridad en Drive', bodyHtml);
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

function openDrivePullConfirmModal({ remote, fileId = null, title = 'Confirmar descarga desde Drive', remoteHeading = 'Copia en Google Drive', remoteTsFallback = 'Desconocida', showLocalCard = true, replaceLabel = 'Reemplazar' }) {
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
        <div style="font-weight:800;font-size:12.5px;margin-bottom:4px">Copia local actual</div>
        <div style="font-size:12px;color:var(--muted)">
          Último cambio: <strong>${esc(locS.ts)}</strong><br/>
          ${locS.days} días · ${locS.sets.toLocaleString('es-AR')} series · ${locS.rts} rutinas · ${locS.bms} pesajes
        </div>
      </div>
    ` : ''}
    <div class="card accent-blue" style="padding:10px;background:var(--surface2);margin-bottom:12px">
      <div style="font-weight:800;font-size:12.5px;color:var(--ink-blue);margin-bottom:4px">${esc(remoteHeading)}</div>
      <div style="font-size:12px;color:var(--muted)">
        Último cambio: <strong>${esc(remS.ts)}</strong><br/>
        ${remS.days} días · ${remS.sets.toLocaleString('es-AR')} series · ${remS.rts} rutinas · ${remS.bms} pesajes
      </div>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      <button class="chip-btn green" style="flex:2;justify-content:center;padding:10px" onclick="confirmApplyDrivePull(true)">Fusionar con local</button>
      <button class="chip-btn blue" style="flex:1;justify-content:center;padding:10px" onclick="confirmApplyDrivePull(false)">${esc(replaceLabel)}</button>
    </div>
  `);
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
    const pushStartUpdatedAt = Number(state.updatedAt) || 0;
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
    const lastBkDate = state.settings.lastBackupDate || '';
    if (!lastBkDate || daysBetweenISO(lastBkDate, today) >= DRIVE_BACKUP_INTERVAL_DAYS) {
      try {
        await runDrivePeriodicBackup(token, folderId, jsonStr);
        weeklyNote = ` + copia ${formatDateDM(today)}`;
      } catch (snapErr) {
        console.warn('Periodic backup skipped:', snapErr);
      }
    }
    const editedDuringPush = (Number(state.updatedAt) || 0) !== pushStartUpdatedAt;
    state.settings.lastDriveSync = Date.now();
    if (!editedDuringPush) hasDrivePendingChanges = false;
    await idbSet(IDB_KEY, state);
    saveLocalMeta();
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    if (editedDuringPush) updateSyncBadge();
    else updateSyncBadge('ok', 'Drive OK');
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
        remoteHeading: 'Copia en Google Drive',
        showLocalCard: true,
        replaceLabel: 'Reemplazar'
      });
    }
    if (!interactive) updateSyncBadge('ok', 'Drive OK');
    else updateSyncBadge();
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
