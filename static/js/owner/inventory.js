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

  // ── Plants ─────────────────────────────────────────────────────────
  async function loadNurserySelectors() {
    try {
      const res = await httpClient.get('/api/nurseries/mine', false);
      const nurseries = res.data || [];
      ['selectedNursery', 'plantNursery'].forEach(id => {
        const sel = document.getElementById(id);
        if (!sel) return;
        sel.innerHTML = '<option value="">Select Nursery</option>';
        nurseries.forEach(n => {
          const opt = document.createElement('option');
          opt.value = n._id;
          opt.textContent = n.name;
          sel.appendChild(opt);
        });
      });
      return nurseries;
    } catch (err) {
      console.error('loadNurserySelectors:', err);
      return [];
    }
  }

  window.loadPlantsForNursery = async function () {
    const nurseryId = document.getElementById('selectedNursery')?.value;
    if (!nurseryId) { loadPlants(); return; }
    try {
      ui.showLoading('plantsList', 'Loading plants…');
      const res = await httpClient.get(`/api/plants?nursery_id=${nurseryId}`, false);
      renderPlants(res.data || []);
    } catch (err) {
      ui.showError('plantsList', err.message);
    }
  };

  async function loadPlants() {
    try {
      ui.showLoading('plantsList', 'Loading plants…');
      const res = await httpClient.get('/api/plants', false);
      state.plants = res.data || [];
      renderPlants(state.plants);
    } catch (err) {
      ui.showError('plantsList', err.message);
    }
  }

  function renderPlants(list) {
    if (!list.length) {
      ui.showEmpty('plantsList', 'No Plants Yet',
        'Add plants to your nursery to start selling.',
        '+ Add Plant',
        () => togglePlantForm());
      return;
    }

    const container = document.getElementById('plantsList');
    if (!container) return;
    container.innerHTML = '';

    list.forEach((plant, i) => {
      const card = document.createElement('article');
      card.className = 'plant-card';
      card.style.animationDelay = `${i * 0.05}s`;

      const stockClass = plant.stock > 10 ? 'status-accepted' :
                         plant.stock > 0  ? 'status-pending'  : 'status-rejected';
      const imageUrl = (plant.images && plant.images.length > 0) ? plant.images[0] : 'https://images.unsplash.com/photo-1545239705-1564e58b9e4a?w=600';

      card.innerHTML = `
        ${imageUrl ? `
        <div style="height: 140px; overflow: hidden; position: relative; border-top-left-radius: 8px; border-top-right-radius: 8px;">
          <img src="${imageUrl}" alt="${plant.name}" style="width: 100%; height: 100%; object-fit: cover;">
        </div>` : ''}
        <div style="padding:14px 16px 8px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px">
            <h3 style="font-size:.95rem;font-weight:600;color:var(--gray-900);margin:0">${plant.name}</h3>
            <span class="price-badge">₹${plant.price}</span>
          </div>
          <div style="font-size:.8rem;color:var(--gray-600);display:flex;flex-direction:column;gap:3px">
            ${plant.scientific_name ? `<span><i class="fas fa-flask" style="width:14px;color:var(--green-500)"></i> ${plant.scientific_name}</span>` : ''}
            <span><i class="fas fa-tag" style="width:14px;color:var(--green-500)"></i> ${plant.category || 'General'}</span>
            <span><i class="fas fa-boxes" style="width:14px;color:var(--green-500)"></i> Stock: 
              <span class="status-badge ${stockClass}" style="font-size:.68rem;padding:1px 6px">${plant.stock}</span>
            </span>
          </div>
        </div>
        <div style="padding:10px 16px;border-top:1px solid var(--gray-100);display:flex;gap:8px">
          <button class="btn btn-secondary btn-sm js-edit-plant" data-id="${plant._id}" style="flex:1">
            <i class="fas fa-edit"></i> Edit
          </button>
          <button class="btn btn-danger btn-sm js-delete-plant" data-id="${plant._id}" data-name="${plant.name}">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      `;

      card.querySelector('.js-edit-plant')?.addEventListener('click', e => {
        editPlant(e.currentTarget.dataset.id);
      });
      card.querySelector('.js-delete-plant')?.addEventListener('click', e => {
        deletePlant(e.currentTarget.dataset.id, e.currentTarget.dataset.name);
      });

      container.appendChild(card);
    });
  }

  // ── Plant form ─────────────────────────────────────────────────────
  window.togglePlantForm = function () {
    const form = document.getElementById('plantForm');
    if (!form) return;
    if (form.classList.contains('hidden')) {
      loadNurserySelectors();
      form.classList.remove('hidden');
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      form.classList.add('hidden');
    }
  };



  window.addDetailedPlant = async function (event) {
    event.preventDefault();
    const form = document.getElementById('plantForm');
    if (form && typeof form.reportValidity === 'function' && !form.reportValidity()) return;

    const btn = event.target;
    const orig = btn.textContent;
    btn.textContent = 'Adding…';
    btn.disabled = true;

    try {
      const nurseryId = document.getElementById('plantNursery')?.value;
      if (!nurseryId) throw new Error('Please select a nursery first');
      let plantImages = [];
      try {
        plantImages = JSON.parse(document.getElementById('plantMultiImageUrls')?.value || '[]');
      } catch (_) {}
      
      const priceVal = parseFloat(document.getElementById('plantPrice')?.value) || 0;
      const stockVal = parseInt(document.getElementById('plantStock')?.value) || 0;

      const data = {
        nursery_id:          nurseryId,
        name:                document.getElementById('plantName')?.value?.trim(),
        scientific_name:     document.getElementById('scientificName')?.value?.trim(),
        category:            document.getElementById('category')?.value,
        price:               priceVal,
        stock:               stockVal,
        quantity:            stockVal,
        description:         document.getElementById('plantDescription')?.value?.trim(),
        care_instructions:   document.getElementById('careInstructions')?.value?.trim(),
        sunlight_requirement:document.getElementById('sunlightReq')?.value,
        water_requirement:   document.getElementById('waterReq')?.value,
        soil_type:           document.getElementById('soilType')?.value?.trim(),
        mature_size:         document.getElementById('matureSize')?.value?.trim(),
        location_in_nursery: document.getElementById('locationInNursery')?.value?.trim(),
        images:              plantImages,
      };

      if (!data.name) throw new Error('Plant name is required');
      if (!data.category) throw new Error('Category is required');
      if (data.price <= 0) throw new Error('Price must be greater than 0');
      if (data.images.length === 0) throw new Error('At least one plant image is required');

      const res = await httpClient.post('/api/plants', data);
      if (res.success) {
        ui.showNotification('Plant added successfully!', 'success');
        
        // Reset multi image uploader
        const multiZone = document.getElementById('plantMultiImageZone');
        if (multiZone) {
          multiZone.querySelector('p').textContent = 'Click or drag to upload plant images';
        }
        const multiUrls = document.getElementById('plantMultiImageUrls');
        if (multiUrls) multiUrls.value = '';
        const multiPreview = document.getElementById('plantMultiImagePreviewContainer');
        if (multiPreview) {
          multiPreview.innerHTML = '';
          multiPreview.style.display = 'none';
        }

        togglePlantForm();
        loadPlantsForNursery();
      } else {
        throw new Error(res.error || 'Failed to add plant');
      }
    } catch (err) {
      ui.showNotification(err.message, 'error');
    } finally {
      btn.textContent = orig;
      btn.disabled = false;
    }
  };

  async function editPlant(plantId) {
    const plant = state.plants.find(p => p._id === plantId);
    if (!plant) return;
    
    const initialImagesJson = JSON.stringify(plant.images || []);
    
    modal.openDynamic(`
      <button class="close-btn" data-modal-close>&times;</button>
      <h2 style="margin-bottom:20px; font-family:'Poppins', sans-serif;">✏️ Edit Plant Specifications</h2>
      <div style="display:flex; flex-direction:column; gap:14px; max-height:70vh; overflow-y:auto; padding-right:8px;">
        
        <div class="form-row" style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <div class="form-group" style="margin:0">
            <label class="form-label">Plant Name *</label>
            <input type="text" id="edit-plant-name" value="${plant.name || ''}" placeholder="Money Plant">
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">Scientific Name</label>
            <input type="text" id="edit-plant-sci" value="${plant.scientific_name || ''}" placeholder="Epipremnum aureum">
          </div>
        </div>
        
        <div class="form-row" style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:12px;">
          <div class="form-group" style="margin:0">
            <label class="form-label">Category *</label>
            <select id="edit-plant-cat">
              <option value="Indoor Plants" ${plant.category === 'Indoor Plants' ? 'selected' : ''}>Indoor Plants</option>
              <option value="Outdoor Plants" ${plant.category === 'Outdoor Plants' ? 'selected' : ''}>Outdoor Plants</option>
              <option value="Vegetables" ${plant.category === 'Vegetables' ? 'selected' : ''}>Vegetables</option>
              <option value="Herbs" ${plant.category === 'Herbs' ? 'selected' : ''}>Herbs</option>
              <option value="Flowers" ${plant.category === 'Flowers' ? 'selected' : ''}>Flowers</option>
              <option value="Trees" ${plant.category === 'Trees' ? 'selected' : ''}>Trees</option>
              <option value="Succulents" ${plant.category === 'Succulents' ? 'selected' : ''}>Succulents</option>
            </select>
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">Price (₹) *</label>
            <input type="number" id="edit-plant-price" value="${plant.price || 0}" step="0.01">
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">Stock Qty *</label>
            <input type="number" id="edit-plant-stock" value="${plant.stock || 0}">
          </div>
        </div>
        
        <div class="form-group" style="margin:0">
          <label class="form-label">Description</label>
          <textarea id="edit-plant-desc" rows="3" placeholder="Plant description...">${plant.description || ''}</textarea>
        </div>
        
        <div class="form-group" style="margin:0">
          <label class="form-label">Care Instructions</label>
          <textarea id="edit-plant-care" rows="3" placeholder="Care instructions...">${plant.care_instructions || ''}</textarea>
        </div>
        
        <div class="form-row" style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:12px;">
          <div class="form-group" style="margin:0">
            <label class="form-label">Sunlight</label>
            <select id="edit-plant-sun">
              <option value="Full Sun" ${plant.sunlight_requirement === 'Full Sun' ? 'selected' : ''}>Full Sun</option>
              <option value="Partial Sun" ${plant.sunlight_requirement === 'Partial Sun' ? 'selected' : ''}>Partial Sun</option>
              <option value="Bright Indirect" ${plant.sunlight_requirement === 'Bright Indirect' ? 'selected' : ''}>Bright Indirect</option>
              <option value="Low Light" ${plant.sunlight_requirement === 'Low Light' ? 'selected' : ''}>Low Light</option>
            </select>
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">Watering</label>
            <select id="edit-plant-water">
              <option value="Daily" ${plant.water_requirement === 'Daily' ? 'selected' : ''}>Daily</option>
              <option value="Every other day" ${plant.water_requirement === 'Every other day' ? 'selected' : ''}>Every other day</option>
              <option value="Weekly" ${plant.water_requirement === 'Weekly' ? 'selected' : ''}>Weekly</option>
              <option value="Bi-weekly" ${plant.water_requirement === 'Bi-weekly' ? 'selected' : ''}>Bi-weekly</option>
              <option value="Monthly" ${plant.water_requirement === 'Monthly' ? 'selected' : ''}>Monthly</option>
            </select>
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">Soil Type</label>
            <input type="text" id="edit-plant-soil" value="${plant.soil_type || ''}" placeholder="Potting mix">
          </div>
        </div>
        
        <div class="form-group" style="margin:0">
          <label class="form-label">Plant Images (1 to 10 images) *</label>
          <div class="image-upload-zone" id="editPlantMultiImageZone" style="border: 2px dashed var(--gray-300); padding: 16px; border-radius: 8px; text-align: center; cursor: pointer; background: #fff;">
            <i class="fas fa-images" style="font-size: 1.5rem; color: var(--gray-400); margin-bottom: 4px;"></i>
            <p style="margin: 0; font-size: 0.8rem; color: var(--gray-600);">Click or drag to add plant images</p>
            <input type="file" id="editPlantMultiImageInput" accept="image/*" multiple style="display: none;">
            <input type="hidden" id="editPlantMultiImageUrls" value='${initialImagesJson}'>
            <div id="editPlantMultiImagePreviewContainer" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(80px, 1fr)); gap: 10px; margin-top: 12px; display: none;"></div>
          </div>
        </div>
        
      </div>
      <div style="display:flex; gap:10px; margin-top:20px; justify-content:flex-end;">
        <button class="btn btn-secondary" data-modal-close>Cancel</button>
        <button class="btn btn-primary" id="save-plant-btn">
          <i class="fas fa-save"></i> Save Changes
        </button>
      </div>
    `, { label: `Edit ${plant.name}` });

    // Initialize the multi-image uploader for the edit modal
    setupMultiImageUploader('editPlantMultiImageZone', 'editPlantMultiImageInput', 'editPlantMultiImagePreviewContainer', 'editPlantMultiImageUrls', 10);

    document.getElementById('save-plant-btn')?.addEventListener('click', async () => {
      const saveBtn = document.getElementById('save-plant-btn');
      saveBtn.textContent = 'Saving…';
      saveBtn.disabled = true;
      try {
        let editPlantImages = [];
        try {
          editPlantImages = JSON.parse(document.getElementById('editPlantMultiImageUrls')?.value || '[]');
        } catch (_) {}

        const stockVal = parseInt(document.getElementById('edit-plant-stock')?.value) || 0;
        const updateData = {
          name: document.getElementById('edit-plant-name')?.value?.trim(),
          scientific_name: document.getElementById('edit-plant-sci')?.value?.trim(),
          category: document.getElementById('edit-plant-cat')?.value,
          price: parseFloat(document.getElementById('edit-plant-price')?.value) || 0,
          stock: stockVal,
          quantity: stockVal,
          description: document.getElementById('edit-plant-desc')?.value?.trim(),
          care_instructions: document.getElementById('edit-plant-care')?.value?.trim(),
          sunlight_requirement: document.getElementById('edit-plant-sun')?.value,
          water_requirement: document.getElementById('edit-plant-water')?.value,
          soil_type: document.getElementById('edit-plant-soil')?.value?.trim(),
          images: editPlantImages,
        };
        
        if (!updateData.name) throw new Error('Plant name is required');
        if (updateData.price <= 0) throw new Error('Price must be greater than 0');
        if (updateData.stock < 0) throw new Error('Stock cannot be negative');

        const r = await httpClient.put(`/api/plants/${plantId}`, updateData);
        if (r.success) {
          ui.showNotification('Plant updated successfully!', 'success');
          modal.close();
          loadPlantsForNursery();
        } else {
          throw new Error(r.error || 'Update failed');
        }
      } catch (err) {
        ui.showNotification(err.message, 'error');
        saveBtn.textContent = 'Save Changes';
        saveBtn.disabled = false;
      }
    });
  }

  async function deletePlant(plantId, plantName) {
    if (!confirm(`Are you sure you want to delete the plant "${plantName}"?`)) {
      return;
    }
    try {
      const res = await httpClient.delete(`/api/plants/${plantId}`);
      if (res.success) {
        ui.showNotification('Plant deleted!', 'success');
        loadPlantsForNursery();
      } else {
        throw new Error(res.error || 'Failed to delete plant');
      }
    } catch (err) {
      ui.showNotification(err.message, 'error');
    }
  }


  // Expose to OwnerApp
  Object.assign(window, window.OwnerApp, {
    loadPlants,
    loadNurserySelectors,
    togglePlantForm,
    addDetailedPlant,
    loadPlantsForNursery,
    // viewNurseryPlants is defined and exported by nurseries.js
    editPlant,
    deletePlant,
  });

})();
