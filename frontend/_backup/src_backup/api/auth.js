import client from './client';

// POST /api/auth/login  — form-encoded (OAuth2)
export const login = async (email, password) => {
  const params = new URLSearchParams();
  params.append('username', email);
  params.append('password', password);
  const { data } = await client.post('/api/auth/login', params, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return data; // { access_token, token_type, role }
};

// GET /api/auth/me
export const getMe = async () => {
  const { data } = await client.get('/api/auth/me');
  return data;
};
