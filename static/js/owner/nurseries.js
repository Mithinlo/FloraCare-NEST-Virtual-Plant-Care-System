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

  // ── Nurseries ──────────────────────────────────────────────────────
  async function loadNurseries() {
    try {
      ui.showLoading('nurseriesList', 'Loading your nurseries…');
      // FIX: use /api/nurseries/mine to get only this owner's nurseries
      const res = await httpClient.get('/api/nurseries/mine', false);
      state.nurseries = res.data || [];
      renderNurseries(state.nurseries);
    } catch (err) {
      console.error('loadNurseries:', err);
      ui.showError('nurseriesList', err.message);
    }
  }

  function renderNurseries(list) {
    if (!list.length) {
      ui.showEmpty('nurseriesList', 'No Nurseries Yet',
        'Add your first nursery to start selling plants.',
        '+ Add Nursery',
        () => toggleNurseryForm());
      return;
    }

    const container = document.getElementById('nurseriesList');
    if (!container) return;
    container.innerHTML = '';

    list.forEach((nursery, i) => {
      const card = document.createElement('article');
      card.className = 'nursery-card animate-on-scroll';
      card.style.animationDelay = `${i * 0.06}s`;

      const plantCount = nursery.plant_count || 0;
      const imageUrl = (nursery.images && nursery.images.length > 0) ? nursery.images[0] : 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800';

      card.innerHTML = `
        ${imageUrl ? `
        <div style="height: 140px; overflow: hidden; position: relative; border-top-left-radius: 8px; border-top-right-radius: 8px;">
          <img src="${imageUrl}" alt="${nursery.name}" style="width: 100%; height: 100%; object-fit: cover;">
        </div>` : ''}
        <header style="padding:16px 16px 8px;border-bottom:1px solid var(--gray-100)">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
            <div>
              <h3 style="font-size:1rem;font-weight:600;color:var(--gray-900);margin:0 0 4px">${nursery.name}</h3>
              <p style="font-size:.8rem;color:var(--gray-500);margin:0">
                <i class="fas fa-map-marker-alt"></i> ${nursery.location || nursery.city || 'Location not set'}
              </p>
            </div>
            <span class="nursery-badge">${plantCount} Plants</span>
          </div>
        </header>
        <div style="padding:12px 16px;font-size:.85rem;color:var(--gray-600)">
          ${nursery.phone ? `<p style="margin:0 0 4px"><i class="fas fa-phone" style="width:16px;color:var(--green-500)"></i> ${nursery.phone}</p>` : ''}
          ${nursery.specialties ? `<p style="margin:0 0 4px"><i class="fas fa-star" style="width:16px;color:var(--orange-500)"></i> ${nursery.specialties}</p>` : ''}
          ${nursery.description ? `<p style="margin:4px 0 0;color:var(--gray-500);font-size:.8rem;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${nursery.description}</p>` : ''}
        </div>
        <div style="padding:10px 16px;border-top:1px solid var(--gray-100);display:flex;gap:8px">
          <button class="btn btn-primary btn-sm js-view-plants"
                  data-id="${nursery._id}" style="flex:1">
            <i class="fas fa-leaf"></i> View Plants
          </button>
          <button class="btn btn-secondary btn-sm js-edit-nursery"
                  data-id="${nursery._id}">
            <i class="fas fa-edit"></i> Edit
          </button>
          <button class="btn btn-danger btn-sm js-delete-nursery"
                  data-id="${nursery._id}" data-name="${nursery.name}">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      `;

      card.querySelector('.js-view-plants').addEventListener('click', e => {
        viewNurseryPlants(e.currentTarget.dataset.id);
      });
      card.querySelector('.js-edit-nursery').addEventListener('click', e => {
        editNursery(e.currentTarget.dataset.id);
      });
      card.querySelector('.js-delete-nursery').addEventListener('click', e => {
        deleteNursery(e.currentTarget.dataset.id, e.currentTarget.dataset.name);
      });

      container.appendChild(card);
    });

    // Trigger scroll animations
    setTimeout(() => {
      container.querySelectorAll('.animate-on-scroll').forEach(el => el.classList.add('is-visible'));
    }, 50);
  }

  // FIX: viewNurseryPlants no longer uses fragile setTimeout
  window.viewNurseryPlants = function (nurseryId) {
    showSection('plants');
    // Wait for DOM update then set selector and load
    requestAnimationFrame(() => {
      const selector = document.getElementById('selectedNursery');
      if (selector) {
        // Populate selector if empty
        if (selector.options.length <= 1) {
          loadNurserySelectors().then(() => {
            selector.value = nurseryId;
            loadPlantsForNursery();
          });
        } else {
          selector.value = nurseryId;
          loadPlantsForNursery();
        }
      }
    });
  };

  // ── Nursery form ───────────────────────────────────────────────────
  window.toggleNurseryForm = function () {
    const form = document.getElementById('nurseryForm');
    if (!form) return;
    if (form.classList.contains('hidden')) {
      form.classList.remove('hidden');
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      form.classList.add('hidden');
    }
  };

  window.saveNurseryDetails = async function (event) {
    event.preventDefault();
    const form = document.getElementById('nurseryForm');
    if (form && typeof form.reportValidity === 'function' && !form.reportValidity()) return;

    const btn = event.target;
    const orig = btn.textContent;
    btn.textContent = 'Saving…';
    btn.disabled = true;

    try {
      const coverUrl = document.getElementById('nurseryImageUrl')?.value;
      const logoUrl = document.getElementById('nurseryLogoUrl')?.value;
      let galleryUrls = [];
      try {
        galleryUrls = JSON.parse(document.getElementById('nurseryGalleryUrls')?.value || '[]');
      } catch (_) {}

      // Collect all form fields
      const data = {
        name:             document.getElementById('nurseryName')?.value?.trim(),
        email:            document.getElementById('nurseryEmail')?.value?.trim(),
        phone:            document.getElementById('nurseryPhone')?.value?.trim(),
        website:          document.getElementById('website')?.value?.trim(),
        license_number:   document.getElementById('licenseNumber')?.value?.trim(),
        address:          document.getElementById('address')?.value?.trim(),
        city:             document.getElementById('city')?.value?.trim(),
        state:            document.getElementById('state')?.value?.trim(),
        zip_code:         document.getElementById('zipCode')?.value?.trim(),
        description:      document.getElementById('description')?.value?.trim(),
        established_year: document.getElementById('establishedYear')?.value,
        operating_hours:  document.getElementById('operatingHours')?.value?.trim(),
        specialties:      document.getElementById('specialties')?.value?.trim(),
        total_area:       document.getElementById('totalArea')?.value,
        greenhouse_count: document.getElementById('greenhouseCount')?.value,
        outdoor_area:     document.getElementById('outdoorArea')?.value,
        irrigation_system:document.getElementById('irrigationSystem')?.value,
        climate_control:  document.getElementById('climateControl')?.value,
        // DB schema field names (used by NurseryService)
        cover_photo:   coverUrl || '',
        logo:          logoUrl  || '',
        gallery:       galleryUrls,
        images:        coverUrl ? [coverUrl] : [],
      };

      // Build location string from city + state
      if (data.city && data.state) {
        data.location = `${data.city}, ${data.state}`;
      } else if (data.city) {
        data.location = data.city;
      }

      const res = await httpClient.post('/api/nurseries', data);
      if (res.success) {
        ui.showNotification('Nursery created successfully!', 'success');
        toggleNurseryForm();
        loadNurseries();
      } else {
        throw new Error(res.error || 'Failed to save nursery');
      }
    } catch (err) {
      ui.showNotification(err.message, 'error');
    } finally {
      btn.textContent = orig;
      btn.disabled = false;
    }
  };

  async function editNursery(nurseryId) {
    try {
      const res = await httpClient.get(`/api/nurseries/${nurseryId}`);
      if (!res.success) throw new Error(res.error || 'Failed to load nursery');
      const n = res.data;

      modal.openDynamic(`
        <button class="close-btn" data-modal-close>&times;</button>
        <h2 style="margin-bottom:20px">✏️ Edit Nursery</h2>
        <div style="display:flex;flex-direction:column;gap:14px;max-height:70vh;overflow-y:auto;padding-right:8px;">
          <div class="form-group" style="margin:0">
            <label class="form-label">Nursery Name *</label>
            <input type="text" id="edit-name" value="${n.name || ''}" placeholder="Nursery Name">
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            <div class="form-group" style="margin:0">
              <label class="form-label">Phone *</label>
              <input type="tel" id="edit-phone" value="${n.phone || ''}" placeholder="+91 98765 43210">
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">Email</label>
              <input type="email" id="edit-email" value="${n.email || ''}" placeholder="contact@nursery.com">
            </div>
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">Location</label>
            <input type="text" id="edit-location" value="${n.location || ''}" placeholder="City, State">
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">Description</label>
            <textarea id="edit-description" rows="3" placeholder="About your nursery…">${n.description || ''}</textarea>
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">Specialties</label>
            <input type="text" id="edit-specialties" value="${n.specialties || ''}" placeholder="Roses, Indoor Plants…">
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            <div class="form-group" style="margin:0">
              <label class="form-label">Cover Photo URL</label>
              <input type="url" id="edit-cover" value="${n.cover_photo || ''}" placeholder="https://…/cover.jpg">
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">Logo URL</label>
              <input type="url" id="edit-logo" value="${n.logo || ''}" placeholder="https://…/logo.jpg">
            </div>
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label" style="margin-bottom:4px;">Business Hours</label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:.82rem;">
              ${['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(d => `
                <div style="display:flex;align-items:center;gap:6px;">
                  <span style="width:70px;font-weight:600;color:var(--gray-700);">${d.slice(0,3)}</span>
                  <input type="text" id="edit-hours-${d}"
                         value="${(n.business_hours && n.business_hours[d]) || ''}"
                         placeholder="9:00 AM – 6:00 PM or Closed"
                         style="flex:1;padding:5px 8px;border:1.5px solid var(--gray-300);border-radius:var(--r-sm);font-size:.8rem;">
                </div>`).join('')}
            </div>
          </div>
        </div>
        <div style="display:flex;gap:10px;margin-top:20px;justify-content:flex-end">
          <button class="btn btn-secondary" data-modal-close>Cancel</button>
          <button class="btn btn-primary" id="save-edit-btn">
            <i class="fas fa-save"></i> Save Changes
          </button>
        </div>
      `, { label: `Edit ${n.name}` });

      document.getElementById('save-edit-btn')?.addEventListener('click', async () => {
        const saveBtn = document.getElementById('save-edit-btn');
        saveBtn.textContent = 'Saving…';
        saveBtn.disabled = true;
        try {
          const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
          const businessHours = {};
          days.forEach(d => {
            const val = document.getElementById(`edit-hours-${d}`)?.value?.trim();
            if (val) businessHours[d] = val;
          });

          const updateData = {
            name:            document.getElementById('edit-name')?.value?.trim(),
            phone:           document.getElementById('edit-phone')?.value?.trim(),
            email:           document.getElementById('edit-email')?.value?.trim(),
            location:        document.getElementById('edit-location')?.value?.trim(),
            specialties:     document.getElementById('edit-specialties')?.value?.trim(),
            description:     document.getElementById('edit-description')?.value?.trim(),
            cover_photo:     document.getElementById('edit-cover')?.value?.trim(),
            logo:            document.getElementById('edit-logo')?.value?.trim(),
            business_hours:  businessHours,
          };
          const r = await httpClient.put(`/api/nurseries/${nurseryId}`, updateData);
          if (r.success) {
            ui.showNotification('Nursery updated!', 'success');
            modal.close();
            loadNurseries();
          } else {
            throw new Error(r.error || 'Update failed');
          }
        } catch (err) {
          ui.showNotification(err.message, 'error');
          saveBtn.textContent = 'Save Changes';
          saveBtn.disabled = false;
        }
      });

    } catch (err) {
      ui.showNotification(err.message, 'error');
    }
  }

  async function deleteNursery(nurseryId, nurseryName) {
    if (!confirm(`Are you sure you want to delete the nursery "${nurseryName}" and all its plants?`)) {
      return;
    }
    try {
      const res = await httpClient.delete(`/api/nurseries/${nurseryId}`);
      if (res.success) {
        ui.showNotification('Nursery deleted!', 'success');
        loadNurseries();
      } else {
        throw new Error(res.error || 'Failed to delete nursery');
      }
    } catch (err) {
      ui.showNotification(err.message, 'error');
    }
  }


  // Expose to OwnerApp
  Object.assign(window, window.OwnerApp, {
    loadNurseries,
    toggleNurseryForm,
    saveNurseryDetails,
    editNursery,
    deleteNursery,
  });

})();
