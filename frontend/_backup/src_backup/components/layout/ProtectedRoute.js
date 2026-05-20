import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

// Requires the user to be authenticated. Redirects to /login if not.
export const RequireAuth = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
};

// Requires admin role. Redirects admin-less users away.
export const RequireAdmin = ({ children }) => {
  const { isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/admin/login" state={{ from: location }} replace />;
  if (!isAdmin) return <Navigate to="/student/chat" replace />;
  return children;
};

// Requires student role.
export const RequireStudent = ({ children }) => {
  const { isAuthenticated, isStudent } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;
  if (!isStudent) return <Navigate to="/admin/dashboard" replace />;
  return children;
};
