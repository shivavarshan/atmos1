import React from 'react';
import { Navigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../store/authContext';

const AuthRoute = ({ children, requiredRole }) => {
  const { user, loading } = useContext(AuthContext);

  if (loading) {
    return <div className="container">Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" />;
  }

  if (requiredRole) {
    const roleHierarchy = {
      employee: ['employee', 'manager', 'admin'],
      manager: ['manager', 'admin'],
      admin: ['admin']
    };

    const allowedRoles = roleHierarchy[requiredRole] || [];
    if (!allowedRoles.includes(user.role)) {
      return <Navigate to="/dashboard" />;
    }
  }

  return children;
};

export default AuthRoute;

