/**
 * caretaker-profile.js — Caretaker registration profile logic.
 * Enforces CSP compliance.
 */
(function() {
    'use strict';

    document.addEventListener('DOMContentLoaded', () => {
        const form = document.getElementById('caretakerForm');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                
                const submitBtn = e.target.querySelector('button[type="submit"]');
                const hideLoading = window.showLoading ? window.showLoading(submitBtn) : () => {};
                
                const formData = {
                    name: document.getElementById('name').value,
                    email: document.getElementById('email').value,
                    password: document.getElementById('password').value,
                    phone: document.getElementById('phone').value,
                    address: document.getElementById('address').value,
                    experience_years: document.getElementById('experienceYears').value,
                    specialization: document.getElementById('specialization').value,
                    certifications: document.getElementById('certifications').value,
                    hourly_rate: document.getElementById('hourlyRate').value,
                    availability: document.getElementById('availability').value
                };
                
                try {
                    const response = await fetch('/api/register/caretaker', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(formData)
                    });
                    
                    const data = await response.json();
                    hideLoading();
                    
                    if (data.success) {
                        submitBtn.style.background = 'linear-gradient(135deg, #27ae60 0%, #2ecc71 100%)';
                        submitBtn.textContent = 'Registered!';
                        setTimeout(() => {
                            alert('Registration successful! Please login.');
                            window.location.href = '/';
                        }, 1500);
                    } else {
                        alert(data.message || 'Registration failed');
                    }
                } catch (error) {
                    hideLoading();
                    alert('Error: ' + error.message);
                }
            });
        }

        // Programmatically bind smoothTransition
        document.querySelectorAll('[data-action="smooth-navigate"]').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const url = link.getAttribute('data-url') || '/';
                if (typeof window.smoothTransition === 'function') {
                    window.smoothTransition(url);
                } else {
                    window.location.href = url;
                }
            });
        });

        // Create particles
        function createParticles() {
            const particles = document.querySelector('.particles');
            if (!particles) return;
            for (let i = 0; i < 30; i++) {
                const particle = document.createElement('div');
                particle.className = 'particle';
                particle.style.left = Math.random() * 100 + '%';
                particle.style.top = Math.random() * 100 + '%';
                particle.style.animationDelay = Math.random() * 6 + 's';
                particles.appendChild(particle);
            }
        }
        createParticles();
    });
})();
