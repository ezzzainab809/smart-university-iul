import client from './client';

// POST /api/chat/  — authenticated
export const sendMessage = async (message, sessionId = null) => {
  const { data } = await client.post('/api/chat/', { message, session_id: sessionId });
  return data; // { response, session_id, sources, processing_time_ms }
};

// POST /api/chat/public  — no auth required
export const sendPublicMessage = async (message, sessionId = null) => {
  const { data } = await client.post('/api/chat/public', { message, session_id: sessionId });
  return data;
};

// GET /api/chat/sessions
export const getSessions = async () => {
  const { data } = await client.get('/api/chat/sessions');
  return data;
};

// GET /api/chat/sessions/:id
export const getSession = async (sessionId) => {
  const { data } = await client.get(`/api/chat/sessions/${sessionId}`);
  return data;
};

// DELETE /api/chat/sessions/:id
export const deleteSession = async (sessionId) => {
  const { data } = await client.delete(`/api/chat/sessions/${sessionId}`);
  return data;
};
