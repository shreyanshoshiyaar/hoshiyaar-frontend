import api from './apiClient.js';

// Exam mode API (backend: controllers/examController.js)
const examService = {
  status: () => api.get('/api/exam/status').then((r) => r.data),
  home: () => api.get('/api/exam/home').then((r) => r.data),
  saveParentNumber: (number) => api.put('/api/exam/parent-number', { number }).then((r) => r.data),
  chapter: (chapterId) => api.get(`/api/exam/chapters/${chapterId}`).then((r) => r.data),
  // Draws this exam's questions from the chapter's question bank (does not count as an attempt)
  start: (chapterId) => api.post(`/api/exam/chapters/${chapterId}/start`).then((r) => r.data),
  // Marking can take a while (AI), so allow up to 90 s
  submit: (chapterId, body) => api.post(`/api/exam/chapters/${chapterId}/submit`, body, { timeout: 90000 }).then((r) => r.data),
  results: () => api.get('/api/exam/results').then((r) => r.data),
  attempts: (chapterId) => api.get('/api/exam/attempts', { params: chapterId ? { chapterId } : {} }).then((r) => r.data),
  attempt: (id) => api.get(`/api/exam/attempts/${id}`).then((r) => r.data),
  resend: (id) => api.post(`/api/exam/attempts/${id}/resend`).then((r) => r.data),

  // Admin → Exams: a chapter's question bank (backend: controllers/examAdminController.js)
  adminResults: (params) => api.get('/api/exam/admin/results', { params, timeout: 60000 }).then((r) => r.data),
  adminRules: () => api.get('/api/exam/admin/rules').then((r) => r.data),
  adminSaveRules: (rules) => api.put('/api/exam/admin/rules', rules).then((r) => r.data),
  adminBank: (chapterId) => api.get(`/api/exam/admin/chapters/${chapterId}`).then((r) => r.data),
  adminCreate: (chapterId, q) => api.post(`/api/exam/admin/chapters/${chapterId}/questions`, q).then((r) => r.data),
  adminUpdate: (id, q) => api.put(`/api/exam/admin/questions/${id}`, q).then((r) => r.data),
  adminDelete: (id) => api.delete(`/api/exam/admin/questions/${id}`).then((r) => r.data),
  adminReorder: (chapterId, ids) => api.put(`/api/exam/admin/chapters/${chapterId}/order`, { ids }).then((r) => r.data),
  // { file: base64, name, mode: 'add' | 'replace', apply } — without apply it only checks the sheet
  adminImport: (chapterId, body) => api.post(`/api/exam/admin/chapters/${chapterId}/import`, body, { timeout: 60000 }).then((r) => r.data),
  adminExport: (chapterId) => api.get(`/api/exam/admin/chapters/${chapterId}/export`, { responseType: 'blob' }).then((r) => r.data),
};

export default examService;
