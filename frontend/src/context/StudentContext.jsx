import React, { createContext, useContext, useState, useEffect } from 'react';
import studentService from '../services/studentService';

const StudentContext = createContext(null);

const SESSION_STORAGE_KEY = 'exam_student_session';

export const StudentProvider = ({ children }) => {
  const [session, setSession] = useState(() => {
    try {
      const stored = sessionStorage.getItem(SESSION_STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [recentEvents, setRecentEvents] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Sync to sessionStorage
  useEffect(() => {
    if (session) {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, [session]);

  const joinExam = async ({ studentName, studentIdentifier, deviceName, examCode, examId }) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const payload = {
        student_name: studentName.trim(),
        student_identifier: studentIdentifier.trim(),
        device_name: deviceName ? deviceName.trim() : 'Student Web Client',
      };
      if (examCode && examCode.trim()) {
        payload.exam_code = examCode.trim().toUpperCase();
      }
      if (examId && examId.trim()) {
        payload.exam_id = examId.trim();
      }

      const response = await studentService.registerDevice(payload);

      const newSession = {
        deviceId: response.id || response._id,
        studentId: response.id || response._id,
        studentName: response.student_name,
        studentIdentifier: response.student_identifier,
        deviceName: response.device_name,
        examId: response.exam_id,
        examCode: response.exam_code || (examCode ? examCode.trim().toUpperCase() : null),
        connectionStatus: response.connection_status || 'online',
        joinedAt: response.registered_at || new Date().toISOString(),
      };

      setSession(newSession);
      setRecentEvents([]);
      return newSession;
    } catch (err) {
      setError(err.problem?.detail || err.message || 'Failed to join examination');
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const leaveExam = async () => {
    if (session?.deviceId) {
      try {
        await studentService.updateDeviceStatus(session.deviceId, 'offline');
      } catch (err) {
        console.warn('Failed to report offline status on departure:', err.message);
      }
    }
    setSession(null);
    setRecentEvents([]);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  };

  const recordEvent = async (eventType, description = '', applicationName = 'Web Browser') => {
    if (!session?.deviceId || !session?.examId) {
      console.warn('Cannot record event: No active student session');
      return null;
    }

    const payload = {
      student_id: session.deviceId,
      exam_id: session.examId,
      event_type: eventType,
      application_name: applicationName,
      description: description || `Client event: ${eventType}`,
      timestamp: new Date().toISOString(),
    };

    try {
      const result = await studentService.recordTelemetryEvent(payload);
      setRecentEvents((prev) => [
        {
          id: result.id || Math.random().toString(36).substring(7),
          eventType,
          description: payload.description,
          timestamp: payload.timestamp,
        },
        ...prev.slice(0, 19),
      ]);
      return result;
    } catch (err) {
      console.error('Failed to log telemetry event:', err.message);
      return null;
    }
  };

  const clearError = () => setError(null);

  return (
    <StudentContext.Provider
      value={{
        session,
        isInExam: !!session?.deviceId,
        recentEvents,
        isSubmitting,
        error,
        joinExam,
        leaveExam,
        recordEvent,
        clearError,
      }}
    >
      {children}
    </StudentContext.Provider>
  );
};

export const useStudent = () => {
  const context = useContext(StudentContext);
  if (!context) {
    throw new Error('useStudent must be used within a StudentProvider');
  }
  return context;
};

export default StudentContext;

