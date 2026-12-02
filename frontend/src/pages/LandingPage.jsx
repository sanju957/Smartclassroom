import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowRight,
  Monitor,
  Laptop,
  CheckCircle2,
} from 'lucide-react';

export const LandingPage = () => {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#FFFFFF', color: '#0F172A' }}>
      {/* Simple White Top Bar (64px) */}
      <header
        style={{
          height: '64px',
          background: '#FFFFFF',
          borderBottom: '1px solid #E2E8F0',
          position: 'sticky',
          top: 0,
          zIndex: 50,
        }}
      >
        <div
          style={{
            maxWidth: '1120px',
            height: '100%',
            margin: '0 auto',
            padding: '0 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', textDecoration: 'none' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                background: '#0284C7',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={19} />
            </div>
            <span
              style={{
                fontFamily: "'Plus Jakarta Sans', sans-serif",
                fontWeight: 700,
                fontSize: '1.1rem',
                color: '#0F172A',
              }}
            >
              ExamGuard
            </span>
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
            <div
              className="hide-on-mobile"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: '#166534',
                background: '#DCFCE7',
                border: '1px solid #BBF7D0',
                padding: '0.28rem 0.7rem',
                borderRadius: '9999px',
              }}
            >
              <span className="status-dot online" />
              <span>System Connected</span>
            </div>

            <Link
              to="/teacher/login"
              className="btn btn-primary btn-sm"
              style={{
                background: '#0284C7',
                borderColor: '#0284C7',
                color: '#FFFFFF',
                padding: '0.45rem 0.95rem',
                fontWeight: 600,
              }}
            >
              Teacher Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Clean Centered Two-Portal Section */}
      <main
        style={{
          flex: 1,
          background: 'linear-gradient(180deg, #F0F9FF 0%, #FFFFFF 38%)',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '920px',
            margin: '0 auto',
            padding: '4rem 1.5rem',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '2.75rem' }}>
            <h1
              style={{
                fontFamily: "'Plus Jakarta Sans', sans-serif",
                fontSize: 'clamp(1.85rem, 3.2vw, 2.4rem)',
                fontWeight: 800,
                color: '#0F172A',
                marginBottom: '0.75rem',
                letterSpacing: '-0.02em',
              }}
            >
              Classroom Examination &amp; Live Monitoring
            </h1>
            <p style={{ fontSize: '1rem', color: '#475569', maxWidth: '600px', margin: '0 auto' }}>
              Create subject-calibrated exams, supervise students with live camera and focus monitoring, and view instant results.
            </p>
          </div>

          {/* Two Equal-Height White Portal Boxes */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '1.5rem',
              alignItems: 'stretch',
            }}
          >
            {/* Teacher & Proctor Console */}
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderTop: '4px solid #0284C7',
                borderRadius: '14px',
                padding: '1.75rem',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '1.5rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                  <div
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '10px',
                      background: '#E0F2FE',
                      color: '#0284C7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Monitor size={21} />
                  </div>
                  <h2 style={{ fontSize: '1.22rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                    Teacher &amp; Proctor Console
                  </h2>
                </div>

                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.9rem', color: '#475569' }}>
                    <CheckCircle2 size={16} color="#0284C7" style={{ flexShrink: 0 }} />
                    <span>Build multi-subject papers &amp; answer keys</span>
                  </li>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.9rem', color: '#475569' }}>
                    <CheckCircle2 size={16} color="#0284C7" style={{ flexShrink: 0 }} />
                    <span>Monitor live student webcams &amp; tab alerts</span>
                  </li>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.9rem', color: '#475569' }}>
                    <CheckCircle2 size={16} color="#0284C7" style={{ flexShrink: 0 }} />
                    <span>Review attempted &amp; correct exam scores</span>
                  </li>
                </ul>
              </div>

              <Link
                to="/teacher/dashboard"
                className="btn btn-primary"
                style={{
                  width: '100%',
                  background: '#0284C7',
                  borderColor: '#0284C7',
                  color: '#FFFFFF',
                  padding: '0.72rem 1rem',
                  fontWeight: 600,
                }}
              >
                <span>Open Proctor Console</span>
                <ArrowRight size={16} />
              </Link>
            </div>

            {/* Student Examination Portal */}
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderTop: '4px solid #38BDF8',
                borderRadius: '14px',
                padding: '1.75rem',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '1.5rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                  <div
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '10px',
                      background: '#F0F9FF',
                      border: '1px solid #BAE6FD',
                      color: '#0284C7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Laptop size={21} />
                  </div>
                  <h2 style={{ fontSize: '1.22rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                    Student Examination Portal
                  </h2>
                </div>

                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.9rem', color: '#475569' }}>
                    <CheckCircle2 size={16} color="#0284C7" style={{ flexShrink: 0 }} />
                    <span>Join quickly with instructor Exam Code</span>
                  </li>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.9rem', color: '#475569' }}>
                    <CheckCircle2 size={16} color="#0284C7" style={{ flexShrink: 0 }} />
                    <span>Enable webcam &amp; screen supervision</span>
                  </li>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.9rem', color: '#475569' }}>
                    <CheckCircle2 size={16} color="#0284C7" style={{ flexShrink: 0 }} />
                    <span>Answer and submit questions cleanly</span>
                  </li>
                </ul>
              </div>

              <Link
                to="/student/join"
                className="btn btn-primary"
                style={{
                  width: '100%',
                  background: '#0284C7',
                  borderColor: '#0284C7',
                  color: '#FFFFFF',
                  padding: '0.72rem 1rem',
                  fontWeight: 600,
                }}
              >
                <span>Join Examination</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default LandingPage;
