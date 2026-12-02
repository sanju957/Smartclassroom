import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Radio,
  Users,
  AlertTriangle,
  Activity,
  CheckCircle,
  Clock,
  Eye,
  RefreshCw,
  Search,
  Filter,
  Maximize2,
  Minimize2,
  Shield,
  Laptop,
  Video,
  VideoOff,
  Monitor,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  Link2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import examService from '../../services/examService';
import alertService from '../../services/alertService';
import { ExamWebSocketClient } from '../../services/websocketService';
import screenShareService from '../../services/screenShareService';
import StatusBadge from '../../components/common/StatusBadge';

// Helper component to reliably attach a student's MediaStream to an isolated video element
const WorkstationTileVideo = ({ stream }) => {
  const videoRef = useRef(null);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    if (stream) {
      videoEl.muted = true;
      videoEl.playsInline = true;
      if (videoEl.srcObject !== stream) {
        videoEl.srcObject = stream;
      }
      videoEl.play().catch(() => {});

      const handleTrackUnmute = () => {
        videoEl.play().catch(() => {});
      };
      const videoTracks = typeof stream.getVideoTracks === 'function' ? stream.getVideoTracks() : [];
      videoTracks.forEach((track) => track.addEventListener('unmute', handleTrackUnmute));

      return () => {
        videoTracks.forEach((track) => track.removeEventListener('unmute', handleTrackUnmute));
      };
    }

    videoEl.srcObject = null;
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      onLoadedMetadata={(e) => e.currentTarget.play().catch(() => {})}
      onCanPlay={(e) => e.currentTarget.play().catch(() => {})}
      style={{ width: '100%', height: '100%', display: 'block', objectFit: 'contain', background: '#0f172a' }}
    />
  );
};

export const LiveMonitoringPage = () => {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedExamId = searchParams.get('exam_id') || '';

  const [exams, setExams] = useState([]);
  const [students, setStudents] = useState([]);
  const [events, setEvents] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('disconnected'); // 'connecting' | 'connected' | 'disconnected'
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [eventFilter, setEventFilter] = useState('all');
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Screen and Camera Sharing states
  const [screenStream, setScreenStream] = useState(null);
  const [studentStreams, setStudentStreams] = useState({}); // { [studentId]: MediaStream } (Screen)
  const [cameraStreams, setCameraStreams] = useState({}); // { [studentId]: MediaStream } (Camera)
  const [screenStatus, setScreenStatus] = useState('waiting'); // 'waiting' | 'active' | 'stopped'
  const [sharingStudentId, setSharingStudentId] = useState(null);
  const [isVideoFullscreen, setIsVideoFullscreen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyCode = (code) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyJoinLink = (code) => {
    const origin = window.location.origin;
    const link = code ? `${origin}/student/join?code=${encodeURIComponent(code)}` : `${origin}/student/join`;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const wsClientRef = useRef(null);
  const screenReceiverRef = useRef(null);
  const videoContainerRef = useRef(null);

  // Fetch Teacher Exams
  useEffect(() => {
    const fetchExams = async () => {
      try {
        const data = await examService.listExams(0, 100);
        const list = Array.isArray(data) ? data : [];
        setExams(list);
        if (!selectedExamId && list.length > 0) {
          const firstId = list[0].id || list[0]._id;
          setSearchParams({ exam_id: firstId }, { replace: true });
        }
      } catch (err) {
        console.error('Failed to fetch exams:', err);
      }
    };
    fetchExams();
  }, []);

  // WebRTC Screen Sharing Subscription for selected exam
  useEffect(() => {
    if (!selectedExamId) return;

    const receiver = screenShareService.subscribeToStudentScreen(
      selectedExamId,
      null, // Listen for all students in this exam session
      {
        onStream: (stream, sId, streamType = 'screen') => {
          if (streamType === 'camera') {
            setCameraStreams((prev) => ({ ...prev, [sId]: stream }));
            setStudents((prev) =>
              prev.map((s) => {
                const id = s.id || s._id;
                if (id === sId || s.student_identifier === sId) {
                  return { ...s, isCameraSharing: true };
                }
                return s;
              })
            );
          } else {
            setStudentStreams((prev) => ({ ...prev, [sId]: stream }));
            setScreenStream(stream);
            setSharingStudentId(sId);
            setScreenStatus('active');
            setStudents((prev) =>
              prev.map((s) => {
                const id = s.id || s._id;
                if (id === sId || s.student_identifier === sId) {
                  return { ...s, isScreenSharing: true };
                }
                return s;
              })
            );
          }
        },
        onStatusChange: (status, sId, streamType = 'screen') => {
          if (status === 'stopped') {
            if (!streamType || streamType === 'camera') {
              setCameraStreams((prev) => {
                const updated = { ...prev };
                if (sId) delete updated[sId];
                return updated;
              });
              setStudents((prev) =>
                prev.map((s) => {
                  const id = s.id || s._id;
                  if (id === sId || s.student_identifier === sId) {
                    return { ...s, isCameraSharing: false };
                  }
                  return s;
                })
              );
            }
            if (!streamType || streamType === 'screen') {
              setStudentStreams((prev) => {
                const updated = { ...prev };
                if (sId) delete updated[sId];
                return updated;
              });
              if (!sId || sharingStudentId === sId) {
                setScreenStream(null);
                setScreenStatus('stopped');
              }
              setStudents((prev) =>
                prev.map((s) => {
                  const id = s.id || s._id;
                  if (id === sId || s.student_identifier === sId) {
                    return { ...s, isScreenSharing: false };
                  }
                  return s;
                })
              );
            }
          } else if (status === 'active') {
            if (streamType === 'screen') {
              setSharingStudentId(sId);
              setScreenStatus('active');
            }
          }
        },
        sendTeacherSignal: (signal) => {
          if (wsClientRef.current) {
            wsClientRef.current.send(signal);
          }
        },
      }
    );

    screenReceiverRef.current = receiver;

    return () => {
      if (receiver && typeof receiver.cleanup === 'function') {
        receiver.cleanup();
      }
      screenReceiverRef.current = null;
      setScreenStream(null);
      setStudentStreams({});
      setCameraStreams({});
      setScreenStatus('waiting');
    };
  }, [selectedExamId]);

  // When selectedExamId or token changes, fetch initial data and connect WebSocket
  useEffect(() => {
    if (!selectedExamId) return;

    let isMounted = true;
    setLoadingInitial(true);

    const initExamData = async () => {
      try {
        const [studentsData, eventsData, alertsData] = await Promise.all([
          examService.listExamStudents(selectedExamId).catch(() => []),
          examService.listExamEvents(selectedExamId, 0, 100).catch(() => []),
          examService.listExamAlerts(selectedExamId, null, null, 0, 50).catch(() => []),
        ]);

        if (isMounted) {
          const studentList = Array.isArray(studentsData) ? studentsData : [];
          setStudents(studentList);
          setEvents(Array.isArray(eventsData) ? eventsData : []);
          setAlerts(Array.isArray(alertsData) ? alertsData : []);
          setLoadingInitial(false);

          // Check if any recent event indicates screen sharing
          const recentScreenEvt = (Array.isArray(eventsData) ? eventsData : []).find(
            (e) => e.application_name === 'ScreenCapture'
          );
          if (recentScreenEvt) {
            if (recentScreenEvt.description?.includes('active')) {
              setScreenStatus('active');
              setSharingStudentId(recentScreenEvt.student_id);
            } else if (recentScreenEvt.description?.includes('stopped')) {
              setScreenStatus('stopped');
            }
          }
        }
      } catch (err) {
        console.error('Failed to load initial exam live data:', err);
        if (isMounted) setLoadingInitial(false);
      }
    };

    initExamData();

    // Clean up existing WebSocket if any
    if (wsClientRef.current) {
      wsClientRef.current.disconnect();
      wsClientRef.current = null;
    }

    if (token) {
      const client = new ExamWebSocketClient(selectedExamId, token, {
        onStatusChange: (status) => {
          if (isMounted) {
            setConnectionStatus(status);
            if (status === 'connected') {
              // Trigger request_offer to all sharing students once WebSocket reaches connected
              screenReceiverRef.current?.requestOffers();
            }
          }
        },
        onMessage: (msg) => {
          if (!isMounted) return;

          // 1. Live Monitoring Telemetry Event
          if ((msg?.event === 'monitoring_event' || msg?.type === 'event' || msg?.type === 'monitoring_event') && msg?.data) {
            const newEvent = msg.data;
            setEvents((prev) => [newEvent, ...prev.slice(0, 199)]);

            // Check if this is a screen capture telemetry status update
            if (newEvent.application_name === 'ScreenCapture') {
              if (newEvent.description?.includes('active')) {
                setScreenStatus('active');
                setSharingStudentId(newEvent.student_id);
              } else if (newEvent.description?.includes('stopped')) {
                setScreenStatus('stopped');
                setScreenStream(null);
              }
            }

            const isScreenEvt = newEvent.application_name === 'ScreenCapture';
            const isScreenActive = isScreenEvt && newEvent.description?.includes('active');
            const isScreenStopped = isScreenEvt && newEvent.description?.includes('stopped');

            const isCameraEvt = newEvent.application_name === 'CameraCapture';
            const isCameraActive = isCameraEvt && newEvent.description?.includes('active');
            const isCameraStopped = isCameraEvt && newEvent.description?.includes('stopped');

            // Update student's last active state if matched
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
                    isCameraSharing: isCameraActive ? true : isCameraStopped ? false : s.isCameraSharing,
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

          // 5. Server-relayed WebRTC screen share signaling from student
          if (msg?.event === 'webrtc_signal' && msg?.data) {
            screenReceiverRef.current?.handleRemoteSignal(msg.data);
          }
        },
        onError: (err) => {
          console.warn('Live Monitoring WebSocket error:', err);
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

  const toggleFullscreenVideo = () => {
    if (!videoContainerRef.current) return;
    if (!document.fullscreenElement) {
      videoContainerRef.current.requestFullscreen().catch(() => {});
      setIsVideoFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsVideoFullscreen(false);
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
      case 'student_joined':
      case 'window_focus':
      case 'heartbeat':
      case 'network_reconnected':
        return 'badge badge-success';
      default:
        return 'badge badge-info';
    }
  };

  const formatEventLabel = (type) => {
    switch (type) {
      case 'tab_switch': return 'Tab switched';
      case 'fullscreen_exit': return 'Fullscreen exited';
      case 'window_blur': return 'Window lost focus';
      case 'window_focus': return 'Window focused';
      case 'student_joined': return 'Student connected';
      case 'network_disconnected': return 'Student disconnected';
      case 'heartbeat': return 'Device keepalive';
      case 'app_launched': return 'Application launch';
      default: return type ? type.replace(/_/g, ' ') : 'Activity event';
    }
  };

  // Student workstation status determination (Green: Connected, Grey: Offline, Orange: Warning, Red: Alert)
  const getStudentStatusInfo = (student) => {
    const sId = student.id || student._id;
    const studentAlerts = alerts.filter(
      (a) => a.student_id === sId || a.student_id === student.student_identifier
    );
    const hasUnresolvedCritical = studentAlerts.some(
      (a) => a.status === 'unresolved' && (a.severity === 'critical' || a.severity === 'high')
    );
    const hasUnresolvedWarning = studentAlerts.some(
      (a) => a.status === 'unresolved' && (a.severity === 'medium' || a.severity === 'low')
    );

    if (hasUnresolvedCritical) {
      return { label: 'Alert', color: 'var(--danger)', dotClass: 'status-dot alert', badgeClass: 'badge badge-danger' };
    }
    if (hasUnresolvedWarning || (student.lastEvent?.event_type === 'tab_switch' || student.lastEvent?.event_type === 'window_blur')) {
      return { label: 'Warning', color: 'var(--warning)', dotClass: 'status-dot warning', badgeClass: 'badge badge-warning' };
    }
    if (student.connection_status === 'online') {
      return { label: 'Connected', color: 'var(--success)', dotClass: 'status-dot online', badgeClass: 'badge badge-success' };
    }
    return { label: 'Offline', color: '#94a3b8', dotClass: 'status-dot offline', badgeClass: 'badge badge-neutral' };
  };

  const selectedExam = exams.find((e) => (e.id || e._id) === selectedExamId);

  // Identify student currently sharing screen or selected
  const displayStudentId = selectedStudentId || sharingStudentId;
  const sharingStudent = students.find(
    (s) => (s.id || s._id) === displayStudentId || s.student_identifier === displayStudentId
  ) || students.find(
    (s) => (s.id || s._id) === sharingStudentId || s.student_identifier === sharingStudentId
  );

  // Compute currently focused screen and camera streams based on selected student or active feeds
  const focusedScreen = selectedStudentId
    ? (studentStreams[selectedStudentId] || (sharingStudent ? studentStreams[sharingStudent.student_identifier] : null))
    : (displayStudentId ? (studentStreams[displayStudentId] || studentStreams[sharingStudent?.student_identifier]) : null) || screenStream;
  const focusedCamera = (displayStudentId ? (cameraStreams[displayStudentId] || cameraStreams[sharingStudent?.student_identifier]) : null) || (!selectedStudentId && sharingStudentId ? cameraStreams[sharingStudentId] : null);
  const focusedStream = focusedScreen || focusedCamera;

  // Filter students by search term
  const filteredStudents = students.filter((s) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      (s.student_name && s.student_name.toLowerCase().includes(term)) ||
      (s.student_identifier && s.student_identifier.toLowerCase().includes(term))
    );
  });

  // Filter events
  const filteredEvents = events.filter((ev) => {
    if (eventFilter === 'all') return true;
    return ev.event_type === eventFilter;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Digital Classroom Control Bar */}
      <div
        className="card"
        style={{
          padding: '1rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          background: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div>
            <label htmlFor="exam_select" style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>
              Active Examination Classroom
            </label>
            <select
              id="exam_select"
              value={selectedExamId}
              onChange={(e) => setSearchParams({ exam_id: e.target.value })}
              className="form-control"
              style={{ minWidth: '260px', fontWeight: 600, fontSize: '0.9rem' }}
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
          </div>

          {selectedExam && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
              {selectedExam.exam_code && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: '#e8f0fe', padding: '0.2rem 0.55rem', borderRadius: '6px', border: '1px solid #c2e7ff' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#174ea6' }}>Code:</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.85rem', color: '#1a73e8' }}>
                    {selectedExam.exam_code}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(selectedExam.exam_code)}
                    title="Copy Exam Code"
                    className="btn btn-secondary btn-icon"
                    style={{ width: '22px', height: '22px', padding: 0 }}
                  >
                    {copiedCode ? <Check size={12} color="var(--success)" /> : <Copy size={12} />}
                  </button>
                  {copiedCode && <span style={{ fontSize: '0.72rem', color: 'var(--success)', fontWeight: 600 }}>Copied!</span>}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleCopyJoinLink(selectedExam.exam_code)}
                title="Copy Direct Join Link for Students"
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', whiteSpace: 'nowrap' }}
              >
                {copiedLink ? <Check size={13} color="var(--success)" /> : <Link2 size={13} />}
                <span>{copiedLink ? 'Copied Join Link!' : 'Copy Join Link'}</span>
              </button>

              <span className="badge badge-info">
                Duration: {selectedExam.duration}m
              </span>
              <span className="badge badge-neutral">
                Status: {selectedExam.status}
              </span>
            </div>
          )}
        </div>

        {/* Live Streaming & Roster Counters */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.35rem 0.85rem',
              borderRadius: 'var(--radius-full)',
              background: connectionStatus === 'connected' ? 'var(--success-light)' : 'var(--danger-light)',
              border: `1px solid ${connectionStatus === 'connected' ? '#c8e6c9' : '#ffcdd2'}`,
              fontSize: '0.8rem',
              fontWeight: 600,
              color: connectionStatus === 'connected' ? 'var(--success-text)' : 'var(--danger-text)',
            }}
          >
            <span className={`status-dot ${connectionStatus === 'connected' ? 'online' : 'offline'}`} />
            <span>
              {connectionStatus === 'connected'
                ? 'Classroom Live Feed'
                : connectionStatus === 'connecting'
                ? 'Connecting Hub...'
                : 'Offline'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span className="badge badge-neutral">
              Total Examinees: {students.length}
            </span>
            <span className="badge badge-success">
              Online: {students.filter((s) => s.connection_status === 'online').length}
            </span>
          </div>
        </div>
      </div>

      {/* PROMINENT LIVE SCREEN & CAMERA PREVIEW CARD (Visible whenever a student is selected or sharing) */}
      {(focusedScreen || focusedCamera) && (
        <div
          ref={videoContainerRef}
          className="card"
          style={{
            padding: '1.25rem',
            border: '2px solid var(--primary)',
            background: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  background: 'var(--primary-light)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Video size={18} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                  Live Candidate Supervision Feeds
                </h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Presenter: <strong>{sharingStudent?.student_name || 'Examinee'}</strong> ({sharingStudent?.student_identifier || displayStudentId || 'Verified'}) &bull; Real-Time WebRTC Feeds
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="badge badge-success">
                <CheckCircle2 size={12} /> Active Feeds
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={toggleFullscreenVideo}
                title="Expand Screen Fullscreen"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                {isVideoFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                <span>{isVideoFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
              </button>
            </div>
          </div>

          <div
            style={{
              width: '100%',
              minHeight: '380px',
              borderRadius: '8px',
              overflow: 'hidden',
              background: '#0f172a',
              display: 'grid',
              gridTemplateColumns: (focusedScreen && focusedCamera) ? '2fr 1fr' : '1fr',
              gap: '6px',
              padding: '6px',
            }}
          >
            {focusedScreen && (
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '100%',
                  minHeight: '340px',
                  background: '#000000',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <WorkstationTileVideo stream={focusedScreen} />
                <div
                  style={{
                    position: 'absolute',
                    top: '8px',
                    left: '8px',
                    padding: '0.2rem 0.5rem',
                    borderRadius: '4px',
                    background: 'rgba(46, 125, 50, 0.9)',
                    color: '#ffffff',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                  }}
                >
                  <span className="status-dot online" style={{ width: '6px', height: '6px' }} />
                  Candidate Screen
                </div>
              </div>
            )}

            {focusedCamera && (
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '100%',
                  minHeight: '340px',
                  background: '#000000',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <WorkstationTileVideo stream={focusedCamera} />
                <div
                  style={{
                    position: 'absolute',
                    top: '8px',
                    left: '8px',
                    padding: '0.2rem 0.5rem',
                    borderRadius: '4px',
                    background: 'rgba(30, 64, 175, 0.9)',
                    color: '#ffffff',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                  }}
                >
                  <Video size={12} />
                  Candidate Webcam
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Classroom Layout: Student Workstations Grid (Left) + Live Monitoring Panel (Right) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(380px, 1.8fr) minmax(320px, 1fr)', gap: '1.5rem', alignItems: 'start' }}>
        {/* Left Area: Digital Examination Classroom Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="card" style={{ padding: '1.25rem' }}>
            {/* Classroom Header & Search Filter */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                  Classroom Workstations ({students.length})
                </h2>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Google Meet inspired supervision tiles for each candidate
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    placeholder="Search candidate / USN..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="form-control"
                    style={{ fontSize: '0.8rem', padding: '0.35rem 0.65rem', paddingLeft: '1.8rem', width: '200px' }}
                  />
                  <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: '0.6rem', top: '50%', transform: 'translateY(-50%)' }} />
                </div>

                {selectedStudentId && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setSelectedStudentId(null)}
                    style={{ fontSize: '0.75rem' }}
                  >
                    Clear Filter
                  </button>
                )}
              </div>
            </div>

            {loadingInitial ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '3.5rem' }}>
                <div className="loading-spinner" />
              </div>
            ) : filteredStudents.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3.5rem 1.5rem', color: 'var(--text-muted)' }}>
                <Users size={44} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
                <p style={{ fontWeight: 600, color: 'var(--text-main)' }}>No examinees connected yet</p>
                <span style={{ fontSize: '0.8rem' }}>
                  Candidates will appear in the classroom grid once they join using the student portal.
                </span>
              </div>
            ) : (
              /* The Responsive Classroom Workstation Grid */
              <div className="classroom-grid">
                {filteredStudents.map((student) => {
                  const sId = student.id || student._id;
                  const isSelected = selectedStudentId === sId;
                  const statusInfo = getStudentStatusInfo(student);
                  const thisScreen = studentStreams[sId] || studentStreams[student.student_identifier] || ((sharingStudentId === sId || sharingStudentId === student.student_identifier) ? screenStream : null);
                  const thisCamera = cameraStreams[sId] || cameraStreams[student.student_identifier];
                  const hasScreen = Boolean(thisScreen);
                  const hasCamera = Boolean(thisCamera);
                  const isScreenSharing = hasScreen || Boolean(student.isScreenSharing);
                  const isCameraSharing = hasCamera || Boolean(student.isCameraSharing);
                  const isSharing = isScreenSharing || isCameraSharing;

                  return (
                    <div
                      key={sId}
                      className={`workstation-card ${isSelected ? 'active-selected' : ''}`}
                      onClick={() => setSelectedStudentId(isSelected ? null : sId)}
                      style={{
                        cursor: 'pointer',
                        border: !isSelected
                          ? statusInfo.label === 'Alert'
                            ? '2px solid #DC2626'
                            : statusInfo.label === 'Warning'
                            ? '2px solid #D97706'
                            : undefined
                          : undefined,
                      }}
                    >
                      {/* Top Workstation Display Tile (Google Meet 16:9 Tile) */}
                      <div className="workstation-preview-box">
                        {hasScreen && hasCamera ? (
                          <div style={{ width: '100%', height: '100%', flex: 1, minHeight: 0, position: 'relative' }}>
                            <WorkstationTileVideo stream={thisScreen} />

                            {/* Live Screen Badge Top-Left */}
                            <div
                              style={{
                                position: 'absolute',
                                top: '8px',
                                left: '8px',
                                padding: '0.15rem 0.5rem',
                                borderRadius: '4px',
                                background: 'rgba(21, 128, 61, 0.9)',
                                color: '#ffffff',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                zIndex: 2,
                              }}
                            >
                              <span className="status-dot online" style={{ width: '6px', height: '6px' }} />
                              Live Screen
                            </div>

                            {/* Corner PiP Live Camera Bottom-Right */}
                            <div
                              style={{
                                position: 'absolute',
                                bottom: '8px',
                                right: '8px',
                                width: '78px',
                                height: '50px',
                                borderRadius: '5px',
                                overflow: 'hidden',
                                border: '1.5px solid #ffffff',
                                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.5)',
                                background: '#000000',
                                zIndex: 3,
                              }}
                            >
                              <WorkstationTileVideo stream={thisCamera} />
                              <span
                                style={{
                                  position: 'absolute',
                                  top: '2px',
                                  left: '2px',
                                  fontSize: '0.55rem',
                                  fontWeight: 700,
                                  background: 'rgba(0, 0, 0, 0.75)',
                                  color: '#ffffff',
                                  padding: '0.05rem 0.25rem',
                                  borderRadius: '3px',
                                }}
                              >
                                Cam
                              </span>
                            </div>
                          </div>
                        ) : hasCamera && !hasScreen ? (
                          <div style={{ width: '100%', height: '100%', flex: 1, minHeight: 0, position: 'relative' }}>
                            <WorkstationTileVideo stream={thisCamera} />

                            <div
                              style={{
                                position: 'absolute',
                                top: '8px',
                                right: '8px',
                                padding: '0.15rem 0.5rem',
                                borderRadius: '4px',
                                background: 'rgba(21, 128, 61, 0.9)',
                                color: '#ffffff',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                zIndex: 2,
                              }}
                            >
                              <Video size={10} />
                              Camera Live
                            </div>

                            <div
                              style={{
                                position: 'absolute',
                                top: '8px',
                                left: '8px',
                                padding: '0.12rem 0.45rem',
                                borderRadius: '4px',
                                background: 'rgba(15, 23, 42, 0.72)',
                                color: '#cbd5e1',
                                fontSize: '0.62rem',
                                zIndex: 2,
                              }}
                            >
                              Screen Not Shared
                            </div>
                          </div>
                        ) : hasScreen && !hasCamera ? (
                          <div style={{ width: '100%', height: '100%', flex: 1, minHeight: 0, position: 'relative' }}>
                            <WorkstationTileVideo stream={thisScreen} />

                            <div
                              style={{
                                position: 'absolute',
                                top: '8px',
                                right: '8px',
                                padding: '0.15rem 0.5rem',
                                borderRadius: '4px',
                                background: 'rgba(21, 128, 61, 0.9)',
                                color: '#ffffff',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                zIndex: 2,
                              }}
                            >
                              <span className="status-dot online" style={{ width: '6px', height: '6px' }} />
                              Live Screen
                            </div>
                          </div>
                        ) : (
                          /* Genuine "Not Shared" Display on Dark-Slate Meet Frame */
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.35rem',
                              color: '#CBD5E1',
                              padding: '1rem',
                              textAlign: 'center',
                            }}
                          >
                            <div
                              style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '50%',
                                background: 'rgba(15, 118, 110, 0.25)',
                                border: '1px solid rgba(153, 246, 228, 0.35)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#99F6E4',
                              }}
                            >
                              <Laptop size={19} />
                            </div>
                            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#F8FAFC' }}>
                              Not Shared
                            </span>
                            <span style={{ fontSize: '0.7rem', color: '#94A3B8' }}>
                              No active screen or camera
                            </span>
                          </div>
                        )}

                        {/* Translucent Bottom-Left Meet Name & USN Pill */}
                        <div className="workstation-name-pill">
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {student.student_name} &middot; {student.student_identifier}
                          </span>
                        </div>
                      </div>

                      {/* Workstation Info & Metadata */}
                      <div className="workstation-info">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                            <div
                              style={{
                                width: '28px',
                                height: '28px',
                                borderRadius: '50%',
                                background: 'var(--primary-light)',
                                color: 'var(--primary)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                flexShrink: 0,
                              }}
                            >
                              {student.student_name ? student.student_name.charAt(0).toUpperCase() : 'S'}
                            </div>
                            <span
                              style={{
                                fontWeight: 700,
                                fontSize: '0.875rem',
                                color: 'var(--text-main)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {student.student_name}
                            </span>
                          </div>

                          <span className={statusInfo.badgeClass}>
                            <span className={statusInfo.dotClass} />
                            {statusInfo.label}
                          </span>
                        </div>

                        {/* Student ID / USN */}
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          USN: <strong style={{ color: 'var(--text-main)' }}>{student.student_identifier}</strong>
                        </div>

                        {/* Device / Browser Info */}
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <Laptop size={12} color="var(--primary)" />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {student.device_name || 'Standard Candidate Workstation'}
                          </span>
                        </div>

                        {/* Monitoring Status & Screen Status */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.72rem', marginTop: '0.2rem', paddingTop: '0.35rem', borderTop: '1px solid var(--border-subtle)' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-muted)' }}>
                            <ShieldCheck size={13} color="var(--primary)" />
                            <span>Proctored</span>
                          </span>

                          <span style={{ fontWeight: 600, color: isSharing ? 'var(--success)' : 'var(--text-muted)' }}>
                            {isScreenSharing && isCameraSharing
                              ? 'Screen + Cam'
                              : isScreenSharing
                              ? 'Screen Active'
                              : isCameraSharing
                              ? 'Camera Active'
                              : 'Not Shared'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Area: Clean Live Monitoring Activity Panel (Rule E Requirement) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Live Telemetry Feed Card */}
          <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', minHeight: '520px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Activity size={18} color="var(--primary)" />
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                    Live Activity Panel
                  </h3>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Actual telemetry received from candidates
                  </span>
                </div>
              </div>

              {/* Event Filter Dropdown */}
              <select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className="form-control"
                style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem', width: 'auto' }}
              >
                <option value="all">All Events</option>
                <option value="tab_switch">Tab Switch</option>
                <option value="fullscreen_exit">Fullscreen Exit</option>
                <option value="student_joined">Student Connected</option>
                <option value="window_blur">Window Blur</option>
                <option value="heartbeat">Heartbeat</option>
              </select>
            </div>

            {/* Event List Container */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
                overflowY: 'auto',
                maxHeight: '440px',
                paddingRight: '0.2rem',
              }}
            >
              {filteredEvents.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
                  <Activity size={36} style={{ opacity: 0.3, marginBottom: '0.5rem' }} />
                  <p style={{ fontSize: '0.85rem' }}>No monitoring events recorded yet.</p>
                  <span style={{ fontSize: '0.75rem' }}>
                    Telemetry streams automatically when students interact with the exam.
                  </span>
                </div>
              ) : (
                filteredEvents.slice(0, 50).map((ev, index) => {
                  const eventId = ev.id || ev._id || index;
                  const student = students.find((s) => (s.id || s._id) === ev.student_id || s.student_identifier === ev.student_id);
                  const studentName = student ? student.student_name : `Student (${ev.student_id?.slice(-6) || 'Candidate'})`;

                  return (
                    <div
                      key={eventId}
                      style={{
                        padding: '0.65rem 0.85rem',
                        borderRadius: '6px',
                        background: 'var(--bg-page)',
                        border: '1px solid var(--border-color)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span className={getEventBadgeClass(ev.event_type)}>
                            {formatEventLabel(ev.event_type)}
                          </span>
                          <span style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-main)' }}>
                            {studentName}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {ev.description || ev.application_name || 'Telemetry signal received'}
                        </span>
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

          {/* Active Infractions Panel */}
          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <AlertTriangle size={16} color="var(--danger)" />
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                  Active Infractions ({alerts.length})
                </h3>
              </div>
              <Link
                to="/teacher/alerts"
                style={{ fontSize: '0.75rem', color: 'var(--primary)', textDecoration: 'none', fontWeight: 600 }}
              >
                Manage &rarr;
              </Link>
            </div>

            {alerts.length === 0 ? (
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center', padding: '1rem 0' }}>
                No active infractions detected. Integrity is clear.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '220px', overflowY: 'auto' }}>
                {alerts.slice(0, 15).map((alert) => {
                  const alertId = alert.id || alert._id;
                  return (
                    <div
                      key={alertId}
                      style={{
                        padding: '0.65rem 0.75rem',
                        borderRadius: '6px',
                        background: '#ffffff',
                        borderLeft: `4px solid ${
                          alert.severity === 'critical' || alert.severity === 'high' ? 'var(--danger)' : 'var(--warning)'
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
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <StatusBadge status={alert.severity} type="severity" />
                          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)' }}>
                            {alert.alert_type}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {alert.message}
                        </span>
                      </div>

                      {alert.status === 'unresolved' && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleAcknowledgeAlert(alertId)}
                          style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem' }}
                        >
                          Ack
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveMonitoringPage;
