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

  window.showSection = function (section) {
    // Toggles sidebar active items
    document.querySelectorAll('.sidebar-item').forEach(t => t.classList.remove('active'));
    document.querySelector(`[data-section="${section}"]`)?.classList.add('active');

    // Toggles actual sections
    document.querySelectorAll('[id$="-section"]').forEach(el => {
      el.classList.add('hidden');
      el.classList.remove('active');
    });
    const target = document.getElementById(section + '-section');
    if (target) {
      target.classList.remove('hidden');
      target.classList.add('active');
      target.classList.add('is-visible');
    }

    switch (section) {
      case 'overview':   loadOverview();                           break;
      case 'nurseries':  loadNurseries();                          break;
      case 'plants':     loadNurserySelectors(); loadPlants();     break;
      case 'requests':   loadRequests();                           break;
      case 'caretakers': loadCaretakers();                         break;
      case 'updates':    loadUpdates();                            break;
      case 'wallet':     loadWallet();                             break;
      case 'customers':  loadCustomers();                          break;
      case 'settings':   loadSettings();                           break;
    }
  };

  // ── UPI Wallet System active — legacy Stripe checks removed ──────────

  // ── New Redesign Methods ───────────────────────────────────────────

  async function loadSidebarUser() {
    try {
      const res = await httpClient.get('/api/user/profile', false);
      if (res.success && res.data) {
        const user = res.data;
        const nameSpan = document.getElementById('userNameSpan');
        const emailSpan = document.getElementById('userEmailSpan');
        const avatarLetter = document.getElementById('avatarLetter');
        if (nameSpan) nameSpan.textContent = user.name || 'Nursery Owner';
        if (emailSpan) emailSpan.textContent = user.email || 'owner@nursery.com';
        if (avatarLetter && user.name) avatarLetter.textContent = user.name.charAt(0).toUpperCase();
      }
    } catch (err) {
      console.error('loadSidebarUser failed:', err);
    }
  }

  async function loadSettings() {
    try {
      const res = await httpClient.get('/api/user/profile', false);
      if (res.success && res.data) {
        const user = res.data;
        const nameInput = document.getElementById('settingsName');
        const emailInput = document.getElementById('settingsEmail');
        const phoneInput = document.getElementById('settingsPhone');
        const upiInput = document.getElementById('settingsUPI');
        const phonepeInput = document.getElementById('settingsPhonePe');
        const gpayInput = document.getElementById('settingsGPay');
        const paytmInput = document.getElementById('settingsPaytm');
        const qrUrlInput = document.getElementById('settingsQRUrl');
        const qrPreview = document.getElementById('settingsQRPreview');
        
        if (nameInput) nameInput.value = user.name || '';
        if (emailInput) emailInput.value = user.email || '';
        if (phoneInput) phoneInput.value = user.phone || '';
        if (upiInput) upiInput.value = user.upi_id || '';
        if (phonepeInput) phonepeInput.value = user.phonepe_num || '';
        if (gpayInput) gpayInput.value = user.gpay_num || '';
        if (paytmInput) paytmInput.value = user.paytm_num || '';
        if (qrUrlInput) qrUrlInput.value = user.qr_code_url || '';
        
        if (qrPreview) {
          if (user.qr_code_url) {
            qrPreview.style.display = 'block';
            qrPreview.querySelector('img').src = user.qr_code_url;
          } else {
            qrPreview.style.display = 'none';
            qrPreview.querySelector('img').src = '';
          }
        }
        
        // Also update sidebar
        const nameSpan = document.getElementById('userNameSpan');
        const emailSpan = document.getElementById('userEmailSpan');
        const avatarLetter = document.getElementById('avatarLetter');
        if (nameSpan) nameSpan.textContent = user.name || 'Nursery Owner';
        if (emailSpan) emailSpan.textContent = user.email || 'owner@nursery.com';
        if (avatarLetter && user.name) avatarLetter.textContent = user.name.charAt(0).toUpperCase();
      }
    } catch (err) {
      ui.showNotification('Failed to load settings', 'error');
    }
  }

  // ── Non-Inline Event Listeners (CSP Compliant) ────────────────────
  
  // Bind sidebar section clicks
  document.querySelectorAll('.sidebar-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const section = btn.getAttribute('data-section');
      if (section) showSection(section);
    });
  });

  // Bind view all orders button in Overview
  document.querySelectorAll('.js-view-all-orders').forEach(b => {
    b.addEventListener('click', () => showSection('requests'));
  });

  // Bind Nursery toggle form buttons
  document.querySelectorAll('.js-toggle-nursery-form').forEach(b => {
    b.addEventListener('click', () => window.toggleNurseryForm?.());
  });

  // Bind Save Nursery button click
  document.getElementById('saveNurseryBtn')?.addEventListener('click', (e) => window.saveNurseryDetails?.(e));

  // Bind Plant toggle form buttons
  document.querySelectorAll('.js-toggle-plant-form').forEach(b => {
    b.addEventListener('click', () => window.togglePlantForm?.());
  });

  // Bind Nursery selector change on Plants tab
  document.getElementById('selectedNursery')?.addEventListener('change', (e) => window.loadPlantsForNursery?.(e));

  // Bind Add Plant button click
  document.getElementById('addPlantBtn')?.addEventListener('click', (e) => window.addDetailedPlant?.(e));

  // Bind Withdraw Funds button click
  document.querySelectorAll('.js-withdraw-funds').forEach(b => {
    b.addEventListener('click', (e) => window.openWithdrawalModal?.(e));
  });

  // Bind Profile Settings and Password change submit listeners
  document.getElementById('profileSettingsForm')?.addEventListener('submit', (e) => window.updateProfileSettings?.(e));
  document.getElementById('passwordSettingsForm')?.addEventListener('submit', (e) => window.changePasswordSettings?.(e));

  // Scroll animations IntersectionObserver
  const scrollObserver = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('is-visible'); });
  }, { threshold: 0.08 });
  document.querySelectorAll('.animate-on-scroll').forEach(el => scrollObserver.observe(el));

  // Initialize Drag & Drop Image Uploaders for forms
  window.setupImageUploader('nurseryImageZone', 'nurseryImageInput', 'nurseryImagePreview', 'nurseryImageUrl', 'removeNurseryImageBtn');
  window.setupImageUploader('nurseryLogoZone', 'nurseryLogoInput', 'nurseryLogoPreview', 'nurseryLogoUrl', 'removeNurseryLogoBtn');
  window.setupImageUploader('settingsQRZone', 'settingsQRInput', 'settingsQRPreview', 'settingsQRUrl', 'removeSettingsQRBtn');
  // Multi-image uploaders
  window.setupMultiImageUploader('nurseryGalleryZone', 'nurseryGalleryInput', 'nurseryGalleryPreviewContainer', 'nurseryGalleryUrls', 10);
  window.setupMultiImageUploader('plantMultiImageZone', 'plantMultiImageInput', 'plantMultiImagePreviewContainer', 'plantMultiImageUrls', 10);

  // ── Init & Programmatic Navigation (CSP Compliant) ───────────────────────────────────
  const detailContainer = document.getElementById('detailCardContainer');
  const closeBtn = document.getElementById('closeDetailCardBtn');

  document.addEventListener('click', function(e) {
      const tabBtn = e.target.closest('[data-action="sidebar-item"]');
      if (tabBtn) {
          const sectionName = tabBtn.getAttribute('data-section');
          if (window.showSection) {
              window.showSection(sectionName);
              if (detailContainer) {
                  detailContainer.style.display = 'block';
                  detailContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }
          }
      }
      
      const actionBtn = e.target.closest('[data-action="js-toggle-nursery-form"]');
      if (actionBtn) {
          if (window.showSection) {
              window.showSection('nurseries');
              if (detailContainer) detailContainer.style.display = 'block';
              window.toggleNurseryForm?.();
              document.getElementById('nurseryForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
      }
      
      const actionPlantBtn = e.target.closest('[data-action="js-toggle-plant-form"]');
      if (actionPlantBtn) {
          if (window.showSection) {
              window.showSection('plants');
              if (detailContainer) detailContainer.style.display = 'block';
              window.togglePlantForm?.();
              document.getElementById('plantForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
      }
  });

  closeBtn?.addEventListener('click', function() {
      if (detailContainer) detailContainer.style.display = 'none';
      document.querySelectorAll('[id$="-section"]').forEach(el => el.classList.add('hidden'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  showSection('overview');
  loadSidebarUser();


  // Expose to OwnerApp
  Object.assign(window, window.OwnerApp, {
    showSection,
    loadSettings,
    loadSidebarUser,
  });

})();
