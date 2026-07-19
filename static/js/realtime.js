/**
 * realtime.js — WebSocket client
 * Depends on: core.js  (window.AppCore)
 * Requires:   socket.io client loaded before this file
 */
'use strict';

class RealTimeManager {
  constructor() {
    this.socket              = null;
    this.isConnected         = false;
    this.reconnectAttempts   = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay      = 1000;
    this.currentChatId       = null;
    this._typingTimer        = null;

    this._ui  = window.AppCore?.ui;
    this._http = window.AppCore?.httpClient;

    this._init();
  }

  /* ── Bootstrap ───────────────────────────────────────────────────── */
  _init() {
    if (typeof io === 'undefined') {
      console.warn('[realtime] socket.io not loaded — real-time disabled');
      return;
    }

    this.socket = io({ transports: ['websocket', 'polling'], upgrade: true });
    this._bindSocketEvents();
    this._setupNotificationUI();
    this._setupChatUI();
  }

  /* ── Socket events ───────────────────────────────────────────────── */
  _bindSocketEvents() {
    this.socket.on('connect', () => {
      this.isConnected       = true;
      this.reconnectAttempts = 0;
      this._setConnectionStatus('Connected', 'success');
    });

    this.socket.on('disconnect', () => {
      this.isConnected = false;
      this._setConnectionStatus('Disconnected', 'error');
      this._scheduleReconnect();
    });

    this.socket.on('connection_confirmed', data => {
      console.debug('[realtime] confirmed', data);
    });

    this.socket.on('new_notification',    n    => this.handleNewNotification(n));
    this.socket.on('pending_notifications', d  => this._handlePending(d.notifications));
    this.socket.on('order_status_update', upd  => this._handleOrderUpdate(upd));
    this.socket.on('inventory_update',    upd  => this._handleInventoryUpdate(upd));
    this.socket.on('new_message',         msg  => this._handleNewMessage(msg));
    this.socket.on('user_typing',         data => this._handleTypingIndicator(data));
  }

  /* ── Notification UI ─────────────────────────────────────────────── */
  _setupNotificationUI() {
    // Ensure toast container exists
    if (!document.getElementById('notification-container')) {
      const c = document.createElement('div');
      c.id = 'notification-container';
      c.className = 'notification-container';
      c.setAttribute('aria-live', 'polite');
      c.setAttribute('aria-atomic', 'false');
      document.body.appendChild(c);
    }

    const bellContainer = document.querySelector('.notification-bell-container');
    if (!bellContainer) return;

    bellContainer.innerHTML = `
      <div class="notification-bell"
           role="button"
           tabindex="0"
           aria-haspopup="true"
           aria-expanded="false"
           aria-label="Notifications">
        <i class="fas fa-bell" aria-hidden="true"></i>
        <span class="notification-badge visually-hidden" id="notification-badge" aria-live="polite"></span>
      </div>
      <div class="notification-panel"
           id="notification-panel"
           role="dialog"
           aria-label="Notifications"
           hidden>
        <div class="notification-header">
          <h3>Notifications</h3>
          <button class="mark-all-read-btn" id="mark-all-read">Mark All Read</button>
        </div>
        <div class="notification-list" id="notification-list" role="list">
          <p class="no-notifications">No new notifications</p>
        </div>
      </div>
    `;

    // Bell toggle — no inline onclick
    const bell  = bellContainer.querySelector('.notification-bell');
    const panel = bellContainer.querySelector('#notification-panel');
    bell.addEventListener('click',   () => this.togglePanel());
    bell.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') this.togglePanel(); });

    // Mark all read
    document.getElementById('mark-all-read')?.addEventListener('click', () => this.markAllAsRead());

    // Close panel on outside click
    document.addEventListener('click', e => {
      if (!bellContainer.contains(e.target)) this._closePanel();
    });
  }

  /* ── Notification handlers ───────────────────────────────────────── */
  handleNewNotification(notification) {
    this._addToPanel(notification, true);
    this._showToast(notification);
    this._updateBadge();
    this._playSound();
    this._browserNotification(notification);
  }

  _handlePending(notifications) {
    notifications.forEach(n => this._addToPanel(n, false));
    this._updateBadge();
  }

  _addToPanel(notification, animate) {
    const list = document.getElementById('notification-list');
    if (!list) return;

    list.querySelector('.no-notifications')?.remove();

    const item = document.createElement('div');
    item.className = `notification-item notification-item--${notification.type || 'info'}${animate ? ' is-new' : ''}`;
    item.setAttribute('role', 'listitem');
    item.dataset.notificationId = notification._id;

    const timeAgo = this._ui
      ? this._ui.formatRelativeTime(notification.timestamp)
      : new Date(notification.timestamp).toLocaleTimeString();

    // Build with DOM — no innerHTML with user data
    const content = document.createElement('div');
    content.className = 'notification-content';

    const title = document.createElement('div');
    title.className = 'notification-title';
    title.textContent = notification.title;

    const msg = document.createElement('div');
    msg.className = 'notification-message';
    msg.textContent = notification.message;

    const time = document.createElement('div');
    time.className = 'notification-time';
    time.textContent = timeAgo;

    content.append(title, msg, time);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'notification-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', e => {
      e.stopPropagation();
      this.removeNotification(notification._id);
    });

    item.append(content, closeBtn);

    if (notification.data?.action) {
      item.style.cursor = 'pointer';
      item.addEventListener('click', () => this._handleNotificationAction(notification.data));
    }

    list.insertBefore(item, list.firstChild);

    if (animate) {
      requestAnimationFrame(() => item.classList.remove('is-new'));
    }
  }

  _showToast(notification) {
    const container = document.getElementById('notification-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast-notification toast-notification--${notification.type || 'info'}`;
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');

    const content = document.createElement('div');
    content.className = 'toast-content';

    const titleEl = document.createElement('div');
    titleEl.className = 'toast-title';
    titleEl.textContent = notification.title;

    const msgEl = document.createElement('div');
    msgEl.className = 'toast-message';
    msgEl.textContent = notification.message;

    content.append(titleEl, msgEl);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => this._removeToast(toast));

    toast.append(content, closeBtn);
    container.appendChild(toast);

    const timer = setTimeout(() => this._removeToast(toast), 5000);
    toast._timer = timer;
  }

  _removeToast(toast) {
    clearTimeout(toast._timer);
    toast.classList.add('toast-fade-out');
    setTimeout(() => toast.remove(), 300);
  }

  /* ── Panel controls ──────────────────────────────────────────────── */
  togglePanel() {
    const panel = document.getElementById('notification-panel');
    const bell  = document.querySelector('.notification-bell');
    if (!panel) return;
    const isOpen = !panel.hidden;
    panel.hidden = isOpen;
    bell?.setAttribute('aria-expanded', String(!isOpen));
  }

  _closePanel() {
    const panel = document.getElementById('notification-panel');
    const bell  = document.querySelector('.notification-bell');
    if (panel) panel.hidden = true;
    bell?.setAttribute('aria-expanded', 'false');
  }

  _updateBadge() {
    const badge = document.getElementById('notification-badge');
    if (!badge) return;
    const count = document.querySelectorAll('.notification-item:not(.is-read)').length;
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.classList.toggle('visually-hidden', count === 0);
  }

  async markAllAsRead() {
    document.querySelectorAll('.notification-item').forEach(el => el.classList.add('is-read'));
    this._updateBadge();
    try {
      await (this._http
        ? this._http.post('/api/notifications/mark-all-read')
        : fetch('/api/notifications/mark-all-read', { method: 'POST' }));
    } catch (_) {}
  }

  removeNotification(id) {
    const el = document.querySelector(`[data-notification-id="${id}"]`);
    if (el) {
      el.classList.add('notification-fade-out');
      setTimeout(() => { el.remove(); this._updateBadge(); }, 300);
    }
  }

  /* ── Order updates ───────────────────────────────────────────────── */
  _handleOrderUpdate(update) {
    // Update any visible order status badges
    document.querySelectorAll(`[data-order-id="${update.order_id}"] .order-status,
                                .order-status[data-order-id="${update.order_id}"]`).forEach(el => {
      el.textContent = update.status.toUpperCase();
      el.className   = `status-badge status-${update.status} order-status`;
    });

    this.handleNewNotification({
      title:     'Order Update',
      message:   `Order status changed to: ${update.status}`,
      type:      'info',
      timestamp: update.timestamp || new Date().toISOString(),
      data:      { action: 'view_order', order_id: update.order_id },
    });
  }

  /* ── Inventory updates ───────────────────────────────────────────── */
  _handleInventoryUpdate(update) {
    document.querySelectorAll(`[data-plant-id="${update.plant_id}"] .plant-stock`).forEach(el => {
      if (update.stock === 0) {
        el.textContent = 'Out of Stock';
        el.closest('[data-plant-id]')?.classList.add('out-of-stock');
      } else if (update.stock <= 5) {
        el.textContent = `Only ${update.stock} left!`;
        el.closest('[data-plant-id]')?.classList.add('low-stock');
      } else {
        el.textContent = `${update.stock} in stock`;
        el.closest('[data-plant-id]')?.classList.remove('out-of-stock', 'low-stock');
      }
    });
  }

  /* ── Chat ────────────────────────────────────────────────────────── */
  _setupChatUI() {
    const input  = document.getElementById('chat-input');
    const sendBtn = document.getElementById('chat-send');
    if (!input || !sendBtn) return;

    input.addEventListener('keypress', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.sendMessage(); }
    });
    input.addEventListener('input', () => this._handleTyping());
    sendBtn.addEventListener('click', () => this.sendMessage());
  }

  joinChat(chatId) {
    this.socket?.emit('join_chat', { chat_id: chatId });
    this.currentChatId = chatId;
  }

  sendMessage() {
    const input   = document.getElementById('chat-input');
    const message = input?.value.trim();
    if (!message || !this.currentChatId) return;
    this.socket.emit('send_message', { chat_id: this.currentChatId, message });
    input.value = '';
    this._stopTyping();
  }

  _handleNewMessage(msg) {
    const container = document.getElementById('chat-messages');
    if (!container || msg.chat_id !== this.currentChatId) return;

    const el = document.createElement('div');
    el.className = 'chat-message';

    const header = document.createElement('div');
    header.className = 'message-header';

    const sender = document.createElement('span');
    sender.className = 'message-sender';
    sender.textContent = msg.user_name;

    const time = document.createElement('span');
    time.className = 'message-time';
    time.textContent = this._ui
      ? this._ui.formatRelativeTime(msg.timestamp)
      : new Date(msg.timestamp).toLocaleTimeString();

    header.append(sender, time);

    const body = document.createElement('div');
    body.className = 'message-content';
    body.textContent = msg.message;   // textContent = safe, no XSS

    el.append(header, body);
    container.appendChild(el);
    container.scrollTop = container.scrollHeight;
  }

  _handleTyping() {
    if (!this.currentChatId) return;
    clearTimeout(this._typingTimer);
    this.socket.emit('typing_start', { chat_id: this.currentChatId });
    this._typingTimer = setTimeout(() => this._stopTyping(), 2000);
  }

  _stopTyping() {
    if (this.currentChatId) this.socket.emit('typing_stop', { chat_id: this.currentChatId });
    clearTimeout(this._typingTimer);
    this._typingTimer = null;
  }

  _handleTypingIndicator(data) {
    const el = document.getElementById('typing-indicator');
    if (!el) return;
    if (data.typing) {
      el.textContent = `${data.user_name} is typing…`;
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }

  /* ── Misc ────────────────────────────────────────────────────────── */
  _setConnectionStatus(text, type) {
    const el = document.getElementById('connection-status');
    if (el) { el.textContent = text; el.className = `connection-status connection-status--${type}`; }
  }

  _scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return;
    this.reconnectAttempts++;
    setTimeout(() => this.socket?.connect(),
               this.reconnectDelay * this.reconnectAttempts);
  }

  _playSound() {
    const a = new Audio('/static/sounds/notification.mp3');
    a.volume = 0.3;
    a.play().catch(() => {});
  }

  _browserNotification(n) {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(n.title, { body: n.message, icon: '/static/images/plant-icon.png' });
    }
  }

  _handleNotificationAction(data) {
    if (data.action === 'view_order' && data.order_id) {
      window.location.href = `/customer/dashboard?order=${data.order_id}`;
    }
  }

  requestPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }
}

/* ── Init ────────────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  window.realTimeManager = new RealTimeManager();
  window.realTimeManager.requestPermission();
});
