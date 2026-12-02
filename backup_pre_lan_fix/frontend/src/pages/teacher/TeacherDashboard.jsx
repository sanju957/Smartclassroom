import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Activity,
  AlertTriangle,
  Users,
  Plus,
  RefreshCw,
  Radio,
  Clock,
  ArrowRight,
  Laptop,
  Filter,
  Eye,
  Monitor,
  CheckCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import examService from '../../services/examService';
import alertService from '../../services/alertService';
import { ExamWebSocketClient } from '../../services/websocketService';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

export const TeacherDashboard = () => {
  const { user, token } = useAuth();

  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [students, setStudents] = useState([]);
  const [events, setEvents] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('disconnected'); // 'connecting' | 'connected' | 'disconnected'
  const [eventFilter, setEventFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const wsClientRef = useRef(null);

  // Create Exam Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newExam, setNewExam] = useState({
    title: '',
    duration: 60,
    start_time: '',
    end_time: '',
  });

  // Load Initial Teacher Examinations and Alerts
  const loadDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [examsData, alertsData] = await Promise.all([
        examService.listExams(0, 100),
        alertService.listAlerts({ skip: 0, limit: 50 }).catch(() => []),
      ]);

      const examsList = Array.isArray(examsData) ? examsData : [];
      setExams(examsList);
      setAlerts(Array.isArray(alertsData) ? alertsData : []);

      // Automatically select the first active exam, or first exam if none active
      if (!selectedExamId && examsList.length > 0) {
        const activeExam = examsList.find((e) => e.status === 'active');
        const defaultId = activeExam ? (activeExam.id || activeExam._id) : (examsList[0].id || examsList[0]._id);
        setSelectedExamId(defaultId);
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      setError(err.problem?.detail || err.message || 'Unable to retrieve dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  // Connect to live WebSocket and fetch initial student and event data whenever selectedExamId changes
  useEffect(() => {
    if (!selectedExamId) return;

    let isMounted = true;

    const fetchExamTelemetry = async () => {
      try {
        const [studentsData, eventsData, alertsData] = await Promise.all([
          examService.listExamStudents(selectedExamId).catch(() => []),
          examService.listExamEvents(selectedExamId, 0, 100).catch(() => []),
          examService.listExamAlerts(selectedExamId, null, null, 0, 50).catch(() => []),
        ]);

        if (isMounted) {
          setStudents(Array.isArray(studentsData) ? studentsData : []);
          setEvents(Array.isArray(eventsData) ? eventsData : []);
          if (Array.isArray(alertsData) && alertsData.length > 0) {
            setAlerts((prev) => {
              const combined = [...alertsData, ...prev];
              const unique = Array.from(new Map(combined.map((a) => [a.id || a._id, a])).values());
              return unique;
            });
          }
        }
      } catch (err) {
        console.warn('Failed to load live exam telemetry:', err);
      }
    };

    fetchExamTelemetry();

    // Disconnect previous WebSocket if any
    if (wsClientRef.current) {
      wsClientRef.current.disconnect();
      wsClientRef.current = null;
    }

    if (token) {
      const client = new ExamWebSocketClient(selectedExamId, token, {
        onStatusChange: (status) => {
          if (isMounted) setConnectionStatus(status);
        },
        onMessage: (msg) => {
          if (!isMounted) return;

          // 1. Live Monitoring Telemetry Event
          if ((msg?.event === 'monitoring_event' || msg?.type === 'event' || msg?.type === 'monitoring_event') && msg?.data) {
            const newEvent = msg.data;
            setEvents((prev) => [newEvent, ...prev.slice(0, 199)]);

            const isScreenEvt = newEvent.application_name === 'ScreenCapture';
            const isScreenActive = isScreenEvt && newEvent.description?.includes('active');
            const isScreenStopped = isScreenEvt && newEvent.description?.includes('stopped');

            // Update student's last active state and connection status
            setStudents((prev) =>
              prev.map((s) => {
                const sId = s.id || s._id;
                if (sId === newEvent.student_id || s.student_identifier === newEvent.student_id) {
                  return {
                    ...s,
                    lastEvent: newEvent,
                    connection_status: 'online',
                    last_seen: newEvent.timestamp || new Date().toISOString(),
                    isScreenSharing: isScreenActive ? true : isScreenStopped ? false : s.isScreenSharing,
                  };
                }
                return s;
              })
            );
          }

          // 2. Student Device Registered / Joined
          if (msg?.event === 'student_joined' && msg?.data) {
            const newStudent = msg.data;
            setStudents((prev) => {
              const exists = prev.some((s) => (s.id || s._id) === (newStudent.id || newStudent._id));
              if (exists) {
                return prev.map((s) => (s.id || s._id) === (newStudent.id || newStudent._id) ? { ...s, ...newStudent } : s);
              }
              return [...prev, newStudent];
            });
          }

          // 3. Student Device Status Update (online / offline)
          if (msg?.event === 'device_status_updated' && msg?.data) {
            const updated = msg.data;
            setStudents((prev) =>
              prev.map((s) => ((s.id || s._id) === (updated.id || updated._id) ? { ...s, ...updated } : s))
            );
          }

          // 4. Live Infraction Alert
          if ((msg?.event === 'alert_created' || msg?.type === 'alert' || msg?.event === 'alert_status_updated') && msg?.data) {
            const newAlert = msg.data;
            setAlerts((prev) => [newAlert, ...prev.slice(0, 99)]);
          }
        },
        onError: (err) => {
          console.warn('Teacher Dashboard WebSocket error:', err);
        },
      });

      client.connect();
      wsClientRef.current = client;
    }

    return () => {
      isMounted = false;
      if (wsClientRef.current) {
        wsClientRef.current.disconnect();
        wsClientRef.current = null;
      }
    };
  }, [selectedExamId, token]);

  const formatDatetimeLocal = (d) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const handleCreateExam = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = {
        title: newExam.title.trim(),
        duration: Number(newExam.duration),
      };
      if (newExam.start_time) {
        payload.start_time = new Date(newExam.start_time).toISOString();
      }
      if (newExam.end_time) {
        payload.end_time = new Date(newExam.end_time).toISOString();
      }
      await examService.createExam(payload);
      setIsModalOpen(false);
      setNewExam({ title: '', duration: 60, start_time: '', end_time: '' });
      await loadDashboardData();
    } catch (err) {
      alert(`Failed to create exam: ${err.problem?.detail || err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAcknowledgeAlert = async (alertId) => {
    try {
      await alertService.acknowledgeAlert(alertId);
      setAlerts((prev) =>
        prev.map((a) => ((a.id || a._id) === alertId ? { ...a, status: 'acknowledged' } : a))
      );
    } catch (err) {
      alert(`Failed to acknowledge alert: ${err.problem?.detail || err.message}`);
    }
  };

  const getEventBadgeClass = (type) => {
    switch (type) {
      case 'tab_switch':
      case 'window_blur':
        return 'badge badge-warning';
      case 'fullscreen_exit':
      case 'app_launched':
      case 'network_disconnected':
        return 'badge badge-danger';
      case 'window_focus':
      case 'heartbeat':
      case 'network_reconnected':
        return 'badge badge-success';
      default:
        return 'badge badge-info';
    }
  };

  // Metrics calculation using actual backend data
  const totalExams = exams.length;
  const activeExams = exams.filter((e) => e.status === 'active').length;
  const unresolvedAlerts = alerts.filter((a) => a.status === 'unresolved').length;
  const onlineStudents = students.filter((s) => s.connection_status === 'online').length;

  const filteredEvents = events.filter((ev) => {
    if (eventFilter === 'all') return true;
    return ev.event_type === eventFilter;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      {/* Top Welcome & Actions Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-main)', lineHeight: 1.2 }}>
            Welcome, {user?.name || 'Instructor'}
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.25rem' }}>
            Classroom overview and real-time examination supervision console.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadDashboardData}
            title="Refresh dashboard data"
          >
            <RefreshCw size={15} />
            <span className="hide-on-mobile">Refresh</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              const now = new Date();
              const end = new Date(now.getTime() + 60 * 60 * 1000);
              setNewExam({
                title: '',
                duration: 60,
                start_time: formatDatetimeLocal(now),
                end_time: formatDatetimeLocal(end),
              });
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} />
            <span>New Examination</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: '0.85rem 1.25rem',
            borderRadius: '6px',
            background: 'var(--danger-light)',
            color: 'var(--danger-text)',
            fontSize: '0.875rem',
            border: '1px solid #ffcdd2',
          }}
        >
          {error}
        </div>
      )}

      {/* FOUR COMPACT SUMMARY CARDS (Strict Rule C Requirement) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
        {/* 1. Active Examinations */}
        <StatCard
          title="Active Examinations"
          value={activeExams}
          icon={Radio}
          description={`${totalExams} total exams in system`}
          color="var(--primary)"
          bgIcon="var(--primary-light)"
        />

        {/* 2. Monitored Students */}
        <StatCard
          title="Monitored Students"
          value={students.length}
          icon={Users}
          description={`${onlineStudents} currently connected`}
          color="var(--primary)"
          bgIcon="var(--primary-light)"
        />

        {/* 3. Connected Workstations */}
        <StatCard
          title="Connected Workstations"
          value={onlineStudents}
          icon={Laptop}
          description="Active device heartbeats"
          color="var(--success)"
          bgIcon="var(--success-light)"
        />

        {/* 4. Unresolved Alerts */}
        <StatCard
          title="Unresolved Alerts"
          value={unresolvedAlerts}
          icon={AlertTriangle}
          description="Pending instructor review"
          color="var(--danger)"
          bgIcon="var(--danger-light)"
        />
      </div>

      {/* Main Examination Session Workspace Card */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'var(--primary-light)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Monitor size={20} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                  Active Examination Room
                </h2>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.15rem 0.55rem',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    background: connectionStatus === 'connected' ? 'var(--success-light)' : 'var(--danger-light)',
                    color: connectionStatus === 'connected' ? 'var(--success-text)' : 'var(--danger-text)',
                  }}
                >
                  <span className={`status-dot ${connectionStatus === 'connected' ? 'online' : 'offline'}`} />
                  <span>
                    {connectionStatus === 'connected'
                      ? 'Live Stream Connected'
                      : connectionStatus === 'connecting'
                      ? 'Connecting...'
                      : 'Channel Standby'}
                  </span>
                </div>
              </div>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Real-time examination streaming from connected student workstations
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <label htmlFor="dash_exam_select" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap' }}>
              Select Session:
            </label>
            <select
              id="dash_exam_select"
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="form-control"
              style={{ minWidth: '220px', fontSize: '0.85rem' }}
            >
              {exams.length === 0 && <option value="">No examinations available</option>}
              {exams.map((exam) => {
                const id = exam.id || exam._id;
                return (
                  <option key={id} value={id}>
                    {exam.title} ({exam.status?.toUpperCase()})
                  </option>
                );
              })}
            </select>

            {selectedExamId && (
              <Link
                to={`/teacher/monitoring?exam_id=${selectedExamId}`}
                className="btn btn-primary btn-sm"
                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', whiteSpace: 'nowrap' }}
              >
                <span>Enter Live Classroom</span>
                <ArrowRight size={14} />
              </Link>
            )}
          </div>
        </div>

        {/* Connected Student Workstations Overview */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Active Student Workstations ({students.length})
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Auto-discovers examinee laptop connections
            </span>
          </div>

          {students.length === 0 ? (
            <div style={{ padding: '2rem 1rem', borderRadius: '8px', background: 'var(--bg-page)', border: '1px dashed var(--border-color)', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              <Laptop size={32} style={{ opacity: 0.35, marginBottom: '0.5rem' }} />
              <p>No student devices currently connected to this examination.</p>
              <span style={{ fontSize: '0.75rem' }}>Students can enter using the exam code from the Student Portal.</span>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '0.85rem' }}>
              {students.map((student) => {
                const sId = student.id || student._id;
                const isOnline = student.connection_status === 'online';

                return (
                  <div
                    key={sId}
                    style={{
                      padding: '0.85rem',
                      borderRadius: '8px',
                      background: '#ffffff',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.4rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {student.student_name}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span className={`status-dot ${isOnline ? 'online' : 'offline'}`} />
                        <span style={{ fontSize: '0.72rem', fontWeight: 600, color: isOnline ? 'var(--success)' : 'var(--text-muted)' }}>
                          {isOnline ? 'Connected' : 'Offline'}
                        </span>
                      </div>
                    </div>

                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Roll / USN: <strong style={{ color: 'var(--text-main)' }}>{student.student_identifier}</strong>
                    </div>

                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <Laptop size={12} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {student.device_name || 'Candidate Laptop'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.72rem', marginTop: '0.2rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Screen Status:</span>
                      <span style={{ fontWeight: 600, color: student.isScreenSharing ? 'var(--success)' : 'var(--text-muted)' }}>
                        {student.isScreenSharing ? 'Sharing Active' : 'Not Shared'}
                      </span>
                    </div>

                    {student.lastEvent && (
                      <div style={{ marginTop: '0.25rem', paddingTop: '0.25rem', borderTop: '1px solid var(--border-color)', fontSize: '0.7rem', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--primary)', fontWeight: 600 }}>
                          {student.lastEvent.event_type}
                        </span>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {student.lastEvent.timestamp ? new Date(student.lastEvent.timestamp).toLocaleTimeString() : 'Recent'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Activity & Infractions Split View */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(340px, 1.4fr) minmax(280px, 1fr)', gap: '1.25rem', marginTop: '0.5rem' }}>
          {/* Activity Panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Activity size={18} color="var(--primary)" />
                <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  Live Telemetry Activity ({filteredEvents.length})
                </span>
              </div>

              {/* Event Filter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Filter size={14} color="var(--text-muted)" />
                <select
                  value={eventFilter}
                  onChange={(e) => setEventFilter(e.target.value)}
                  className="form-control"
                  style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem', width: 'auto' }}
                >
                  <option value="all">All Events</option>
                  <option value="tab_switch">Tab Switch</option>
                  <option value="window_blur">Window Blur</option>
                  <option value="window_focus">Window Focus</option>
                  <option value="app_launched">App Launched</option>
                  <option value="heartbeat">Heartbeat</option>
                  <option value="fullscreen_exit">Fullscreen Exit</option>
                </select>
              </div>
            </div>

            <div
              style={{
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-page)',
                maxHeight: '360px',
                overflowY: 'auto',
                padding: '0.75rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
              }}
            >
              {filteredEvents.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Awaiting student telemetry... Events stream here automatically when examinees work.
                </div>
              ) : (
                filteredEvents.slice(0, 40).map((ev, index) => {
                  const eventId = ev.id || ev._id || index;
                  const student = students.find((s) => (s.id || s._id) === ev.student_id || s.student_identifier === ev.student_id);
                  const studentName = student ? student.student_name : `Student (${ev.student_id?.slice(-6) || 'Unknown'})`;
                  const studentIdentifier = student ? student.student_identifier : ev.student_id;

                  return (
                    <div
                      key={eventId}
                      style={{
                        padding: '0.65rem 0.85rem',
                        borderRadius: '6px',
                        background: '#ffffff',
                        border: '1px solid var(--border-color)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span className={getEventBadgeClass(ev.event_type)}>
                          {ev.event_type}
                        </span>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-main)' }}>
                            {studentName} <span style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-muted)' }}>({studentIdentifier})</span>
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {ev.description || ev.application_name || 'Standard Telemetry Event'}
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block' }}>
                          {ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString() : 'Now'}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Infraction Alerts & Severity Feed */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <AlertTriangle size={18} color="var(--danger)" />
                <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  Infractions & Severity ({alerts.length})
                </span>
              </div>
              <Link
                to="/teacher/alerts"
                style={{ fontSize: '0.78rem', color: 'var(--primary)', textDecoration: 'none', fontWeight: 600 }}
              >
                All Alerts &rarr;
              </Link>
            </div>

            <div
              style={{
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-page)',
                maxHeight: '360px',
                overflowY: 'auto',
                padding: '0.75rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
              }}
            >
              {alerts.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No active infractions reported across examinations.
                </div>
              ) : (
                alerts.slice(0, 30).map((alertItem) => {
                  const alertId = alertItem.id || alertItem._id;
                  const isUnresolved = alertItem.status === 'unresolved';

                  return (
                    <div
                      key={alertId}
                      style={{
                        padding: '0.65rem 0.85rem',
                        borderRadius: '6px',
                        background: '#ffffff',
                        borderLeft: `4px solid ${
                          alertItem.severity === 'critical' || alertItem.severity === 'high' ? 'var(--danger)' : 'var(--warning)'
                        }`,
                        borderTop: '1px solid var(--border-color)',
                        borderRight: '1px solid var(--border-color)',
                        borderBottom: '1px solid var(--border-color)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <StatusBadge status={alertItem.severity} type="severity" />
                          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>
                            {alertItem.alert_type || 'Infraction'}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {alertItem.message || 'Examinee tab/window violation detected'}
                        </span>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          Student: <code>{alertItem.student_id?.slice(-8) || alertItem.student_id}</code> &bull;{' '}
                          {alertItem.timestamp ? new Date(alertItem.timestamp).toLocaleTimeString() : 'Recent'}
                        </div>
                      </div>

                      <div>
                        {isUnresolved ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleAcknowledgeAlert(alertId)}
                            style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem' }}
                          >
                            Ack
                          </button>
                        ) : (
                          <StatusBadge status={alertItem.status} />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Examinations Summary Table Card */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
              Configured Examinations
            </h2>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Manage examination schedules and access codes
            </span>
          </div>
          <Link
            to="/teacher/exams"
            style={{
              fontSize: '0.85rem',
              color: 'var(--primary)',
              fontWeight: 600,
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
            }}
          >
            Manage All <ArrowRight size={14} />
          </Link>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <div className="loading-spinner" />
          </div>
        ) : exams.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-muted)' }}>
            <BookOpen size={40} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
            <p>No examinations found. Schedule your first exam to begin.</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Exam Title</th>
                  <th>Status</th>
                  <th>Duration</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {exams.slice(0, 5).map((exam) => {
                  const examId = exam.id || exam._id;
                  return (
                    <tr key={examId}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{exam.title}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID: {examId}</div>
                      </td>
                      <td>
                        <StatusBadge status={exam.status} />
                      </td>
                      <td>
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>
                          {exam.duration} mins
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <button
                            type="button"
                            className={`btn btn-sm ${selectedExamId === examId ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => setSelectedExamId(examId)}
                            title="Monitor this exam in dashboard"
                          >
                            <Radio size={14} />
                            <span>{selectedExamId === examId ? 'Selected' : 'Select'}</span>
                          </button>
                          <Link
                            to={`/teacher/monitoring?exam_id=${examId}`}
                            className="btn btn-secondary btn-sm"
                            title="Open digital classroom view"
                          >
                            <Eye size={14} />
                          </Link>
                          <Link
                            to={`/teacher/students?exam_id=${examId}`}
                            className="btn btn-secondary btn-sm"
                            title="View registered students"
                          >
                            <Users size={14} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Schedule Exam Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Schedule Examination">
        <form onSubmit={handleCreateExam} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="dash_modal_title">
              Examination Title
            </label>
            <input
              id="dash_modal_title"
              type="text"
              required
              minLength={2}
              maxLength={200}
              placeholder="e.g. CS101: Midterm Examination"
              value={newExam.title}
              onChange={(e) => setNewExam({ ...newExam, title: e.target.value })}
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="dash_modal_duration">
              Duration (minutes)
            </label>
            <input
              id="dash_modal_duration"
              type="number"
              min="1"
              max="600"
              required
              value={newExam.duration}
              onChange={(e) => setNewExam({ ...newExam, duration: e.target.value })}
              className="form-control"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="dash_modal_start">
                Start Time
              </label>
              <input
                id="dash_modal_start"
                type="datetime-local"
                value={newExam.start_time}
                onChange={(e) => setNewExam({ ...newExam, start_time: e.target.value })}
                className="form-control"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="dash_modal_end">
                End Time
              </label>
              <input
                id="dash_modal_end"
                type="datetime-local"
                value={newExam.end_time}
                onChange={(e) => setNewExam({ ...newExam, end_time: e.target.value })}
                className="form-control"
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Creating...' : 'Create Examination'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default TeacherDashboard;
