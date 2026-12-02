import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Laptop, User, Hash, Key, ShieldCheck, AlertCircle, ArrowRight, Info } from 'lucide-react';
import { useStudent } from '../../context/StudentContext';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

export const StudentJoinPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { joinExam, isSubmitting, error, clearError } = useStudent();

  // Pre-fill exam code from query params if passed (?code=EG-XXXX or ?exam_code=EG-XXXX)
  const initialCode = (searchParams.get('code') || searchParams.get('exam_code') || '').toUpperCase();
  const initialExamId = searchParams.get('exam_id') || '';

  // Detect basic device name from navigator
  const defaultDevice = typeof navigator !== 'undefined'
    ? `${navigator.userAgent.includes('Chrome') ? 'Chrome' : 'Browser'} on ${navigator.platform || 'Desktop'}`
    : 'Student Workstation';

  const [formData, setFormData] = useState({
    studentName: '',
    studentIdentifier: '',
    deviceName: defaultDevice,
    examCode: initialCode,
    examId: initialExamId,
  });

  const [localError, setLocalError] = useState('');
  const [showIdInput, setShowIdInput] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    // Auto-uppercase exam code as typed
    const formattedValue = name === 'examCode' ? value.toUpperCase() : value;
    setFormData((prev) => ({ ...prev, [name]: formattedValue }));
    if (localError) setLocalError('');
    clearError();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    const hasCode = formData.examCode.trim().length > 0;
    const hasId = formData.examId.trim().length > 0;

    if (!formData.studentName.trim() || !formData.studentIdentifier.trim() || (!hasCode && !hasId)) {
      setLocalError('Please complete all required fields, including the Exam Code.');
      return;
    }

    try {
      await joinExam({
        studentName: formData.studentName,
        studentIdentifier: formData.studentIdentifier,
        deviceName: formData.deviceName,
        examCode: formData.examCode,
        examId: formData.examId,
      });

      navigate('/student/dashboard', { replace: true });
    } catch (err) {
      setLocalError(err.problem?.detail || err.message || 'Failed to join examination. Verify your Exam Code.');
    }
  };

  return (
    <div style={{ maxWidth: '520px', margin: '1rem auto' }}>
      <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
        <div
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '10px',
            background: '#2563EB',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#FFFFFF',
            marginBottom: '0.85rem',
          }}
        >
          <ShieldCheck size={24} />
        </div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600, color: '#0F172A', lineHeight: 1.25, letterSpacing: '-0.02em', margin: 0 }}>
          Join Examination Room
        </h1>
        <p style={{ color: '#475569', fontSize: '0.9rem', marginTop: '0.35rem', marginBottom: 0 }}>
          Connect your device to the proctoring session to begin your examination.
        </p>
      </div>

      <Card style={{ padding: '1.75rem' }}>
        {/* Explanatory Banner */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.7rem',
            padding: '0.85rem 1rem',
            borderRadius: '8px',
            background: '#EFF6FF',
            border: '1px solid #BFDBFE',
            color: '#1E40AF',
            fontSize: '0.85rem',
            marginBottom: '1.35rem',
            lineHeight: 1.5,
          }}
        >
          <Info size={17} style={{ flexShrink: 0, marginTop: '2px', color: '#2563EB' }} />
          <div>
            Enter the <strong>Exam Code</strong> shared by your instructor along with your details to enter the room.
          </div>
        </div>

        {(localError || error) && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.7rem',
              padding: '0.85rem 1rem',
              borderRadius: '8px',
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              color: '#991B1B',
              fontSize: '0.85rem',
              marginBottom: '1.35rem',
            }}
          >
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>{localError || error}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          {/* Prominent Exam Code Input */}
          <div className="form-group">
            <label className="form-label" htmlFor="examCode" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Exam Code (from Instructor)</span>
              <button
                type="button"
                onClick={() => setShowIdInput(!showIdInput)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  fontSize: '0.75rem',
                  color: '#2563EB',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                {showIdInput ? 'Hide Exam ID' : 'Use 24-char Exam ID instead'}
              </button>
            </label>
            <div style={{ position: 'relative' }}>
              <Key size={17} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B', pointerEvents: 'none' }} />
              <input
                id="examCode"
                name="examCode"
                type="text"
                required={!formData.examId}
                placeholder="e.g. EG-4829"
                value={formData.examCode}
                onChange={handleChange}
                className="form-control"
                style={{
                  paddingLeft: '2.45rem',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: '1rem',
                  fontWeight: 600,
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                }}
              />
            </div>
            <span style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.25rem', display: 'block' }}>
              Ask your teacher for the 7-character code (e.g. EG-4829)
            </span>
          </div>

          {/* Optional fallback 24-char Exam ID */}
          {showIdInput && (
            <div className="form-group" style={{ padding: '0.75rem', background: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <label className="form-label" htmlFor="examId" style={{ fontSize: '0.8rem' }}>
                Fallback: 24-character Exam ID
              </label>
              <input
                id="examId"
                name="examId"
                type="text"
                placeholder="Paste the 24-char Exam ID here"
                value={formData.examId}
                onChange={handleChange}
                className="form-control"
                style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '0.8rem' }}
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="studentName">
              Full Legal Name
            </label>
            <div style={{ position: 'relative' }}>
              <User size={17} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B', pointerEvents: 'none' }} />
              <input
                id="studentName"
                name="studentName"
                type="text"
                required
                placeholder="e.g. Alex Morgan"
                value={formData.studentName}
                onChange={handleChange}
                className="form-control"
                style={{ paddingLeft: '2.45rem' }}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="studentIdentifier">
              Student ID / Roll Number
            </label>
            <div style={{ position: 'relative' }}>
              <Hash size={17} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B', pointerEvents: 'none' }} />
              <input
                id="studentIdentifier"
                name="studentIdentifier"
                type="text"
                required
                placeholder="e.g. 2026-CS-042"
                value={formData.studentIdentifier}
                onChange={handleChange}
                className="form-control"
                style={{ paddingLeft: '2.45rem' }}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="deviceName">
              Device Identifier
            </label>
            <div style={{ position: 'relative' }}>
              <Laptop size={17} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B', pointerEvents: 'none' }} />
              <input
                id="deviceName"
                name="deviceName"
                type="text"
                required
                placeholder="Workstation / Laptop Name"
                value={formData.deviceName}
                onChange={handleChange}
                className="form-control"
                style={{ paddingLeft: '2.45rem' }}
              />
            </div>
          </div>

          <div style={{ padding: '0.85rem', borderRadius: '8px', background: '#F8FAFC', border: '1px solid #E2E8F0', fontSize: '0.78rem', color: '#475569', lineHeight: 1.5 }}>
            <span style={{ fontWeight: 600, color: '#0F172A', display: 'block', marginBottom: '0.2rem' }}>
              Proctoring Policy Notice
            </span>
            By joining, your device connects to the monitoring session. Focus switches, background tabs, and fullscreen exits are recorded in the instructor audit log.
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={isSubmitting}
            style={{ width: '100%', marginTop: '0.25rem' }}
          >
            {isSubmitting ? (
              <span>Connecting to Exam Server...</span>
            ) : (
              <>
                <span>Connect &amp; Enter Exam</span>
                <ArrowRight size={16} />
              </>
            )}
          </Button>
        </form>
      </Card>
    </div>
  );
};

export default StudentJoinPage;
