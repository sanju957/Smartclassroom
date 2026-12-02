import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { ShieldCheck, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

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
        background: '#F8FAFC',
        padding: '2rem 1rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Card
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: '2rem',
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
              marginBottom: '0.5rem',
            }}
          >
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: '#2563EB',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShieldCheck size={19} />
            </div>
            <span style={{ fontSize: '1.15rem', fontWeight: 600, color: '#0F172A', letterSpacing: '-0.01em' }}>
              ExamGuard
            </span>
          </Link>
          <p style={{ fontSize: '0.84rem', color: '#475569', margin: 0 }}>
            Sign in to access your instructor proctoring console
          </p>
        </div>

        {/* Clean Tab Switch */}
        <div
          role="tablist"
          aria-label="Account Mode"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.25rem',
            padding: '0.25rem',
            borderRadius: '10px',
            background: '#F1F5F9',
            border: '1px solid #E2E8F0',
            marginBottom: '1.5rem',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isRegister}
            onClick={() => {
              setIsRegister(false);
              setErrorMessage('');
            }}
            style={{
              padding: '0.5rem 0.75rem',
              borderRadius: '8px',
              fontSize: '0.85rem',
              fontWeight: 600,
              background: !isRegister ? '#FFFFFF' : 'transparent',
              color: !isRegister ? '#0F172A' : '#475569',
              boxShadow: !isRegister ? '0 1px 2px rgba(15, 23, 42, 0.06)' : 'none',
            }}
          >
            Teacher Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRegister}
            onClick={() => {
              setIsRegister(true);
              setErrorMessage('');
            }}
            style={{
              padding: '0.5rem 0.75rem',
              borderRadius: '8px',
              fontSize: '0.85rem',
              fontWeight: 600,
              background: isRegister ? '#FFFFFF' : 'transparent',
              color: isRegister ? '#0F172A' : '#475569',
              boxShadow: isRegister ? '0 1px 2px rgba(15, 23, 42, 0.06)' : 'none',
            }}
          >
            Create Account
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.6rem',
              padding: '0.75rem 0.9rem',
              borderRadius: '8px',
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              color: '#991B1B',
              fontSize: '0.84rem',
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
              background: '#F0FDF4',
              border: '1px solid #BBF7D0',
              color: '#166534',
              fontSize: '0.84rem',
              marginBottom: '1rem',
            }}
          >
            <CheckCircle2 size={17} />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {isRegister && (
            <Input
              id="name"
              name="name"
              type="text"
              label="Full Name"
              required
              placeholder="Prof. Jane Doe"
              value={formData.name}
              onChange={handleChange}
            />
          )}

          <Input
            id="email"
            name="email"
            type="email"
            label="Email"
            required
            placeholder="teacher@university.edu"
            value={formData.email}
            onChange={handleChange}
          />

          <Input
            id="password"
            name="password"
            type="password"
            label="Password"
            required
            placeholder="••••••••••••"
            value={formData.password}
            onChange={handleChange}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            style={{ width: '100%', marginTop: '0.25rem' }}
          >
            {!loading && (
              <>
                <span>{isRegister ? 'Create Account' : 'Sign In'}</span>
                <ArrowRight size={16} />
              </>
            )}
            {loading && <span>Processing...</span>}
          </Button>
        </form>

        <div style={{ marginTop: '1.35rem', paddingTop: '1rem', borderTop: '1px solid #E2E8F0', textAlign: 'center', fontSize: '0.84rem', color: '#475569' }}>
          <Link to="/student/join" style={{ color: '#2563EB', fontWeight: 600, textDecoration: 'none' }}>
            Join as a Student &rarr;
          </Link>
        </div>
      </Card>
    </div>
  );
};

export default TeacherLoginPage;
