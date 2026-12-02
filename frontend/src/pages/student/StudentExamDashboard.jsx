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
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '880px', margin: '0 auto', width: '100%' }}>
      {/* Active Exam Status Header */}
      <Card
        style={{
          padding: '1.25rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              background: '#EFF6FF',
              border: '1px solid #BFDBFE',
              color: '#2563EB',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <ShieldCheck size={22} />
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.15rem', fontWeight: 600, color: '#0F172A', margin: 0 }}>
                Active Examination Session
              </h1>
              <StatusBadge status="online" label="Proctored" />
              {isSharingScreen && (
                <Badge variant="success" dotClass="status-dot online">
                  Screen Sharing Active
                </Badge>
              )}
              {isSharingCamera && (
                <Badge variant="success" dotClass="status-dot online">
                  Camera Active
                </Badge>
              )}
            </div>
            <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '0.25rem' }}>
              Candidate: <strong style={{ color: '#0F172A' }}>{session.studentName}</strong> ({session.studentIdentifier}) &bull; Exam Code:{' '}
              <code style={{ fontWeight: 600, color: '#2563EB', fontSize: '0.84rem', background: '#EFF6FF', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>
                {session.examCode || 'N/A'}
              </code>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          {/* Native Screen Share Button */}
          <Button
            type="button"
            variant={isSharingScreen ? 'danger' : 'secondary'}
            size="sm"
            onClick={handleToggleScreenShare}
            title={isSharingScreen ? 'Stop screen sharing' : 'Share your screen for proctoring verification'}
          >
            {isSharingScreen ? <VideoOff size={15} /> : <Video size={15} />}
            <span>{isSharingScreen ? 'Stop Screen' : 'Share Screen'}</span>
          </Button>

          {/* Native Webcam Share Button */}
          <Button
            type="button"
            variant={isSharingCamera ? 'danger' : 'secondary'}
            size="sm"
            onClick={handleToggleCamera}
            title={isSharingCamera ? 'Stop camera proctoring' : 'Enable your camera for candidate monitoring'}
          >
            {isSharingCamera ? <CameraOff size={15} /> : <Camera size={15} />}
            <span>{isSharingCamera ? 'Stop Camera' : 'Share Camera'}</span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={toggleFullscreen}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span>{isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
          </Button>

          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={handleFinishExam}
          >
            <LogOut size={15} />
            <span>Finish &amp; Submit</span>
          </Button>
        </div>
      </Card>

      {screenShareError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            background: '#FEF2F2',
            color: '#991B1B',
            fontSize: '0.85rem',
            border: '1px solid #FECACA',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{screenShareError}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss screen share error"
            onClick={() => setScreenShareError('')}
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'inherit', padding: '0.2rem' }}
          >
            &times;
          </button>
        </div>
      )}

      {cameraError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            background: '#FEF2F2',
            color: '#991B1B',
            fontSize: '0.85rem',
            border: '1px solid #FECACA',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{cameraError}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss camera error"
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
            background: '#EFF6FF',
            border: '1px solid #BFDBFE',
            fontSize: '0.85rem',
            color: '#1E40AF',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Video size={17} color="#2563EB" />
            <span>
              <strong>Screen sharing active:</strong> Your approved screen or window is visible to the instructor.
            </span>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={handleToggleScreenShare}>
            Stop Sharing
          </Button>
        </div>
      )}

      {/* Live Camera Self-Preview Box */}
      {isSharingCamera && cameraStream && (
        <Card
          style={{
            padding: '0.85rem 1.25rem',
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
                borderRadius: '8px',
                overflow: 'hidden',
                background: '#0F172A',
                position: 'relative',
                flexShrink: 0,
                border: '1px solid #CBD5E1',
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
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <Badge variant="success" dotClass="status-dot online">
                  Camera Active
                </Badge>
                <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#0F172A' }}>
                  Webcam Monitoring Self-Preview
                </span>
              </div>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem', color: '#475569' }}>
                Your instructor receives this live camera stream. Keep your face centered in the frame.
              </p>
            </div>
          </div>

          <Button type="button" variant="secondary" size="sm" onClick={handleToggleCamera}>
            Turn Off Camera
          </Button>
        </Card>
      )}

      {/* Examination Questions Assessment Workspace */}
      <Card style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div style={{ borderBottom: '1px solid #E2E8F0', paddingBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 600, color: '#0F172A', marginBottom: '0.25rem', marginTop: 0 }}>
            {examPaper?.title || 'Examination Assessment Paper'}
          </h2>
          <p style={{ fontSize: '0.86rem', color: '#475569', margin: 0 }}>
            {examPaper?.subject ? `Subject: ${examPaper.subject} • ` : ''}Complete the assessment questions below. Your session is monitored for integrity compliance.
          </p>
        </div>

        <form onSubmit={handleSaveAnswers} style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
          {examPaper?.questions && examPaper.questions.length > 0 ? (
            examPaper.questions.map((q, qIdx) => (
              <div
                key={q.index ?? qIdx}
                style={{ padding: '1.25rem', borderRadius: '8px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}
              >
                <p style={{ fontWeight: 600, fontSize: '0.94rem', color: '#0F172A', marginBottom: '0.85rem', marginTop: 0, whiteSpace: 'pre-line', lineHeight: 1.55 }}>
                  {qIdx + 1}. {q.question}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.88rem' }}>
                  {(q.options || []).map((opt, optIdx) => {
                    const isChecked = mcqAnswers[qIdx] === optIdx;
                    return (
                      <label
                        key={optIdx}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.6rem',
                          cursor: 'pointer',
                          padding: '0.5rem 0.7rem',
                          borderRadius: '8px',
                          background: isChecked ? '#EFF6FF' : '#FFFFFF',
                          border: `1px solid ${isChecked ? '#93C5FD' : '#E2E8F0'}`,
                          color: '#0F172A',
                        }}
                      >
                        <input
                          type="radio"
                          name={`mcq_${qIdx}`}
                          value={optIdx}
                          checked={isChecked}
                          onChange={() => setMcqAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                        />
                        <span>
                          <strong>{OPTION_LETTERS[optIdx] || optIdx + 1}.</strong> {opt}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            <>
              {/* Question 1 */}
              <div style={{ padding: '1.25rem', borderRadius: '8px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <p style={{ fontWeight: 600, fontSize: '0.94rem', color: '#0F172A', marginBottom: '0.85rem', marginTop: 0 }}>
                  1. Which HTTP status code represents a successful REST API request according to RFC standards?
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.88rem' }}>
                  {['200 OK', '404 Not Found', '500 Server Error', '301 Moved'].map((opt) => (
                    <label
                      key={opt}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.55rem',
                        cursor: 'pointer',
                        padding: '0.45rem 0.65rem',
                        borderRadius: '8px',
                        background: examAnswers.q1 === opt ? '#EFF6FF' : '#FFFFFF',
                        border: `1px solid ${examAnswers.q1 === opt ? '#93C5FD' : '#E2E8F0'}`,
                      }}
                    >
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
              <div style={{ padding: '1.25rem', borderRadius: '8px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <p style={{ fontWeight: 600, fontSize: '0.94rem', color: '#0F172A', marginBottom: '0.85rem', marginTop: 0 }}>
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
              <div style={{ padding: '1.25rem', borderRadius: '8px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <p style={{ fontWeight: 600, fontSize: '0.94rem', color: '#0F172A', marginBottom: '0.85rem', marginTop: 0 }}>
                  3. What security mechanism prevents unauthorized examinees from accessing teacher live endpoints?
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.88rem' }}>
                  {['JWT Bearer Authorization', 'Cleartext cookies', 'Open CORS headers', 'Query strings'].map((opt) => (
                    <label
                      key={opt}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.55rem',
                        cursor: 'pointer',
                        padding: '0.45rem 0.65rem',
                        borderRadius: '8px',
                        background: examAnswers.q3 === opt ? '#EFF6FF' : '#FFFFFF',
                        border: `1px solid ${examAnswers.q3 === opt ? '#93C5FD' : '#E2E8F0'}`,
                      }}
                    >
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
                color: '#166534',
                fontWeight: 600,
                padding: '0.6rem 0.85rem',
                background: '#F0FDF4',
                border: '1px solid #BBF7D0',
                borderRadius: '8px',
              }}
            >
              <CheckCircle size={16} color="#16A34A" />
              <span>{savedStatus}</span>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <Button type="submit" variant="secondary" size="md">
              Save Draft
            </Button>
            <Button type="button" variant="primary" size="md" onClick={handleFinishExam}>
              Submit Final Exam
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default StudentExamDashboard;
