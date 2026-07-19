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

  // ── Caretakers & Updates — full implementations below ─────────────

  // ── Caretaker Management (Owner Side) ──────────────────────────────

  async function loadCaretakers() {
    try {
      // 1. Populates nursery dropdowns in Caretaker forms
      const nurseriesRes = await httpClient.get('/api/nurseries/mine', false);
      const list = nurseriesRes.data || [];
      state.nurseries = list;

      const jobSelect = document.getElementById('jobNurserySelect');
      const taskSelect = document.getElementById('taskNurserySelect');
      
      if (jobSelect) {
        jobSelect.innerHTML = '<option value="">Select Nursery</option>' + 
          list.map(n => `<option value="${n._id}">${T(n.name)}</option>`).join('');
      }
      if (taskSelect) {
        taskSelect.innerHTML = '<option value="">Select Nursery</option>' + 
          list.map(n => `<option value="${n._id}">${T(n.name)}</option>`).join('');
      }

      // 2. Load active job postings, hired caretakers, and tasks
      await loadOwnerJobPostings();
      await loadActiveCaretakers();
      await loadOwnerTasksList();
    } catch (err) {
      console.error('loadCaretakers failed:', err);
    }
  }

  async function loadOwnerJobPostings() {
    try {
      ui.showLoading('ownerJobsList', 'Loading postings...');
      const res = await httpClient.get('/api/owner/jobs', false);
      const jobs = res.data || [];
      
      const container = document.getElementById('ownerJobsList');
      const appSelect = document.getElementById('applicationJobSelect');
      
      if (container) {
        if (!jobs.length) {
          container.innerHTML = `<div class="empty-state" style="padding:16px;"><span class="empty-icon">📋</span><h3>No Job Listings</h3><p class="empty-message">Post a requirement above to hire caretakers.</p></div>`;
        } else {
          container.innerHTML = jobs.map(j => `
            <div class="request-card glass" style="margin-bottom:12px; padding:16px;">
              <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <h4 style="margin:0 0 6px; font-size:1rem;">${T(j.title)}</h4>
                <span class="status-badge status-${j.status === 'open' ? 'pending' : 'active'}" style="font-size:0.75rem;">
                  ${T(j.status.toUpperCase())}
                </span>
              </div>
              <p style="font-size:0.85rem; color:var(--gray-600); margin:0 0 6px;">🏪 Nursery: ${T(j.nursery_name)} | Budget: ₹${j.hourly_rate.toFixed(2)}/hr</p>
              <p style="font-size:0.85rem; color:var(--gray-500); margin:0;">${T(j.description)}</p>
            </div>
          `).join('');
        }
      }

      if (appSelect) {
        appSelect.innerHTML = '<option value="">Select Job Posting to View Candidates</option>' +
          jobs.filter(j => j.status === 'open').map(j => `<option value="${j.id}">${T(j.title)} (${T(j.nursery_name)})</option>`).join('');
      }
    } catch (err) {
      console.error('loadOwnerJobPostings failed:', err);
      ui.showError('ownerJobsList', err.message);
    }
  }

  async function loadJobApplications(jobId) {
    if (!jobId) {
      document.getElementById('ownerApplicationsList').innerHTML = `<div class="empty-state"><span class="empty-icon">📂</span><h3>Select a Job Posting</h3><p class="empty-message">Select a posting above to view submitted applications.</p></div>`;
      return;
    }
    
    try {
      ui.showLoading('ownerApplicationsList', 'Retrieving applications...');
      const res = await httpClient.get(`/api/owner/jobs/${jobId}/applications`, false);
      const apps = res.data || [];
      const container = document.getElementById('ownerApplicationsList');
      
      if (!apps.length) {
        container.innerHTML = `<div class="empty-state"><span class="empty-icon">📥</span><h3>No Applications</h3><p class="empty-message">No caretakers have applied to this requirement yet.</p></div>`;
        return;
      }
      
      container.innerHTML = '';
      apps.forEach(a => {
        const card = document.createElement('div');
        card.className = 'request-card glass';
        card.style.margin = '0 0 12px 0';
        card.style.padding = '16px';
        card.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
            <div>
              <h4 style="margin:0; font-size:1.05rem;">${T(a.caretaker_name)}</h4>
              <p style="margin:2px 0 0; font-size:0.8rem; color:var(--gray-500);">${T(a.caretaker_email)}</p>
            </div>
            <span class="status-badge status-${a.status === 'pending' ? 'pending' : a.status === 'accepted' ? 'active' : 'inactive'}">${T(a.status.toUpperCase())}</span>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; font-size:0.82rem; color:var(--gray-600); margin-bottom:12px; background:rgba(0,0,0,0.02); padding:8px; border-radius:6px;">
            <div><strong>Experience:</strong> ${a.experience_years} years</div>
            <div><strong>Hourly Rate:</strong> ₹${a.hourly_rate.toFixed(2)}/hr</div>
            <div><strong>Availability:</strong> ${T(a.availability)}</div>
            <div><strong>Skills:</strong> ${T(a.specialization)}</div>
          </div>
          ${a.cover_letter ? `
            <div style="font-size:0.85rem; background:#f9fafb; padding:10px; border-radius:6px; border-left:3px solid var(--green-500); margin-bottom:16px;">
              <strong>Introduction:</strong> ${T(a.cover_letter)}
            </div>` : ''}
          ${a.status === 'pending' ? `
            <div style="display:flex; gap:8px;">
              <button class="btn btn-success btn-sm js-app-action" data-app-id="${a.id}" data-action-type="accepted">
                <i class="fas fa-check"></i> Accept &amp; Hire
              </button>
              <button class="btn btn-danger btn-sm js-app-action" data-app-id="${a.id}" data-action-type="rejected">
                <i class="fas fa-times"></i> Reject
              </button>
            </div>` : ''}
        `;
        container.appendChild(card);
        
        card.querySelectorAll('.js-app-action').forEach(btn => {
          btn.addEventListener('click', async () => {
            const appId = btn.getAttribute('data-app-id');
            const status = btn.getAttribute('data-action-type');
            try {
              const actionRes = await httpClient.put(`/api/owner/applications/${appId}/status`, { status });
              if (actionRes.success) {
                ui.showNotification(`Application successfully ${status}!`, 'success');
                loadJobApplications(jobId);
                loadActiveCaretakers();
              } else {
                throw new Error(actionRes.error || 'Failed to update application');
              }
            } catch (err) {
              ui.showNotification(err.message, 'error');
            }
          });
        });
      });
    } catch (err) {
      console.error('loadJobApplications failed:', err);
      ui.showError('ownerApplicationsList', err.message);
    }
  }

  async function loadActiveCaretakers() {
    try {
      ui.showLoading('caretakersList', 'Retrieving active caretakers...');
      const res = await httpClient.get('/api/caretakers', false);
      const list = res.data || [];
      
      const container = document.getElementById('caretakersList');
      const taskCaretakerSelect = document.getElementById('taskCaretakerSelect');
      
      if (container) {
        if (!list.length) {
          container.innerHTML = `<div class="empty-state" style="padding:16px;"><span class="empty-icon">👥</span><h3>No Active Caretakers</h3><p class="empty-message">Review applications to hire a caretaker for your nursery.</p></div>`;
        } else {
          container.innerHTML = list.map(c => `
            <div class="request-card glass" style="margin-bottom:12px; padding:16px;">
              <h4 style="margin:0 0 4px; font-size:1rem;">🌱 ${T(c.name)}</h4>
              <p style="font-size:0.85rem; color:var(--gray-600); margin:0 0 4px;">🏪 Nursery: ${T(c.nursery_name)} | Specialization: ${T(c.specialization)}</p>
              <p style="font-size:0.85rem; color:var(--gray-500); margin:0;">📧 Email: ${T(c.email)} | Phone: ${T(c.phone)} | Experience: ${c.experience_years} years</p>
            </div>
          `).join('');
        }
      }
      
      if (taskCaretakerSelect) {
        taskCaretakerSelect.innerHTML = '<option value="">Select Caretaker</option>' +
          list.map(c => `<option value="${c.id}">${T(c.name)} (${T(c.nursery_name)})</option>`).join('');
      }
    } catch (err) {
      console.error('loadActiveCaretakers failed:', err);
      ui.showError('caretakersList', err.message);
    }
  }

  async function postHiringRequirement() {
    const nurseryId = document.getElementById('jobNurserySelect')?.value;
    const title = document.getElementById('jobTitle')?.value?.trim();
    const hourlyRate = parseFloat(document.getElementById('jobHourlyRate')?.value || 0.0);
    const requirements = document.getElementById('jobRequirements')?.value?.trim();
    const description = document.getElementById('jobDescription')?.value?.trim();
    
    if (!nurseryId || !title || !description || hourlyRate <= 0) {
      ui.showNotification('Please fill in all required job fields correctly', 'error');
      return;
    }
    
    const btn = document.getElementById('postJobBtn');
    const originalText = btn.textContent;
    btn.textContent = 'Publishing...';
    btn.disabled = true;
    
    try {
      const res = await httpClient.post('/api/owner/jobs', {
        nursery_id: nurseryId,
        title,
        hourly_rate: hourlyRate,
        requirements,
        description
      });
      
      if (res.success) {
        ui.showNotification('Hiring requirement posted successfully!', 'success');
        document.getElementById('jobTitle').value = '';
        document.getElementById('jobHourlyRate').value = '';
        document.getElementById('jobRequirements').value = '';
        document.getElementById('jobDescription').value = '';
        await loadOwnerJobPostings();
      } else {
        throw new Error(res.error || 'Failed to post job');
      }
    } catch (err) {
      ui.showNotification(err.message, 'error');
    } finally {
      btn.textContent = originalText;
      btn.disabled = false;
    }
  }

  async function delegateCaretakerTask() {
    const nurseryId = document.getElementById('taskNurserySelect')?.value;
    const caretakerId = document.getElementById('taskCaretakerSelect')?.value;
    const title = document.getElementById('taskTitle')?.value?.trim();
    const dueDate = document.getElementById('taskDueDate')?.value;
    const description = document.getElementById('taskDescription')?.value?.trim();
    
    if (!nurseryId || !caretakerId || !title || !description) {
      ui.showNotification('Nursery, caretaker, title, and description are required', 'error');
      return;
    }
    
    const btn = document.getElementById('saveTaskBtn');
    const originalText = btn.textContent;
    btn.textContent = 'Delegating...';
    btn.disabled = true;
    
    try {
      const res = await httpClient.post('/api/owner/tasks', {
        nursery_id: nurseryId,
        caretaker_id: caretakerId,
        title,
        due_date: dueDate,
        description
      });
      
      if (res.success) {
        ui.showNotification('Task successfully delegated to caretaker!', 'success');
        document.getElementById('taskTitle').value = '';
        document.getElementById('taskDueDate').value = '';
        document.getElementById('taskDescription').value = '';
        await loadOwnerTasksList();
      } else {
        throw new Error(res.error || 'Failed to delegate task');
      }
    } catch (err) {
      ui.showNotification(err.message, 'error');
    } finally {
      btn.textContent = originalText;
      btn.disabled = false;
    }
  }

  async function loadOwnerTasksList() {
    try {
      ui.showLoading('ownerTasksList', 'Loading task feeds...');
      const res = await httpClient.get('/api/owner/tasks', false);
      const tasks = res.data || [];
      const container = document.getElementById('ownerTasksList');
      
      if (container) {
        if (!tasks.length) {
          container.innerHTML = `<div class="empty-state" style="padding:16px;"><span class="empty-icon">📊</span><h3>No Delegated Tasks</h3><p class="empty-message">Delegate duties to caretakers using the form above.</p></div>`;
        } else {
          container.innerHTML = tasks.map(t => {
            let badgeClass = 'pending';
            if (t.status === 'pending') badgeClass = 'pending';
            else if (t.status === 'in-progress') badgeClass = 'active';
            else badgeClass = 'completed';
            
            return `
              <div class="request-card glass" style="margin-bottom:12px; padding:16px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                  <h4 style="margin:0; font-size:1rem;">${T(t.title)}</h4>
                  <span class="status-badge status-${badgeClass}" style="font-size:0.75rem;">${t.status.toUpperCase()}</span>
                </div>
                <p style="font-size:0.85rem; color:var(--gray-600); margin:0 0 6px;">🏪 Nursery: ${T(t.nursery_name)} | Caretaker: ${T(t.caretaker_name)}</p>
                <p style="font-size:0.85rem; color:var(--gray-500); margin:0 0 10px;">${T(t.description)}</p>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; font-size:0.75rem; color:var(--gray-400);">
                  <span>📅 Due: ${t.due_date ? ui.formatDate(t.due_date) : 'Flexible'}</span>
                  ${t.media_url ? `<button class="btn btn-secondary btn-sm js-view-task-media" data-url="${t.media_url}" style="padding:2px 8px; font-size:0.7rem;"><i class="fas fa-camera"></i> View Proof</button>` : ''}
                </div>
              </div>
            `;
          }).join('');
          
          container.querySelectorAll('.js-view-task-media').forEach(btn => {
            btn.addEventListener('click', () => {
              const url = btn.getAttribute('data-url');
              modal.openDynamic(`
                <button class="close-btn" data-modal-close>&times;</button>
                <h2>📸 Caretaker Task Proof</h2>
                <div style="text-align:center; padding:12px 0;">
                  <img src="${url}" style="max-width:100%; max-height:300px; border-radius:8px; box-shadow:0 4px 10px rgba(0,0,0,0.15);" alt="Proof of task completion">
                </div>
              `);
            });
          });
        }
      }
    } catch (err) {
      console.error('loadOwnerTasksList failed:', err);
      ui.showError('ownerTasksList', err.message);
    }
  }

  // ── Caretaker Updates ──────────────────────────────────────────────

  async function loadUpdates() {
    try {
      ui.showLoading('updatesList', 'Loading caretaker updates...');
      const res = await httpClient.get('/api/owner/updates', false);
      const updates = res.data || [];
      const container = document.getElementById('updatesList');
      
      if (container) {
        if (!updates.length) {
          container.innerHTML = `<div class="empty-state" style="padding:16px;"><span class="empty-icon">📋</span><h3>No Updates Yet</h3><p class="empty-message">Your active caretakers' daily care logs will show up here.</p></div>`;
        } else {
          container.innerHTML = updates.map(u => `
            <div class="request-card glass" style="margin-bottom:12px; padding:16px;">
              <h4 style="margin:0 0 6px; font-size:1rem; color:var(--gray-900);">📝 ${T(u.title)}</h4>
              <p style="font-size:0.85rem; color:var(--gray-500); margin:0 0 8px;">🏪 Nursery: ${T(u.nursery_name)} | Date: ${ui.formatDate(u.created_at)}</p>
              <p style="font-size:0.9rem; color:var(--gray-600); margin:0;">${T(u.description)}</p>
            </div>
          `).join('');
        }
      }
    } catch (err) {
      console.error('loadUpdates failed:', err);
      ui.showError('updatesList', err.message);
    }
  }


  // Bind caretaker sub-tabs programmatically
  document.querySelectorAll('.js-caretaker-tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      document.querySelectorAll('.js-caretaker-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      const targetSub = tab.getAttribute('data-ct-tab');
      document.querySelectorAll('.ct-sub-tab').forEach(el => el.classList.add('hidden'));
      document.getElementById(`ct-${targetSub}-sub`)?.classList.remove('hidden');
    });
  });

  // Bind caretaker forms submit events
  document.getElementById('postJobBtn')?.addEventListener('click', postHiringRequirement);
  document.getElementById('saveTaskBtn')?.addEventListener('click', delegateCaretakerTask);

  // Bind caretaker job applications select menu change programmatically
  document.getElementById('applicationJobSelect')?.addEventListener('change', (e) => {
    loadJobApplications(e.target.value);
  });

  // Expose to OwnerApp
  Object.assign(window, window.OwnerApp, {
    loadCaretakers,
    loadUpdates,
    loadJobApplications,
  });

})();
