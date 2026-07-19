/**
 * admin-login.js — Admin login logic.
 * Self-contained, bound programmatically to avoid inline scripts.
 */
(function() {
    'use strict';

    document.addEventListener('DOMContentLoaded', () => {
        const form = document.getElementById('adminLoginForm');
        const emailInput = document.getElementById('adminEmail');
        const passwordInput = document.getElementById('adminPassword');
        const loginButton = document.getElementById('loginButton');
        const loadingSpinner = document.getElementById('loadingSpinner');
        const errorMessage = document.getElementById('errorMessage');
        const successMessage = document.getElementById('successMessage');

        if (!form) return;

        form.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const email = emailInput.value;
            const password = passwordInput.value;
            
            // Clear previous messages
            errorMessage.style.display = 'none';
            successMessage.style.display = 'none';
            
            // Show loading state
            loginButton.disabled = true;
            if (loadingSpinner) {
                loadingSpinner.style.display = 'inline-block';
            }
            loginButton.innerHTML = '<span class="loading-spinner"><span class="spinner"></span></span> Authenticating...';
            
            try {
                const response = await fetch('/api/admin/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ email, password })
                });
                
                const data = await response.json();
                
                if (data.success) {
                    // Show success message
                    successMessage.textContent = '✅ Admin authentication successful! Redirecting to dashboard...';
                    successMessage.style.display = 'block';
                    
                    // Redirect to admin dashboard
                    setTimeout(() => {
                        window.location.reload(); // Reload to show dashboard
                    }, 1000);
                } else {
                    // Show error message
                    errorMessage.textContent = '❌ ' + (data.error || 'Invalid admin credentials');
                    errorMessage.style.display = 'block';
                }
            } catch (error) {
                console.error('Admin login error:', error);
                errorMessage.textContent = '❌ Connection error. Please try again.';
                errorMessage.style.display = 'block';
            } finally {
                // Reset button state
                loginButton.disabled = false;
                if (loadingSpinner) {
                    loadingSpinner.style.display = 'none';
                }
                loginButton.innerHTML = 'Access Admin Dashboard';
            }
        });
        
        // Auto-focus on email field
        if (emailInput) {
            emailInput.focus();
        }
        
        // Handle Enter key in password field
        if (passwordInput) {
            passwordInput.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    form.dispatchEvent(new Event('submit'));
                }
            });
        }
    });
})();
