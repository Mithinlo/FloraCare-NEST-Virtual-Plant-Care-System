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

  // ── Image Uploader Helpers ──────────────────────────────────────────
  
  async function uploadFile(file, folder = 'images') {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);
    
    const headers = {};
    const csrfToken = window.AppCore.appState.getCsrfToken();
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }
    
    // Try the sub-folder aware endpoint first; fall back to legacy endpoint
    const res = await fetch('/api/upload/image', {
      method: 'POST',
      body: formData,
      headers: headers,
      credentials: 'include'
    });
    
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to upload image');
    }
    return data.data; // contains { url }
  }

  function setupImageUploader(zoneId, inputId, previewId, hiddenInputId, removeBtnId) {
    const zone = document.getElementById(zoneId);
    const input = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    const hiddenInput = document.getElementById(hiddenInputId);
    const removeBtn = document.getElementById(removeBtnId);
    
    if (!zone || !input) return;
    
    zone.addEventListener('click', (e) => {
      if (e.target !== removeBtn && !removeBtn?.contains(e.target)) {
        input.click();
      }
    });
    
    // Drag & Drop
    ['dragenter', 'dragover'].forEach(eventName => {
      zone.addEventListener(eventName, (e) => {
        e.preventDefault();
        zone.style.borderColor = 'var(--green-500)';
        zone.style.background = 'rgba(74, 222, 128, 0.05)';
      }, false);
    });
    
    ['dragleave', 'drop'].forEach(eventName => {
      zone.addEventListener(eventName, (e) => {
        e.preventDefault();
        zone.style.borderColor = 'var(--gray-300)';
        zone.style.background = '#fff';
      }, false);
    });
    
    zone.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      const files = dt.files;
      if (files.length) {
        handleFile(files[0]);
      }
    });
    
    input.addEventListener('change', () => {
      if (input.files.length) {
        handleFile(input.files[0]);
      }
    });
    
    async function handleFile(file) {
      const originalText = zone.querySelector('p').textContent;
      zone.querySelector('p').textContent = 'Uploading...';
      try {
        const result = await uploadFile(file);
        if (result && result.url) {
          if (hiddenInput) hiddenInput.value = result.url;
          if (preview) {
            preview.style.display = 'block';
            preview.querySelector('img').src = result.url;
          }
          zone.querySelector('p').textContent = 'Upload complete!';
          ui.showNotification('Image uploaded successfully!', 'success');
        }
      } catch (err) {
        ui.showNotification(err.message, 'error');
        zone.querySelector('p').textContent = originalText;
      }
    }
    
    if (removeBtn) {
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (hiddenInput) hiddenInput.value = '';
        if (preview) {
          preview.style.display = 'none';
          preview.querySelector('img').src = '';
        }
        input.value = '';
        zone.querySelector('p').textContent = 'Drag & drop or click to upload cover image';
      });
    }
  }

  function setupMultiImageUploader(zoneId, inputId, previewContainerId, hiddenInputId, maxImages = 10) {
    const zone = document.getElementById(zoneId);
    const input = document.getElementById(inputId);
    const container = document.getElementById(previewContainerId);
    const hiddenInput = document.getElementById(hiddenInputId);
    
    if (!zone || !input || !container || !hiddenInput) return;
    
    let uploadedUrls = [];
    try {
      uploadedUrls = JSON.parse(hiddenInput.value || '[]');
    } catch (_) {
      uploadedUrls = [];
    }
    
    // Render initial thumbnails
    renderThumbnails();
    
    zone.addEventListener('click', (e) => {
      // Prevent opening input when clicking on thumbnail delete buttons
      if (!e.target.closest('.thumbnail-delete-btn')) {
        input.click();
      }
    });
    
    ['dragenter', 'dragover'].forEach(eventName => {
      zone.addEventListener(eventName, (e) => {
        e.preventDefault();
        zone.style.borderColor = 'var(--green-500)';
        zone.style.background = 'rgba(74, 222, 128, 0.05)';
      }, false);
    });
    
    ['dragleave', 'drop'].forEach(eventName => {
      zone.addEventListener(eventName, (e) => {
        e.preventDefault();
        zone.style.borderColor = 'var(--gray-300)';
        zone.style.background = '#fff';
      }, false);
    });
    
    zone.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      const files = dt.files;
      if (files.length) {
        handleFiles(files);
      }
    });
    
    input.addEventListener('change', () => {
      if (input.files.length) {
        handleFiles(input.files);
      }
    });
    
    async function handleFiles(files) {
      if (uploadedUrls.length >= maxImages) {
        ui.showNotification(`Maximum limit of ${maxImages} images reached.`, 'warning');
        return;
      }
      
      const originalText = zone.querySelector('p').textContent;
      zone.querySelector('p').textContent = 'Uploading...';
      
      try {
        const maxRemaining = maxImages - uploadedUrls.length;
        const toUpload = Array.from(files).slice(0, maxRemaining);
        
        for (const file of toUpload) {
          const result = await uploadFile(file);
          if (result && result.url) {
            uploadedUrls.push(result.url);
          }
        }
        
        hiddenInput.value = JSON.stringify(uploadedUrls);
        renderThumbnails();
        zone.querySelector('p').textContent = `Uploaded ${uploadedUrls.length} image(s)`;
        ui.showNotification('Images uploaded successfully!', 'success');
      } catch (err) {
        ui.showNotification(err.message, 'error');
        zone.querySelector('p').textContent = originalText;
      }
    }
    
    function renderThumbnails() {
      container.innerHTML = '';
      if (!uploadedUrls.length) {
        container.style.display = 'none';
        return;
      }
      
      container.style.display = 'grid';
      uploadedUrls.forEach((url, index) => {
        const thumb = document.createElement('div');
        thumb.style.cssText = 'position: relative; width: 80px; height: 80px; border-radius: 6px; overflow: hidden; border: 1px solid #e5e7eb; background: #f9fafb;';
        thumb.innerHTML = `
          <img src="${url}" style="width: 100%; height: 100%; object-fit: cover;">
          <button type="button" class="thumbnail-delete-btn" data-index="${index}" style="position: absolute; top: 4px; right: 4px; background: rgba(239, 68, 68, 0.9); color: white; border: none; border-radius: 50%; width: 18px; height: 18px; display: flex; justify-content: center; align-items: center; cursor: pointer; font-size: 10px; font-weight: bold; line-height: 1;">&times;</button>
        `;
        
        thumb.querySelector('.thumbnail-delete-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          e.preventDefault();
          const idx = parseInt(e.currentTarget.getAttribute('data-index'));
          uploadedUrls.splice(idx, 1);
          hiddenInput.value = JSON.stringify(uploadedUrls);
          renderThumbnails();
          zone.querySelector('p').textContent = uploadedUrls.length ? `Uploaded ${uploadedUrls.length} image(s)` : 'Drag & drop or click to upload images';
        });
        
        container.appendChild(thumb);
      });
    }
  }


  // Expose to OwnerApp
  Object.assign(window, window.OwnerApp, {
    setupImageUploader,
    setupMultiImageUploader,
  });

})();
