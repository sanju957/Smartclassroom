import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Maximize2,
  Minimize2,
  LogOut,
  CheckCircle,
  Video,
  VideoOff,
  Camera,
  CameraOff,
  AlertCircle,
} from 'lucide-react';
import { useStudent } from '../../context/StudentContext';
import examService from '../../services/examService';
import StatusBadge from '../../components/common/StatusBadge';
import screenShareService from '../../services/screenShareService';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export const StudentExamDashboard = () => {
  const navigate = useNavigate();
  const { session, isInExam, recordEvent, leaveExam } = useStudent();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [screenShareStatus, setScreenShareStatus] = useState('idle'); // 'idle' | 'active' | 'stopped'
  const [screenShareError, setScreenShareError] = useState('');

  // Camera stream state
  const [isSharingCamera, setIsSharingCamera] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('idle'); // 'idle' | 'active' | 'stopped'
  const [cameraError, setCameraError] = useState('');
  const [cameraStream, setCameraStream] = useState(null);
  const cameraVideoRef = useRef(null);

  const [examPaper, setExamPaper] = useState(null);
  const [mcqAnswers, setMcqAnswers] = useState({});
  const [examAnswers, setExamAnswers] = useState({ q1: '', q2: '', q3: '' });
  const [savedStatus, setSavedStatus] = useState('');

  // Telemetry throttle ref to prevent event floods
  const lastEventTimeRef = useRef({});

  // Fetch sanitized exam paper (answers & explanations stripped server-side)
  useEffect(() => {
    if (!session?.examId) return;
    let active = true;
    examService
      .getExamPaper(session.examId)
      .then((paper) => {
        if (active && paper) setExamPaper(paper);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [session?.examId]);

  // Redirect if not in exam
  useEffect(() => {
    if (!isInExam) {
      navigate('/student/join', { replace: true });
    }
  }, [isInExam, navigate]);

  // Safe wrapper for recording telemetry
  const logTelemetry = async (type, desc, appName = 'Student Client') => {
    const now = Date.now();
    // Throttle same event type to max once every 2 seconds
    if (lastEventTimeRef.current[type] && now - lastEventTimeRef.current[type] < 2000) {
      return;
    }
    lastEventTimeRef.current[type] = now;

    try {
      await recordEvent(type, desc, appName);
    } catch (err) {
      console.warn('Telemetry dispatch error:', err);
    }
  };

  // Automated Background Telemetry Listeners
  useEffect(() => {
    if (!session?.deviceId) return;

    // Initial heartbeat
    logTelemetry('heartbeat', 'Exam environment initialized and connected');

    // Periodic keepalive heartbeat every 30 seconds
    const heartbeatInterval = setInterval(() => {
      logTelemetry('heartbeat', 'Periodic device keepalive');
    }, 30000);

    // Tab switch listener
    const handleVisibilityChange = () => {
      if (document.hidden) {
        logTelemetry('tab_switch', 'Browser tab lost visibility / switched tab');
      } else {
        logTelemetry('window_focus', 'Browser tab returned to active view');
      }
    };

    // Window blur & focus listeners
    const handleBlur = () => {
      logTelemetry('window_blur', 'Window lost focus / switched application window');
    };

    const handleFocus = () => {
      logTelemetry('window_focus', 'Window regained focus');
    };

    // Fullscreen exit listener
    const handleFullscreenChange = () => {
      const active = !!document.fullscreenElement;
      setIsFullscreen(active);
      if (!active) {
        logTelemetry('fullscreen_exit', 'Exited secure fullscreen examination mode');
      }
    };

    // Network status listeners
    const handleOffline = () => {
      logTelemetry('network_disconnected', 'Client network connection dropped');
    };

    const handleOnline = () => {
      logTelemetry('network_reconnected', 'Client network connection re-established');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      clearInterval(heartbeatInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      // Clean up all active streams (screen & camera) on departure
      screenShareService.stopAll();
    };
  }, [session?.deviceId]);

  // Synchronize local webcam stream with the self-preview video element
  useEffect(() => {
    if (cameraVideoRef.current) {
      if (cameraStream) {
        cameraVideoRef.current.srcObject = cameraStream;
        cameraVideoRef.current.play().catch(() => {});
      } else {
        cameraVideoRef.current.srcObject = null;
      }
    }
  }, [cameraStream]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (err) {
      console.warn('Fullscreen toggle failed:', err);
    }
  };

  const handleToggleScreenShare = async () => {
    setScreenShareError('');

    if (isSharingScreen) {
      screenShareService.stopCapture();
      setIsSharingScreen(false);
      setScreenShareStatus('stopped');
      await logTelemetry('heartbeat', 'Screen sharing stopped by candidate', 'ScreenCapture');
      return;
    }

    try {
      const studentIdentifier = session?.studentIdentifier || session?.deviceId;
      await screenShareService.startCapture({
        examId: session.examId,
        studentId: session.deviceId,
        onEnded: () => {
          setIsSharingScreen(false);
          setScreenShareStatus('stopped');
          logTelemetry('heartbeat', 'Screen sharing stopped by candidate', 'ScreenCapture');
        },
        onStatusChange: (status) => {
          setScreenShareStatus(status);
          if (status === 'stopped') setIsSharingScreen(false);
        },
      });

      setIsSharingScreen(true);
      setScreenShareStatus('active');
      await logTelemetry('heartbeat', `Screen sharing active: Verified by candidate (${studentIdentifier})`, 'ScreenCapture');
    } catch (err) {
      console.warn('Screen share start failed:', err);
      setIsSharingScreen(false);
      setScreenShareStatus('stopped');
      if (err.name !== 'NotAllowedError') {
        setScreenShareError(err.message || 'Unable to start screen sharing.');
      }
    }
  };

  const handleToggleCamera = async () => {
    setCameraError('');

    if (isSharingCamera) {
      screenShareService.stopCamera();
      setIsSharingCamera(false);
      setCameraStream(null);
      setCameraStatus('stopped');
      await logTelemetry('heartbeat', 'Camera monitoring stopped by candidate', 'CameraCapture');
      return;
    }

    try {
      const studentIdentifier = session?.studentIdentifier || session?.deviceId;
      const stream = await screenShareService.startCamera({
        examId: session.examId,
        studentId: session.deviceId,
        onEnded: () => {
          setIsSharingCamera(false);
          setCameraStream(null);
          setCameraStatus('stopped');
          logTelemetry('heartbeat', 'Camera monitoring stopped by candidate', 'CameraCapture');
        },
        onStatusChange: (status) => {
          setCameraStatus(status);
          if (status === 'stopped') {
            setIsSharingCamera(false);
            setCameraStream(null);
          }
        },
      });

      setIsSharingCamera(true);
      setCameraStream(stream);
      setCameraStatus('active');
      await logTelemetry('heartbeat', `Camera monitoring active: Verified by candidate (${studentIdentifier})`, 'CameraCapture');
    } catch (err) {
      console.warn('Camera start failed:', err);
      setIsSharingCamera(false);
      setCameraStream(null);
      setCameraStatus('stopped');
      if (err.name !== 'NotAllowedError') {
        setCameraError(err.message || 'Unable to access camera. Check browser permissions.');
      }
    }
  };

  const handleFinishExam = async () => {
    if (window.confirm('Are you sure you want to conclude and submit your examination?')) {
      screenShareService.stopAll();
      if (session?.examId) {
        try {
          await examService.submitExam(session.examId, {
            student_id: session.deviceId,
            student_name: session.studentName,
            usn: session.studentIdentifier,
            answers: mcqAnswers,
          });
        } catch (err) {
          console.warn('Exam answers submission notice:', err);
        }
      }
      await logTelemetry('heartbeat', 'Examinee concluded testing session');
      await leaveExam();
      navigate('/student/join', { replace: true });
    }
  };

  const handleSaveAnswers = (e) => {
    e.preventDefault();
    setSavedStatus('Draft answers saved locally at ' + new Date().toLocaleTimeString());
    logTelemetry('heartbeat', 'Examinee progress auto-saved');
  };

  if (!session) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '850px', margin: '0 auto', width: '100%' }}>
      {/* Active Exam Status Header */}
      <div
        className="card"
        style={{
          padding: '1.25rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          borderLeft: '5px solid var(--primary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'var(--primary-light)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldCheck size={24} />
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                Active Examination Session
              </h1>
              <StatusBadge status="online" label="Proctored" />
              {isSharingScreen && (
                <span
                  className="badge badge-success"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}
                >
                  <span className="status-dot online" />
                  Screen Sharing Active
                </span>
              )}
              {isSharingCamera && (
                <span
                  className="badge badge-success"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}
                >
                  <span className="status-dot online" />
                  Camera Active
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              Candidate: <strong>{session.studentName}</strong> ({session.studentIdentifier}) &bull; Exam Code: <code style={{ fontWeight: 700, color: 'var(--primary, #4285D4)', fontSize: '0.85rem' }}>{session.examCode || 'N/A'}</code> &bull; Exam ID: <code>{session.examId}</code>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {/* Native Screen Share Button */}
          <button
            type="button"
            className={`btn btn-sm ${isSharingScreen ? 'btn-danger' : 'btn-secondary'}`}
            onClick={handleToggleScreenShare}
            title={isSharingScreen ? 'Stop screen sharing' : 'Share your screen for proctoring verification'}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          >
            {isSharingScreen ? <VideoOff size={15} /> : <Video size={15} />}
            <span>{isSharingScreen ? 'Stop Screen' : 'Share Screen'}</span>
          </button>

          {/* Native Webcam Share Button */}
          <button
            type="button"
            className={`btn btn-sm ${isSharingCamera ? 'btn-danger' : 'btn-secondary'}`}
            onClick={handleToggleCamera}
            title={isSharingCamera ? 'Stop camera proctoring' : 'Enable your camera for candidate monitoring'}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          >
            {isSharingCamera ? <CameraOff size={15} /> : <Camera size={15} />}
            <span>{isSharingCamera ? 'Stop Camera' : 'Share Camera'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={toggleFullscreen}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span>{isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
          </button>

          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={handleFinishExam}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <LogOut size={15} />
            <span>Finish & Submit</span>
          </button>
        </div>
      </div>

      {screenShareError && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            background: 'var(--danger-light)',
            color: 'var(--danger-text, #991b1b)',
            fontSize: '0.85rem',
            border: '1px solid #ffcdd2',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{screenShareError}</span>
          </div>
          <button
            type="button"
            onClick={() => setScreenShareError('')}
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'inherit', padding: '0.2rem' }}
          >
            &times;
          </button>
        </div>
      )}

      {cameraError && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            background: 'var(--danger-light)',
            color: 'var(--danger-text, #991b1b)',
            fontSize: '0.85rem',
            border: '1px solid #ffcdd2',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{cameraError}</span>
          </div>
          <button
            type="button"
            onClick={() => setCameraError('')}
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'inherit', padding: '0.2rem' }}
          >
            &times;
          </button>
        </div>
      )}

      {/* Screen Sharing Active Banner */}
      {isSharingScreen && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.75rem 1.25rem',
            borderRadius: '8px',
            background: 'var(--primary-light)',
            border: '1px solid var(--primary-border)',
            fontSize: '0.85rem',
            color: 'var(--primary-text)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Video size={18} color="var(--primary)" />
            <span>
              <strong>Screen sharing active:</strong> Your approved screen/window is visible to the instructor.
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleToggleScreenShare}
            style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem' }}
          >
            Stop Sharing
          </button>
        </div>
      )}

      {/* Live Camera Self-Preview Box */}
      {isSharingCamera && cameraStream && (
        <div
          className="card"
          style={{
            padding: '0.75rem 1.25rem',
            background: '#ffffff',
            border: '1px solid #c2e7ff',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div
              style={{
                width: '128px',
                height: '76px',
                borderRadius: '6px',
                overflow: 'hidden',
                background: '#0f172a',
                position: 'relative',
                flexShrink: 0,
                border: '1px solid #94a3b8',
              }}
            >
              <video
                ref={cameraVideoRef}
                autoPlay
                playsInline
                muted
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span
                  className="badge badge-success"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem' }}
                >
                  <span className="status-dot online" style={{ width: '6px', height: '6px' }} />
                  Camera Active
                </span>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  Webcam Monitoring Self-Preview
                </span>
              </div>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Your instructor receives this live camera stream. Keep your face centered in the frame.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleToggleCamera}
            style={{ fontSize: '0.75rem', padding: '0.25rem 0.65rem' }}
          >
            Turn Off Camera
          </button>
        </div>
      )}

      {/* Examination Questions Assessment Workspace */}
      <div className="card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.25rem' }}>
            {examPaper?.title || 'Examination Assessment Paper'}
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            {examPaper?.subject ? `Subject: ${examPaper.subject} • ` : ''}Complete the assessment questions below. Your session is monitored for integrity compliance.
          </p>
        </div>

        <form onSubmit={handleSaveAnswers} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {examPaper?.questions && examPaper.questions.length > 0 ? (
            examPaper.questions.map((q, qIdx) => (
              <div
                key={q.index ?? qIdx}
                style={{ padding: '1.25rem', borderRadius: '8px', background: 'var(--bg-surface-alt)', border: '1px solid var(--border-color)' }}
              >
                <p style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-main)', marginBottom: '0.85rem', whiteSpace: 'pre-line' }}>
                  {qIdx + 1}. {q.question}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.875rem' }}>
                  {(q.options || []).map((opt, optIdx) => (
                    <label key={optIdx} style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name={`mcq_${qIdx}`}
                        value={optIdx}
                        checked={mcqAnswers[qIdx] === optIdx}
                        onChange={() => setMcqAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                      />
                      <span>
                        <strong>{OPTION_LETTERS[optIdx] || optIdx + 1}.</strong> {opt}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <>
              {/* Question 1 */}
              <div style={{ padding: '1.25rem', borderRadius: '8px', background: 'var(--bg-surface-alt)', border: '1px solid var(--border-color)' }}>
                <p style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-main)', marginBottom: '0.85rem' }}>
                  1. Which HTTP status code represents a successful REST API request according to RFC standards?
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.875rem' }}>
                  {['200 OK', '404 Not Found', '500 Server Error', '301 Moved'].map((opt) => (
                    <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="q1"
                        value={opt}
                        checked={examAnswers.q1 === opt}
                        onChange={(e) => setExamAnswers({ ...examAnswers, q1: e.target.value })}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Question 2 */}
              <div style={{ padding: '1.25rem', borderRadius: '8px', background: 'var(--bg-surface-alt)', border: '1px solid var(--border-color)' }}>
                <p style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-main)', marginBottom: '0.85rem' }}>
                  2. Explain the purpose of real-time WebSocket communication in proctoring systems:
                </p>
                <textarea
                  rows={3}
                  className="form-control"
                  placeholder="Type your brief answer here..."
                  value={examAnswers.q2}
                  onChange={(e) => setExamAnswers({ ...examAnswers, q2: e.target.value })}
                />
              </div>

              {/* Question 3 */}
              <div style={{ padding: '1.25rem', borderRadius: '8px', background: 'var(--bg-surface-alt)', border: '1px solid var(--border-color)' }}>
                <p style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-main)', marginBottom: '0.85rem' }}>
                  3. What security mechanism prevents unauthorized examinees from accessing teacher live endpoints?
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.875rem' }}>
                  {['JWT Bearer Authorization', 'Cleartext cookies', 'Open CORS headers', 'Query strings'].map((opt) => (
                    <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="q3"
                        value={opt}
                        checked={examAnswers.q3 === opt}
                        onChange={(e) => setExamAnswers({ ...examAnswers, q3: e.target.value })}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          {savedStatus && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.85rem',
                color: 'var(--success)',
                fontWeight: 600,
                padding: '0.5rem 0.75rem',
                background: 'var(--success-light)',
                borderRadius: '6px',
              }}
            >
              <CheckCircle size={16} />
              <span>{savedStatus}</span>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.5rem' }}>
            <button type="submit" className="btn btn-secondary">
              Save Draft
            </button>
            <button type="button" className="btn btn-primary" onClick={handleFinishExam}>
              Submit Final Exam
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StudentExamDashboard;
