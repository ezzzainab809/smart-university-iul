import React, { createContext, useContext, useState, useCallback } from 'react';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [role, setRole]   = useState(() => localStorage.getItem('role'));
  const [user, setUser]   = useState(null);
  const [loading, setLoading] = useState(false);

  const login = useCallback((accessToken, userRole) => {
    localStorage.setItem('token', accessToken);
    localStorage.setItem('role', userRole);
    setToken(accessToken);
    setRole(userRole);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    setToken(null);
    setRole(null);
    setUser(null);
  }, []);

  const isAuthenticated = Boolean(token);
  const isStudent = role === 'student';
  const isAdmin   = role === 'admin';

  return (
    <AuthContext.Provider value={{ token, role, user, setUser, loading, setLoading, login, logout, isAuthenticated, isStudent, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
