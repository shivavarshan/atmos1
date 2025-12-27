import React, { createContext, useState, useEffect } from 'react';
import API from '../api/api';
import socket from '../sockets/socket';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')) || null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token && !user) {
      // Verify token and get user
      API.get('/auth/me')
        .then(res => {
          setUser(res.data.user);
        })
        .catch(() => {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run on mount - user is intentionally excluded to prevent loops

  const setAuth = ({ user, token }) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    setUser(user);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    socket.disconnect();
  };

  // Join socket rooms when user is available
  const joinRooms = () => {
    if (!user || !socket.connected) return;
    
    const companyRoom = `company-${user.companyId}`;
    const allHandsRoom = `all-hands-${user.companyId}`;
    const teamRoom = user.team ? `team-${user.team}` : null;

    socket.emit('join_room', { room: companyRoom });
    socket.emit('join_room', { room: allHandsRoom });
    if (teamRoom) {
      socket.emit('join_room', { room: teamRoom });
    }
  };

  return (
    <AuthContext.Provider value={{ user, setAuth, logout, loading, joinRooms }}>
      {children}
    </AuthContext.Provider>
  );
};
