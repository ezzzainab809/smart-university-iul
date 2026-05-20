import client from './client';
import {
  mockStudentProfile,
  mockGPA,
  mockCourses,
  mockSchedule,
  mockDegreeProgress,
  mockExams,
  mockFinancial,
} from '../data/mockData';

const USE_MOCK = true; // flip to false when backend is ready

const delay = (ms = 500) => new Promise((r) => setTimeout(r, ms));

export const getProfile = async () => {
  if (USE_MOCK) { await delay(); return mockStudentProfile; }
  const { data } = await client.get('/api/students/me/profile');
  return data;
};

export const getGPA = async () => {
  if (USE_MOCK) { await delay(); return mockGPA; }
  const { data } = await client.get('/api/students/me/gpa');
  return data;
};

export const getCourses = async (semester) => {
  if (USE_MOCK) {
    await delay();
    return semester ? mockCourses.filter((c) => c.semester === semester) : mockCourses;
  }
  const params = semester ? { semester } : {};
  const { data } = await client.get('/api/students/me/courses', { params });
  return data;
};

export const getSchedule = async (semester = 'Spring 2026') => {
  if (USE_MOCK) { await delay(); return mockSchedule; }
  const { data } = await client.get('/api/students/me/schedule', { params: { semester } });
  return data;
};

export const getDegreeProgress = async () => {
  if (USE_MOCK) { await delay(); return mockDegreeProgress; }
  const { data } = await client.get('/api/students/me/degree-progress');
  return data;
};

export const getExams = async (semester) => {
  if (USE_MOCK) {
    await delay();
    return semester ? mockExams.filter((e) => e.semester === semester) : mockExams;
  }
  const params = semester ? { semester } : {};
  const { data } = await client.get('/api/exams/', { params });
  return data;
};

export const getFinancial = async () => {
  if (USE_MOCK) { await delay(); return mockFinancial; }
  const { data } = await client.get('/api/students/me/financial');
  return data;
};
