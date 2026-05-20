import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { login as apiLogin } from '../api/auth';

// Shared login page — used by both students and admins.
// Pass isAdmin prop to show the admin variant.
const LoginPage = ({ isAdmin = false }) => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  // ── Mock credentials (remove once backend is ready) ──────────────────────
  const MOCK_CREDENTIALS = {
    'admin@iul.edu.lb':   { password: 'admin123',   role: 'admin' },
    'mostafa@iul.edu.lb': { password: 'student123', role: 'student' },
    'zainab@iul.edu.lb':  { password: 'student123', role: 'student' },
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Try mock first; fall back to real API
      const mock = MOCK_CREDENTIALS[email];
      if (mock && mock.password === password) {
        login('mock-jwt-token-' + mock.role, mock.role);
        navigate(mock.role === 'admin' ? '/admin/dashboard' : '/student/chat', { replace: true });
        return;
      }

      // Real API call
      const data = await apiLogin(email, password);
      login(data.access_token, data.role);
      const from = location.state?.from?.pathname;
      navigate(from || (data.role === 'admin' ? '/admin/dashboard' : '/student/chat'), { replace: true });
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-800 to-primary-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-primary-600 rounded-2xl mb-4">
            <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">IUL Smart Assistant</h1>
          <p className="text-sm text-gray-500 mt-1">
            {isAdmin ? 'Admin Portal' : 'Student Portal'} — Islamic University of Lebanon
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {isAdmin ? 'Admin Email' : 'University Email'}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={isAdmin ? 'admin@iul.edu.lb' : 'yourname@iul.edu.lb'}
              required
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary-600 hover:bg-primary-700 disabled:bg-primary-400 text-white font-semibold py-2.5 rounded-lg transition text-sm"
          >
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        {/* Demo hint */}
        <div className="mt-6 p-3 bg-gray-50 rounded-lg text-xs text-gray-500 space-y-1">
          <p className="font-medium text-gray-600">Demo credentials:</p>
          {isAdmin
            ? <p>admin@iul.edu.lb / admin123</p>
            : <p>mostafa@iul.edu.lb / student123</p>
          }
        </div>

        {/* Switch link */}
        <p className="text-center text-xs text-gray-400 mt-4">
          {isAdmin ? (
            <a href="/login" className="text-primary-600 hover:underline">Student login →</a>
          ) : (
            <a href="/admin/login" className="text-primary-600 hover:underline">Admin login →</a>
          )}
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
