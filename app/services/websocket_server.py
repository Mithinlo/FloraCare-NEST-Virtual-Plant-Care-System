#!/usr/bin/env python3
"""
WebSocket Server for Real-time Features
Handles live notifications, order updates, and chat functionality
"""

from flask_socketio import SocketIO, emit, join_room, leave_room, disconnect
from flask import request, session
import logging
from datetime import datetime
from typing import Dict, List
import json
from bson import ObjectId

logger = logging.getLogger(__name__)

class WebSocketManager:
    """Manages WebSocket connections and real-time features"""
    
    def __init__(self, app, db):
        # V4 FIX: cors_allowed_origins now reads from app config instead of "*"
        # This restricts WebSocket connections to the same origins as the REST API
        from app.config import config
        allowed_origins = config.security.allowed_origins

        self.socketio = SocketIO(
            app,
            cors_allowed_origins=allowed_origins,
            async_mode='threading',
            logger=False,          # disable verbose socket.io logging in production
            engineio_logger=False,
        )
        self.db = db
        self.active_users = {}  # user_id -> {socket_id, role, last_seen}
        self.setup_events()
    
    def setup_events(self):
        """Setup WebSocket event handlers"""
        
        @self.socketio.on('connect')
        def handle_connect():
            """Handle client connection"""
            try:
                # Verify authentication
                if 'user_id' not in session:
                    logger.warning("Unauthenticated WebSocket connection attempt")
                    disconnect()
                    return False
                
                user_id = session['user_id']
                user_role = session.get('role', 'unknown')
                
                # Store active user
                self.active_users[user_id] = {
                    'socket_id': request.sid,
                    'role': user_role,
                    'last_seen': datetime.now(),
                    'connected_at': datetime.now()
                }
                
                # Join user-specific room
                join_room(f"user_{user_id}")
                
                # Join role-specific room
                join_room(f"role_{user_role}")
                
                logger.info(f"User {user_id} ({user_role}) connected via WebSocket")
                
                # Send connection confirmation
                emit('connection_confirmed', {
                    'status': 'connected',
                    'user_id': user_id,
                    'role': user_role,
                    'timestamp': datetime.now().isoformat()
                })
                
                # Send pending notifications
                self.send_pending_notifications(user_id)
                
            except Exception as e:
                logger.error(f"WebSocket connection error: {e}")
                disconnect()
        
        @self.socketio.on('disconnect')
        def handle_disconnect():
            """Handle client disconnection"""
            try:
                if 'user_id' in session:
                    user_id = session['user_id']
                    if user_id in self.active_users:
                        del self.active_users[user_id]
                    logger.info(f"User {user_id} disconnected from WebSocket")
            except Exception as e:
                logger.error(f"WebSocket disconnect error: {e}")
        
        @self.socketio.on('join_chat')
        def handle_join_chat(data):
            """Join a chat room"""
            try:
                chat_id = data.get('chat_id')
                if chat_id:
                    join_room(f"chat_{chat_id}")
                    emit('chat_joined', {'chat_id': chat_id})
                    logger.info(f"User joined chat {chat_id}")
            except Exception as e:
                logger.error(f"Join chat error: {e}")
        
        @self.socketio.on('send_message')
        def handle_send_message(data):
            """Handle chat message"""
            try:
                if 'user_id' not in session:
                    return
                
                user_id = session['user_id']
                chat_id = data.get('chat_id')
                message = data.get('message', '').strip()
                
                if not chat_id or not message:
                    return
                
                # Convert string user_id to ObjectId for database queries
                user = self.db.users.find_one({'_id': ObjectId(user_id)})
                if not user:
                    return
                
                # Create message record
                message_data = {
                    'chat_id': chat_id,
                    'user_id': user_id,  # Keep as string for session compatibility
                    'user_name': user['name'],
                    'message': message,
                    'timestamp': datetime.now(),
                    'read_by': [user_id]
                }
                
                # Save to database
                result = self.db.chat_messages.insert_one(message_data)
                message_data['_id'] = str(result.inserted_id)
                message_data['timestamp'] = message_data['timestamp'].isoformat()
                
                # Broadcast to chat room
                self.socketio.emit('new_message', message_data, room=f"chat_{chat_id}")
                
                logger.info(f"Message sent in chat {chat_id} by user {user_id}")
                
            except Exception as e:
                logger.error(f"Send message error: {e}")
        
        @self.socketio.on('typing_start')
        def handle_typing_start(data):
            """Handle typing indicator start"""
            try:
                if 'user_id' not in session:
                    return
                
                user_id = session['user_id']
                chat_id = data.get('chat_id')
                
                if chat_id:
                    # Convert string user_id to ObjectId for database queries
                    user = self.db.users.find_one({'_id': ObjectId(user_id)})
                    if user:
                        self.socketio.emit('user_typing', {
                            'user_id': user_id,
                            'user_name': user['name'],
                            'typing': True
                        }, room=f"chat_{chat_id}", include_self=False)
                        
            except Exception as e:
                logger.error(f"Typing start error: {e}")
        
        @self.socketio.on('typing_stop')
        def handle_typing_stop(data):
            """Handle typing indicator stop"""
            try:
                if 'user_id' not in session:
                    return
                
                user_id = session['user_id']
                chat_id = data.get('chat_id')
                
                if chat_id:
                    self.socketio.emit('user_typing', {
                        'user_id': user_id,
                        'typing': False
                    }, room=f"chat_{chat_id}", include_self=False)
                    
            except Exception as e:
                logger.error(f"Typing stop error: {e}")
    
    def send_pending_notifications(self, user_id: str):
        """Send pending notifications to newly connected user"""
        try:
            # Get unread notifications
            notifications = list(self.db.notifications.find({
                'user_id': user_id,
                'read': False
            }).sort('timestamp', -1).limit(10))
            
            for notification in notifications:
                notification['_id'] = str(notification['_id'])
                notification['timestamp'] = notification['timestamp'].isoformat()
            
            if notifications:
                self.socketio.emit('pending_notifications', {
                    'notifications': notifications,
                    'count': len(notifications)
                }, room=f"user_{user_id}")
                
        except Exception as e:
            logger.error(f"Error sending pending notifications: {e}")
    
    def send_notification(self, user_id: str, notification: Dict):
        """Send real-time notification to user"""
        try:
            # Save to database
            notification_doc = {
                'user_id': user_id,
                'title': notification['title'],
                'message': notification['message'],
                'type': notification.get('type', 'info'),
                'read': False,
                'timestamp': datetime.now(),
                'data': notification.get('data', {})
            }
            
            result = self.db.notifications.insert_one(notification_doc)
            notification_doc['_id'] = str(result.inserted_id)
            notification_doc['timestamp'] = notification_doc['timestamp'].isoformat()
            
            # Send via WebSocket if user is online
            if user_id in self.active_users:
                self.socketio.emit('new_notification', notification_doc, room=f"user_{user_id}")
                logger.info(f"Real-time notification sent to user {user_id}")
            else:
                logger.info(f"Notification saved for offline user {user_id}")
                
        except Exception as e:
            logger.error(f"Error sending notification: {e}")
    
    def broadcast_order_update(self, order_id: str, status: str, customer_id: str, owner_id: str):
        """Broadcast order status update to relevant users"""
        try:
            update_data = {
                'order_id': order_id,
                'status': status,
                'timestamp': datetime.now().isoformat(),
                'type': 'order_update'
            }
            
            # Notify customer
            self.socketio.emit('order_status_update', update_data, room=f"user_{customer_id}")
            
            # Notify owner
            self.socketio.emit('order_status_update', update_data, room=f"user_{owner_id}")
            
            logger.info(f"Order {order_id} status update broadcasted: {status}")
            
        except Exception as e:
            logger.error(f"Error broadcasting order update: {e}")
    
    def broadcast_inventory_update(self, plant_id: str, nursery_id: str, stock: int):
        """Broadcast inventory update to all customers"""
        try:
            update_data = {
                'plant_id': plant_id,
                'nursery_id': nursery_id,
                'stock': stock,
                'timestamp': datetime.now().isoformat(),
                'type': 'inventory_update'
            }
            
            # Broadcast to all customers
            self.socketio.emit('inventory_update', update_data, room="role_customer")
            
            logger.info(f"Inventory update broadcasted for plant {plant_id}: {stock} units")
            
        except Exception as e:
            logger.error(f"Error broadcasting inventory update: {e}")
    
    def get_online_users(self) -> List[Dict]:
        """Get list of currently online users"""
        try:
            online_users = []
            for user_id, user_data in self.active_users.items():
                # Convert string user_id to ObjectId for database queries
                user = self.db.users.find_one({'_id': ObjectId(user_id)})
                if user:
                    online_users.append({
                        'user_id': user_id,
                        'name': user['name'],
                        'role': user_data['role'],
                        'connected_at': user_data['connected_at'].isoformat(),
                        'last_seen': user_data['last_seen'].isoformat()
                    })
            
            return online_users
            
        except Exception as e:
            logger.error(f"Error getting online users: {e}")
            return []
    
    def create_chat_room(self, participants: List[str], chat_type: str = 'direct') -> str:
        """Create a new chat room"""
        try:
            chat_id = f"{chat_type}_{datetime.now().timestamp()}"
            
            chat_room = {
                'chat_id': chat_id,
                'participants': participants,
                'type': chat_type,
                'created_at': datetime.now(),
                'last_activity': datetime.now()
            }
            
            self.db.chat_rooms.insert_one(chat_room)
            
            # Notify participants
            for user_id in participants:
                self.socketio.emit('chat_room_created', {
                    'chat_id': chat_id,
                    'type': chat_type,
                    'participants': participants
                }, room=f"user_{user_id}")
            
            logger.info(f"Chat room {chat_id} created with participants: {participants}")
            return chat_id
            
        except Exception as e:
            logger.error(f"Error creating chat room: {e}")
            return None

# Global WebSocket manager instance
websocket_manager = None

def init_websocket(app, db):
    """Initialize WebSocket server"""
    global websocket_manager
    websocket_manager = WebSocketManager(app, db)
    return websocket_manager.socketio
