/**
 * utils.js — Backward-compatibility shim
 *
 * All logic has moved to core.js (window.AppCore).
 * This file re-exports the same globals that legacy code expects
 * so nothing breaks during the transition.
 *
 * Load order in HTML:  core.js  →  utils.js  →  page scripts
 */
(function () {
  'use strict';

  if (!window.AppCore) {
    console.error('[utils.js] core.js must be loaded before utils.js');
    return;
  }

  const { appState, httpClient, ui, auth } = window.AppCore;

  /* ── AppState (object-literal API that legacy code used) ─────────── */
  window.AppState = {
    setUser:    (u)    => appState.setUser(u),
    getUser:    ()     => appState.getUser(),
    clearUser:  ()     => appState.clearUser(),
    setCache:   (k, d, ttl) => appState.setCache(k, d, ttl),
    getCache:   (k)    => appState.getCache(k),
  };

  /* ── API (legacy fetch wrapper) ──────────────────────────────────── */
  window.API = {
    get:    (ep, cache) => httpClient.get(ep, cache),
    post:   (ep, data)  => httpClient.post(ep, data),
    put:    (ep, data)  => httpClient.put(ep, data),
    delete: (ep)        => httpClient.delete(ep),
  };

  /* ── UI (legacy helpers) ─────────────────────────────────────────── */
  window.UI = {
    showLoading:      (...a) => ui.showLoading(...a),
    showError:        (...a) => ui.showError(...a),
    showEmpty:        (...a) => ui.showEmpty(...a),
    showNotification: (...a) => ui.showNotification(...a),
    formatCurrency:   (...a) => ui.formatCurrency(...a),
    formatDate:       (...a) => ui.formatDate(...a),
    formatRelativeTime: (...a) => ui.formatRelativeTime(...a),
    debounce:         (...a) => ui.debounce(...a),
    throttle:         (...a) => ui.throttle(...a),
  };

  /* ── Auth (legacy) ───────────────────────────────────────────────── */
  window.Auth = {
    isAuthenticated:    () => auth.isAuthenticated(),
    hasRole:            (r) => auth.hasRole(r),
    login:              (...a) => auth.login(...a),
    logout:             ()  => auth.logout(),
    redirectToDashboard:()  => auth.redirectToDashboard(),
  };

  /* ── DataUtils (pure helpers, no dependency on core) ─────────────── */
  window.DataUtils = {
    filterObjects(array, filters) {
      return array.filter(item =>
        Object.entries(filters).every(([key, value]) => {
          if (!value) return true;
          const v = item[key];
          return typeof v === 'string'
            ? v.toLowerCase().includes(value.toLowerCase())
            : v === value;
        })
      );
    },
    sortObjects(array, key, dir = 'asc') {
      return [...array].sort((a, b) => {
        if (a[key] < b[key]) return dir === 'asc' ? -1 : 1;
        if (a[key] > b[key]) return dir === 'asc' ?  1 : -1;
        return 0;
      });
    },
    groupBy(array, key) {
      return array.reduce((g, item) => {
        (g[item[key]] = g[item[key]] || []).push(item);
        return g;
      }, {});
    },
    unique(array, key = null) {
      return key
        ? [...new Set(array.map(i => i[key]))]
        : [...new Set(array)];
    },
    paginate(array, page, size) {
      const start = (page - 1) * size;
      return {
        data:       array.slice(start, start + size),
        totalPages: Math.ceil(array.length / size),
        currentPage: page,
        totalItems: array.length,
        hasNext:    start + size < array.length,
        hasPrev:    page > 1,
      };
    },
  };

  /* ── FormUtils (legacy form helpers) ─────────────────────────────── */
  window.FormUtils = {
    isValidEmail(email) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    },
    isValidPhone(phone) {
      return /^[\+]?[1-9][\d]{0,15}$/.test(phone.replace(/[\s\-\(\)]/g, ''));
    },
    getFormData(form) {
      return ui.getFormData(form);
    },
    setFormData(form, data) {
      ui.setFormData(form, data);
    },
    clearForm(form) {
      ui.clearForm(form);
    },
    showFieldError(name, msg) {
      ui.showFieldError(name, msg);
    },
  };

})();
