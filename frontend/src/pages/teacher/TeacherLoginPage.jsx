import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { ShieldCheck, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const TeacherLoginPage = () => {
  const [isRegister, setIsRegister] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'teacher',
  });
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/teacher/dashboard';

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (errorMessage) setErrorMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setLoading(true);

    try {
      if (isRegister) {
        if (!formData.name.trim()) {
          throw new Error('Please enter your full name');
        }
        await register({
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password,
          role: 'teacher',
        });
        setSuccessMessage('Account created! Signing you in...');
        await login({
          email: formData.email.trim(),
          password: formData.password,
        });
        navigate(from, { replace: true });
      } else {
        await login({
          email: formData.email.trim(),
          password: formData.password,
        });
        navigate(from, { replace: true });
      }
    } catch (err) {
      setErrorMessage(
        err.problem?.detail ||
        err.data?.detail ||
        err.message ||
        (isRegister ? 'Registration failed. Please try again.' : 'Invalid email or password.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#F0F9FF',
        padding: '2rem 1rem',
      }}
    >
      <div
        style={{
          maxWidth: '420px',
          margin: '3rem auto 0',
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '16px',
          padding: '2rem',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
        }}
      >
        {/* Clean Brand Title */}
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.6rem',
              textDecoration: 'none',
              marginBottom: '0.75rem',
            }}
          >
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '9px',
                background: '#0284C7',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShieldCheck size={20} />
            </div>
            <span style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0F172A' }}>
              ExamGuard
            </span>
          </Link>
        </div>

        {/* Clean Tab Switch */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.35rem',
            padding: '0.25rem',
            borderRadius: '10px',
            background: '#F1F5F9',
            marginBottom: '1.5rem',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setIsRegister(false);
              setErrorMessage('');
            }}
            style={{
              padding: '0.5rem 0.75rem',
              borderRadius: '8px',
              fontSize: '0.86rem',
              fontWeight: 600,
              background: !isRegister ? '#FFFFFF' : 'transparent',
              color: !isRegister ? '#0369A1' : '#475569',
              boxShadow: !isRegister ? '0 1px 2px rgba(15, 23, 42, 0.06)' : 'none',
            }}
          >
            Teacher Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRegister(true);
              setErrorMessage('');
            }}
            style={{
              padding: '0.5rem 0.75rem',
              borderRadius: '8px',
              fontSize: '0.86rem',
              fontWeight: 600,
              background: isRegister ? '#FFFFFF' : 'transparent',
              color: isRegister ? '#0369A1' : '#475569',
              boxShadow: isRegister ? '0 1px 2px rgba(15, 23, 42, 0.06)' : 'none',
            }}
          >
            Create Account
          </button>
        </div>

        {errorMessage && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.6rem',
              padding: '0.75rem 0.9rem',
              borderRadius: '8px',
              background: '#FEE2E2',
              border: '1px solid #FECACA',
              color: '#991B1B',
              fontSize: '0.85rem',
              marginBottom: '1rem',
            }}
          >
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              padding: '0.75rem 0.9rem',
              borderRadius: '8px',
              background: '#DCFCE7',
              border: '1px solid #BBF7D0',
              color: '#166534',
              fontSize: '0.85rem',
              marginBottom: '1rem',
            }}
          >
            <CheckCircle2 size={17} />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {isRegister && (
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="name">
                Full Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                placeholder="Prof. Jane Doe"
                value={formData.name}
                onChange={handleChange}
                className="form-control"
              />
            </div>
          )}

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              placeholder="teacher@university.edu"
              value={formData.email}
              onChange={handleChange}
              className="form-control"
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              placeholder="••••••••••••"
              value={formData.password}
              onChange={handleChange}
              className="form-control"
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            style={{
              width: '100%',
              background: '#0284C7',
              borderColor: '#0284C7',
              color: '#FFFFFF',
              padding: '0.72rem',
              marginTop: '0.35rem',
              fontWeight: 600,
            }}
          >
            {loading ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }} />
                <span>Processing...</span>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span>{isRegister ? 'Create Account' : 'Sign In'}</span>
                <ArrowRight size={16} />
              </div>
            )}
          </button>
        </form>

        <div style={{ marginTop: '1.25rem', textAlign: 'center', fontSize: '0.84rem', color: '#475569' }}>
          <Link to="/student/join" style={{ color: '#0284C7', fontWeight: 600 }}>
            Join as a Student &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
};

export default TeacherLoginPage;
