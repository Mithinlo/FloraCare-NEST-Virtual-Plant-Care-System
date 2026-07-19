/**
 * core.js — FloraNest Care
 * Single source of truth for state, HTTP, UI, auth, and shared rendering.
 *
 * Exports:  window.AppCore = { appState, httpClient, ui, auth, modal, APIError }
 *
 * Load this file FIRST, before any page script.
 */
'use strict';

/* ═══════════════════════════════════════════════════════════════════════
   1. CUSTOM ERROR
   ═══════════════════════════════════════════════════════════════════════ */
class APIError extends Error {
  constructor(message, status = 0, code = 'UNKNOWN') {
    super(message);
    this.name    = 'APIError';
    this.status  = status;
    this.code    = code;
  }
}

/* ═══════════════════════════════════════════════════════════════════════
   2. APP STATE  (user session + in-memory cache + event bus)
   ═══════════════════════════════════════════════════════════════════════ */
class AppState {
  constructor() {
    this._user      = null;
    this._csrf      = null;
    this._cache     = new Map();
    this._listeners = new Map();
    this._load();
  }

  /* ── User ─────────────────────────────────────────────────────────── */
  setUser(user) {
    this._user = user;
    this._save();
    this._emit('user:changed', user);
  }
  getUser()   { return this._user; }
  clearUser() {
    this._user = null;
    this._csrf = null;
    this._clearStorage();
    this._emit('user:logout');
  }

  /* ── CSRF ─────────────────────────────────────────────────────────── */
  setCsrfToken(t) { this._csrf = t; this._save(); }
  getCsrfToken()  { return this._csrf; }

  /* ── Cache ────────────────────────────────────────────────────────── */
  setCache(key, data, ttl = 300_000) {
    this._cache.set(key, { data, expires: Date.now() + ttl });
  }
  getCache(key) {
    const c = this._cache.get(key);
    if (c && c.expires > Date.now()) return c.data;
    this._cache.delete(key);
    return null;
  }
  clearCache(prefix = null) {
    if (!prefix) { this._cache.clear(); return; }
    for (const k of this._cache.keys()) {
      if (k.startsWith(prefix)) this._cache.delete(k);
    }
  }

  /* ── Event bus ────────────────────────────────────────────────────── */
  on(event, cb) {
    (this._listeners.get(event) || this._listeners.set(event, []).get(event)).push(cb);
  }
  off(event, cb) {
    const list = this._listeners.get(event);
    if (list) this._listeners.set(event, list.filter(f => f !== cb));
  }
  _emit(event, data) {
    (this._listeners.get(event) || []).forEach(cb => cb(data));
  }

  /* ── Storage ──────────────────────────────────────────────────────── */
  _save() {
    try {
      localStorage.setItem('_vpc_state', JSON.stringify({
        user: this._user, csrf: this._csrf,
      }));
    } catch (_) {}
  }
  _load() {
    try {
      const raw = localStorage.getItem('_vpc_state');
      if (raw) { const d = JSON.parse(raw); this._user = d.user; this._csrf = d.csrf; }
    } catch (_) {}
  }
  _clearStorage() {
    try { localStorage.removeItem('_vpc_state'); } catch (_) {}
  }
}

/* ═══════════════════════════════════════════════════════════════════════
   3. HTTP CLIENT  (CSRF-aware, cached GETs, typed errors)
   ═══════════════════════════════════════════════════════════════════════ */
class HTTPClient {
  constructor(state) {
    this._state = state;
    this._initCsrf();
  }

  _initCsrf() {
    // Always fetch a fresh CSRF token — never trust a stale one from localStorage.
    // A stale token causes silent 403s on logout/POST requests.
    this._csrfPromise = (async () => {
      try {
        const r = await fetch('/api/csrf-token', { credentials: 'include' });
        const d = await r.json();
        const token = d.data?.csrf_token || d.csrf_token;
        if (token) {
          this._state.setCsrfToken(token);
          console.debug('[HTTPClient] Fresh CSRF token acquired.');
          return token;
        } else {
          console.warn('[HTTPClient] CSRF endpoint returned no token:', d);
        }
      } catch (err) {
        console.error('[HTTPClient] Failed to fetch CSRF token:', err);
      }
      return null;
    })();
    return this._csrfPromise;
  }

  async request(endpoint, options = {}) {
    await this._csrfPromise;
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    const method  = (options.method || 'GET').toUpperCase();

    if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
      const tok = this._state.getCsrfToken();
      if (tok) headers['X-CSRF-Token'] = tok;
    }

    try {
      const res  = await fetch(endpoint, { credentials: 'include', ...options, headers });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new APIError(
          data.error || `HTTP ${res.status}`,
          res.status,
          data.error_code || 'HTTP_ERROR'
        );
      }
      return data;
    } catch (err) {
      if (err instanceof APIError) throw err;
      throw new APIError('Network error', 0, 'NETWORK_ERROR');
    }
  }

  async get(endpoint, useCache = true) {
    const key = `api:${endpoint}`;
    if (useCache) {
      const hit = this._state.getCache(key);
      if (hit) return hit;
    }
    const data = await this.request(endpoint, { method: 'GET' });
    if (useCache && data.success !== false) this._state.setCache(key, data);
    return data;
  }

  post(endpoint, body)   { return this.request(endpoint, { method: 'POST',   body: JSON.stringify(body) }); }
  put(endpoint, body)    { return this.request(endpoint, { method: 'PUT',    body: JSON.stringify(body) }); }
  patch(endpoint, body)  { return this.request(endpoint, { method: 'PATCH',  body: JSON.stringify(body) }); }
  delete(endpoint)       { return this.request(endpoint, { method: 'DELETE' }); }
}

/* ═══════════════════════════════════════════════════════════════════════
   4. UI MANAGER  (loading/error/empty states, toasts, forms, formatters)
   ═══════════════════════════════════════════════════════════════════════ */
class UIManager {
  constructor() {
    this._toastStack = [];
    this._toastOffset = 0;
    this.text = UIManager.text;
  }

  /* ── Safe text helper (prevents XSS) ─────────────────────────────── */
  static text(value) {
    const d = document.createElement('div');
    d.textContent = String(value ?? '');
    return d.innerHTML;          // HTML-escaped string
  }

  /* ── Container states ─────────────────────────────────────────────── */
  showLoading(id, message = 'Loading…') {
    const el = this._el(id);
    if (!el) return;
    el.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'loading-state';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');
    wrap.innerHTML = `<div class="spinner" aria-hidden="true"></div>`;
    const p = document.createElement('p');
    p.className = 'loading-message';
    p.textContent = message;
    wrap.appendChild(p);
    el.appendChild(wrap);
  }

  showError(id, message, showRetry = true) {
    const el = this._el(id);
    if (!el) return;
    el.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'error-state';
    wrap.setAttribute('role', 'alert');
    const icon = document.createElement('div');
    icon.className = 'error-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '⚠️';
    const h = document.createElement('h3');
    h.textContent = 'Error';
    const p = document.createElement('p');
    p.className = 'error-message';
    p.textContent = message;
    wrap.append(icon, h, p);
    if (showRetry) {
      const btn = document.createElement('button');
      btn.className = 'btn btn-primary';
      btn.textContent = 'Retry';
      btn.addEventListener('click', () => location.reload());
      wrap.appendChild(btn);
    }
    el.appendChild(wrap);
  }

  /**
   * showEmpty — renders an empty-state card.
   *
   * @param {string}          id         - container element ID
   * @param {string}          title      - heading text
   * @param {string}          message    - body text
   * @param {string|Function} action     - EITHER a button label string (callback required)
   *                                       OR a legacy plain-text label; use actionCallback for the click.
   * @param {Function}        [actionCallback] - called when the action button is clicked
   */
  showEmpty(id, title, message, action = '', actionCallback = null) {
    const el = this._el(id);
    if (!el) return;
    el.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'empty-state';
    const icon = document.createElement('div');
    icon.className = 'empty-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '📭';
    const h = document.createElement('h3');
    h.textContent = title;
    const p = document.createElement('p');
    p.className = 'empty-message';
    p.textContent = message;
    wrap.append(icon, h, p);
    if (action && actionCallback && typeof actionCallback === 'function') {
      // CSP-safe: create the button via DOM API and attach the listener
      const div = document.createElement('div');
      div.className = 'empty-action';
      const btn = document.createElement('button');
      btn.className = 'btn btn-primary';
      btn.textContent = action;
      btn.addEventListener('click', actionCallback);
      div.appendChild(btn);
      wrap.appendChild(div);
    }
    el.appendChild(wrap);
  }

  /* ── Toast notifications (stacked, ARIA live) ─────────────────────── */
  showNotification(message, type = 'info', duration = 5000) {
    const COLORS = { success: '#10b981', error: '#ef4444', warning: '#f59e0b', info: '#3b82f6' };
    const GAP    = 12;
    const HEIGHT = 60;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
    toast.setAttribute('aria-atomic', 'true');

    const offset = this._toastStack.length * (HEIGHT + GAP);
    Object.assign(toast.style, {
      position:   'fixed',
      top:        `${20 + offset}px`,
      right:      '20px',
      background: COLORS[type] || COLORS.info,
      color:      'white',
      padding:    '0.75rem 1.25rem',
      borderRadius: '0.5rem',
      boxShadow:  '0 4px 12px rgba(0,0,0,0.15)',
      zIndex:     '9999',
      maxWidth:   '360px',
      minWidth:   '200px',
      display:    'flex',
      alignItems: 'center',
      gap:        '0.5rem',
      transform:  'translateX(420px)',
      transition: 'transform 0.3s ease',
      cursor:     'pointer',
      fontWeight: '500',
      fontSize:   '0.9rem',
    });

    const span = document.createElement('span');
    span.textContent = message;
    const close = document.createElement('button');
    close.setAttribute('aria-label', 'Dismiss notification');
    close.style.cssText = 'background:none;border:none;color:white;cursor:pointer;margin-left:auto;font-size:1rem;padding:0;';
    close.textContent = '×';
    toast.append(span, close);
    document.body.appendChild(toast);
    this._toastStack.push(toast);

    requestAnimationFrame(() => { toast.style.transform = 'translateX(0)'; });

    const dismiss = () => this._dismissToast(toast);
    close.addEventListener('click', dismiss);
    const timer = setTimeout(dismiss, duration);
    toast._timer = timer;
  }

  _dismissToast(toast) {
    clearTimeout(toast._timer);
    toast.style.transform = 'translateX(420px)';
    setTimeout(() => {
      toast.remove();
      this._toastStack = this._toastStack.filter(t => t !== toast);
      // Re-stack remaining toasts
      const GAP = 12, HEIGHT = 60;
      this._toastStack.forEach((t, i) => {
        t.style.top = `${20 + i * (HEIGHT + GAP)}px`;
      });
    }, 300);
  }

  /* ── Form helpers ─────────────────────────────────────────────────── */
  getFormData(form) {
    const data = {};
    for (const [k, v] of new FormData(form).entries()) data[k] = v;
    return data;
  }

  setFormData(form, data) {
    Object.entries(data).forEach(([k, v]) => {
      const f = form.querySelector(`[name="${k}"]`);
      if (f) f.value = v;
    });
  }

  clearForm(form) {
    form.reset();
    form.querySelectorAll('.field-error').forEach(e => e.remove());
    form.querySelectorAll('.field-invalid').forEach(f => f.classList.remove('field-invalid'));
  }

  showFieldError(nameOrEl, message) {
    const field = typeof nameOrEl === 'string'
      ? document.querySelector(`[name="${nameOrEl}"]`)
      : nameOrEl;
    if (!field) return;

    field.parentNode.querySelector('.field-error')?.remove();
    field.classList.add('field-invalid');
    field.setAttribute('aria-invalid', 'true');

    const err = document.createElement('div');
    err.className = 'field-error';
    err.setAttribute('role', 'alert');
    err.textContent = message;
    field.parentNode.appendChild(err);

    field.addEventListener('input', () => {
      field.classList.remove('field-invalid');
      field.removeAttribute('aria-invalid');
      err.remove();
    }, { once: true });
  }

  /* ── Formatters ───────────────────────────────────────────────────── */
  formatCurrency(amount, currency = 'INR') {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(amount);
  }

  formatDate(date, opts = {}) {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric', month: 'short', day: 'numeric', ...opts,
    }).format(new Date(date));
  }

  formatRelativeTime(date) {
    const ms    = Date.now() - new Date(date).getTime();
    const mins  = Math.floor(ms / 60_000);
    const hours = Math.floor(mins / 60);
    const days  = Math.floor(hours / 24);
    if (mins  <  1) return 'Just now';
    if (mins  < 60) return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days  <  7) return `${days}d ago`;
    return this.formatDate(date);
  }

  /* ── Perf helpers ─────────────────────────────────────────────────── */
  debounce(fn, wait) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
  }

  throttle(fn, limit) {
    let active = false;
    return function (...args) {
      if (active) return;
      active = true;
      fn.apply(this, args);
      setTimeout(() => { active = false; }, limit);
    };
  }

  /* ── Private ──────────────────────────────────────────────────────── */
  _el(id) {
    const el = typeof id === 'string' ? document.getElementById(id) : id;
    if (!el) console.warn(`[UIManager] element not found: "${id}"`);
    return el;
  }
}

/* ═══════════════════════════════════════════════════════════════════════
   5. MODAL MANAGER  (accessible, keyboard-trapped, single instance)
   ═══════════════════════════════════════════════════════════════════════ */
class ModalManager {
  constructor() {
    this._active = null;
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && this._active) this.close();
    });
  }

  /**
   * Open a modal element by ID or reference.
   * Traps focus, sets aria-hidden on the rest of the page.
   */
  open(idOrEl) {
    const modal = typeof idOrEl === 'string' ? document.getElementById(idOrEl) : idOrEl;
    if (!modal) return;
    this._active = modal;
    modal.style.display = 'flex';
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    const first = modal.querySelector('input, select, textarea, button, [tabindex]');
    if (first) first.focus();
  }

  close() {
    const modal = this._active;
    if (!modal) return;
    
    if (document.activeElement && modal.contains(document.activeElement)) {
      document.activeElement.blur();
    }

    if (modal.classList.contains('modal-overlay') && !modal.id) {
      this._removeDynamic(modal);
      return;
    }

    modal.style.display = 'none';
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    const form = modal.querySelector('form');
    if (form) form.reset();
    this._active = null;
  }

  /**
   * Create and open a dynamic modal from an HTML string.
   * The modal is removed from the DOM when closed.
   */
  openDynamic(contentHTML, opts = {}) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    if (opts.label) overlay.setAttribute('aria-label', opts.label);

    const box = document.createElement('div');
    box.className = 'modal-content';
    // contentHTML is trusted (built by our own code)
    box.innerHTML = contentHTML;
    overlay.appendChild(box);
    document.body.appendChild(overlay);

    // Close on backdrop click
    overlay.addEventListener('click', e => {
      if (e.target === overlay) this._removeDynamic(overlay);
    });

    // Close button inside modal
    overlay.querySelectorAll('[data-modal-close]').forEach(btn => {
      btn.addEventListener('click', () => this._removeDynamic(overlay));
    });

    requestAnimationFrame(() => {
      overlay.classList.add('is-open');
      overlay.style.opacity = '1';
      box.style.transform   = 'scale(1)';
    });

    this._active = overlay;
    document.body.style.overflow = 'hidden';
    const first = box.querySelector('input, select, textarea, button');
    if (first) first.focus();
    return overlay;
  }

  _removeDynamic(overlay) {
    if (document.activeElement && overlay.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    overlay.classList.remove('is-open');
    overlay.style.opacity = '0';
    const box = overlay.querySelector('.modal-content');
    if (box) box.style.transform = 'scale(0.95)';
    setTimeout(() => {
      overlay.remove();
      document.body.style.overflow = '';
      if (this._active === overlay) this._active = null;
    }, 250);
  }
}

/* ═══════════════════════════════════════════════════════════════════════
   6. AUTH MANAGER
   ═══════════════════════════════════════════════════════════════════════ */
class AuthManager {
  constructor(state, http, ui) {
    this._state = state;
    this._http  = http;
    this._ui    = ui;
  }

  async login(email, password) {
    const res = await this._http.post('/api/login', { email, password });
    if (res.success) {
      this._state.setUser(res.data.user);
      this._state.setCsrfToken(res.data.csrf_token);
      return res.data.user;
    }
    throw new APIError(res.error || 'Login failed', 401);
  }

  async logout() {
    console.log('[Auth] logout() called — starting logout flow');

    // Step 1: Ensure we have a fresh CSRF token before the POST
    await this._http._initCsrf();
    const csrf = this._state.getCsrfToken();
    console.log('[Auth] CSRF token present:', !!csrf, '| token:', csrf ? csrf.substring(0, 10) + '...' : 'NONE');

    // Step 2: POST to the backend to destroy the server-side session
    try {
      console.log('[Auth] Sending POST /api/logout ...');
      const res = await this._http.post('/api/logout');
      console.log('[Auth] Logout API response:', res);
    } catch (err) {
      // Log but do NOT silently swallow — show the user what went wrong
      console.error('[Auth] Logout API failed:', err.status, err.message);
      this._ui.showNotification(
        `Logout error (${err.status || 'network'}): ${err.message}. Clearing local session anyway.`,
        'warning',
        6000
      );
    }

    // Step 3: Clear client-side state regardless of server result
    console.log('[Auth] Clearing client state and redirecting to /login');
    this._state.clearUser();
    window.location.href = '/login';
  }

  async register(data) {
    const res = await this._http.post('/api/register', data);
    if (res.success) return res.data.user;
    throw new APIError(res.error || 'Registration failed', 400);
  }

  isAuthenticated() { return !!this._state.getUser(); }
  hasRole(role)     { return this._state.getUser()?.role === role; }

  redirectToDashboard() {
    const role = this._state.getUser()?.role;
    const map  = {
      admin:     '/admin/dashboard',
      owner:     '/owner/dashboard',
      customer:  '/customer/dashboard',
      caretaker: '/caretaker/dashboard',
    };
    window.location.href = map[role] || '/';
  }
}

/* ═══════════════════════════════════════════════════════════════════════
   7. BOOTSTRAP  (create singletons, wire globals)
   ═══════════════════════════════════════════════════════════════════════ */
const appState   = new AppState();
const httpClient = new HTTPClient(appState);
const ui         = new UIManager();
const modal      = new ModalManager();
const auth       = new AuthManager(appState, httpClient, ui);

/* Global error handler */
window.addEventListener('unhandledrejection', e => {
  console.error('Unhandled rejection:', e.reason);
  ui.showNotification('An unexpected error occurred', 'error');
});

document.addEventListener('DOMContentLoaded', () => {
  /* Global logout delegation */
  document.addEventListener('click', e => {
    const logoutBtn = e.target.closest('[data-action="logout"]');
    if (logoutBtn) {
      console.log('[core.js] DEBUG: Clicked data-action="logout" element:', logoutBtn);
      e.preventDefault();
      console.log('[core.js] DEBUG: Calling auth.logout() now');
      auth.logout();
    }
  });
});

/* Public API */
window.AppCore = {
  'appState': appState,
  'httpClient': httpClient,
  'ui': ui,
  'modal': modal,
  'auth': auth,
  'APIError': APIError
};

console.log('[core.js] FloraNest Care — core loaded');
