/**
 * register.js — completely self-contained registration handler.
 * Does NOT depend on window.AppCore to avoid any timing issues.
 */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {

    const form      = document.getElementById('registerForm');
    const submitBtn = form ? form.querySelector('button[type="submit"]') : null;

    if (!form || !submitBtn) return;

    form.addEventListener('submit', handleSubmit);

    async function handleSubmit(e) {
      e.preventDefault();

      const data = {
        name:     (document.getElementById('name')?.value     || '').trim(),
        email:    (document.getElementById('email')?.value    || '').trim(),
        password: (document.getElementById('password')?.value || '').trim(),
        role:     (document.getElementById('role')?.value     || '').trim(),
        phone:    (document.getElementById('phone')?.value    || '').trim(),
        address:  (document.getElementById('address')?.value  || '').trim(),
      };

      /* Client-side validation */
      const err = validate(data);
      if (err) { showMessage(err, 'error'); return; }

      const originalText = submitBtn.textContent;
      submitBtn.textContent = 'Creating Account…';
      submitBtn.disabled = true;
      clearMessages();

      try {
        /* Step 1 — CSRF token */
        const csrfRes   = await fetch('/api/csrf-token', { credentials: 'include' });
        const csrfData  = await csrfRes.json();
        const csrfToken = csrfData?.data?.csrf_token || '';

        /* Step 2 — Register */
        const res  = await fetch('/api/register', {
          method:      'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken,
          },
          body: JSON.stringify(data),
        });

        const result = await res.json();

        if (!res.ok || !result.success) {
          throw new Error(result.error || 'Registration failed.');
        }

        submitBtn.textContent = '✓ Account Created!';
        submitBtn.style.background = '#43a047';
        showMessage('Account created! Redirecting to sign in…', 'success');

        setTimeout(function () {
          window.location.href = '/login';
        }, 1800);

      } catch (err) {
        submitBtn.textContent = originalText;
        submitBtn.disabled    = false;
        submitBtn.style.background = '';
        showMessage(err.message || 'Registration failed. Please try again.', 'error');
      }
    }

    /* ── Validation ─────────────────────────────────────────────── */

    function validate(d) {
      if (!d.name)     return 'Full name is required.';
      if (!d.email)    return 'Email address is required.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return 'Please enter a valid email.';
      if (!d.password) return 'Password is required.';
      if (d.password.length < 8) return 'Password must be at least 8 characters.';
      if (!d.role)     return 'Please select a role.';
      return null;
    }

    /* ── Message helpers ─────────────────────────────────────────── */

    function showMessage(msg, type) {
      clearMessages();
      const div = document.createElement('div');
      div.id = 'reg-msg';
      div.setAttribute('role', type === 'error' ? 'alert' : 'status');
      div.textContent = msg;
      const bg = type === 'success' ? '#43a047' : '#e53935';
      div.style.cssText = [
        'background:' + bg,
        'color:#fff',
        'padding:.7rem 1rem',
        'border-radius:8px',
        'margin-top:.75rem',
        'font-size:.875rem',
        'font-weight:500',
        'text-align:center',
      ].join(';');
      form.appendChild(div);
      if (type !== 'success') setTimeout(function () { div.remove(); }, 6000);
    }

    function clearMessages() {
      document.getElementById('reg-msg')?.remove();
    }

  }); // end DOMContentLoaded

})();
