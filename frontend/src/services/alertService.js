import api from './api';

export const alertService = {
  async listAlerts({ examId, status, severity, skip = 0, limit = 200 } = {}) {
    let query = `/alerts?skip=${skip}&limit=${limit}`;
    if (examId) query += `&exam_id=${encodeURIComponent(examId)}`;
    if (status) query += `&status=${encodeURIComponent(status)}`;
    if (severity) query += `&severity=${encodeURIComponent(severity)}`;
    return api.get(query);
  },

  async createAlert(alertData) {
    return api.post('/alerts', alertData);
  },

  async acknowledgeAlert(alertId) {
    return api.patch(`/alerts/${alertId}/acknowledge`);
  },

  async resolveAlert(alertId) {
    return api.patch(`/alerts/${alertId}/resolve`);
  },

  async updateAlertStatus(alertId, newStatus) {
    return api.patch(`/alerts/${alertId}/status`, { status: newStatus });
  },
};

export default alertService;

