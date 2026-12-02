import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Monitor,
  Laptop,
  Activity,
  AlertTriangle,
  Lock,
  CheckCircle,
  ArrowRight,
  Eye,
  Radio,
} from 'lucide-react';
import Navbar from '../components/common/Navbar';

export const LandingPage = () => {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-page)' }}>
      <Navbar showTeacherLinks={false} />

      {/* Hero Section */}
      <section style={{ padding: '4rem 1.5rem', textAlign: 'center', background: '#ffffff', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.4rem 1rem',
              borderRadius: '9999px',
              background: 'var(--primary-light)',
              color: 'var(--primary)',
              fontSize: '0.85rem',
              fontWeight: 600,
              marginBottom: '1.5rem',
            }}
          >
            <ShieldCheck size={16} />
            <span>Next-Generation Automated Examination Integrity</span>
          </div>

          <h1 style={{ fontSize: '2.75rem', fontWeight: 800, color: 'var(--text-main)', lineHeight: 1.2, marginBottom: '1.25rem' }}>
            Classroom Examination <br />
            <span style={{ color: 'var(--primary)' }}>Real-Time Monitoring System</span>
          </h1>

          <p style={{ fontSize: '1.15rem', color: 'var(--text-muted)', lineHeight: 1.6, maxWidth: '700px', margin: '0 auto 2.5rem auto' }}>
            Empowering academic institutions with live telemetric surveillance, automated tab-switch detection, instantaneous infraction alerting, and secure WebSocket streaming.
          </p>

          {/* Dual Portal Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '2rem',
              textAlign: 'left',
              marginTop: '1rem',
            }}
          >
            {/* Teacher Console Card */}
            <div
              className="card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '2rem',
                borderTop: '4px solid var(--primary)',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              }}
            >
              <div>
                <div
                  style={{
                    width: '50px',
                    height: '50px',
                    borderRadius: '12px',
                    background: 'var(--primary-light)',
                    color: 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '1.25rem',
                  }}
                >
                  <Monitor size={26} />
                </div>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.5rem' }}>
                  Teacher & Proctor Console
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.5, marginBottom: '1.5rem' }}>
                  Schedule examinations, monitor examinees via live WebSocket telemetry, manage real-time infraction alerts, and generate comprehensive integrity reports.
                </p>
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 2rem 0', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: 'var(--text-main)' }}>
                    <CheckCircle size={16} color="var(--primary)" />
                    Live WebSocket telemetry dashboard
                  </li>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: 'var(--text-main)' }}>
                    <CheckCircle size={16} color="var(--primary)" />
                    Automated severity triage & alerts
                  </li>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: 'var(--text-main)' }}>
                    <CheckCircle size={16} color="var(--primary)" />
                    Device connectivity tracking
                  </li>
                </ul>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <Link
                  to="/teacher/dashboard"
                  className="btn btn-primary"
                  style={{ flex: 1, textDecoration: 'none', justifyContent: 'center' }}
                >
                  <span>Instructor Console</span>
                  <ArrowRight size={16} />
                </Link>
                <Link
                  to="/teacher/login"
                  className="btn btn-secondary"
                  style={{ textDecoration: 'none', justifyContent: 'center' }}
                >
                  <span>Sign In</span>
                </Link>
              </div>
            </div>

            {/* Student Exam Client Card */}
            <div
              className="card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '2rem',
                borderTop: '4px solid #38bdf8',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              }}
            >
              <div>
                <div
                  style={{
                    width: '50px',
                    height: '50px',
                    borderRadius: '12px',
                    background: '#e0f2fe',
                    color: '#0284c7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '1.25rem',
                  }}
                >
                  <Laptop size={26} />
                </div>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.5rem' }}>
                  Student Examinee Portal
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.5, marginBottom: '1.5rem' }}>
                  Enter examination room with your Exam ID and credentials. Connect your device to the active proctoring session with automated compliance verification.
                </p>
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 2rem 0', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: 'var(--text-main)' }}>
                    <CheckCircle size={16} color="#0284c7" />
                    Quick one-step exam registration
                  </li>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: 'var(--text-main)' }}>
                    <CheckCircle size={16} color="#0284c7" />
                    Automatic device & focus telemetry
                  </li>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: 'var(--text-main)' }}>
                    <CheckCircle size={16} color="#0284c7" />
                    Secure browser exam view
                  </li>
                </ul>
              </div>

              <div>
                <Link
                  to="/student/join"
                  className="btn btn-primary"
                  style={{ width: '100%', textDecoration: 'none', justifyContent: 'center', background: '#0284c7' }}
                >
                  <span>Join Examination</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights Section */}
      <section style={{ padding: '3.5rem 1.5rem', maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <h3 style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.5rem' }}>
            Enterprise-Grade Proctoring Architecture
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
            Built on FastAPI, MongoDB, WebSockets, and modern React.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ color: 'var(--primary)' }}><Radio size={24} /></div>
            <h4 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)' }}>Sub-second Live Feeds</h4>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              WebSocket channel streams student events and infractions instantaneously without polling overhead.
            </p>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ color: 'var(--primary)' }}><Eye size={24} /></div>
            <h4 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)' }}>Client Event Telemetry</h4>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Detects tab switching, window blur, app launch, fullscreen exits, and heartbeat signals safely.
            </p>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ color: 'var(--primary)' }}><Lock size={24} /></div>
            <h4 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)' }}>JWT Secure Authentication</h4>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Strict teacher authorization, exam ownership checks, and token expiry tracking.
            </p>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ color: 'var(--primary)' }}><AlertTriangle size={24} /></div>
            <h4 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)' }}>Triage & Incident Management</h4>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Assign severities, acknowledge infractions, resolve issues, and export full audit records.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer
        style={{
          marginTop: 'auto',
          borderTop: '1px solid var(--border-color)',
          padding: '1.5rem',
          textAlign: 'center',
          color: 'var(--text-muted)',
          fontSize: '0.85rem',
          background: 'var(--bg-surface)',
        }}
      >
        <p>
          Classroom Examination Monitoring System &copy; {new Date().getFullYear()} &bull; Professional Edition
        </p>
      </footer>
    </div>
  );
};

export default LandingPage;

