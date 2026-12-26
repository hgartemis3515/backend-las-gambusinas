/**
 * Aviso de recarga cuando el backend reinicia o cambian assets del panel.
 * Preserva URL + estado Alpine serializable + campos de formulario visibles.
 */
(function () {
  const STORAGE_KEY = 'lg-reload-ui-snapshot-v1';
  const VERSION_KEY = 'lg-client-version-v1';
  const SNOOZE_KEY = 'lg-reload-snooze-until';
  const POLL_MS = 4000;
  const COUNTDOWN_SEC = 8;
  const MAX_JSON = 450000;

  let baseline = null;
  let countdownTimer = null;
  let secondsLeft = COUNTDOWN_SEC;
  let active = false;
  let started = false;
  let pendingRestore = null;
  let restoreDone = false;
  let clearRestoreTimer = null;

  function isSerializable(value, depth) {
    if (depth > 4) return false;
    if (value == null) return true;
    const t = typeof value;
    if (t === 'string' || t === 'number' || t === 'boolean') return true;
    if (t !== 'object') return false;
    if (value instanceof Date) return true;
    if (value instanceof Map || value instanceof Set || typeof value.then === 'function') return false;
    if (Array.isArray(value)) {
      if (value.length > 200) return false;
      return value.every((v) => isSerializable(v, depth + 1));
    }
    const keys = Object.keys(value);
    if (keys.length > 120) return false;
    return keys.every((k) => isSerializable(value[k], depth + 1));
  }

  function mainAlpineRoot() {
    if (!window.Alpine) return null;
    const el = document.body?.matches?.('[x-data]')
      ? document.body
      : document.querySelector('body [x-data], [x-data]');
    if (!el) return null;
    try {
      return { el, data: Alpine.$data(el) };
    } catch {
      return null;
    }
  }

  function captureAlpineState() {
    const root = mainAlpineRoot();
    if (!root?.data) return null;
    const data = root.data;
    const out = {};
    for (const key of Object.keys(data)) {
      if (key.startsWith('_')) continue;
      if (typeof data[key] === 'function') continue;
      try {
        const val = data[key];
        if (!isSerializable(val, 0)) continue;
        out[key] = JSON.parse(JSON.stringify(val));
      } catch {
        /* skip */
      }
    }
    return out;
  }

  function captureFormFields() {
    const fields = [];
    const nodes = document.querySelectorAll('input, select, textarea');
    nodes.forEach((el, index) => {
      if (!el || el.disabled) return;
      if (el.type === 'password' || el.type === 'file' || el.type === 'hidden') return;
      if (el.closest('[data-reload-skip]')) return;
      const key =
        el.getAttribute('name') ||
        el.id ||
        el.getAttribute('x-model') ||
        `idx:${index}`;
      let value;
      if (el.type === 'checkbox') value = !!el.checked;
      else if (el.type === 'radio') {
        if (!el.checked) return;
        value = el.value;
      } else value = el.value;
      fields.push({
        key,
        type: el.type || el.tagName.toLowerCase(),
        name: el.getAttribute('name') || '',
        id: el.id || '',
        xModel: el.getAttribute('x-model') || '',
        value,
      });
    });
    return fields;
  }

  function captureOpenDialogs() {
    return Array.from(document.querySelectorAll('dialog[open]')).map((d, i) => d.id || `dialog-${i}`);
  }

  function captureSnapshot() {
    const alpine = captureAlpineState();
    const snapshot = {
      at: Date.now(),
      href: location.href,
      path: location.pathname,
      search: location.search,
      hash: location.hash,
      scrollY: window.scrollY || 0,
      alpine,
      fields: captureFormFields(),
      dialogs: captureOpenDialogs(),
      pageHook: typeof window.__reloadUpdateCapture === 'function' ? window.__reloadUpdateCapture() : null,
    };
    try {
      const raw = JSON.stringify(snapshot);
      if (raw.length > MAX_JSON) {
        snapshot.fields = snapshot.fields.slice(0, 80);
        snapshot.alpine = alpine
          ? Object.fromEntries(
              Object.entries(alpine).filter(([k]) =>
                /^(activeTab|tab|vista|show|panel|modal|familia|busqueda|filtro|config|open)/i.test(k)
              )
            )
          : null;
      }
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch (e) {
      console.warn('ReloadUpdate: no se pudo guardar snapshot', e);
    }
  }

  function applyFormFields(fields) {
    if (!Array.isArray(fields)) return;
    for (const f of fields) {
      let el = null;
      if (f.id) el = document.getElementById(f.id);
      if (!el && f.name) el = document.querySelector(`[name="${CSS.escape(f.name)}"]`);
      if (!el && f.xModel) el = document.querySelector(`[x-model="${CSS.escape(f.xModel)}"]`);
      if (!el) continue;
      try {
        if (el.type === 'checkbox') el.checked = !!f.value;
        else if (el.type === 'radio') {
          if (String(el.value) === String(f.value)) el.checked = true;
        } else {
          el.value = f.value == null ? '' : String(f.value);
        }
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } catch {
        /* ignore */
      }
    }
  }

  function applyAlpineState(alpine) {
    if (!alpine || typeof alpine !== 'object') return false;
    const root = mainAlpineRoot();
    if (!root?.data) return false;
    const data = root.data;
    for (const [key, value] of Object.entries(alpine)) {
      if (!(key in data)) continue;
      if (typeof data[key] === 'function') continue;
      try {
        data[key] = value;
      } catch {
        /* ignore */
      }
    }
    if (alpine.activeTab && data.tabMontada && typeof data.tabMontada === 'object') {
      try {
        data.tabMontada[alpine.activeTab] = true;
      } catch {
        /* ignore */
      }
    }
    return true;
  }

  function readPendingSnapshot() {
    if (pendingRestore) return pendingRestore;
    let raw;
    try {
      raw = sessionStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
    if (!raw) return null;
    try {
      const snapshot = JSON.parse(raw);
      if (!snapshot || snapshot.path !== location.pathname) {
        sessionStorage.removeItem(STORAGE_KEY);
        return null;
      }
      pendingRestore = snapshot;
      return snapshot;
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
  }

  function clearPendingSnapshot() {
    pendingRestore = null;
    restoreDone = true;
    if (clearRestoreTimer) {
      clearTimeout(clearRestoreTimer);
      clearRestoreTimer = null;
    }
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }

  function scheduleClearPending() {
    if (clearRestoreTimer || restoreDone) return;
    // Dar tiempo a páginas async (inventario) para reaplicar con force.
    clearRestoreTimer = setTimeout(() => clearPendingSnapshot(), 6000);
  }

  function restoreSnapshot(opts) {
    const force = !!(opts && opts.force);
    if (restoreDone && !force) return;
    const snapshot = readPendingSnapshot();
    if (!snapshot) return;

    const tryApply = (attemptsLeft) => {
      const ok = applyAlpineState(snapshot.alpine);
      applyFormFields(snapshot.fields);
      if (typeof window.__reloadUpdateRestore === 'function') {
        try {
          window.__reloadUpdateRestore(snapshot.pageHook, snapshot);
        } catch (e) {
          console.warn('ReloadUpdate restore hook', e);
        }
      }
      if (Array.isArray(snapshot.dialogs)) {
        snapshot.dialogs.forEach((id) => {
          const d = id && document.getElementById(id);
          if (d && typeof d.showModal === 'function' && !d.open) {
            try {
              d.showModal();
            } catch {
              /* ignore */
            }
          }
        });
      }
      if (typeof snapshot.scrollY === 'number') {
        requestAnimationFrame(() => window.scrollTo(0, snapshot.scrollY));
      }
      if (ok) {
        if (force) clearPendingSnapshot();
        else scheduleClearPending();
        return;
      }
      if (attemptsLeft > 0) {
        setTimeout(() => tryApply(attemptsLeft - 1), 200);
      } else if (force) {
        clearPendingSnapshot();
      } else {
        scheduleClearPending();
      }
    };

    const begin = () => tryApply(force ? 8 : 25);
    if (window.Alpine) {
      if (document.readyState === 'loading' && !force) {
        document.addEventListener('DOMContentLoaded', () => setTimeout(begin, 50));
      } else {
        setTimeout(begin, force ? 0 : 50);
      }
    } else {
      document.addEventListener('alpine:initialized', () => setTimeout(begin, 50), { once: true });
      setTimeout(begin, 800);
    }
  }

  function uiEls() {
    return {
      wrap: document.getElementById('reload-update-wrap'),
      btn: document.getElementById('reload-update-btn'),
      label: document.getElementById('reload-update-label'),
      count: document.getElementById('reload-update-count'),
      snooze: document.getElementById('reload-update-snooze'),
    };
  }

  function setVisible(show) {
    const { wrap } = uiEls();
    if (!wrap) return;
    wrap.classList.toggle('hidden', !show);
    wrap.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  function updateCountdownLabel() {
    const { label, count } = uiEls();
    if (count) count.textContent = String(secondsLeft);
    if (label) {
      label.textContent =
        secondsLeft > 0 ? `RECARGAR ACTUALIZACIÓN (${secondsLeft}s)` : 'RECARGANDO…';
    }
  }

  function clearCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  function inventarioEscribiendo() {
    return Number(window.__lgInventarioEscriturasPendientes || 0) > 0;
  }

  function doReload() {
    if (inventarioEscribiendo()) {
      secondsLeft = 2;
      updateCountdownLabel();
      if (!countdownTimer) {
        active = true;
        countdownTimer = setInterval(() => {
          secondsLeft -= 1;
          updateCountdownLabel();
          if (secondsLeft <= 0) doReload();
        }, 1000);
      }
      return;
    }
    clearCountdown();
    captureSnapshot();
    location.reload();
  }

  function snooze(ms) {
    clearCountdown();
    active = false;
    try {
      sessionStorage.setItem(SNOOZE_KEY, String(Date.now() + ms));
    } catch {
      /* ignore */
    }
    setVisible(false);
  }

  function isSnoozed() {
    try {
      const until = Number(sessionStorage.getItem(SNOOZE_KEY) || 0);
      return until > Date.now();
    } catch {
      return false;
    }
  }

  function startCountdown() {
    if (active) return;
    if (isSnoozed()) return;
    active = true;
    secondsLeft = COUNTDOWN_SEC;
    setVisible(true);
    updateCountdownLabel();
    clearCountdown();
    countdownTimer = setInterval(() => {
      secondsLeft -= 1;
      updateCountdownLabel();
      if (secondsLeft <= 0) doReload();
    }, 1000);
  }

  function bindUi() {
    const { btn, snooze: snoozeBtn } = uiEls();
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = '1';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        doReload();
      });
    }
    if (snoozeBtn && !snoozeBtn.dataset.bound) {
      snoozeBtn.dataset.bound = '1';
      snoozeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        snooze(60_000);
      });
    }
  }

  async function fetchVersion() {
    const res = await fetch('/api/client-version', {
      cache: 'no-store',
      credentials: 'same-origin',
    });
    if (!res.ok) throw new Error('version ' + res.status);
    return res.json();
  }

  function rememberBaseline(v) {
    baseline = { bootId: v.bootId, assetsHash: v.assetsHash };
    try {
      sessionStorage.setItem(VERSION_KEY, JSON.stringify(baseline));
    } catch {
      /* ignore */
    }
  }

  function loadBaseline() {
    try {
      const raw = sessionStorage.getItem(VERSION_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  async function pollOnce() {
    try {
      const v = await fetchVersion();
      if (!v?.bootId || !v?.assetsHash) return;
      if (!baseline) {
        baseline = loadBaseline();
      }
      if (!baseline) {
        rememberBaseline(v);
        return;
      }
      if (baseline.bootId !== v.bootId || baseline.assetsHash !== v.assetsHash) {
        rememberBaseline(v);
        startCountdown();
      }
    } catch {
      /* red caída: no forzar recarga */
    }
  }

  function ensureStyles() {
    if (document.getElementById('reload-update-styles')) return;
    const style = document.createElement('style');
    style.id = 'reload-update-styles';
    style.textContent = `
      #reload-update-wrap { display: flex; align-items: center; gap: 0.35rem; }
      #reload-update-wrap.hidden { display: none !important; }
      #reload-update-btn {
        display: inline-flex; align-items: center; gap: 0.4rem;
        max-width: 15rem; padding: 0.35rem 0.55rem;
        border-radius: 0.5rem; border: 1px solid rgba(255,71,87,0.55);
        background: rgba(255,71,87,0.12); color: #ff4757;
        font-size: 10px; font-weight: 800; letter-spacing: 0.02em;
        line-height: 1.15; text-align: left; cursor: pointer;
        animation: reload-update-pulse 1.1s ease-in-out infinite;
      }
      #reload-update-btn:hover { background: rgba(255,71,87,0.22); }
      #reload-update-icon {
        width: 0.85rem; height: 0.85rem; flex-shrink: 0;
        animation: reload-update-spin 1.4s linear infinite;
      }
      #reload-update-snooze {
        border: 0; background: transparent; color: #8a8aa3;
        font-size: 9px; cursor: pointer; text-decoration: underline;
        padding: 0 0.15rem;
      }
      #reload-update-snooze:hover { color: #ff4757; }
      #reload-update-count {
        position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
        overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0;
      }
      @keyframes reload-update-pulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(255,71,87,0.35); }
        50% { box-shadow: 0 0 0 6px rgba(255,71,87,0); }
      }
      @keyframes reload-update-spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @media (prefers-reduced-motion: reduce) {
        #reload-update-btn, #reload-update-icon { animation: none; }
      }
    `;
    document.head.appendChild(style);
  }

  function start() {
    ensureStyles();
    bindUi();
    if (started) return;
    started = true;
    restoreSnapshot();
    pollOnce();
    setInterval(pollOnce, POLL_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') pollOnce();
    });
  }

  window.ReloadUpdate = {
    start,
    captureSnapshot,
    restoreSnapshot,
    doReload,
    snooze,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
