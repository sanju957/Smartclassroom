import api from './api';

export const studentService = {
  async registerDevice(payload) {
    // payload: { student_name, student_identifier, device_name, exam_id }
    return api.post('/devices/register', payload);
  },

  async updateDeviceStatus(deviceId, connectionStatus) {
    return api.patch(`/devices/${deviceId}/status`, { connection_status: connectionStatus });
  },

  async recordTelemetryEvent(eventData) {
    // eventData: { student_id, exam_id, event_type, application_name, description, timestamp }
    return api.post('/events', eventData);
  },
};

export default studentService;

