import api from './api';

export const examService = {
  async listExams(skip = 0, limit = 100) {
    return api.get(`/exams?skip=${skip}&limit=${limit}`);
  },

  async createExam(examData) {
    return api.post('/exams', examData);
  },

  async getExam(examId) {
    return api.get(`/exams/${examId}`);
  },

  async updateExamStatus(examId, status) {
    return api.patch(`/exams/${examId}/status`, { status });
  },

  async listExamStudents(examId, skip = 0, limit = 200) {
    return api.get(`/exams/${examId}/students?skip=${skip}&limit=${limit}`);
  },

  async listExamEvents(examId, skip = 0, limit = 200) {
    return api.get(`/exams/${examId}/events?skip=${skip}&limit=${limit}`);
  },

  async listExamAlerts(examId, statusFilter = null, severity = null, skip = 0, limit = 200) {
    let query = `/exams/${examId}/alerts?skip=${skip}&limit=${limit}`;
    if (statusFilter) query += `&status_filter=${encodeURIComponent(statusFilter)}`;
    if (severity) query += `&severity=${encodeURIComponent(severity)}`;
    return api.get(query);
  },
};

export default examService;

