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

    async function loadNurseries() {
      try {
        ui.showLoading('nurseriesList', 'Loading nurseries…');
        const res = await httpClient.get('/api/nurseries');
        state.setNurseries(res.data || []);
        renderNurseries(state.allNurseries);
      } catch (err) {
        ui.showError('nurseriesList', err.message);
      }
    }

    async function loadAllPlants(nurseryId = null) {
      try {
        ui.showLoading('plantsList', 'Loading plants…');
        const endpoint = nurseryId ? `/api/plants?nursery_id=${nurseryId}` : '/api/plants';
        const res = await httpClient.get(endpoint, !nurseryId);
        state.setPlants(res.data || []);
        renderPlants(state.allPlants);
      } catch (err) {
        ui.showError('plantsList', err.message);
      }
    }

    /* ── Renderers ───────────────────────────────────────────────────────── */
    function renderNurseries(list) {
      if (!list.length) {
        ui.showEmpty('nurseriesList', 'No Nurseries Found', 'No nurseries match your search criteria.');
        return;
      }
      const container = document.getElementById('nurseriesList');
      if (!container) return;
      container.innerHTML = '';

      list.forEach((nursery, i) => {
        const card = document.createElement('article');
        card.className = 'nursery-card';
        card.style.animationDelay = `${i * 0.05}s`;

        const coverImg = nursery.cover_image || (nursery.images && nursery.images[0]) || '';
        const logoImg  = nursery.logo_image || '';
        const plantCount = nursery.plant_count || 0;
        const catCount   = nursery.categories_count || 0;
        const location   = nursery.location || [nursery.city, nursery.state].filter(Boolean).join(', ') || '';

        card.innerHTML = `
          ${coverImg ? `
          <div style="height:160px;overflow:hidden;position:relative;border-radius:10px 10px 0 0;">
            <img src="${T(coverImg)}" alt="${T(nursery.name)}" style="width:100%;height:100%;object-fit:cover;" loading="lazy" onerror="this.onerror=null; this.src='https://via.placeholder.com/600x400?text=Image+Not+Available';">
            ${logoImg ? `
            <div style="position:absolute;bottom:-20px;left:16px;width:44px;height:44px;border-radius:50%;border:3px solid #fff;overflow:hidden;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.15);">
              <img src="${T(logoImg)}" alt="${T(nursery.name)} logo" style="width:100%;height:100%;object-fit:cover;" onerror="this.onerror=null; this.src='https://via.placeholder.com/150x150?text=Logo';">
            </div>` : ''}
          </div>` : ''}
          <header class="nursery-header" style="${coverImg && logoImg ? 'padding-top:28px;' : ''}">
            <h3 class="nursery-name">${T(nursery.name)}</h3>
            <span class="nursery-badge">${plantCount} Plants</span>
          </header>
          <div class="nursery-info">
            ${location ? `<p><strong>📍</strong> ${T(location)}</p>` : ''}
            ${nursery.phone ? `<p><strong>📞</strong> ${T(nursery.phone)}</p>` : ''}
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
              <span style="background:#f0fdf4;color:#15803d;border-radius:999px;padding:2px 10px;font-size:.75rem;font-weight:600;border:1px solid #bbf7d0;">${plantCount} 🌿 Plants</span>
              ${catCount > 0 ? `<span style="background:#f0f9ff;color:#0369a1;border-radius:999px;padding:2px 10px;font-size:.75rem;font-weight:600;border:1px solid #bae6fd;">${catCount} 📂 Categories</span>` : ''}
            </div>
          </div>
          <div class="nursery-actions">
            <button class="btn btn-primary js-view-plants"
                    data-nursery-id="${T(nursery._id)}"
                    data-nursery-name="${T(nursery.name)}">
              🌱 View Plants
            </button>
            <button class="btn btn-secondary js-nursery-details"
                    data-nursery-id="${T(nursery._id)}">
              ℹ️ Full Details
            </button>
          </div>
        `;

        card.querySelector('.js-view-plants').addEventListener('click', e => {
          const { nurseryId, nurseryName } = e.currentTarget.dataset;
          viewPlants(nurseryId, nurseryName);
        });
        card.querySelector('.js-nursery-details').addEventListener('click', e => {
          viewNurseryDetails(e.currentTarget.dataset.nurseryId);
        });

        container.appendChild(card);
      });
    }

    function renderPlants(list) {
      if (!list.length) {
        ui.showEmpty('plantsList', 'No Plants Available', 'Check back later for new arrivals!');
        return;
      }
      const container = document.getElementById('plantsList');
      if (!container) return;
      container.innerHTML = '';

      list.forEach((plant, i) => {
        const card = document.createElement('article');
        card.className = 'plant-card';
        card.style.animationDelay = `${i * 0.05}s`;
        const fav = state.isFavorite(plant._id);
        const primaryImg = (plant.images && plant.images.length > 0) ? plant.images[0] : '';
        const qty = plant.quantity ?? plant.stock ?? 0;
        const nurseryName = plant.nursery_name || '';
        const isOutOfStock = qty <= 0;

        card.innerHTML = `
          ${primaryImg ? `
          <div style="height:180px;overflow:hidden;position:relative;border-radius:10px 10px 0 0;">
            <img src="${T(primaryImg)}" alt="${T(plant.name)}" style="width:100%;height:100%;object-fit:cover;" loading="lazy" onerror="this.onerror=null; this.src='https://via.placeholder.com/600x400?text=Image+Not+Available';">
            ${plant.images && plant.images.length > 1 ? `
            <div style="position:absolute;top:8px;right:8px;background:rgba(0,0,0,.55);color:#fff;border-radius:999px;padding:2px 8px;font-size:.72rem;font-weight:600;">
              📷 ${plant.images.length}
            </div>` : ''}
            <div style="position:absolute;bottom:0;left:0;right:0;padding:6px 10px;background:linear-gradient(transparent,rgba(0,0,0,.6));border-radius:0 0 0 0;">
              <span style="color:#fff;font-weight:700;font-size:.95rem;">${ui.formatCurrency(plant.price)}</span>
            </div>
          </div>` : ''}
          <header class="plant-header" style="${primaryImg ? 'border-top:none;' : ''}">
            <h3 class="plant-name">${T(plant.name)}</h3>
            <div class="plant-header-right">
              ${!primaryImg ? `<span class="price-badge">${ui.formatCurrency(plant.price)}</span>` : ''}
              <button class="btn ${fav ? 'btn-danger' : 'btn-secondary'} btn-sm js-fav"
                      data-id="${T(plant._id)}"
                      data-name="${T(plant.name)}"
                      data-desc="${T(plant.description || '')}"
                      aria-label="${fav ? 'Remove from' : 'Add to'} favorites">
                <i class="fas fa-heart" aria-hidden="true"></i>
              </button>
            </div>
          </header>

          <div class="plant-details">
            <div class="plant-detail"><strong>📂 Category:</strong> ${T(plant.category || 'General')}</div>
            <div class="plant-detail"><strong>📦 Available:</strong>
              <span style="color:${isOutOfStock ? '#ef4444' : '#16a34a'};font-weight:600;">${isOutOfStock ? 'Out of Stock' : qty + ' in stock'}</span>
            </div>
            ${nurseryName ? `<div class="plant-detail"><strong>🏪 Nursery:</strong> ${T(nurseryName)}</div>` : ''}
          </div>

          <div class="plant-actions">
            <button class="btn btn-primary js-plant-details"
                    data-id="${T(plant._id)}"
                    aria-label="View details for ${T(plant.name)}">
              <i class="fas fa-eye" aria-hidden="true"></i> View Details
            </button>
            <button class="btn btn-success js-order"
                    data-id="${T(plant._id)}"
                    data-nursery="${T(plant.nursery_id)}"
                    ${isOutOfStock ? 'disabled' : ''}
                    aria-label="Order ${T(plant.name)}">
              ${isOutOfStock ? 'Out of Stock' : '<i class="fas fa-shopping-cart" aria-hidden="true"></i> Order Now'}
            </button>
          </div>
        `;

        card.querySelector('.js-fav').addEventListener('click', e => {
          const { id, name, desc } = e.currentTarget.dataset;
          toggleFavorite(id, 'plant', name, desc);
          const isFav = state.isFavorite(id);
          e.currentTarget.className = `btn ${isFav ? 'btn-danger' : 'btn-secondary'} btn-sm js-fav`;
          e.currentTarget.setAttribute('aria-label', `${isFav ? 'Remove from' : 'Add to'} favorites`);
        });
        card.querySelector('.js-plant-details')?.addEventListener('click', e => {
          viewPlantDetails(e.currentTarget.dataset.id);
        });
        card.querySelector('.js-order')?.addEventListener('click', e => {
          requestPlant(e.currentTarget.dataset.id, e.currentTarget.dataset.nursery);
        });

        container.appendChild(card);
      });
    }

    function renderFavorites() {
      if (!state.favorites.length) {
        ui.showEmpty('favoritesList', 'No Favorites Yet',
          'Add plants and nurseries to your favorites!',
          '<button class="btn btn-primary" data-action="nav-tab" data-section="plants">Browse Plants</button>');
        return;
      }
      const container = document.getElementById('favoritesList');
      if (!container) return;
      container.innerHTML = '';

      const grid = document.createElement('div');
      grid.className = 'grid';

      state.favorites.forEach(item => {
        const card = document.createElement('article');
        card.className = 'favorite-card';
        card.innerHTML = `
          <div class="favorite-header">
            <div>
              <h3>${T(item.name)}</h3>
              <p>${item.type === 'plant' ? '🌱 Plant' : '🏪 Nursery'}</p>
            </div>
            <button class="btn btn-danger btn-sm js-remove-fav"
                    data-id="${T(item.id)}"
                    aria-label="Remove ${T(item.name)} from favorites">
              <i class="fas fa-heart-broken" aria-hidden="true"></i>
            </button>
          </div>
          <p class="favorite-desc">${T(item.description || 'No description available')}</p>
          <div class="favorite-actions">
            <button class="btn btn-primary js-fav-details"
                    data-id="${T(item.id)}"
                    data-type="${T(item.type)}">
              <i class="fas fa-eye" aria-hidden="true"></i> View Details
            </button>
            ${item.type === 'plant' ? `
              <button class="btn btn-success js-fav-order"
                      data-id="${T(item.id)}">
                <i class="fas fa-shopping-cart" aria-hidden="true"></i> Order Now
              </button>` : ''}
          </div>
        `;

        card.querySelector('.js-remove-fav').addEventListener('click', e => {
          state.removeFavorite(e.currentTarget.dataset.id);
          renderFavorites();
        });
        card.querySelector('.js-fav-details')?.addEventListener('click', e => {
          viewFavoriteDetails(e.currentTarget.dataset.id, e.currentTarget.dataset.type);
        });
        card.querySelector('.js-fav-order')?.addEventListener('click', e => {
          requestPlant(e.currentTarget.dataset.id);
        });

        grid.appendChild(card);
      });
      container.appendChild(grid);
    }

    function toggleFavorite(id, type, name, description) {
      state.isFavorite(id)
        ? state.removeFavorite(id)
        : state.addFavorite({ id, type, name, description });
    }

    async function viewNurseryDetails(nurseryId) {
      try {
        const res = await httpClient.get(`/api/nurseries/${nurseryId}`);
        if (!res.success) throw new Error(res.error || 'Failed to load nursery');
        const n = res.data;

        modal.openDynamic(`
          <button class="close-btn" data-modal-close aria-label="Close">&times;</button>
          <h2>🏪 ${T(n.name)}</h2>
          <div class="modal-two-col">
            <div>
              <h3>📞 Contact</h3>
              <p><strong>Address:</strong> ${T(n.address || n.location)}</p>
              <p><strong>Phone:</strong> ${T(n.phone)}</p>
              ${n.email ? `<p><strong>Email:</strong> ${T(n.email)}</p>` : ''}
            </div>
            <div>
              <h3>🏪 Info</h3>
              <p><strong>Specialties:</strong> ${T(n.specialties || 'General Plants')}</p>
              <p><strong>Plants:</strong> ${T(n.plant_count || 0)}</p>
            </div>
          </div>
          <div class="modal-section modal-section--green">
            <h3>📝 About</h3>
            <p>${T(n.description)}</p>
          </div>
          <div class="modal-actions">
            <button class="btn btn-primary js-modal-plants"
                    data-nursery-id="${T(n._id)}"
                    data-nursery-name="${T(n.name)}">
              🌱 View Plants (${T(n.plant_count || 0)})
            </button>
          </div>
        `, { label: `Nursery: ${n.name}` });

        document.querySelector('.js-modal-plants')?.addEventListener('click', e => {
          modal.close();
          viewPlants(e.currentTarget.dataset.nurseryId, e.currentTarget.dataset.nurseryName);
        });
      } catch (err) {
        ui.showNotification(err.message, 'error');
      }
    }

    async function viewPlants(nurseryId, nurseryName) {
      state.currentNurseryId = nurseryId;
      const title = document.getElementById('nurseryTitle');
      if (title) title.textContent = `🌱 Plants at ${nurseryName}`;
      showMainSection('plants');
      await loadAllPlants(nurseryId);
    }

    async function viewPlantDetails(plantId) {
      try {
        const plant = state.allPlants.find(p => p._id === plantId);
        if (!plant) {
          ui.showNotification('Plant details not found', 'error');
          return;
        }

        const images   = (plant.images && plant.images.length) ? plant.images : [];
        const qty      = plant.quantity ?? plant.stock ?? 0;
        const isOOS    = qty <= 0;
        const nursName = plant.nursery_name || '';

        // Build image carousel HTML
        const carouselHtml = images.length > 0 ? `
          <div id="plant-carousel" style="position:relative;width:100%;height:240px;overflow:hidden;border-radius:10px;margin-bottom:16px;background:#f3f4f6;">
            ${images.map((url, idx) => `
              <div class="carousel-slide" data-slide="${idx}" style="position:absolute;inset:0;opacity:${idx === 0 ? 1 : 0};transition:opacity .35s ease;">
                <img src="${T(url)}" alt="${T(plant.name)} photo ${idx + 1}" style="width:100%;height:100%;object-fit:cover;" loading="lazy" onerror="this.onerror=null; this.src='https://via.placeholder.com/600x400?text=Image+Not+Available';">
              </div>`).join('')}
            ${images.length > 1 ? `
            <button id="carousel-prev" style="position:absolute;left:8px;top:50%;transform:translateY(-50%);background:rgba(0,0,0,.5);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:1rem;cursor:pointer;display:flex;align-items:center;justify-content:center;" aria-label="Previous image">&#8249;</button>
            <button id="carousel-next" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:rgba(0,0,0,.5);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:1rem;cursor:pointer;display:flex;align-items:center;justify-content:center;" aria-label="Next image">&#8250;</button>
            <div style="position:absolute;bottom:8px;left:50%;transform:translateX(-50%);display:flex;gap:5px;">
              ${images.map((_, idx) => `<span class="carousel-dot" data-dot="${idx}" style="width:8px;height:8px;border-radius:50%;background:${idx === 0 ? '#fff' : 'rgba(255,255,255,.45)'};cursor:pointer;transition:background .2s;"></span>`).join('')}
            </div>` : ''}
          </div>` : '';

        modal.openDynamic(`
          <button class="close-btn" data-modal-close aria-label="Close">&times;</button>
          <h2 style="margin-bottom:2px;font-size:1.3rem;">🌱 ${T(plant.name)}</h2>
          <p style="font-size:0.85rem;color:var(--gray-500);margin:0 0 14px;font-style:italic">${T(plant.scientific_name || '')}</p>

          ${carouselHtml}

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px;">
            <div>
              <p style="margin:0 0 5px"><strong>💰 Price:</strong> ${ui.formatCurrency(plant.price)}</p>
              <p style="margin:0 0 5px"><strong>📂 Category:</strong> ${T(plant.category || 'General')}</p>
              <p style="margin:0 0 5px"><strong>📦 Available:</strong>
                <span style="color:${isOOS ? '#ef4444' : '#16a34a'};font-weight:600;">${isOOS ? 'Out of Stock' : qty + ' in stock'}</span>
              </p>
              ${nursName ? `<p style="margin:0 0 5px"><strong>🏪 Nursery:</strong> ${T(nursName)}</p>` : ''}
            </div>
            <div>
              <p style="margin:0 0 5px"><strong>🌞 Sunlight:</strong> ${T(plant.sunlight_requirement || plant.light_requirements || 'Standard')}</p>
              <p style="margin:0 0 5px"><strong>💧 Watering:</strong> ${T(plant.water_requirement || plant.water_frequency || 'Regular')}</p>
              <p style="margin:0 0 5px"><strong>🌱 Soil:</strong> ${T(plant.soil_type || 'Well-draining')}</p>
              ${plant.mature_size ? `<p style="margin:0 0 5px"><strong>📏 Mature Size:</strong> ${T(plant.mature_size)}</p>` : ''}
            </div>
          </div>

          ${plant.description ? `
          <div style="background:#f4fbf7;padding:12px;border-radius:8px;margin-bottom:12px;border-left:4px solid #10b981;">
            <h3 style="margin:0 0 5px;font-size:0.88rem;color:#065f46;">📝 Description</h3>
            <p style="margin:0;font-size:0.83rem;color:#047857;">${T(plant.description)}</p>
          </div>` : ''}

          ${plant.care_instructions ? `
          <div style="background:#f0f7ff;padding:12px;border-radius:8px;margin-bottom:12px;border-left:4px solid #3b82f6;">
            <h3 style="margin:0 0 5px;font-size:0.88rem;color:#1e3a8a;">🩺 Care Instructions</h3>
            <p style="margin:0;font-size:0.83rem;color:#1d4ed8;">${T(plant.care_instructions)}</p>
          </div>` : ''}

          <div style="margin-top:16px;display:flex;justify-content:flex-end;gap:8px;">
            <button class="btn btn-secondary" data-modal-close>Close</button>
            <button class="btn btn-success js-modal-order" data-id="${T(plant._id)}" data-nursery="${T(plant.nursery_id)}" ${isOOS ? 'disabled' : ''}>
              ${isOOS ? 'Out of Stock' : '<i class="fas fa-shopping-cart"></i> Order Now'}
            </button>
          </div>
        `, { label: `Plant Details: ${plant.name}` });

        // Wire up carousel
        if (images.length > 1) {
          let current = 0;
          const slides = document.querySelectorAll('#plant-carousel .carousel-slide');
          const dots   = document.querySelectorAll('#plant-carousel .carousel-dot');
          function goTo(idx) {
            slides[current].style.opacity = '0';
            dots[current].style.background = 'rgba(255,255,255,.45)';
            current = (idx + images.length) % images.length;
            slides[current].style.opacity = '1';
            dots[current].style.background = '#fff';
          }
          document.getElementById('carousel-prev')?.addEventListener('click', () => goTo(current - 1));
          document.getElementById('carousel-next')?.addEventListener('click', () => goTo(current + 1));
          dots.forEach((dot, idx) => dot.addEventListener('click', () => goTo(idx)));
        }

        document.querySelector('.js-modal-order')?.addEventListener('click', e => {
          modal.close();
          requestPlant(e.currentTarget.dataset.id, e.currentTarget.dataset.nursery);
        });
      } catch (err) {
        ui.showNotification(err.message, 'error');
      }
    }

    function viewFavoriteDetails(id, type) {
      if (type === 'plant') viewPlantDetails(id);
      else viewNurseryDetails(id);
    }

    function clearAllFavorites() {
      if (!confirm('Clear all favorites?')) return;
      state.favorites = [];
      state.favorites = [];
      localStorage.setItem('plantFavorites', '[]');
      renderFavorites();
      ui.showNotification('Favorites cleared', 'info');
    }


  // Expose to window
  Object.assign(window, window.CustomerApp, {
    loadNurseries,
    loadAllPlants,
    toggleFavorite,
    clearAllFavorites,
    viewNurseryDetails,
    viewPlants,
    viewPlantDetails,
    renderFavorites,
    renderNurseries,
    renderPlants,
  });

})();
