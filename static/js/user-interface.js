/**
 * user-interface.js — User simplified profile page interactions.
 * Enforces strict CSP compliance.
 */
(function() {
    'use strict';

    // Load notifications
    function loadNotifications() {
        fetch('/api/notifications')
        .then(response => response.json())
        .then(notifications => {
            const container = document.getElementById('notifications-container');
            if (!container) return;
            if (notifications.length === 0) {
                container.innerHTML = '<p>No notifications available.</p>';
            } else {
                container.innerHTML = notifications.slice(0, 5).map(notification => `
                    <div style="padding: 10px; margin: 5px 0; background: ${notification.read ? '#f8f9fa' : '#e8f5e8'}; border-radius: 5px;">
                        <strong>${notification.title}</strong><br>
                        <small>${notification.message}</small><br>
                        <small style="color: #666;">${new Date(notification.timestamp).toLocaleDateString()}</small>
                    </div>
                `).join('');
            }
        })
        .catch(error => {
            console.error('Error loading notifications:', error);
            const container = document.getElementById('notifications-container');
            if (container) {
                container.innerHTML = '<p>Error loading notifications.</p>';
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        loadNotifications();

        const refreshBtn = document.getElementById('refreshNotificationsBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', (e) => {
                e.preventDefault();
                loadNotifications();
            });
        }
    });
})();
