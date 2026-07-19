'use strict';
(function () {
  const { appState, httpClient, ui, modal, auth } = window.AppCore || {};
  const T = v => {
    const d = document.createElement('div');
    d.textContent = String(v ?? '');
    return d.innerHTML;
  };
  
  if (!window.CustomerApp) window.CustomerApp = {};
  const state = window.CustomerApp.state;

    async function loadOrders() {
      try {
        ui.showLoading('ordersList', 'Loading orders…');
        const res = await httpClient.get('/api/orders', false);
        state.setOrders(res.data || []);
        renderOrders(state.allOrders);
      } catch (err) {
        ui.showError('ordersList', err.message);
      }
    }

    function renderOrders(list) {
      if (!list.length) {
        ui.showEmpty('ordersList', 'No Orders Yet', 'Start shopping for plants!',
          '<button class="btn btn-primary" data-action="nav-tab" data-section="plants">Browse Plants</button>');
        return;
      }
      const container = document.getElementById('ordersList');
      if (!container) return;
      container.innerHTML = '';

      const STATUS_ICONS = {
        pending: '⏳', accepted: '✅', processing: '🔄',
        completed: '✅', rejected: '❌', paid: '💳',
      };

      list.forEach((order, i) => {
        const card = document.createElement('article');
        card.className = 'request-card';
        card.style.animationDelay = `${i * 0.05}s`;
        card.dataset.orderId = order._id || order.id;

        const icon = STATUS_ICONS[order.status] || '📋';

        card.innerHTML = `
          <div class="order-header">
            <div>
              <h3>Order #${T((order._id || order.id || '').slice(-6) || 'Unknown')}</h3>
              <p>🌱 ${T(order.plant_name)} | 🏪 ${T(order.nursery_name)}</p>
            </div>
            <span class="status-badge status-${T(order.status)} order-status"
                  data-order-id="${T(order._id || order.id)}">
              ${icon} ${T((order.status || '').toUpperCase())}
            </span>
          </div>

          <div class="order-details-grid">
            <div>
              <strong>💰 Price:</strong> ${ui.formatCurrency(order.total_price || order.price || 0)}<br>
              <strong>📦 Qty:</strong> ${T(order.quantity || 1)}<br>
              <strong>📅 Ordered:</strong> ${ui.formatDate(order.created_at)}
            </div>
            ${order.delivery_address ? `
              <div>
                <strong>📍 Delivery:</strong><br>
                ${T(order.delivery_address)}
              </div>` : ''}
          </div>

          ${order.special_instructions ? `
            <div class="order-instructions">
              <strong>📝 Instructions:</strong> ${T(order.special_instructions)}
            </div>` : ''}

          <div class="order-actions">
            <button class="btn btn-primary js-order-details"
                    data-id="${T(order._id || order.id)}">
              <i class="fas fa-eye" aria-hidden="true"></i> Details
            </button>
            ${order.status === 'accepted' ? `
              <button class="btn btn-success js-pay"
                      data-id="${T(order._id || order.id)}">
                <i class="fas fa-credit-card" aria-hidden="true"></i> Pay Now
              </button>` : ''}
            ${order.status === 'pending' ? `
              <button class="btn btn-danger js-cancel"
                      data-id="${T(order._id || order.id)}">
                <i class="fas fa-times" aria-hidden="true"></i> Cancel
              </button>` : ''}
          </div>
        `;

        card.querySelector('.js-order-details')?.addEventListener('click', e => {
          viewOrderDetails(e.currentTarget.dataset.id);
        });
        card.querySelector('.js-pay')?.addEventListener('click', e => {
          payForOrder(e.currentTarget.dataset.id);
        });
        card.querySelector('.js-cancel')?.addEventListener('click', e => {
          cancelOrder(e.currentTarget.dataset.id);
        });

        container.appendChild(card);
      });
    }

    async function requestPlant(plantId, nurseryId) {
      try {
        const plant = state.allPlants.find(p => p._id === plantId);
        const nId   = nurseryId || plant?.nursery_id;
        if (!nId) { ui.showNotification('Cannot determine nursery', 'error'); return; }

        const res = await httpClient.post('/api/orders', {
          plant_id: plantId, nursery_id: nId, quantity: 1,
        });
        if (res.success) {
          ui.showNotification('Order placed! Check your orders tab.', 'success');
          appState.clearCache('api:/api/orders');
        } else {
          throw new Error(res.error || 'Failed to place order');
        }
      } catch (err) {
        ui.showNotification(err.message, 'error');
      }
    }

    async function cancelOrder(orderId) {
      if (!confirm('Cancel this order?')) return;
      try {
        const res = await httpClient.put(`/api/orders/${orderId}/status`, { status: 'cancelled' });
        if (res.success) {
          ui.showNotification('Order cancelled', 'info');
          appState.clearCache('api:/api/orders');
          await loadOrders();
        } else {
          throw new Error(res.error || 'Failed to cancel order');
        }
      } catch (err) {
        ui.showNotification(err.message, 'error');
      }
    }

    function payForOrder(orderId) {
      window.location.href = `/payment?order=${encodeURIComponent(orderId)}`;
    }

    async function viewOrderDetails(orderId) {
      try {
        const order = state.allOrders.find(o => (o._id || o.id) === orderId);
        if (!order) {
          ui.showNotification('Order details not found', 'error');
          return;
        }

        const STATUS_ICONS = {
          pending: '⏳', accepted: '✅', processing: '🔄',
          completed: '✅', rejected: '❌', paid: '💳',
        };
        const icon = STATUS_ICONS[order.status] || '📋';

        modal.openDynamic(`
          <button class="close-btn" data-modal-close aria-label="Close">&times;</button>
          <h2 style="margin-bottom:4px">📋 Order Details</h2>
          <p style="font-size:0.95rem;color:var(--gray-600);margin:0 0 20px">
            Order ID: <strong>#${T((order._id || order.id || '').slice(-6))}</strong>
          </p>
          
          <div class="modal-two-col" style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
            <div>
              <h3 style="margin:0 0 8px;font-size:0.95rem">🌱 Plant Info</h3>
              <p style="margin:0 0 6px"><strong>Name:</strong> ${T(order.plant_name)}</p>
              <p style="margin:0 0 6px"><strong>Nursery:</strong> ${T(order.nursery_name)}</p>
              <p style="margin:0 0 6px"><strong>Quantity:</strong> ${T(order.quantity || 1)}</p>
              <p style="margin:0 0 6px"><strong>Price:</strong> ${ui.formatCurrency(order.total_price || order.price || 0)}</p>
            </div>
            <div>
              <h3 style="margin:0 0 8px;font-size:0.95rem">ℹ️ Status</h3>
              <p style="margin:0 0 6px">
                <span class="status-badge status-${T(order.status)}" style="padding:4px 8px;font-size:0.85rem">
                  ${icon} ${T((order.status || '').toUpperCase())}
                </span>
              </p>
              <p style="margin:0 0 6px"><strong>Ordered on:</strong> ${ui.formatDate(order.created_at)}</p>
              ${order.delivery_address ? `<p style="margin:0 0 6px"><strong>📍 Delivery:</strong> ${T(order.delivery_address)}</p>` : ''}
            </div>
          </div>
          
          ${order.special_instructions ? `
            <div class="modal-section" style="background:#f9fafb;padding:12px;border-radius:8px;margin-top:12px;border:1px solid #e5e7eb">
              <h3 style="margin:0 0 6px;font-size:0.9rem">📝 Special Instructions</h3>
              <p style="margin:0;font-size:0.85rem;color:#374151">${T(order.special_instructions)}</p>
            </div>
          ` : ''}
          
          <div class="modal-actions" style="margin-top:20px;display:flex;justify-content:flex-end;gap:8px">
            <button class="btn btn-secondary" data-modal-close>Close</button>
            ${order.status === 'accepted' ? `
              <button class="btn btn-success js-modal-pay" data-id="${T(order._id || order.id)}">
                <i class="fas fa-credit-card"></i> Pay Now
              </button>` : ''}
            ${order.status === 'pending' ? `
              <button class="btn btn-danger js-modal-cancel" data-id="${T(order._id || order.id)}">
                <i class="fas fa-times"></i> Cancel Order
              </button>` : ''}
          </div>
        `, { label: `Order Details #${orderId.slice(-6)}` });

        document.querySelector('.js-modal-pay')?.addEventListener('click', e => {
          modal.close();
          payForOrder(e.currentTarget.dataset.id);
        });
        document.querySelector('.js-modal-cancel')?.addEventListener('click', e => {
          modal.close();
          cancelOrder(e.currentTarget.dataset.id);
        });
      } catch (err) {
        ui.showNotification(err.message, 'error');
      }
    }


  // Expose to window
  Object.assign(window, window.CustomerApp, {
    loadOrders,
    requestPlant,
    cancelOrder,
    payForOrder,
    viewOrderDetails,
    renderOrders,
  });

})();
