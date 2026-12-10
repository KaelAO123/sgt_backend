(() => {
  'use strict';

  const API_BASE = '/api/v1/tareas';
  const PAGE_SIZE = 10;

  const state = {
    pending: [],
    completed: [],
    hasMore: false,
    isLoadingInitial: false,
    isLoadingMore: false,
    searchQuery: '',
    editingId: null,
    titleTouched: false,
    suppressNextTitleBlur: false
  };

  // Referencias del DOM
  const dom = {
    todayDate: document.getElementById('today-date'),
    countPending: document.getElementById('count-pending'),
    countCompleted: document.getElementById('count-completed'),
    sessionBarCompleted: document.getElementById('session-bar-completed'),
    sessionBarPending: document.getElementById('session-bar-pending'),

    taskForm: document.getElementById('task-form'),
    tituloInput: document.getElementById('titulo'),
    tituloCounter: document.getElementById('titulo-counter'),
    tituloError: document.getElementById('titulo-error'),
    descripcionInput: document.getElementById('descripcion'),
    descripcionCounter: document.getElementById('descripcion-counter'),
    formBanner: document.getElementById('form-banner'),
    submitBtn: document.getElementById('submit-btn'),

    searchInput: document.getElementById('search-input'),
    searchClear: document.getElementById('search-clear'),

    pendingBadge: document.getElementById('pending-badge'),
    pendingLoading: document.getElementById('pending-loading'),
    pendingError: document.getElementById('pending-error'),
    pendingErrorMsg: document.getElementById('pending-error-msg'),
    pendingRetryBtn: document.getElementById('pending-retry-btn'),
    pendingEmpty: document.getElementById('pending-empty'),
    pendingEmptyTitle: document.getElementById('pending-empty-title'),
    pendingEmptySubtitle: document.getElementById('pending-empty-subtitle'),
    pendingList: document.getElementById('pending-list'),

    loadMoreError: document.getElementById('load-more-error'),
    loadMoreErrorMsg: document.getElementById('load-more-error-msg'),
    loadMoreRetryBtn: document.getElementById('load-more-retry-btn'),
    loadMoreWrapper: document.getElementById('load-more-wrapper'),
    loadMoreBtn: document.getElementById('load-more-btn'),

    completedBadge: document.getElementById('completed-badge'),
    completedEmpty: document.getElementById('completed-empty'),
    completedList: document.getElementById('completed-list')
  };

  let searchDebounceTimer = null;
  let activeFetchController = null;

  function setVisible(element, visible) {
    if (!element) return;
    element.classList.toggle('hidden', !visible);
  }

  function formatHeaderDate() {
    try {
      const formatted = new Intl.DateTimeFormat('es-AR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
      }).format(new Date());
      return formatted.charAt(0).toUpperCase() + formatted.slice(1);
    } catch {
      return 'Jornada actual';
    }
  }

  function formatTaskDate(isoString) {
    if (!isoString) return '';
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) return '';
    try {
      return new Intl.DateTimeFormat('es-AR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(parsed);
    } catch {
      return parsed.toLocaleDateString('es-ES');
    }
  }

  function extractErrorMessage(payload, fallbackMessage) {
    if (!payload) return fallbackMessage;
    const detail = payload.detail;

    if (Array.isArray(detail) && detail.length > 0) {
      const messages = detail
        .map((item) => {
          if (typeof item === 'string') return item.trim();
          if (item && typeof item.msg === 'string') {
            return item.msg.replace(/^Value error,\s*/i, '').trim();
          }
          return '';
        })
        .filter(Boolean);

      if (messages.length > 0) {
        return messages.join('. ');
      }
    }

    if (typeof detail === 'string' && detail.trim() !== '') {
      return detail.trim();
    }

    return fallbackMessage;
  }

  async function requestJson(url, options = {}) {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {})
      },
      ...options
    });

    let data = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch {
        data = null;
      }
    }

    if (!response.ok) {
      const fallback = `No se pudo completar la operación (código ${response.status}).`;
      throw new Error(extractErrorMessage(data, fallback));
    }

    return data;
  }

  // Contadores y barra de progreso del encabezado
  function updateCountersAndPulse() {
    const pendingCount = state.pending.length;
    const completedCount = state.completed.length;
    const total = pendingCount + completedCount;

    dom.countPending.textContent = String(pendingCount);
    dom.countCompleted.textContent = String(completedCount);
    dom.pendingBadge.textContent = String(pendingCount);
    dom.completedBadge.textContent = String(completedCount);

    if (total === 0) {
      dom.sessionBarCompleted.style.width = '0%';
      dom.sessionBarPending.style.width = '0%';
    } else {
      const completedPct = Math.round((completedCount / total) * 100);
      const pendingPct = 100 - completedPct;
      dom.sessionBarCompleted.style.width = `${completedPct}%`;
      dom.sessionBarPending.style.width = `${pendingPct}%`;
    }
  }

  // Validación controlada del campo título
  function showTitleError(message) {
    if (message) {
      dom.tituloError.textContent = message;
      setVisible(dom.tituloError, true);
      dom.tituloInput.setAttribute('aria-invalid', 'true');
      dom.tituloInput.classList.add('border-red-500');
      dom.tituloInput.classList.remove('border-slate-300');
    } else {
      dom.tituloError.textContent = '';
      setVisible(dom.tituloError, false);
      dom.tituloInput.setAttribute('aria-invalid', 'false');
      dom.tituloInput.classList.remove('border-red-500');
      dom.tituloInput.classList.add('border-slate-300');
    }
  }

  function validateTitleField() {
    const value = dom.tituloInput.value.trim();
    if (value.length === 0) {
      showTitleError('El título es obligatorio.');
      return false;
    }
    showTitleError('');
    return true;
  }

  function showFormBanner(message, type = 'error') {
    if (!message) {
      dom.formBanner.textContent = '';
      setVisible(dom.formBanner, false);
      return;
    }

    dom.formBanner.textContent = message;
    dom.formBanner.className = 'rounded-lg px-3.5 py-2.5 text-xs font-medium border';

    if (type === 'success') {
      dom.formBanner.classList.add('bg-emerald-50', 'border-emerald-200', 'text-emerald-800');
    } else {
      dom.formBanner.classList.add('bg-red-50', 'border-red-200', 'text-red-800');
    }

    setVisible(dom.formBanner, true);
  }

  // Construcción segura de tarjetas pendientes con textContent
  // Orden estricto del contenido: 1) Título, 2) Descripción, 3) Fecha
  function createPendingCardElement(tarea) {
    const li = document.createElement('li');
    li.className = 'task-slip animate-slip';
    li.dataset.id = tarea.id;

    if (state.editingId === tarea.id) {
      li.appendChild(createInlineEditForm(tarea));
      return li;
    }

    const layout = document.createElement('div');
    layout.className = 'flex flex-col sm:flex-row sm:items-stretch';

    // Cuerpo principal de la ficha (Título -> Descripción -> Fecha)
    const body = document.createElement('div');
    body.className = 'flex-1 min-w-0 p-4 sm:p-5';

    const titleEl = document.createElement('h3');
    titleEl.className = 'font-editorial text-xl font-medium text-slate-900 leading-snug task-copy';
    titleEl.textContent = tarea.titulo;
    body.appendChild(titleEl);

    if (typeof tarea.descripcion === 'string' && tarea.descripcion.trim() !== '') {
      const descEl = document.createElement('p');
      descEl.className = 'mt-1.5 text-sm text-slate-600 leading-relaxed whitespace-pre-line task-copy';
      descEl.textContent = tarea.descripcion;
      body.appendChild(descEl);
    }

    const metaRow = document.createElement('div');
    metaRow.className = 'mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500';

    const timeEl = document.createElement('time');
    if (tarea.fecha_creacion) {
      timeEl.setAttribute('datetime', tarea.fecha_creacion);
    }
    timeEl.textContent = `Creada el ${formatTaskDate(tarea.fecha_creacion)}`;
    metaRow.appendChild(timeEl);

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'text-xs font-medium text-slate-500 hover:text-indigo-700 underline decoration-slate-300 underline-offset-2 transition-colors';
    editBtn.textContent = 'Editar';
    editBtn.addEventListener('click', () => {
      state.editingId = tarea.id;
      renderPendingSection();
    });
    metaRow.appendChild(editBtn);

    body.appendChild(metaRow);

    // Espacio para errores puntuales de la tarjeta sin alert()
    const cardError = document.createElement('p');
    cardError.setAttribute('role', 'alert');
    cardError.className = 'hidden mt-2.5 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-800 task-copy';
    body.appendChild(cardError);

    // Talón troquelado con el botón obligatorio "✓ Completar"
    const stub = document.createElement('div');
    stub.className = 'slip-stub px-4 py-3 sm:py-4 sm:px-4 flex items-center justify-end sm:justify-center shrink-0 bg-slate-50/50 rounded-b-xl sm:rounded-bl-none sm:rounded-r-xl';

    const completeBtn = document.createElement('button');
    completeBtn.type = 'button';
    completeBtn.className = 'btn-complete w-full sm:w-auto rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap';
    completeBtn.textContent = '✓ Completar';
    completeBtn.addEventListener('click', () => {
      handleCompleteTask(tarea.id, completeBtn, editBtn, cardError);
    });

    stub.appendChild(completeBtn);
    layout.appendChild(body);
    layout.appendChild(stub);
    li.appendChild(layout);

    return li;
  }

  function createInlineEditForm(tarea) {
    const form = document.createElement('form');
    form.noValidate = true;
    form.className = 'p-4 sm:p-5 space-y-3';

    const titleWrap = document.createElement('div');
    const titleLabel = document.createElement('label');
    const titleId = `edit-title-${tarea.id}`;
    titleLabel.setAttribute('for', titleId);
    titleLabel.className = 'block text-xs font-semibold text-slate-700 mb-1';
    titleLabel.textContent = 'Título';

    const titleInput = document.createElement('input');
    titleInput.id = titleId;
    titleInput.type = 'text';
    titleInput.maxLength = 200;
    titleInput.value = tarea.titulo;
    titleInput.className = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600';

    const titleErr = document.createElement('p');
    titleErr.setAttribute('role', 'alert');
    titleErr.className = 'hidden mt-1 text-xs font-medium text-red-700';

    titleWrap.appendChild(titleLabel);
    titleWrap.appendChild(titleInput);
    titleWrap.appendChild(titleErr);

    const descWrap = document.createElement('div');
    const descLabel = document.createElement('label');
    const descId = `edit-desc-${tarea.id}`;
    descLabel.setAttribute('for', descId);
    descLabel.className = 'block text-xs font-semibold text-slate-700 mb-1';
    descLabel.textContent = 'Descripción';

    const descInput = document.createElement('textarea');
    descInput.id = descId;
    descInput.rows = 2;
    descInput.maxLength = 1000;
    descInput.value = tarea.descripcion || '';
    descInput.className = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 resize-y';

    descWrap.appendChild(descLabel);
    descWrap.appendChild(descInput);

    const apiErr = document.createElement('p');
    apiErr.setAttribute('role', 'alert');
    apiErr.className = 'hidden rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-800';

    const actions = document.createElement('div');
    actions.className = 'flex items-center justify-end gap-2 pt-1';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50';
    cancelBtn.textContent = 'Cancelar';
    cancelBtn.addEventListener('click', () => {
      state.editingId = null;
      renderPendingSection();
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'btn-indigo rounded-lg px-3.5 py-1.5 text-xs font-semibold';
    saveBtn.textContent = 'Guardar cambios';

    actions.appendChild(cancelBtn);
    actions.appendChild(saveBtn);

    form.appendChild(titleWrap);
    form.appendChild(descWrap);
    form.appendChild(apiErr);
    form.appendChild(actions);

    form.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        state.editingId = null;
        renderPendingSection();
      }
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const cleanTitle = titleInput.value.trim();
      const cleanDesc = descInput.value.trim();

      if (!cleanTitle) {
        titleErr.textContent = 'El título es obligatorio.';
        setVisible(titleErr, true);
        titleInput.focus();
        return;
      }

      setVisible(titleErr, false);
      setVisible(apiErr, false);
      saveBtn.disabled = true;
      cancelBtn.disabled = true;
      saveBtn.textContent = 'Guardando...';

      try {
        const updated = await requestJson(`${API_BASE}/${encodeURIComponent(tarea.id)}`, {
          method: 'PUT',
          body: JSON.stringify({
            titulo: cleanTitle,
            descripcion: cleanDesc === '' ? null : cleanDesc
          })
        });

        const index = state.pending.findIndex((item) => item.id === tarea.id);
        if (index !== -1) {
          state.pending[index] = updated;
        }
        state.editingId = null;
        renderPendingSection();
      } catch (error) {
        apiErr.textContent = error.message || 'No se pudieron guardar los cambios.';
        setVisible(apiErr, true);
        saveBtn.disabled = false;
        cancelBtn.disabled = false;
        saveBtn.textContent = 'Guardar cambios';
      }
    });

    return form;
  }

  // Construcción de tarjetas completadas en verde (Título -> Descripción -> Fecha)
  function createCompletedCardElement(tarea) {
    const li = document.createElement('li');
    li.className = 'completed-slip animate-slip p-4 sm:px-5 sm:py-4';
    li.dataset.id = tarea.id;

    const headerRow = document.createElement('div');
    headerRow.className = 'flex items-start justify-between gap-3';

    const titleEl = document.createElement('h3');
    titleEl.className = 'font-editorial text-lg font-medium text-emerald-950 leading-snug task-copy';
    titleEl.textContent = tarea.titulo;

    const statusBadge = document.createElement('span');
    statusBadge.className = 'shrink-0 inline-flex items-center rounded-full bg-emerald-200/75 px-2.5 py-0.5 text-xs font-semibold text-emerald-900';
    statusBadge.textContent = '✓ Completada';

    headerRow.appendChild(titleEl);
    headerRow.appendChild(statusBadge);
    li.appendChild(headerRow);

    if (typeof tarea.descripcion === 'string' && tarea.descripcion.trim() !== '') {
      const descEl = document.createElement('p');
      descEl.className = 'mt-1 text-sm text-emerald-900/80 leading-relaxed whitespace-pre-line task-copy';
      descEl.textContent = tarea.descripcion;
      li.appendChild(descEl);
    }

    const timeEl = document.createElement('time');
    timeEl.className = 'block mt-2 text-xs text-emerald-800/75';
    const refDate = tarea.fecha_actualizacion || tarea.fecha_creacion;
    if (refDate) {
      timeEl.setAttribute('datetime', refDate);
    }
    timeEl.textContent = `Completada el ${formatTaskDate(refDate)}`;
    li.appendChild(timeEl);

    return li;
  }

  // Renderizado de la sección Pendientes respetando estados de carga, error y vacío
  function renderPendingSection() {
    updateCountersAndPulse();

    if (state.isLoadingInitial) {
      setVisible(dom.pendingLoading, true);
      setVisible(dom.pendingError, false);
      setVisible(dom.pendingEmpty, false);
      setVisible(dom.pendingList, false);
      setVisible(dom.loadMoreWrapper, false);
      return;
    }

    setVisible(dom.pendingLoading, false);

    dom.pendingList.textContent = '';

    if (state.pending.length === 0) {
      setVisible(dom.pendingList, false);
      setVisible(dom.loadMoreWrapper, false);

      if (dom.pendingError.classList.contains('hidden')) {
        if (state.searchQuery) {
          dom.pendingEmptyTitle.textContent = 'Sin coincidencias';
          dom.pendingEmptySubtitle.textContent = `No encontramos tareas pendientes para «${state.searchQuery}».`;
        } else {
          dom.pendingEmptyTitle.textContent = 'Todo al día por ahora';
          dom.pendingEmptySubtitle.textContent = 'No tenés tareas pendientes. Usá el formulario para anotar la próxima.';
        }
        setVisible(dom.pendingEmpty, true);
      } else {
        setVisible(dom.pendingEmpty, false);
      }
      return;
    }

    setVisible(dom.pendingEmpty, false);
    setVisible(dom.pendingError, false);

    const fragment = document.createDocumentFragment();
    for (const tarea of state.pending) {
      fragment.appendChild(createPendingCardElement(tarea));
    }
    dom.pendingList.appendChild(fragment);
    setVisible(dom.pendingList, true);

    setVisible(dom.loadMoreWrapper, state.hasMore);
    dom.loadMoreBtn.disabled = state.isLoadingMore;
    dom.loadMoreBtn.textContent = state.isLoadingMore ? 'Cargando...' : 'Cargar más';
  }

  // Renderizado de la sección Completadas
  function renderCompletedSection() {
    updateCountersAndPulse();
    dom.completedList.textContent = '';

    if (state.completed.length === 0) {
      setVisible(dom.completedEmpty, true);
      setVisible(dom.completedList, false);
      return;
    }

    setVisible(dom.completedEmpty, false);
    const fragment = document.createDocumentFragment();
    for (const tarea of state.completed) {
      fragment.appendChild(createCompletedCardElement(tarea));
    }
    dom.completedList.appendChild(fragment);
    setVisible(dom.completedList, true);
  }

  // Carga paginada con skip dinámico según pendientes cargadas y descarte de IDs repetidos
  async function loadPendingTasks({ append = false } = {}) {
    if (append) {
      if (state.isLoadingMore || state.isLoadingInitial) return;
      state.isLoadingMore = true;
      setVisible(dom.loadMoreError, false);
      dom.loadMoreBtn.disabled = true;
      dom.loadMoreBtn.textContent = 'Cargando...';
    } else {
      if (activeFetchController) {
        activeFetchController.abort();
      }
      activeFetchController = new AbortController();
      state.isLoadingInitial = true;
      setVisible(dom.pendingError, false);
      setVisible(dom.loadMoreError, false);
      renderPendingSection();
    }

    // Vuelve a pedir desde el inicio: así no se saltean tareas si se agregaron o completaron otras
    const limit = PAGE_SIZE + (append ? state.pending.length : 0);
    const params = new URLSearchParams({
      skip: '0',
      limit: String(limit)
    });

    if (state.searchQuery !== '') {
      params.set('search', state.searchQuery);
    }

    const signal = !append && activeFetchController ? activeFetchController.signal : undefined;

    try {
      const items = await requestJson(`${API_BASE}/pendientes?${params.toString()}`, { signal });
      const list = Array.isArray(items) ? items : [];

      state.hasMore = list.length === limit;

      const completedIds = new Set(state.completed.map((item) => item.id));

      if (!append) {
        const seenIds = new Set();
        const freshPending = [];
        for (const tarea of list) {
          if (tarea && tarea.id && !seenIds.has(tarea.id) && !completedIds.has(tarea.id)) {
            seenIds.add(tarea.id);
            freshPending.push(tarea);
          }
        }
        state.pending = freshPending;
      } else {
        const existingIds = new Set(state.pending.map((item) => item.id));
        for (const tarea of list) {
          if (tarea && tarea.id && !existingIds.has(tarea.id) && !completedIds.has(tarea.id)) {
            existingIds.add(tarea.id);
            state.pending.push(tarea);
          }
        }
      }
    } catch (error) {
      if (error && error.name === 'AbortError') {
        return;
      }

      const message = error.message || 'No pudimos conectar con el servidor. Revisá tu conexión e intentá de nuevo.';

      if (append && state.pending.length > 0) {
        // Error al "Cargar más": mantiene visibles las tarjetas ya cargadas y ofrece reintentar
        dom.loadMoreErrorMsg.textContent = message;
        setVisible(dom.loadMoreError, true);
      } else {
        dom.pendingErrorMsg.textContent = message;
        setVisible(dom.pendingError, true);
      }
    } finally {
      if (append) {
        state.isLoadingMore = false;
      } else {
        state.isLoadingInitial = false;
      }
      renderPendingSection();
    }
  }

  // Alta de tarea nueva
  async function handleCreateTask(event) {
    event.preventDefault();
    showFormBanner('');

    state.titleTouched = true;
    if (!validateTitleField()) {
      dom.tituloInput.focus();
      return;
    }

    const titulo = dom.tituloInput.value.trim();
    const rawDescripcion = dom.descripcionInput.value.trim();
    const descripcion = rawDescripcion === '' ? null : rawDescripcion;

    dom.submitBtn.disabled = true;
    dom.submitBtn.textContent = 'Guardando...';

    try {
      const created = await requestJson(API_BASE, {
        method: 'POST',
        body: JSON.stringify({ titulo, descripcion })
      });

      // Limpieza del formulario sin disparar error de campo vacío al salir o reiniciar
      state.suppressNextTitleBlur = true;
      dom.taskForm.reset();
      if (document.activeElement === dom.tituloInput) {
        dom.tituloInput.blur();
      }
      state.suppressNextTitleBlur = false;
      state.titleTouched = false;
      showTitleError('');
      updateCharCounters();

      // Si había un filtro activo que ocultaría la tarea recién creada, lo limpiamos
      if (state.searchQuery !== '') {
        const needle = state.searchQuery.toLowerCase();
        const matchesFilter =
          created.titulo.toLowerCase().includes(needle) ||
          (created.descripcion && created.descripcion.toLowerCase().includes(needle));

        if (!matchesFilter) {
          state.searchQuery = '';
          dom.searchInput.value = '';
          setVisible(dom.searchClear, false);
          await loadPendingTasks({ append: false });
          return;
        }
      }

      if (!state.pending.some((item) => item.id === created.id)) {
        state.pending.unshift(created);
      }
      setVisible(dom.pendingError, false);
      renderPendingSection();
    } catch (error) {
      showFormBanner(error.message || 'No se pudo guardar la tarea.');
    } finally {
      dom.submitBtn.disabled = false;
      dom.submitBtn.textContent = 'Guardar tarea';
    }
  }

  // Completar tarea y traer las siguientes del servidor si se vaciaron las cargadas pero quedan más
  async function handleCompleteTask(tareaId, completeBtn, editBtn, cardErrorEl) {
    setVisible(cardErrorEl, false);
    completeBtn.disabled = true;
    if (editBtn) editBtn.disabled = true;
    completeBtn.textContent = 'Completando...';

    try {
      const completedTask = await requestJson(
        `${API_BASE}/${encodeURIComponent(tareaId)}/completar`,
        { method: 'PATCH' }
      );

      state.pending = state.pending.filter((item) => item.id !== tareaId);
      if (state.editingId === tareaId) {
        state.editingId = null;
      }

      if (!state.completed.some((item) => item.id === completedTask.id)) {
        state.completed.unshift(completedTask);
      }

      renderCompletedSection();

      // Si completamos todas las cargadas pero quedan más en el servidor, traemos el siguiente lote
      if (state.pending.length === 0 && state.hasMore) {
        await loadPendingTasks({ append: false });
      } else {
        renderPendingSection();
      }
    } catch (error) {
      cardErrorEl.textContent = error.message || 'No se pudo completar la tarea. Intentá nuevamente.';
      setVisible(cardErrorEl, true);
      completeBtn.disabled = false;
      if (editBtn) editBtn.disabled = false;
      completeBtn.textContent = '✓ Completar';
    }
  }

  function updateCharCounters() {
    dom.tituloCounter.textContent = `${dom.tituloInput.value.length}/200`;
    dom.descripcionCounter.textContent = `${dom.descripcionInput.value.length}/1000`;
  }

  function bindEvents() {
    dom.taskForm.addEventListener('submit', handleCreateTask);

    dom.tituloInput.addEventListener('input', () => {
      updateCharCounters();
      showFormBanner('');
      if (state.titleTouched && dom.tituloInput.value.trim().length > 0) {
        showTitleError('');
      }
    });

    dom.tituloInput.addEventListener('blur', () => {
      if (state.suppressNextTitleBlur) return;
      state.titleTouched = true;
      validateTitleField();
    });

    dom.descripcionInput.addEventListener('input', () => {
      updateCharCounters();
      showFormBanner('');
    });

    dom.loadMoreBtn.addEventListener('click', () => {
      loadPendingTasks({ append: true });
    });

    dom.loadMoreRetryBtn.addEventListener('click', () => {
      if (state.pending.length > 0) {
        loadPendingTasks({ append: true });
      } else {
        loadPendingTasks({ append: false });
      }
    });

    dom.pendingRetryBtn.addEventListener('click', () => {
      loadPendingTasks({ append: false });
    });

    dom.searchInput.addEventListener('input', () => {
      const value = dom.searchInput.value.trim();
      setVisible(dom.searchClear, dom.searchInput.value.length > 0);

      if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
      }

      searchDebounceTimer = setTimeout(() => {
        if (state.searchQuery !== value) {
          state.searchQuery = value;
          state.editingId = null;
          loadPendingTasks({ append: false });
        }
      }, 260);
    });

    dom.searchClear.addEventListener('click', () => {
      if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
      }
      dom.searchInput.value = '';
      setVisible(dom.searchClear, false);
      if (state.searchQuery !== '') {
        state.searchQuery = '';
        state.editingId = null;
        loadPendingTasks({ append: false });
      }
      dom.searchInput.focus();
    });
  }

  function init() {
    dom.todayDate.textContent = formatHeaderDate();
    showTitleError('');
    updateCharCounters();
    renderCompletedSection();
    bindEvents();
    loadPendingTasks({ append: false });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
