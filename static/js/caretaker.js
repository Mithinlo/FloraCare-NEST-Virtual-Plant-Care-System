(function () {
    'use strict';

    /**
     * Caretaker Dashboard
     * Uses core.js utilities (window.AppCore) for HTTP, UI, and auth.
     */

    // Use global core instances from core.js
    const { httpClient, ui, auth, modal } = window.AppCore || {};
    const T = UIManager.text;

    let assignments = [];

// ─── Section Management ───────────────────────────────────────────────────────

function showSection(section) {
    document.querySelectorAll('[id$="-section"]').forEach(el => el.classList.add('hidden'));

    const target = document.getElementById(section + '-section');
    if (target) target.classList.remove('hidden');

    // Toggles sidebar/tab active items
    document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
    document.querySelector(`[data-section="${section}"]`)?.classList.add('active');

    switch (section) {
        case 'profile':      loadCaretakerProfile(); break;
        case 'jobs':         loadAvailableJobs(); break;
        case 'applications': loadApplications(); break;
        case 'assignments':  loadAssignments(); break;
        case 'tasks':        loadAssignedTasks(); break;
        case 'completed-tasks': loadAssignedTasks(); break;
        case 'plants':       loadAssignmentNurseries(); break;
        case 'updates':      loadAssignmentNurseries(); loadUpdates(); break;
    }
}

// ─── Profile Details ──────────────────────────────────────────────────────────

async function loadCaretakerProfile() {
    try {
        const response = await httpClient.get('/api/caretaker/profile', false);
        if (response.success && response.data) {
            const p = response.data;
            document.getElementById('profName').value = p.name || '';
            document.getElementById('profPhone').value = p.phone || '';
            document.getElementById('profAddress').value = p.address || '';
            document.getElementById('profExpYears').value = p.experience_years || 0;
            document.getElementById('profAvailability').value = p.availability || 'flexible';
            document.getElementById('profHourlyRate').value = p.hourly_rate || 0.0;
            document.getElementById('profSpecialization').value = p.specialization || '';
            document.getElementById('profCertifications').value = p.certifications || '';
            
            const bannerName = document.getElementById('welcomeCaretakerName');
            if (bannerName) bannerName.textContent = `🌿 Welcome, ${p.name}!`;
        }
    } catch (error) {
        console.error('Error loading caretaker profile:', error);
        ui.showNotification('Failed to load profile details', 'error');
    }
}

async function updateCaretakerProfile(event) {
    if (event) event.preventDefault();
    try {
        const payload = {
            name: document.getElementById('profName').value,
            phone: document.getElementById('profPhone').value,
            address: document.getElementById('profAddress').value,
            experience_years: parseInt(document.getElementById('profExpYears').value || 0),
            availability: document.getElementById('profAvailability').value,
            hourly_rate: parseFloat(document.getElementById('profHourlyRate').value || 0.0),
            specialization: document.getElementById('profSpecialization').value,
            certifications: document.getElementById('profCertifications').value
        };

        const response = await httpClient.put('/api/caretaker/profile', payload);
        if (response.success) {
            ui.showNotification('Profile updated successfully!', 'success');
            loadCaretakerProfile();
        } else {
            throw new Error(response.error || 'Failed to save profile');
        }
    } catch (error) {
        console.error('Error saving profile:', error);
        ui.showNotification(error.message, 'error');
    }
}

// ─── Available Jobs ───────────────────────────────────────────────────────────

async function loadAvailableJobs() {
    try {
        ui.showLoading('jobsList', 'Searching open job listings...');
        const response = await httpClient.get('/api/caretaker/jobs', false);
        const jobs = response.data || [];
        const statsJobs = document.getElementById('statsJobs');
        if (statsJobs) statsJobs.textContent = jobs.length;
        const jobsList = document.getElementById('jobsList');
        jobsList.innerHTML = '';

        if (jobs.length === 0) {
            ui.showEmpty('jobsList', 'No Jobs Available', 'Check back later for new caretaker requirements.');
            return;
        }

        jobs.forEach((j, index) => {
            const card = document.createElement('div');
            card.className = 'request-card glass tilt-card';
            card.style.cssText = 'opacity:0; transform:translateY(30px)';
            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                    <h3 style="margin:0;">${T(j.title)}</h3>
                    <span class="price-badge">₹${j.hourly_rate.toFixed(2)}/hr</span>
                </div>
                <p><strong>Nursery:</strong> 🏪 ${T(j.nursery_name)}</p>
                <p><strong>Description:</strong> ${T(j.description)}</p>
                ${j.requirements ? `<p><strong>Requirements:</strong> ${T(j.requirements)}</p>` : ''}
                <div style="margin-top:16px;">
                    <button class="btn btn-primary btn-sm js-apply-job" data-id="${j.id}">
                        <i class="fas fa-paper-plane"></i> Apply Now
                    </button>
                </div>
            `;
            jobsList.appendChild(card);

            card.querySelector('.js-apply-job').addEventListener('click', () => {
                openApplyModal(j.id, j.title, j.nursery_name);
            });

            setTimeout(() => {
                card.style.transition = 'all 0.5s ease';
                card.style.opacity = '1';
                card.style.transform = 'translateY(0)';
            }, index * 80);
        });
    } catch (error) {
        console.error('Error loading jobs:', error);
        ui.showError('jobsList', error.message);
    }
}

function openApplyModal(jobId, title, nurseryName) {
    modal.openDynamic(`
        <button class="close-btn" data-modal-close>&times;</button>
        <h2>Apply for ${T(title)}</h2>
        <p style="color:var(--gray-500); margin-top:-6px; font-size:0.9rem;">At ${T(nurseryName)}</p>
        <form id="applyJobForm" style="display:flex; flex-direction:column; gap:16px; margin-top:16px;">
            <div class="form-group" style="margin:0;">
                <label class="form-label">Cover Letter / Introduction *</label>
                <textarea id="applyCoverLetter" rows="4" placeholder="Briefly describe your experience and why you are a good fit for this role..." required></textarea>
            </div>
            <button type="submit" class="btn btn-primary"><i class="fas fa-paper-plane"></i> Submit Application</button>
        </form>
    `);

    document.getElementById('applyJobForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            const response = await httpClient.post(`/api/caretaker/jobs/${jobId}/apply`, {
                cover_letter: document.getElementById('applyCoverLetter').value
            });

            if (response.success) {
                ui.showNotification('Application submitted successfully!', 'success');
                modal.close();
                showSection('applications');
            } else {
                throw new Error(response.error || 'Submission failed');
            }
        } catch (error) {
            ui.showNotification(error.message, 'error');
        }
    });
}

// ─── Applications Tracker ────────────────────────────────────────────────────

async function loadApplications() {
    try {
        ui.showLoading('applicationsList', 'Loading applications...');
        const response = await httpClient.get('/api/caretaker/applications', false);
        const apps = response.data || [];
        const statsApplications = document.getElementById('statsApplications');
        if (statsApplications) statsApplications.textContent = apps.length;
        const container = document.getElementById('applicationsList');
        container.innerHTML = '';

        if (apps.length === 0) {
            ui.showEmpty('applicationsList', 'No Applications Yet', 'Browse jobs and submit applications to start working.');
            return;
        }

        apps.forEach((a, index) => {
            const card = document.createElement('div');
            card.className = 'request-card glass';
            card.style.cssText = 'opacity:0; transform:translateX(-30px)';
            
            const statusIcons = { pending: '⏳', accepted: '✅', rejected: '❌' };
            const icon = statusIcons[a.status] || '📋';

            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <h3 style="margin:0;">${T(a.job_title)}</h3>
                    <span class="status-badge status-${a.status}">${icon} ${a.status.toUpperCase()}</span>
                </div>
                <p><strong>Nursery:</strong> 🏪 ${T(a.nursery_name)}</p>
                <p><strong>Submitted:</strong> ${ui.formatDate(a.created_at)}</p>
                ${a.cover_letter ? `<div style="background:#f9fafb; padding:10px; border-radius:6px; font-size:0.85rem; border-left:3px solid var(--gray-300); margin-top:8px;"><strong>Introduction:</strong> ${T(a.cover_letter)}</div>` : ''}
            `;
            container.appendChild(card);

            setTimeout(() => {
                card.style.transition = 'all 0.5s ease';
                card.style.opacity = '1';
                card.style.transform = 'translateX(0)';
            }, index * 80);
        });
    } catch (error) {
        console.error('Error loading applications:', error);
        ui.showError('applicationsList', error.message);
    }
}

// ─── Assignments ──────────────────────────────────────────────────────────────

async function loadAssignments() {
    try {
        ui.showLoading('assignmentsList', 'Loading assignments...');

        const response = await httpClient.get('/api/caretaker/assignments', false);
        const data = response.data || response;
        assignments = data.assignments || [];
        const statsAssignments = document.getElementById('statsAssignments');
        if (statsAssignments) statsAssignments.textContent = assignments.length;

        const assignmentsList = document.getElementById('assignmentsList');
        const nurserySelect  = document.getElementById('nurserySelect');

        assignmentsList.innerHTML = '';
        if (nurserySelect) nurserySelect.innerHTML = '<option value="">Select Nursery</option>';

        if (assignments.length === 0) {
            ui.showEmpty('assignmentsList', 'No Nursery Hires Yet', 'Submit applications to open postings. Once an owner hires you, details will appear here.');
            return;
        }

        assignments.forEach((assignment, index) => {
            const card = document.createElement('div');
            card.className = 'request-card glass tilt-card';
            card.style.cssText = 'opacity:0; transform:translateY(50px)';
            card.innerHTML = `
                <h3>${assignment.nursery_name}</h3>
                <p><strong>Owner:</strong> ${assignment.owner_name}</p>
                <p><strong>Location:</strong> ${assignment.location}</p>
                <span class="status-badge status-active">${assignment.status}</span>
            `;
            assignmentsList.appendChild(card);

            setTimeout(() => {
                card.style.transition = 'all 0.6s ease';
                card.style.opacity   = '1';
                card.style.transform = 'translateY(0)';
            }, index * 120);

            if (nurserySelect) {
                const option = document.createElement('option');
                option.value       = assignment.nursery_id;
                option.textContent = assignment.nursery_name;
                nurserySelect.appendChild(option);
            }
        });

    } catch (error) {
        console.error('Error loading assignments:', error);
        ui.showError('assignmentsList', error.message);
    }
}

async function loadAssignmentNurseries() {
    try {
        const response = await httpClient.get('/api/caretaker/assignments', false);
        const data = response.data || response;
        const list = data.assignments || [];

        ['nurserySelect', 'plantNurserySelect'].forEach(selectorId => {
            const selector = document.getElementById(selectorId);
            if (!selector) return;
            selector.innerHTML = '<option value="">Select Nursery</option>';
            list.forEach(a => {
                const option = document.createElement('option');
                option.value       = a.nursery_id;
                option.textContent = a.nursery_name;
                selector.appendChild(option);
            });
        });
    } catch (error) {
        console.error('Error loading nursery selectors:', error);
    }
}

// ─── Assigned Tasks ───────────────────────────────────────────────────────────

async function loadAssignedTasks() {
    try {
        ui.showLoading('tasksList', 'Loading assigned tasks...');
        const completedContainer = document.getElementById('completedTasksList');
        if (completedContainer) ui.showLoading('completedTasksList', 'Loading completed tasks...');

        const response = await httpClient.get('/api/caretaker/tasks', false);
        const tasks = response.data || [];
        
        const activeContainer = document.getElementById('tasksList');
        activeContainer.innerHTML = '';
        if (completedContainer) completedContainer.innerHTML = '';

        const activeTasks = tasks.filter(t => t.status !== 'completed');
        const completedTasks = tasks.filter(t => t.status === 'completed');

        const statsActiveTasks = document.getElementById('statsActiveTasks');
        if (statsActiveTasks) statsActiveTasks.textContent = activeTasks.length;
        const statsCompletedTasks = document.getElementById('statsCompletedTasks');
        if (statsCompletedTasks) statsCompletedTasks.textContent = completedTasks.length;

        if (activeTasks.length === 0) {
            ui.showEmpty('tasksList', 'All Clear!', 'No delegated tasks assigned to you currently.');
        } else {
            activeTasks.forEach((t, index) => {
                const card = document.createElement('div');
                card.className = 'task-card';
                card.style.cssText = 'opacity:0; transform:translateY(20px)';
                
                let badgeClass = 'pending';
                let actionBtnHtml = '';
                if (t.status === 'pending') {
                    badgeClass = 'pending';
                    actionBtnHtml = `<button class="btn btn-primary btn-sm js-start-task" data-id="${t.id}"><i class="fas fa-play"></i> Start Work</button>`;
                } else if (t.status === 'in-progress') {
                    badgeClass = 'active';
                    actionBtnHtml = `<button class="btn btn-success btn-sm js-complete-task" data-id="${t.id}"><i class="fas fa-check"></i> Complete Task</button>`;
                }

                card.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
                        <div>
                            <h3 style="margin:0 0 4px; font-size:1.1rem; color:var(--gray-900);">${T(t.title)}</h3>
                            <p style="margin:0 0 8px; font-size:0.8rem; color:var(--gray-500);">🏪 ${T(t.nursery_name)}</p>
                        </div>
                        <span class="status-badge status-${badgeClass}">${t.status.toUpperCase()}</span>
                    </div>
                    <p style="font-size:0.9rem; color:var(--gray-600); margin:0 0 12px;">${T(t.description)}</p>
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                        <span style="font-size:0.75rem; color:var(--gray-400);">📅 Due: ${t.due_date ? ui.formatDate(t.due_date) : 'Flexible'}</span>
                        <div style="display:flex; gap:8px;">
                            ${actionBtnHtml}
                        </div>
                    </div>
                `;
                activeContainer.appendChild(card);

                card.querySelector('.js-start-task')?.addEventListener('click', () => updateTaskState(t.id, 'in-progress'));
                card.querySelector('.js-complete-task')?.addEventListener('click', () => openCompleteTaskModal(t.id));

                setTimeout(() => {
                    card.style.transition = 'all 0.4s ease';
                    card.style.opacity = '1';
                    card.style.transform = 'translateY(0)';
                }, index * 80);
            });
        }

        if (completedContainer) {
            if (completedTasks.length === 0) {
                ui.showEmpty('completedTasksList', 'No Completed Tasks', 'You haven\'t completed any tasks yet.');
            } else {
                completedTasks.forEach((t, index) => {
                    const card = document.createElement('div');
                    card.className = 'task-card';
                    card.style.cssText = 'opacity:0; transform:translateY(20px)';
                    
                    card.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
                            <div>
                                <h3 style="margin:0 0 4px; font-size:1.1rem; color:var(--gray-900);">${T(t.title)}</h3>
                                <p style="margin:0 0 8px; font-size:0.8rem; color:var(--gray-500);">🏪 ${T(t.nursery_name)}</p>
                            </div>
                            <span class="status-badge status-completed">COMPLETED</span>
                        </div>
                        <p style="font-size:0.9rem; color:var(--gray-600); margin:0 0 12px;">${T(t.description)}</p>
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <span style="font-size:0.75rem; color:var(--gray-400);">📅 Completed</span>
                            ${t.media_url ? `<a href="${T(t.media_url)}" target="_blank" class="btn btn-secondary btn-sm"><i class="fas fa-image"></i> View Proof</a>` : ''}
                        </div>
                    `;
                    completedContainer.appendChild(card);

                    setTimeout(() => {
                        card.style.transition = 'all 0.4s ease';
                        card.style.opacity = '1';
                        card.style.transform = 'translateY(0)';
                    }, index * 80);
                });
            }
        }
    } catch (error) {
        console.error('Error loading tasks:', error);
        ui.showError('tasksList', error.message);
        const completedContainer = document.getElementById('completedTasksList');
        if (completedContainer) ui.showError('completedTasksList', error.message);
    }
}

async function updateTaskState(taskId, status, mediaUrl = '') {
    try {
        const response = await httpClient.put(`/api/caretaker/tasks/${taskId}/status`, {
            status,
            media_url: mediaUrl
        });

        if (response.success) {
            ui.showNotification(`Task updated successfully!`, 'success');
            loadAssignedTasks();
        } else {
            throw new Error(response.error || 'Failed to update status');
        }
    } catch (error) {
        ui.showNotification(error.message, 'error');
    }
}

function openCompleteTaskModal(taskId) {
    modal.openDynamic(`
        <button class="close-btn" data-modal-close>&times;</button>
        <h2>Complete Delegated Task</h2>
        <p style="color:var(--gray-500); margin-top:-6px; font-size:0.9rem;">Submit optional proof of work</p>
        <form id="completeTaskForm" style="display:flex; flex-direction:column; gap:16px; margin-top:16px;">
            <div class="form-group" style="margin:0;">
                <label class="form-label">Media Attachment / Link (Optional)</label>
                <input type="url" id="completeTaskMedia" placeholder="e.g. Photo proof link or URL">
            </div>
            <button type="submit" class="btn btn-success"><i class="fas fa-check"></i> Complete and Submit</button>
        </form>
    `);

    document.getElementById('completeTaskForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const mediaUrl = document.getElementById('completeTaskMedia').value;
        modal.close();
        await updateTaskState(taskId, 'completed', mediaUrl);
    });
}

// ─── Plants ───────────────────────────────────────────────────────────────────

async function loadNurseryPlants() {
    const nurseryId = document.getElementById('plantNurserySelect')?.value;
    if (!nurseryId) {
        document.getElementById('plantsList').innerHTML = '';
        return;
    }

    try {
        ui.showLoading('plantsList', 'Loading plants...');

        const response = await httpClient.get(`/api/caretaker/nurseries/${nurseryId}/plants`, false);
        const data = response.data || response;
        const plants = data.plants || [];

        const plantsList = document.getElementById('plantsList');
        plantsList.innerHTML = '';

        if (plants.length === 0) {
            ui.showEmpty('plantsList', 'No Plants', 'No plants found in this nursery.');
            return;
        }

        plants.forEach((plant, index) => {
            const card = document.createElement('div');
            card.className = 'plant-card glass tilt-card';
            card.style.cssText = 'opacity:0; transform:translateY(30px)';
            card.innerHTML = `
                <div class="plant-header">
                    <h3>${plant.name}</h3>
                    <span class="health-badge health-${plant.health_status || 'unknown'}">${plant.health_status || 'Unknown'}</span>
                </div>
                <div class="plant-info">
                    <p><strong>Scientific:</strong> ${plant.scientific_name || 'N/A'}</p>
                    <p><strong>Location:</strong> ${plant.location_in_nursery || 'N/A'}</p>
                    <p><strong>Care:</strong> ${plant.care_instructions || 'N/A'}</p>
                </div>
                <div class="plant-actions">
                    <button class="btn btn-secondary" data-action="view-media" data-id="${plant.id || plant._id}">View Media</button>
                    <button class="btn btn-primary" data-action="upload-media" data-id="${plant.id || plant._id}" data-name="${plant.name}">Upload Media</button>
                </div>
            `;
            document.getElementById('plantsList').appendChild(card);

            setTimeout(() => {
                card.style.transition = 'all 0.5s ease';
                card.style.opacity   = '1';
                card.style.transform = 'translateY(0)';
            }, index * 100);
        });

    } catch (error) {
        console.error('Error loading plants:', error);
        ui.showError('plantsList', error.message);
    }
}

function uploadPlantMedia(plantId, plantName) {
    modal.openDynamic(`
        <button class="close-btn" data-modal-close>&times;</button>
        <h2>Upload Media for ${T(plantName)}</h2>
        <form id="mediaUploadForm" style="display:flex; flex-direction:column; gap:16px; margin-top:16px;">
            <div class="form-section">
                <select id="plantMediaType" required style="width:100%; margin-bottom:12px;">
                    <option value="">Select Media Type</option>
                    <option value="photo">Photo</option>
                    <option value="video">Video</option>
                </select>
                <input type="url" id="plantMediaUrl" placeholder="Media URL" required style="width:100%; margin-bottom:12px;">
                <textarea id="plantMediaCaption" placeholder="Caption (optional)" style="width:100%;"></textarea>
            </div>
            <button type="submit" class="btn btn-primary">Upload Media</button>
        </form>
    `);

    document.getElementById('mediaUploadForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            const response = await httpClient.post('/api/caretaker/plants/media', {
                plant_id:   plantId,
                media_type: document.getElementById('plantMediaType').value,
                media_url:  document.getElementById('plantMediaUrl').value,
                caption:    document.getElementById('plantMediaCaption').value,
            });

            if (response.success) {
                ui.showNotification('Media uploaded successfully!', 'success');
                modal.close();
            } else {
                throw new Error(response.error || 'Upload failed');
            }
        } catch (error) {
            ui.showNotification(error.message, 'error');
        }
    });
}

async function viewPlantMedia(plantId) {
    try {
        const response = await httpClient.get(`/api/caretaker/plants/${plantId}/media`, false);
        const list = response.data || response || [];
        
        if (!list.length) {
            ui.showNotification('No media uploaded for this plant yet', 'info');
            return;
        }

        let mediaHtml = '';
        list.forEach(m => {
            mediaHtml += `
                <div style="border-bottom:1px solid #eee;padding:12px 0;text-align:center">
                    ${m.media_type === 'photo' ? 
                        `<img src="${m.media_url}" style="max-width:100%;max-height:240px;border-radius:6px;box-shadow:0 2px 6px rgba(0,0,0,0.1);display:block;margin:0 auto">` :
                        `<video src="${m.media_url}" controls style="max-width:100%;max-height:240px;border-radius:6px;display:block;margin:0 auto"></video>`
                    }
                    ${m.caption ? `<p style="font-size:.85rem;color:#555;margin:8px 0 0">${m.caption}</p>` : ''}
                    <small style="color:#888;display:block;margin-top:6px">📅 Uploaded: ${new Date(m.created_at).toLocaleDateString()}</small>
                </div>
            `;
        });

        modal.openDynamic(`
            <button class="close-btn" data-modal-close>&times;</button>
            <h2 style="margin-top:0;margin-bottom:16px">📸 Plant Media</h2>
            <div style="max-height:400px;overflow-y:auto;display:flex;flex-direction:column;gap:12px;padding-right:4px">
                ${mediaHtml}
            </div>
            <button class="btn btn-secondary" data-modal-close style="margin-top:16px;width:100%">Close</button>
        `);
    } catch (error) {
        ui.showNotification(error.message, 'error');
    }
}

// ─── Updates ──────────────────────────────────────────────────────────────────

async function postUpdate(event) {
    const nurseryId   = document.getElementById('nurserySelect')?.value;
    const title       = document.getElementById('updateTitle')?.value;
    const description = document.getElementById('updateDescription')?.value;
    const mediaType   = document.getElementById('mediaType')?.value;

    if (!nurseryId || !title || !description) {
        ui.showNotification('Please fill all required fields', 'error');
        return;
    }

    const submitBtn = event.target;
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Posting...';
    submitBtn.disabled = true;

    try {
        const response = await httpClient.post('/api/caretaker/updates', {
            nursery_id:  nurseryId,
            title,
            description,
            media_type: mediaType,
        });

        if (response.success) {
            ui.showNotification('Update posted successfully!', 'success');
            document.getElementById('updateTitle').value       = '';
            document.getElementById('updateDescription').value = '';
            loadUpdates();
        } else {
            throw new Error(response.error || 'Failed to post update');
        }
    } catch (error) {
        ui.showNotification(error.message, 'error');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

async function loadUpdates() {
    try {
        ui.showLoading('updatesList', 'Loading updates...');

        const response = await httpClient.get('/api/caretaker/updates', false);
        const data = response.data || response;
        const updates = data.updates || [];

        const updatesList = document.getElementById('updatesList');
        updatesList.innerHTML = '';

        if (updates.length === 0) {
            ui.showEmpty('updatesList', 'No Updates Yet', 'Post your first plant care update above.');
            return;
        }

        updates.forEach((update, index) => {
            const card = document.createElement('div');
            card.className = 'request-card glass';
            card.style.cssText = 'opacity:0; transform:translateX(50px)';
            card.innerHTML = `
                <h3>${update.title}</h3>
                <p><strong>Nursery:</strong> ${update.nursery_name}</p>
                <p><strong>Type:</strong> ${update.media_type}</p>
                <p>${update.description}</p>
                <small>${new Date(update.created_at).toLocaleDateString()}</small>
            `;
            updatesList.appendChild(card);

            setTimeout(() => {
                card.style.transition = 'all 0.6s ease';
                card.style.opacity   = '1';
                card.style.transform = 'translateX(0)';
            }, index * 120);
        });

    } catch (error) {
        console.error('Error loading updates:', error);
        ui.showError('updatesList', error.message);
    }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

async function logout() {
    await auth.logout();
}

// ─── Init ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', function () {
    // Initial section to show is profile
    showSection('profile');

    // Scroll animation observer
    const observer = new IntersectionObserver(entries => {
        entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('is-visible'); });
    }, { threshold: 0.08 });
    document.querySelectorAll('.animate-on-scroll').forEach(el => observer.observe(el));

    // Handle nursery select dropdown change programmatically
    document.getElementById('plantNurserySelect')?.addEventListener('change', loadNurseryPlants);

    // Profile form listener
    document.getElementById('caretakerProfileForm')?.addEventListener('submit', updateCaretakerProfile);

    // Bind close button to collapse details
    document.getElementById('closeDetailCardBtn')?.addEventListener('click', function() {
        const detailContainer = document.getElementById('detailCardContainer');
        if (detailContainer) detailContainer.style.display = 'none';
        document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
});

// Programmatic click delegation for caretaker action buttons (CSP compliance)
document.addEventListener('click', async e => {
    const target = e.target.closest('[data-action]');
    if (!target) return;

    const action = target.getAttribute('data-action');
    
    if (target.tagName === 'A') {
        e.preventDefault();
    }

    switch (action) {
        case 'nav-tab':
            const section = target.getAttribute('data-section');
            showSection(section);

            // Toggle active/hidden classes for detail tab sections
            document.querySelectorAll('.tab-content').forEach(el => {
                el.classList.add('hidden');
                el.classList.remove('active');
            });
            
            const targetEl = document.getElementById(section + '-section');
            if (targetEl) {
                targetEl.classList.remove('hidden');
                targetEl.classList.add('active');
                targetEl.classList.add('is-visible');
            }

            const detailContainer = document.getElementById('detailCardContainer');
            if (detailContainer) {
                detailContainer.style.display = 'block';
                detailContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            break;
        case 'post-update':
            await postUpdate(e);
            break;
        case 'view-media':
            await viewPlantMedia(target.getAttribute('data-id'));
            break;
        case 'upload-media':
            uploadPlantMedia(target.getAttribute('data-id'), target.getAttribute('data-name'));
            break;
        case 'logout':
            await logout();
            break;
    }
});

    // Expose functions to window programmatically
    Object.assign(window, {
        showSection,
        loadCaretakerProfile,
        updateCaretakerProfile,
        loadAvailableJobs,
        loadApplications,
        loadAssignments,
        loadAssignmentNurseries,
        loadAssignedTasks,
        updateTaskState,
        loadNurseryPlants,
        uploadPlantMedia,
        viewPlantMedia,
        postUpdate,
        loadUpdates,
        logout
    });

    console.log('🌿 Caretaker Dashboard loaded');

})();
