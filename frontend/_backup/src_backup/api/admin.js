import client from './client';
import {
  mockAllCourses,
  mockAllSchedules,
  mockAnnouncements,
  mockFAQs,
  mockAdminStats,
  mockDepartments,
} from '../data/mockData';

const USE_MOCK = true;
const delay = (ms = 400) => new Promise((r) => setTimeout(r, ms));

// ─── Stats ──────────────────────────────────────────────────────────────────
export const getStats = async () => {
  if (USE_MOCK) { await delay(); return mockAdminStats; }
  const { data } = await client.get('/api/admin/stats');
  return data;
};

// ─── Departments ─────────────────────────────────────────────────────────────
export const getDepartments = async () => {
  if (USE_MOCK) { await delay(); return mockDepartments; }
  const { data } = await client.get('/api/departments/');
  return data;
};

// ─── Courses ─────────────────────────────────────────────────────────────────
export const getCourses = async () => {
  if (USE_MOCK) { await delay(); return mockAllCourses; }
  const { data } = await client.get('/api/courses/');
  return data;
};

export const createCourse = async (payload) => {
  if (USE_MOCK) { await delay(); return { id: Date.now(), ...payload, is_active: true, prerequisites: [], department_name: 'CCE' }; }
  const { data } = await client.post('/api/courses/', payload);
  return data;
};

export const updateCourse = async (id, payload) => {
  if (USE_MOCK) { await delay(); return { id, ...payload }; }
  const { data } = await client.put(`/api/courses/${id}`, payload);
  return data;
};

export const deleteCourse = async (id) => {
  if (USE_MOCK) { await delay(); return { message: 'Course deleted' }; }
  const { data } = await client.delete(`/api/courses/${id}`);
  return data;
};

// ─── Schedules ───────────────────────────────────────────────────────────────
export const getSchedules = async () => {
  if (USE_MOCK) { await delay(); return mockAllSchedules; }
  const { data } = await client.get('/api/schedules/');
  return data;
};

export const createSchedule = async (payload) => {
  if (USE_MOCK) { await delay(); return { id: Date.now(), ...payload }; }
  const { data } = await client.post('/api/schedules/', payload);
  return data;
};

export const updateSchedule = async (id, payload) => {
  if (USE_MOCK) { await delay(); return { id, ...payload }; }
  const { data } = await client.put(`/api/schedules/${id}`, payload);
  return data;
};

export const deleteSchedule = async (id) => {
  if (USE_MOCK) { await delay(); return { message: 'Schedule deleted' }; }
  const { data } = await client.delete(`/api/schedules/${id}`);
  return data;
};

// ─── Announcements ───────────────────────────────────────────────────────────
export const getAnnouncements = async () => {
  if (USE_MOCK) { await delay(); return mockAnnouncements; }
  const { data } = await client.get('/api/announcements/', { params: { active_only: false } });
  return data;
};

export const createAnnouncement = async (payload) => {
  if (USE_MOCK) { await delay(); return { id: Date.now(), ...payload, is_active: true, created_at: new Date().toISOString() }; }
  const { data } = await client.post('/api/announcements/', payload);
  return data;
};

export const updateAnnouncement = async (id, payload) => {
  if (USE_MOCK) { await delay(); return { id, ...payload }; }
  const { data } = await client.put(`/api/announcements/${id}`, payload);
  return data;
};

export const deleteAnnouncement = async (id) => {
  if (USE_MOCK) { await delay(); return { message: 'Announcement deleted' }; }
  const { data } = await client.delete(`/api/announcements/${id}`);
  return data;
};

// ─── FAQs ────────────────────────────────────────────────────────────────────
export const getFAQs = async () => {
  if (USE_MOCK) { await delay(); return mockFAQs; }
  const { data } = await client.get('/api/faqs/');
  return data;
};

export const createFAQ = async (payload) => {
  if (USE_MOCK) { await delay(); return { id: Date.now(), ...payload, is_active: true }; }
  const { data } = await client.post('/api/faqs/', payload);
  return data;
};

export const updateFAQ = async (id, payload) => {
  if (USE_MOCK) { await delay(); return { id, ...payload }; }
  const { data } = await client.put(`/api/faqs/${id}`, payload);
  return data;
};

export const deleteFAQ = async (id) => {
  if (USE_MOCK) { await delay(); return { message: 'FAQ deleted' }; }
  const { data } = await client.delete(`/api/faqs/${id}`);
  return data;
};

// ─── RAG Document Ingestion ──────────────────────────────────────────────────
export const ingestFile = async (file, source) => {
  if (USE_MOCK) {
    await delay(1200);
    return { chunks_created: Math.floor(Math.random() * 20) + 5, source: source || file.name };
  }
  const form = new FormData();
  form.append('file', file);
  if (source) form.append('source', source);
  const { data } = await client.post('/api/rag/ingest/file', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const deleteDocument = async (source) => {
  if (USE_MOCK) { await delay(); return { message: `Deleted chunks from '${source}'` }; }
  const { data } = await client.delete(`/api/rag/documents/${encodeURIComponent(source)}`);
  return data;
};

// ─── Admin users ─────────────────────────────────────────────────────────────
export const getUsers = async () => {
  if (USE_MOCK) {
    await delay();
    return [
      { id: 1, email: 'admin@iul.edu.lb', role: 'admin', is_active: true, rfid_tag: null },
      { id: 2, email: 'mostafa@iul.edu.lb', role: 'student', is_active: true, rfid_tag: 'AB:CD:EF:12' },
    ];
  }
  const { data } = await client.get('/api/admin/users');
  return data;
};
