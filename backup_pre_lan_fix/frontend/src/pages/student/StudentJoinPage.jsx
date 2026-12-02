import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Laptop, User, Hash, Key, ShieldCheck, AlertCircle, ArrowRight } from 'lucide-react';
import { useStudent } from '../../context/StudentContext';

export const StudentJoinPage = () => {
  const navigate = useNavigate();
  const { joinExam, isSubmitting, error, clearError } = useStudent();

  // Detect basic device name from navigator
  const defaultDevice = typeof navigator !== 'undefined'
    ? `${navigator.userAgent.includes('Chrome') ? 'Chrome' : 'Browser'} on ${navigator.platform || 'Desktop'}`
    : 'Student Workstation';

  const [formData, setFormData] = useState({
    studentName: '',
    studentIdentifier: '',
    deviceName: defaultDevice,
    examId: '',
  });

  const [localError, setLocalError] = useState('');

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (localError) setLocalError('');
    clearError();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (!formData.studentName.trim() || !formData.studentIdentifier.trim() || !formData.examId.trim()) {
      setLocalError('Please complete all required fields.');
      return;
    }

    try {
      await joinExam({
        studentName: formData.studentName,
        studentIdentifier: formData.studentIdentifier,
        deviceName: formData.deviceName,
        examId: formData.examId,
      });

      navigate('/student/dashboard', { replace: true });
    } catch (err) {
      setLocalError(err.problem?.detail || err.message || 'Failed to join examination. Verify the Exam ID.');
    }
  };

  return (
    <div style={{ maxWidth: '520px', margin: '2rem auto' }}>
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <div
          style={{
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            marginBottom: '1rem',
          }}
        >
          <ShieldCheck size={28} />
        </div>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-main)', lineHeight: 1.2 }}>
          Join Examination Room
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.4rem' }}>
          Connect your device to the active proctoring session to take your test.
        </p>
      </div>

      <div className="card" style={{ padding: '2rem' }}>
        {(localError || error) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.75rem',
              padding: '0.85rem 1rem',
              borderRadius: '8px',
              background: 'var(--danger-light)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: 'var(--danger)',
              fontSize: '0.875rem',
              marginBottom: '1.5rem',
            }}
          >
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>{localError || error}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="examId">
              Exam ID (from Instructor)
            </label>
            <div style={{ position: 'relative' }}>
              <Key size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                id="examId"
                name="examId"
                type="text"
                required
                placeholder="Paste the 24-char Exam ID here"
                value={formData.examId}
                onChange={handleChange}
                className="form-control"
                style={{ paddingLeft: '2.5rem', fontFamily: 'monospace' }}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="studentName">
              Full Legal Name
            </label>
            <div style={{ position: 'relative' }}>
              <User size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                id="studentName"
                name="studentName"
                type="text"
                required
                placeholder="e.g. Alex Morgan"
                value={formData.studentName}
                onChange={handleChange}
                className="form-control"
                style={{ paddingLeft: '2.5rem' }}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="studentIdentifier">
              Student ID / Roll Number
            </label>
            <div style={{ position: 'relative' }}>
              <Hash size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                id="studentIdentifier"
                name="studentIdentifier"
                type="text"
                required
                placeholder="e.g. 2026-CS-042"
                value={formData.studentIdentifier}
                onChange={handleChange}
                className="form-control"
                style={{ paddingLeft: '2.5rem' }}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="deviceName">
              Device Identifier
            </label>
            <div style={{ position: 'relative' }}>
              <Laptop size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                id="deviceName"
                name="deviceName"
                type="text"
                required
                placeholder="Workstation / Laptop Name"
                value={formData.deviceName}
                onChange={handleChange}
                className="form-control"
                style={{ paddingLeft: '2.5rem' }}
              />
            </div>
          </div>

          <div style={{ marginTop: '0.5rem', padding: '0.85rem', borderRadius: '8px', background: 'var(--bg-main)', border: '1px solid var(--border-color)', fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
            <span style={{ fontWeight: 600, color: 'var(--text-main)', display: 'block', marginBottom: '0.2rem' }}>
              Proctoring Policy Notice:
            </span>
            By joining, your device connects to the monitoring server. Focus switches, background tabs, and fullscreen exits will be recorded in the live teacher audit log.
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
            style={{ width: '100%', justifyContent: 'center', padding: '0.8rem', marginTop: '0.5rem' }}
          >
            {isSubmitting ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div className="spinner" style={{ width: '18px', height: '18px', borderWidth: '2px' }} />
                <span>Connecting to Exam Server...</span>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>Connect & Enter Exam</span>
                <ArrowRight size={16} />
              </div>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default StudentJoinPage;

