import React, { useEffect, useState, useContext } from 'react';
import { AuthContext } from '../store/authContext';
import socket from '../sockets/socket';
import API from '../api/api';
import { toast } from 'react-toastify';

export default function NotificationBell() {
  const { user } = useContext(AuthContext);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    if (!user) return;

    // Load notifications
    loadNotifications();

    // Listen for new notifications
    socket.on('notification', (notification) => {
      setNotifications(prev => [notification, ...prev]);
      setUnreadCount(prev => prev + 1);
      toast.info(notification.text);
    });

    return () => {
      socket.off('notification');
    };
  }, [user]);

  const loadNotifications = async () => {
    try {
      const res = await API.get('/notifications');
      setNotifications(res.data);
      setUnreadCount(res.data.filter(n => !n.read).length);
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  };

  const markAsRead = async (id) => {
    try {
      await API.post(`/notifications/${id}/mark-read`);
      setNotifications(prev =>
        prev.map(n => n._id === id ? { ...n, read: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await API.post('/notifications/mark-all-read');
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => setShowDropdown(!showDropdown)}
        className="notification-bell"
        aria-label="Notifications"
      >
        🔔
        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {showDropdown && (
        <>
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 998
            }}
            onClick={() => setShowDropdown(false)}
          />
          <div
            className="notification-dropdown"
            style={{
              position: 'absolute',
              top: '100%',
              right: 0,
              background: 'linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))',
              borderRadius: 'var(--radius)',
              boxShadow: 'var(--shadow)',
              border: 'var(--glass-border)',
              minWidth: '320px',
              maxWidth: '400px',
              maxHeight: '450px',
              overflowY: 'auto',
              zIndex: 999,
              marginTop: '8px',
              backdropFilter: 'blur(10px)'
            }}
          >
            <div
              style={{
                padding: '14px 16px',
                borderBottom: '1px solid rgba(255,255,255,0.05)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <strong style={{ color: 'var(--text-main)' }}>Notifications</strong>
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent-2)',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 500
                  }}
                >
                  Mark all read
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)' }}>
                No notifications
              </div>
            ) : (
              notifications.map(notif => (
                <div
                  key={notif._id}
                  onClick={() => !notif.read && markAsRead(notif._id)}
                  style={{
                    padding: '14px 16px',
                    borderBottom: '1px solid rgba(255,255,255,0.03)',
                    cursor: notif.read ? 'default' : 'pointer',
                    background: notif.read 
                      ? 'transparent' 
                      : 'linear-gradient(90deg, rgba(125,211,252,0.08), transparent)',
                    transition: 'background 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    if (!notif.read) {
                      e.currentTarget.style.background = 'rgba(125,211,252,0.12)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!notif.read) {
                      e.currentTarget.style.background = 'linear-gradient(90deg, rgba(125,211,252,0.08), transparent)';
                    }
                  }}
                >
                  <div style={{ fontSize: '14px', marginBottom: '6px', color: 'var(--text-main)' }}>
                    {notif.text}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    {new Date(notif.createdAt).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
