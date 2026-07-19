/**
 * login.js — completely self-contained sign-in handler.
 * Does NOT depend on window.AppCore to avoid any timing issues.
 * Uses plain fetch() directly.
 */
(function () {
  'use strict';

  /* ── Run after DOM is ready ─────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', function () {

    const form      = document.getElementById('loginForm');
    const emailEl   = document.getElementById('email');
    const passEl    = document.getElementById('password');
    const submitBtn = form ? form.querySelector('button[type="submit"]') : null;

    if (!form || !submitBtn) return;

    form.addEventListener('submit', handleSubmit);

    async function handleSubmit(e) {
      e.preventDefault();   // always stop native form submission

      const email    = (emailEl?.value || '').trim();
      const password = (passEl?.value  || '').trim();

      if (!email || !password) {
        showError('Email and password are required.');
        return;
      }

      // Loading state
      const originalText = submitBtn.textContent;
      submitBtn.textContent = 'Signing In…';
      submitBtn.disabled = true;
      clearError();

      try {
        /* Step 1 — get a fresh CSRF token */
        const csrfRes  = await fetch('/api/csrf-token', { credentials: 'include' });
        const csrfData = await csrfRes.json();
        const csrfToken = csrfData?.data?.csrf_token || '';

        /* Step 2 — POST credentials */
        const loginRes = await fetch('/api/login', {
          method:      'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken,
          },
          body: JSON.stringify({ email, password }),
        });

        const data = await loginRes.json();

        if (!loginRes.ok || !data.success) {
          throw new Error(data.error || 'Invalid email or password.');
        }

        /* Step 3 — redirect to the right dashboard */
        const role = data.data?.user?.role || '';
        submitBtn.textContent = '✓ Success!';
        submitBtn.style.background = '#43a047';

        const destinations = {
          admin:     '/admin/dashboard',
          owner:     '/owner/dashboard',
          customer:  '/customer/dashboard',
          caretaker: '/caretaker/dashboard',
        };

        setTimeout(function () {
          window.location.href = destinations[role] || '/';
        }, 700);

      } catch (err) {
        submitBtn.textContent = originalText;
        submitBtn.disabled    = false;
        submitBtn.style.background = '';
        showError(err.message || 'Login failed. Please try again.');
      }
    }

    /* ── Error display helpers ──────────────────────────────────── */

    function showError(msg) {
      clearError();
      const div = document.createElement('div');
      div.id = 'login-error';
      div.setAttribute('role', 'alert');
      div.textContent = msg;
      div.style.cssText = [
        'background:#e53935',
        'color:#fff',
        'padding:.7rem 1rem',
        'border-radius:8px',
        'margin-top:.75rem',
        'font-size:.875rem',
        'font-weight:500',
        'text-align:center',
      ].join(';');
      form.appendChild(div);
    }

    function clearError() {
      document.getElementById('login-error')?.remove();
    }

  }); // end DOMContentLoaded

})();
