'use strict';
(function () {
  const { httpClient, ui, modal, auth } = window.AppCore;
  const T = v => {
    const d = document.createElement('div');
    d.textContent = String(v ?? '');
    return d.innerHTML;
  };
  const state = window.OwnerApp ? window.OwnerApp.state : { nurseries: [], plants: [], requests: [] };
  if (!window.OwnerApp) window.OwnerApp = {};
  window.OwnerApp.state = state;

  // ── Requests (orders) ──────────────────────────────────────────────
  async function loadRequests() {
    try {
      ui.showLoading('requestsList', 'Loading requests…');
      const res = await httpClient.get('/api/orders', false);
      state.requests = res.data || [];
      renderRequests(state.requests);
    } catch (err) {
      ui.showError('requestsList', err.message);
    }
  }

  function renderRequests(list) {
    if (!list.length) {
      ui.showEmpty('requestsList', 'No Requests Yet',
        'Customer orders for your nurseries will appear here.');
      return;
    }

    const container = document.getElementById('requestsList');
    if (!container) return;
    container.innerHTML = '';

    list.forEach((req, i) => {
      const card = document.createElement('article');
      card.className = 'request-card';
      card.style.animationDelay = `${i * 0.05}s`;

      // FIX: use req._id (not req.id) — MongoDB serializes as _id
      const orderId = req._id || req.id || '';

      const statusIcons = {
        pending: '⏳', accepted: '✅', processing: '🔄',
        completed: '✅', rejected: '❌', cancelled: '🚫', paid: '💳',
      };
      const icon = statusIcons[req.status] || '📋';

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px;gap:12px">
          <div>
            <h3 style="font-size:1rem;font-weight:600;margin:0 0 4px;color:var(--gray-900)">
              🌱 ${req.plant_name || 'Unknown Plant'}
            </h3>
            <p style="font-size:.82rem;color:var(--gray-500);margin:0">
              🏪 ${req.nursery_name || 'Unknown Nursery'} &nbsp;|&nbsp;
              📦 Qty: ${req.quantity || 1} &nbsp;|&nbsp;
              💰 ₹${(req.total_price || req.unit_price || 0).toFixed(2)}
            </p>
          </div>
          <span class="status-badge status-${req.status}">${icon} ${(req.status || '').toUpperCase()}</span>
        </div>
        <div style="font-size:.82rem;color:var(--gray-600);margin-bottom:12px">
          <span>📅 ${req.created_at ? new Date(req.created_at).toLocaleDateString() : 'N/A'}</span>
          ${req.delivery_address ? `<span style="margin-left:12px">📍 ${req.delivery_address}</span>` : ''}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${req.status === 'pending' ? `
            <button class="btn btn-primary btn-sm js-accept" data-id="${orderId}">
              <i class="fas fa-check"></i> Accept
            </button>
            <button class="btn btn-danger btn-sm js-reject" data-id="${orderId}">
              <i class="fas fa-times"></i> Reject
            </button>
          ` : ''}
          ${req.status === 'accepted' ? `
            <button class="btn btn-secondary btn-sm js-complete" data-id="${orderId}">
              <i class="fas fa-check-double"></i> Mark Complete
            </button>
          ` : ''}
        </div>
      `;

      card.querySelector('.js-accept')?.addEventListener('click', e => {
        updateOrderStatus(e.currentTarget.dataset.id, 'accepted');
      });
      card.querySelector('.js-reject')?.addEventListener('click', e => {
        updateOrderStatus(e.currentTarget.dataset.id, 'rejected');
      });
      card.querySelector('.js-complete')?.addEventListener('click', e => {
        updateOrderStatus(e.currentTarget.dataset.id, 'completed');
      });

      container.appendChild(card);
    });
  }

  async function updateOrderStatus(orderId, status) {
    if (!orderId || orderId === 'undefined') {
      ui.showNotification('Invalid order ID', 'error');
      return;
    }
    try {
      const res = await httpClient.put(`/api/orders/${orderId}/status`, { status });
      if (res.success) {
        ui.showNotification(`Order ${status}!`, 'success');
        loadRequests();
      } else {
        throw new Error(res.error || `Failed to ${status} order`);
      }
    } catch (err) {
      ui.showNotification(err.message, 'error');
    }
  }


  // Expose to OwnerApp
  Object.assign(window, window.OwnerApp, {
    loadRequests,
    updateOrderStatus,
  });

})();
