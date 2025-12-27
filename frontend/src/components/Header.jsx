import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../store/authContext';
import NotificationBell from './NotificationBell';

export default function Header() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!user) return null;

  return (
    <header className="app-header">
      <div className="header-left">
        <div className="brand">
          <div className="logo">AT</div>
          <div>
            <div style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 2 }}>Atmos</div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>Wellness Monitor</div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <NotificationBell />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 700 }}>{user?.name}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{user?.role}</div>
          </div>
          {(user?.role === 'manager' || user?.role === 'admin') && (
            <button
              className="btn ghost"
              onClick={() => navigate(window.location.pathname.includes('manager') ? '/dashboard' : '/manager-dashboard')}
              style={{ color: 'var(--text-main)', borderColor: 'rgba(255,255,255,0.1)' }}
            >
              {window.location.pathname.includes('manager') ? 'Employee View' : 'Manager View'}
            </button>
          )}
          <button className="btn ghost" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}

