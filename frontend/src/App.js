import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import ToastManager from './components/ToastManager';
import { AuthProvider } from './store/authContext';
import AuthRoute from './components/AuthRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ManagerDashboard from './pages/ManagerDashboard';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/dashboard"
            element={
              <AuthRoute>
                <Dashboard />
              </AuthRoute>
            }
          />
          <Route
            path="/manager-dashboard"
            element={
              <AuthRoute requiredRole="manager">
                <ManagerDashboard />
              </AuthRoute>
            }
          />
          <Route path="/" element={<Navigate to="/dashboard" />} />
        </Routes>
        <ToastManager />
      </Router>
    </AuthProvider>
  );
}

export default App;

