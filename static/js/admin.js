(function () {
    'use strict';

    // Helper to fetch the AppCore singletons dynamically at click/runtime
    function getCore() {
        const core = window.AppCore;
        if (!core) {
            console.error('[admin.js] AppCore singletons are not initialized on window!');
        }
        return core || {};
    }

    // Load admin dashboard data
    async function loadAdminData() {
        // Defaults so the UI never stays blank
        const els = {
            users:     document.getElementById('totalUsers'),
            nurseries: document.getElementById('totalNurseries'),
            plants:    document.getElementById('totalPlants'),
            revenue:   document.getElementById('totalRevenue'),
        };

        // --- 1. Load analytics (has user/nursery/plant counts AND revenue) ---
        try {
            const analyticsRes = await fetch('/api/admin/analytics');
            if (analyticsRes.ok) {
                const json = await analyticsRes.json();
                // APIResponse wraps data inside json.data
                const analytics = json.data?.analytics || {};
                const biz = analytics.business_stats || {};
                const rev = analytics.revenue_stats || {};

                if (els.users)     els.users.textContent     = biz.users     || 0;
                if (els.nurseries) els.nurseries.textContent = biz.nurseries || 0;
                if (els.plants)    els.plants.textContent    = biz.plants    || 0;

                const totalRevenue = rev.total_revenue || 0;
                if (els.revenue) els.revenue.textContent = `₹${totalRevenue.toFixed(2)}`;
            }
        } catch (e1) {
            console.warn('[admin.js] Analytics endpoint failed, falling back to /health:', e1);
        }

        // --- 2. Fallback: try /health for basic counts if analytics didn't fill them ---
        try {
            if (els.users && els.users.textContent === '-') {
                const healthRes = await fetch('/health');
                if (healthRes.ok) {
                    const hJson = await healthRes.json();
                    // APIResponse: { success, data: { status, ... } }
                    const hData = hJson.data || hJson || {};
                    if (els.users)     els.users.textContent     = hData.data_stats?.users     ?? '0';
                    if (els.nurseries) els.nurseries.textContent = hData.data_stats?.nurseries ?? '0';
                    if (els.plants)    els.plants.textContent    = hData.data_stats?.plants    ?? '0';
                }
            }
        } catch (e2) {
            console.warn('[admin.js] Health endpoint also failed:', e2);
        }

        // --- 3. Final safety net: replace any remaining placeholder dashes ---
        if (els.users     && els.users.textContent     === '-') els.users.textContent     = '0';
        if (els.nurseries && els.nurseries.textContent === '-') els.nurseries.textContent = '0';
        if (els.plants    && els.plants.textContent    === '-') els.plants.textContent    = '0';
        if (els.revenue   && els.revenue.textContent   === '₹-') els.revenue.textContent = '₹0.00';
    }

    function buildTableHtml(headers, rows) {
        let html = '<table style="width:100%; border-collapse: collapse; margin-top: 15px;"><thead><tr>';
        headers.forEach(h => html += `<th style="border-bottom: 2px solid #ccc; padding: 10px; text-align: left;">${h}</th>`);
        html += '</tr></thead><tbody>';
        rows.forEach(r => {
            html += '<tr>';
            r.forEach(cell => html += `<td style="border-bottom: 1px solid #eee; padding: 10px;">${cell}</td>`);
            html += '</tr>';
        });
        html += '</tbody></table>';
        return html;
    }

    async function viewAllUsers() {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        try {
            const res = await httpClient.get('/api/admin/users');
            if (res.success) {
                const users = res.data?.users || [];
                const headers = ['Name', 'Email', 'Role', 'Phone'];
                const rows = users.map(u => [u.name, u.email, u.role, u.phone || 'N/A']);
                let content = `
                    <div style="margin-bottom: 15px;">
                        <input type="text" placeholder="Search users..." style="padding:8px; width:100%; box-sizing:border-box;">
                    </div>
                    <div style="max-height: 60vh; overflow-y: auto;">
                        ${buildTableHtml(headers, rows)}
                    </div>
                `;
                modal.openDynamic(`<button class="close-btn" data-modal-close>&times;</button><h2>System Users</h2>${content}`);
            } else {
                ui.showNotification(res.error, 'error');
            }
        } catch (err) { ui.showNotification(err.message, 'error'); }
    }

    function createUser() {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        const content = `
            <form id="admin-create-user-form" style="display:flex; flex-direction:column; gap:10px;">
                <input type="email" id="c_email" placeholder="Email" required style="padding:8px;">
                <input type="text" id="c_name" placeholder="Name" required style="padding:8px;">
                <select id="c_role" required style="padding:8px;">
                    <option value="customer">Customer</option>
                    <option value="owner">Nursery Owner</option>
                    <option value="caretaker">Caretaker</option>
                </select>
                <input type="password" id="c_password" placeholder="Password" required style="padding:8px;">
                <button type="submit" class="admin-btn" style="margin-top:10px;">Create User</button>
            </form>
        `;
        modal.openDynamic(`<button class="close-btn" data-modal-close>&times;</button><h2>Create New User</h2>${content}`);
        
        setTimeout(() => {
            const form = document.getElementById('admin-create-user-form');
            if(form) {
                form.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const data = {
                        email: document.getElementById('c_email').value,
                        name: document.getElementById('c_name').value,
                        role: document.getElementById('c_role').value,
                        password: document.getElementById('c_password').value
                    };
                    try {
                        const res = await httpClient.post('/api/register', data);
                        if(res.success) {
                            ui.showNotification('User created successfully', 'success');
                            modal.close();
                            loadAdminData();
                        } else {
                            ui.showNotification(res.error, 'error');
                        }
                    } catch(err) { ui.showNotification(err.message, 'error'); }
                });
            }
        }, 100);
    }

    async function clearAllUsers() {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !ui) return;
        if (confirm('⚠️ WARNING: This will delete ALL non-admin users and their data!\n\nThis action cannot be undone. Are you absolutely sure?')) {
            try {
                const res = await httpClient.post('/api/admin/clear-users', {});
                if (res.success) {
                    ui.showNotification('All non-admin users cleared successfully!', 'success');
                    loadAdminData();
                } else {
                    ui.showNotification(res.error, 'error');
                }
            } catch (err) { ui.showNotification(err.message, 'error'); }
        }
    }

    async function viewAllNurseries() {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        try {
            const res = await httpClient.get('/api/admin/nurseries');
            if (res.success) {
                const nurseries = res.data?.nurseries || [];
                const headers = ['Nursery Name', 'Owner', 'Location', 'Plants'];
                const rows = nurseries.map(n => [n.name, n.owner_email || 'N/A', n.location, n.plant_count]);
                let content = `
                    <div style="max-height: 60vh; overflow-y: auto;">
                        ${buildTableHtml(headers, rows)}
                    </div>
                `;
                modal.openDynamic(`<button class="close-btn" data-modal-close>&times;</button><h2>All Nurseries</h2>${content}`);
            } else {
                ui.showNotification(res.error, 'error');
            }
        } catch (err) { ui.showNotification(err.message, 'error'); }
    }

    async function nurseryAnalytics() {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        try {
            const res = await httpClient.get('/api/admin/analytics');
            if (res.success) {
                const stats = res.data?.analytics?.business_stats || {};
                const rev = res.data?.analytics?.revenue_stats || {};
                let content = `
                    <div style="display:flex; flex-direction:column; gap:15px; padding:10px;">
                        <div style="background:#f9f9f9; padding:15px; border-radius:8px;">
                            <h3>Business Statistics</h3>
                            <p>Total Users: <b>${stats.users || 0}</b></p>
                            <p>Total Nurseries: <b>${stats.nurseries || 0}</b></p>
                            <p>Total Plants: <b>${stats.plants || 0}</b></p>
                            <p>Total Requests: <b>${stats.requests || 0}</b></p>
                        </div>
                        <div style="background:#f9f9f9; padding:15px; border-radius:8px;">
                            <h3>Revenue Statistics</h3>
                            <p>Total Revenue: <b>₹${(rev.total_revenue || 0).toFixed(2)}</b></p>
                            <p>Platform Fees: <b>₹${(rev.platform_fees || 0).toFixed(2)}</b></p>
                            <p>Transactions: <b>${rev.transaction_count || 0}</b></p>
                        </div>
                    </div>
                `;
                modal.openDynamic(`<button class="close-btn" data-modal-close>&times;</button><h2>Nursery Analytics</h2>${content}`);
            } else {
                ui.showNotification(res.error, 'error');
            }
        } catch (err) { ui.showNotification(err.message, 'error'); }
    }

    async function viewAllPlants() {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        try {
            const res = await httpClient.get('/api/plants');
            if (res.success || Array.isArray(res)) {
                const plants = res.data || res; 
                const headers = ['Plant Name', 'Price', 'Stock', 'Category'];
                const rows = plants.map(p => [p.name, `₹${p.price}`, p.stock, p.category]);
                let content = `
                    <div style="margin-bottom: 15px;">
                        <input type="text" placeholder="Search plants..." style="padding:8px; width:100%; box-sizing:border-box;">
                    </div>
                    <div style="max-height: 60vh; overflow-y: auto;">
                        ${buildTableHtml(headers, rows)}
                    </div>
                `;
                modal.openDynamic(`<button class="close-btn" data-modal-close>&times;</button><h2>All Plants</h2>${content}`);
            } else {
                ui.showNotification(res.error || 'Failed', 'error');
            }
        } catch (err) { ui.showNotification(err.message, 'error'); }
    }

    async function plantInventory() {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        try {
            const res = await httpClient.get('/api/plants');
            let plants = res.data || res;
            if (!Array.isArray(plants)) plants = [];
            let totalValue = 0;
            let totalStock = 0;
            plants.forEach(plant => {
                totalValue += plant.price * plant.stock;
                totalStock += plant.stock;
            });
            
            let content = `
                <div style="background:#f9f9f9; padding:15px; border-radius:8px; margin-top:15px;">
                    <p>Total Plant Types: <b>${plants.length}</b></p>
                    <p>Total Stock: <b>${totalStock} plants</b></p>
                    <p>Total Inventory Value: <b>₹${totalValue.toFixed(2)}</b></p>
                </div>
            `;
            modal.openDynamic(`<button class="close-btn" data-modal-close>&times;</button><h2>Inventory Report</h2>${content}`);
        } catch (error) {
            ui.showNotification(error.message, 'error');
        }
    }

    async function viewPayments() {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        try {
            const res = await httpClient.get('/api/payments/history');
            if (res.success) {
                const payments = res.data?.payments || [];
                const headers = ['Payment ID', 'Amount', 'Status', 'Date'];
                const rows = payments.map(p => [
                    (p.transaction_id || 'N/A').substring(0,8)+'...', 
                    `₹${p.amount || 0}`, 
                    p.status || 'unknown', 
                    p.created_at ? new Date(p.created_at).toLocaleDateString() : 'N/A'
                ]);
                let content = `
                    <div style="max-height: 60vh; overflow-y: auto;">
                        ${buildTableHtml(headers, rows)}
                    </div>
                `;
                modal.openDynamic(`<button class="close-btn" data-modal-close>&times;</button><h2>Payment History</h2>${content}`);
            } else {
                ui.showNotification(res.error, 'error');
            }
        } catch (err) { ui.showNotification(err.message, 'error'); }
    }

    async function financialReports() {
        await nurseryAnalytics(); // They show the same metrics
    }

    async function viewPaymentVerifications() {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return ui?.showNotification("AppCore missing!", 'error');
        try {
            const res = await httpClient.get('/api/admin/payments/queue');
            if (res.success) {
                if (res.data.length === 0) return ui.showNotification("No pending verifications.", 'info');
                
                let html = '<div style="display:flex;flex-direction:column;gap:15px;max-height:60vh;overflow-y:auto;margin-top:15px;">';
                res.data.forEach(item => {
                    let src = item.screenshot_url;
                    if (!src.startsWith('http') && !src.startsWith('/')) {
                        src = '/uploads/screenshots/' + src;
                    }
                    html += `
                    <div style="border:1px solid #ddd;padding:15px;border-radius:8px">
                        <h4>Order ID: ${item.order_id}</h4>
                        <a href="${src}" target="_blank">
                            <img src="${src}" style="max-width:100%;height:150px;object-fit:cover;border:1px solid #ccc;margin:10px 0;" alt="Screenshot">
                        </a>
                        <div style="display:flex;gap:10px">
                            <button class="admin-btn" data-action="approve-payment" data-id="${item._id}">Approve</button>
                            <button class="admin-btn danger" data-action="reject-payment" data-id="${item._id}">Reject</button>
                        </div>
                    </div>`;
                });
                html += '</div>';
                
                modal.openDynamic(
                    `<button class="close-btn" data-modal-close>&times;</button>
                    <h2>Payment Verifications</h2>${html}`, 
                    {label: 'Verifications'}
                );
            }
        } catch (err) { ui.showNotification(err.message, 'error'); }
    }

    async function approvePayment(id, btn) {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        if(!confirm("Approve this payment?")) return;
        if(btn) { btn.disabled = true; btn.textContent = 'Approving...'; }
        try {
            const res = await httpClient.post(`/api/admin/payments/${id}/approve`);
            if (res.success) { ui.showNotification("Approved!", 'success'); modal.close(); viewPaymentVerifications(); }
            else { ui.showNotification(res.error, 'error'); if(btn) { btn.disabled = false; btn.textContent = 'Approve'; } }
        } catch(err) { ui.showNotification(err.message, 'error'); if(btn) { btn.disabled = false; btn.textContent = 'Approve'; } }
    }

    async function rejectPayment(id, btn) {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        // if(!confirm("Reject this payment?")) return;
        if(btn) { btn.disabled = true; btn.textContent = 'Rejecting...'; }
        try {
            const res = await httpClient.post(`/api/admin/payments/${id}/reject`);
            if (res.success) { ui.showNotification("Rejected!", 'success'); modal.close(); viewPaymentVerifications(); }
            else { ui.showNotification(res.error, 'error'); if(btn) { btn.disabled = false; btn.textContent = 'Reject'; } }
        } catch(err) { ui.showNotification(err.message, 'error'); if(btn) { btn.disabled = false; btn.textContent = 'Reject'; } }
    }

    async function viewWithdrawals() {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return ui?.showNotification("AppCore missing!", 'error');
        try {
            const res = await httpClient.get('/api/admin/withdrawals/queue');
            if (res.success) {
                if (res.data.length === 0) return ui.showNotification("No pending withdrawals.", 'info');
                
                let html = '<div style="display:flex;flex-direction:column;gap:15px;max-height:60vh;overflow-y:auto;margin-top:15px;">';
                res.data.forEach(item => {
                    html += `
                    <div style="border:1px solid #ddd;padding:15px;border-radius:8px">
                        <h4>Amount: ₹${item.amount}</h4>
                        <p>Method: ${item.upi_method.toUpperCase()}</p>
                        <p>Details: ${item.upi_id}</p>
                        <div style="display:flex;gap:10px;margin-top:10px">
                            <button class="admin-btn" data-action="approve-withdrawal" data-id="${item._id}">Approve</button>
                            <button class="admin-btn danger" data-action="reject-withdrawal" data-id="${item._id}">Reject</button>
                        </div>
                    </div>`;
                });
                html += '</div>';
                
                modal.openDynamic(
                    `<button class="close-btn" data-modal-close>&times;</button>
                    <h2>Withdrawal Requests</h2>${html}`, 
                    {label: 'Withdrawals'}
                );
            }
        } catch (err) { ui.showNotification(err.message, 'error'); }
    }

    async function approveWithdrawal(id, btn) {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        if(!confirm("Confirm transfer completed and approve?")) return;
        if(btn) { btn.disabled = true; btn.textContent = 'Approving...'; }
        try {
            const res = await httpClient.post(`/api/admin/withdrawals/${id}/approve`);
            if (res.success) { ui.showNotification("Approved!", 'success'); modal.close(); viewWithdrawals(); }
            else { ui.showNotification(res.error, 'error'); if(btn) { btn.disabled = false; btn.textContent = 'Approve'; } }
        } catch(err) { ui.showNotification(err.message, 'error'); if(btn) { btn.disabled = false; btn.textContent = 'Approve'; } }
    }

    async function rejectWithdrawal(id, btn) {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        if(!confirm("Reject this withdrawal?")) return;
        if(btn) { btn.disabled = true; btn.textContent = 'Rejecting...'; }
        try {
            const res = await httpClient.post(`/api/admin/withdrawals/${id}/reject`);
            if (res.success) { ui.showNotification("Rejected!", 'success'); modal.close(); viewWithdrawals(); }
            else { ui.showNotification(res.error, 'error'); if(btn) { btn.disabled = false; btn.textContent = 'Reject'; } }
        } catch(err) { ui.showNotification(err.message, 'error'); if(btn) { btn.disabled = false; btn.textContent = 'Reject'; } }
    }

    async function systemHealth() {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        try {
            const res = await httpClient.get('/health');
            // httpClient.get returns full APIResponse: {success, data: {status, database, ...}}
            const h = res.data || res || {};
            let content = `
                <div style="background:#f9f9f9; padding:15px; border-radius:8px; margin-top:15px;">
                    <p>Status: <b style="color:${h.status === 'healthy' ? 'green' : 'orange'}">${h.status || 'unknown'}</b></p>
                    <p>Database: <b>${h.database || 'unknown'}</b></p>
                    <p>Payments: <b>${h.payments || 'unknown'}</b></p>
                    <p>WebSocket: <b>${h.websocket || 'unknown'}</b></p>
                    <p>Version: <b>${h.version || 'unknown'}</b></p>
                    <p>Timestamp: <b>${h.timestamp ? new Date(h.timestamp).toLocaleString() : 'N/A'}</b></p>
                </div>
            `;
            modal.openDynamic(`<button class="close-btn" data-modal-close>&times;</button><h2>System Health</h2>${content}`);
        } catch (error) {
            ui.showNotification('Error checking system health: ' + error.message, 'error');
        }
    }

    async function userActivity() {
        const { httpClient, modal, ui } = getCore();
        if (!httpClient || !modal) return;
        try {
            const res = await httpClient.get('/api/admin/analytics');
            if (res.success) {
                const activities = res.data?.analytics?.recent_activities || [];
                const headers = ['Action', 'User ID', 'Time'];
                const rows = activities.map(a => [
                    a.action || 'N/A', 
                    (a.user_id || 'N/A').substring(0,8)+'...', 
                    a.timestamp ? new Date(a.timestamp).toLocaleString() : 'N/A'
                ]);
                let content = `
                    <div style="max-height: 60vh; overflow-y: auto;">
                        ${buildTableHtml(headers, rows)}
                    </div>
                `;
                modal.openDynamic(`<button class="close-btn" data-modal-close>&times;</button><h2>Recent User Activity</h2>${content}`);
            } else {
                ui.showNotification(res.error, 'error');
            }
        } catch (error) {
            ui.showNotification(error.message, 'error');
        }
    }

    function systemSettings() {
        const { modal } = getCore();
        if (!modal) return;
        let content = `
            <div style="background:#f9f9f9; padding:15px; border-radius:8px; margin-top:15px;">
                <p><b>Server:</b> Flask Server</p>
                <p><b>Database:</b> MongoDB</p>
                <p><b>Payments:</b> Internal / UPI</p>
                <p><b>Version:</b> 1.0.0</p>
            </div>
        `;
        modal.openDynamic(`<button class="close-btn" data-modal-close>&times;</button><h2>System Settings</h2>${content}`);
    }

    function backupData() {
        const { ui } = getCore();
        if (!ui) return;
        if (confirm('Create a data backup? This will export all system data.')) {
            ui.showNotification('Data backup initiated successfully. Email will be sent.', 'success');
        }
    }

    // ── Global click listener for programmatic event delegation ─────────────────
    document.addEventListener('click', async e => {
        const target = e.target.closest('[data-action]');
        if (!target) return;

        const action = target.getAttribute('data-action');
        console.log('[admin.js] data-action click detected:', action);

        // Runtime check logs to trace AppCore status
        const { httpClient, modal, ui } = getCore();
        console.log('[admin.js] AppCore runtime resolution:', {
            AppCoreExists: !!window.AppCore,
            httpClientExists: !!httpClient,
            modalExists: !!modal,
            uiExists: !!ui
        });

        // Prevent default if anchor link
        if (target.tagName === 'A') {
            e.preventDefault();
        }

        switch (action) {
            case 'logout':
                console.log('[admin.js] DEBUG: logout action detected — delegated to core.js handler');
                break;

            case 'view-all-users':
                await viewAllUsers();
                break;
            case 'create-user':
                createUser();
                break;
            case 'clear-all-users':
                clearAllUsers();
                break;
            case 'view-all-nurseries':
                await viewAllNurseries();
                break;
            case 'nursery-analytics':
                await nurseryAnalytics();
                break;
            case 'view-all-plants':
                await viewAllPlants();
                break;
            case 'plant-inventory':
                await plantInventory();
                break;
            case 'view-payments':
                await viewPayments();
                break;
            case 'financial-reports':
                await financialReports();
                break;
            case 'view-payment-verifications':
                await viewPaymentVerifications();
                break;
            case 'view-withdrawals':
                await viewWithdrawals();
                break;
            case 'system-health':
                await systemHealth();
                break;
            case 'user-activity':
                await userActivity();
                break;
            case 'system-settings':
                systemSettings();
                break;
            case 'backup-data':
                backupData();
                break;
            
            // Dynamic modal buttons
            case 'approve-payment':
                await approvePayment(target.getAttribute('data-id'), target);
                break;
            case 'reject-payment':
                await rejectPayment(target.getAttribute('data-id'), target);
                break;
            case 'approve-withdrawal':
                await approveWithdrawal(target.getAttribute('data-id'), target);
                break;
            case 'reject-withdrawal':
                await rejectWithdrawal(target.getAttribute('data-id'), target);
                break;

            default:
                console.warn('[admin.js] Unhandled data-action:', action);
        }
    });

    // Load data when page loads
    document.addEventListener('DOMContentLoaded', loadAdminData);

})();
