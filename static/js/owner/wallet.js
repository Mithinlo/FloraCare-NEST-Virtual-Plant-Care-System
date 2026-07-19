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

  // ── Wallet ──────────────────────────────────────────────────────────
  function renderWallet(wallet) {
    document.getElementById('walletAvailable').textContent = '₹' + (wallet.available_balance || 0).toFixed(2);
    document.getElementById('walletEarnings').textContent = '₹' + (wallet.total_earnings || 0).toFixed(2);
    document.getElementById('walletPending').textContent = '₹' + (wallet.pending_withdrawals || 0).toFixed(2);
    
    // Transactions & Withdrawals combined ledger
    const txList = document.getElementById('walletTxList');
    let html = '';
    
    if (wallet.transactions && wallet.transactions.length) {
      html += '<h4 style="margin: 16px 0 8px; font-size: 0.95rem; color: var(--gray-700);">Transaction History</h4>';
      html += wallet.transactions.map(tx => `
        <div style="display:flex; justify-content:space-between; padding: 12px; border-bottom: 1px solid #e5e7eb; background: #fff; border-radius: 6px; margin-bottom: 8px;">
          <div>
            <div style="font-weight: 600;">${tx.type === 'credit' ? '💳 Payment Received' : '💸 Withdrawal'}</div>
            <div style="font-size: 0.8rem; color: #6b7280;">${new Date(tx.created_at).toLocaleDateString()}</div>
          </div>
          <div style="font-weight: 700; color: ${tx.type === 'credit' ? 'var(--green-600)' : 'var(--orange-600)'}">
            ${tx.type === 'credit' ? '+' : '-'}₹${tx.amount.toFixed(2)}
          </div>
        </div>
      `).join('');
    }
    
    if (wallet.withdrawals_history && wallet.withdrawals_history.length) {
      html += '<h4 style="margin: 24px 0 8px; font-size: 0.95rem; color: var(--gray-700);">Withdrawal Requests Status</h4>';
      html += wallet.withdrawals_history.map(w => {
        const statusClasses = {
          pending: 'status-pending',
          approved: 'status-accepted',
          rejected: 'status-rejected',
        };
        const statusClass = statusClasses[w.status] || 'status-pending';
        return `
          <div style="display:flex; justify-content:space-between; align-items:center; padding: 12px; border-bottom: 1px solid #e5e7eb; background: #fff; border-radius: 6px; margin-bottom: 8px;">
            <div>
              <div style="font-weight: 600;">₹${w.amount.toFixed(2)} (${w.upi_method.toUpperCase()})</div>
              <div style="font-size: 0.8rem; color: #6b7280;">Requested on ${new Date(w.created_at).toLocaleDateString()}</div>
              <div style="font-size: 0.75rem; color: #9ca3af; margin-top:2px;">UPI ID: ${w.upi_id}</div>
            </div>
            <span class="status-badge ${statusClass}" style="font-size:0.7rem; padding:2px 8px; border-radius:12px;">
              ${w.status.toUpperCase()}
            </span>
          </div>
        `;
      }).join('');
    }
    
    if (!html) {
      html = '<div class="empty-state"><span class="empty-icon">📊</span><h3>No Transactions Yet</h3><p class="empty-message">Your earnings and withdrawals will appear here.</p></div>';
    }
    
    txList.innerHTML = html;
  }

  // ── Wallet Management (Owner Side) ─────────────────────────────────

  async function loadWallet() {
    try {
      const res = await httpClient.get('/api/wallet', false);
      if (res.success && res.data) {
        const w = res.data;
        const bal = w.available_balance || 0.0;
        const earn = w.total_earned || 0.0;
        const pend = w.pending_withdrawals || 0.0;
        
        const walletAvailable = document.getElementById('walletAvailable');
        const walletEarnings = document.getElementById('walletEarnings');
        const walletPending = document.getElementById('walletPending');
        const walletTxList = document.getElementById('walletTxList');
        
        if (walletAvailable) walletAvailable.textContent = '₹' + bal.toFixed(2);
        if (walletEarnings) walletEarnings.textContent = '₹' + earn.toFixed(2);
        if (walletPending) walletPending.textContent = '₹' + pend.toFixed(2);
        
        const txs = w.transactions || [];
        if (walletTxList) {
          if (!txs.length) {
            walletTxList.innerHTML = `<div class="empty-state" style="padding:16px;"><span class="empty-icon">📊</span><h3>No Transactions Yet</h3><p class="empty-message">Withdrawal or earning transaction details will appear here.</p></div>`;
          } else {
            walletTxList.innerHTML = txs.map(t => {
              let statusClass = 'pending';
              if (t.status === 'completed') statusClass = 'active';
              else if (t.status === 'rejected') statusClass = 'inactive';
              
              return `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:12px; border-bottom:1px solid var(--gray-100);">
                  <div>
                    <div style="font-weight:600; font-size:0.9rem; color:var(--gray-800);">${T(t.description || t.type)}</div>
                    <div style="font-size:0.75rem; color:var(--gray-400); margin-top:2px;">Ref: #${t.reference_id || 'N/A'} | Date: ${ui.formatDate(t.created_at)}</div>
                  </div>
                  <div style="text-align:right;">
                    <div style="font-weight:700; color:${t.amount >= 0 ? 'var(--green-600)' : 'var(--red-600)'};">${t.amount >= 0 ? '+' : ''}₹${t.amount.toFixed(2)}</div>
                    <span class="status-badge status-${statusClass}" style="font-size:0.6rem; padding:1px 6px; border-radius:8px;">${t.status.toUpperCase()}</span>
                  </div>
                </div>
              `;
            }).join('');
          }
        }
      }
    } catch (err) {
      console.error('loadWallet failed:', err);
    }
  }

  async function openWithdrawalModal() {
    console.log('Withdrawals are disabled on the Owner Dashboard.');
  }


  async function updateProfileSettings(event) {
    if (event) event.preventDefault();
    const name = document.getElementById('settingsName')?.value?.trim();
    const phone = document.getElementById('settingsPhone')?.value?.trim();
    const upi_id = document.getElementById('settingsUPI')?.value?.trim();
    const phonepe_num = document.getElementById('settingsPhonePe')?.value?.trim();
    const gpay_num = document.getElementById('settingsGPay')?.value?.trim();
    const paytm_num = document.getElementById('settingsPaytm')?.value?.trim();
    const qr_code_url = document.getElementById('settingsQRUrl')?.value?.trim();
    
    if (!name) {
      ui.showNotification('Name cannot be empty', 'error');
      return;
    }
    
    try {
      const res = await httpClient.put('/api/user/profile', {
        name,
        phone,
        upi_id,
        phonepe_num,
        gpay_num,
        paytm_num,
        qr_code_url
      });
      if (res.success) {
        ui.showNotification('Profile updated successfully!', 'success');
        window.loadSidebarUser?.();
      } else {
        throw new Error(res.error || 'Failed to update profile');
      }
    } catch (err) {
      ui.showNotification(err.message, 'error');
    }
  }

  async function changePasswordSettings(event) {
    if (event) event.preventDefault();
    const oldPassword = document.getElementById('oldPassword')?.value;
    const newPassword = document.getElementById('newPassword')?.value;
    const confirmPassword = document.getElementById('confirmPassword')?.value;
    
    if (!oldPassword || !newPassword || !confirmPassword) {
      ui.showNotification('All password fields are required', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      ui.showNotification('New passwords do not match', 'error');
      return;
    }
    
    try {
      const res = await httpClient.put('/api/user/password', {
        old_password: oldPassword,
        new_password: newPassword
      });
      if (res.success) {
        ui.showNotification('Password updated successfully!', 'success');
        document.getElementById('passwordSettingsForm')?.reset();
      } else {
        throw new Error(res.error || 'Failed to update password');
      }
    } catch (err) {
      ui.showNotification(err.message, 'error');
    }
  }

  async function loadOverview() {
    try {
      // 1. Get nurseries
      const nurseriesRes = await httpClient.get('/api/nurseries/mine', false);
      const nurseries = nurseriesRes.data || [];
      state.nurseries = nurseries;
      const statsNurseries = document.getElementById('statsNurseries');
      if (statsNurseries) statsNurseries.textContent = nurseries.length;
      
      // 2. Get owner stats
      const statsRes = await httpClient.get('/api/owner/stats', false);
      const ownerStats = statsRes.data || { total: 0, revenue: 0.0 };
      const statsOrders = document.getElementById('statsOrders');
      const statsRevenue = document.getElementById('statsRevenue');
      if (statsOrders) statsOrders.textContent = ownerStats.total || 0;
      if (statsRevenue) statsRevenue.textContent = '₹' + (ownerStats.revenue || 0).toFixed(2);
      
      // 3. Get total plants across nurseries
      let totalPlants = 0;
      for (const n of nurseries) {
        const plantsRes = await httpClient.get(`/api/plants?nursery_id=${n._id}`, false);
        if (plantsRes.success && plantsRes.data) {
          totalPlants += plantsRes.data.length;
        }
      }
      const statsPlants = document.getElementById('statsPlants');
      if (statsPlants) statsPlants.textContent = totalPlants;
      
      // 4. Get recent orders
      const ordersRes = await httpClient.get('/api/orders', false);
      const orders = ordersRes.data || [];
      state.requests = orders;
      
      const recentOrdersList = document.getElementById('recentOrdersList');
      if (recentOrdersList) {
        if (!orders.length) {
          recentOrdersList.innerHTML = `<div class="empty-state" style="padding: 16px;"><span class="empty-icon">📦</span><h3>No Orders Yet</h3><p class="empty-message">Customer orders will show up here.</p></div>`;
        } else {
          const recent = orders.slice(0, 5);
          recentOrdersList.innerHTML = recent.map(o => {
            const statusIcons = {
              pending: '⏳', accepted: '✅', processing: '🔄',
              completed: '✅', rejected: '❌', cancelled: '🚫', paid: '💳',
            };
            const icon = statusIcons[o.status] || '📋';
            return `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:12px; border-bottom:1px solid var(--gray-100);">
                <div>
                  <div style="font-weight:600; color:var(--gray-900); font-size:0.9rem;">🌱 ${o.plant_name}</div>
                  <div style="font-size:0.78rem; color:var(--gray-500); margin-top:2px;">
                    🏪 ${o.nursery_name} | Qty: ${o.quantity} | ₹${o.total_price.toFixed(2)}
                  </div>
                </div>
                <span class="status-badge status-${o.status}" style="font-size:0.7rem; padding:2px 8px; border-radius:12px;">
                  ${icon} ${o.status.toUpperCase()}
                </span>
              </div>
            `;
          }).join('');
        }
      }
    } catch (err) {
      console.error('loadOverview failed:', err);
    }
  }

  async function loadCustomers() {
    try {
      const customersTableBody = document.getElementById('customersTableBody');
      if (customersTableBody) {
        customersTableBody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--gray-500); padding:24px;"><div class="spinner" style="margin: 0 auto 12px;"></div>Loading customers list...</td></tr>`;
      }
      
      const ordersRes = await httpClient.get('/api/orders', false);
      const orders = ordersRes.data || [];
      
      // Group orders by customer_id to calculate lifetime spend & details
      const customerMap = {};
      orders.forEach(o => {
        const cid = o.customer_id;
        if (!cid) return;
        
        if (!customerMap[cid]) {
          customerMap[cid] = {
            name: o.customer_name || 'Valued Customer',
            email: o.customer_email || 'N/A',
            phone: o.customer_phone || 'N/A',
            spend: 0
          };
        }
        
        // Sum spend for completed or paid orders
        if (o.status === 'completed' || o.payment_status === 'paid') {
          customerMap[cid].spend += o.total_price || 0;
        }
      });
      
      const customers = Object.values(customerMap);
      
      if (customersTableBody) {
        if (!customers.length) {
          customersTableBody.innerHTML = `
            <tr>
              <td colspan="4" style="text-align:center; color:var(--gray-500); padding:32px;">
                <span style="font-size:2rem; display:block; margin-bottom:8px;">👥</span>
                <strong>No Customers Directory</strong>
                <p style="margin:4px 0 0; font-size:0.82rem;">Once customers place orders at your nurseries, they'll appear here.</p>
              </td>
            </tr>
          `;
          return;
        }
        
        // Sort by spend descending
        customers.sort((a, b) => b.spend - a.spend);
        
        customersTableBody.innerHTML = customers.map(c => `
          <tr style="border-bottom: 1px solid var(--gray-100); transition: background 0.2s;">
            <td style="padding:14px 8px; font-weight:600; color:var(--gray-900); display:flex; align-items:center; gap:8px;">
              <div style="width:28px; height:28px; background:var(--green-500); color:white; border-radius:50%; display:flex; justify-content:center; align-items:center; font-size:0.8rem; font-weight:700;">
                ${c.name.charAt(0).toUpperCase()}
              </div>
              ${c.name}
            </td>
            <td style="padding:14px 8px; color:var(--gray-600);">${c.email}</td>
            <td style="padding:14px 8px; color:var(--gray-600);">${c.phone}</td>
            <td style="padding:14px 8px; text-align:right; font-weight:700; color:var(--green-600);">₹${c.spend.toFixed(2)}</td>
          </tr>
        `).join('');
      }
    } catch (err) {
      console.error('loadCustomers failed:', err);
      const customersTableBody = document.getElementById('customersTableBody');
      if (customersTableBody) {
        customersTableBody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--red-500); padding:24px;">⚠️ Error loading customers list</td></tr>`;
      }
    }
  }


  // Expose to OwnerApp
  Object.assign(window, window.OwnerApp, {
    loadWallet,
    openWithdrawalModal,
    loadOverview,
    loadCustomers,
    updateProfileSettings,
    changePasswordSettings,
  });

})();
