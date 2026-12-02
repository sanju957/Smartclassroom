import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowRight,
  Video,
  FileCheck2,
  BookOpenCheck,
  Clock,
  CheckCircle2,
  Eye,
  Sparkles,
  Laptop,
} from 'lucide-react';

const MOCK_TILES = [
  { name: 'Aarav Mehta', usn: '1RV22CS004', status: 'Tab Focus OK', cam: 'Live' },
  { name: 'Priya Nair', usn: '1RV22CS048', status: 'Tab Focus OK', cam: 'Live' },
  { name: 'Rohan Kulkarni', usn: '1RV22CS071', status: 'Tab Focus OK', cam: 'Live' },
  { name: 'Sneha Iyer', usn: '1RV22CS092', status: 'Verified', cam: 'Live' },
];

export const LandingPage = () => {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#F8FAFC', color: '#0F172A' }}>
      {/* Clean Institutional Top Navbar (64px) */}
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
            maxWidth: '1280px',
            height: '100%',
            margin: '0 auto',
            padding: '0 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', textDecoration: 'none' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: '#0F766E',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={21} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span
                style={{
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                  fontWeight: 700,
                  fontSize: '1.02rem',
                  color: '#0F172A',
                  lineHeight: 1.15,
                }}
              >
                ExamGuard — Academic Assessment &amp; Supervision
              </span>
              <span style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 500 }}>
                Digital Classroom &amp; Proctored Examination Suite
              </span>
            </div>
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div
              className="hide-on-mobile"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.32rem 0.75rem',
                borderRadius: '9999px',
                background: '#DCFCE7',
                border: '1px solid #BBF7D0',
                fontSize: '0.76rem',
                fontWeight: 600,
                color: '#166534',
              }}
            >
              <span className="status-dot online" />
              <span>System Connected</span>
            </div>

            <Link
              to="/teacher/login"
              className="btn btn-primary btn-sm"
              style={{
                background: '#0F766E',
                borderColor: '#0F766E',
                color: '#FFFFFF',
                padding: '0.48rem 0.95rem',
                fontWeight: 600,
              }}
            >
              Instructor Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Balanced 2-Column Hero Section */}
      <main style={{ flex: 1 }}>
        <section className="landing-hero-grid">
          {/* Left Column */}
          <div className="landing-hero-left" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                alignSelf: 'flex-start',
                padding: '0.35rem 0.85rem',
                borderRadius: '9999px',
                background: '#F0FDFA',
                border: '1px solid #99F6E4',
                color: '#0F766E',
                fontSize: '0.78rem',
                fontWeight: 600,
              }}
            >
              <ShieldCheck size={14} />
              <span>Department Examination &amp; Proctoring Suite</span>
            </div>

            <h1
              style={{
                fontFamily: "'Plus Jakarta Sans', sans-serif",
                fontSize: 'clamp(2rem, 3.6vw, 2.85rem)',
                fontWeight: 800,
                color: '#0F172A',
                lineHeight: 1.14,
                letterSpacing: '-0.025em',
              }}
            >
              Conduct Fair, Live-Supervised Examinations Anywhere.
            </h1>

            <p style={{ fontSize: '1.05rem', color: '#475569', lineHeight: 1.6, maxWidth: '560px' }}>
              Combine Meet-style live webcam and tab-focus telemetry with researched GATE and semester-calibrated question papers, instant answer keys, and auditable session logs.
            </p>

            {/* Primary Action Buttons Side-by-Side */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.9rem', marginTop: '0.25rem' }}>
              <Link
                to="/teacher/dashboard"
                className="btn"
                style={{
                  background: '#0F766E',
                  color: '#FFFFFF',
                  border: '1px solid #0F766E',
                  padding: '0.8rem 1.35rem',
                  fontWeight: 600,
                  fontSize: '0.95rem',
                  borderRadius: '10px',
                  boxShadow: '0 2px 6px rgba(15, 118, 110, 0.2)',
                }}
              >
                <span>Instructor &amp; Proctor Console</span>
                <ArrowRight size={17} />
              </Link>

              <Link
                to="/student/join"
                className="btn"
                style={{
                  background: '#FFFFFF',
                  color: '#1E3A8A',
                  border: '1.5px solid #1E3A8A',
                  padding: '0.8rem 1.35rem',
                  fontWeight: 600,
                  fontSize: '0.95rem',
                  borderRadius: '10px',
                }}
              >
                <Laptop size={17} />
                <span>Student Examination Portal</span>
              </Link>
            </div>

            {/* Inline Capabilities Strip */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '1.25rem',
                paddingTop: '1rem',
                marginTop: '0.35rem',
                borderTop: '1px solid #E2E8F0',
                fontSize: '0.84rem',
                fontWeight: 600,
                color: '#334155',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Video size={15} color="#0F766E" />
                Live WebRTC Camera
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Sparkles size={15} color="#1E3A8A" />
                GATE-Level Paper Builder
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <FileCheck2 size={15} color="#0F766E" />
                Instant Answer Keys
              </span>
            </div>
          </div>

          {/* Right Column: Clean Live Classroom Preview Card */}
          <div className="landing-hero-right">
            <div
              style={{
                borderRadius: '16px',
                border: '1px solid #E2E8F0',
                background: '#FFFFFF',
                boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.08)',
                padding: '1.15rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9rem',
              }}
            >
              {/* Preview Window Top Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingBottom: '0.75rem',
                  borderBottom: '1px solid #E2E8F0',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <span
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      background: '#16A34A',
                      display: 'inline-block',
                    }}
                  />
                  <span style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0F172A' }}>
                    CS301: Data Structures &amp; Algorithms
                  </span>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      padding: '0.15rem 0.5rem',
                      borderRadius: '9999px',
                      background: '#EFF6FF',
                      color: '#1E3A8A',
                      border: '1px solid #BFDBFE',
                    }}
                  >
                    GATE Standard
                  </span>
                </div>

                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: '#0F172A',
                    background: '#F1F5F9',
                    padding: '0.25rem 0.6rem',
                    borderRadius: '6px',
                  }}
                >
                  <Clock size={13} color="#0F766E" />
                  <span>44:18</span>
                </div>
              </div>

              {/* 2x2 Meet-Style Student Supervision Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.75rem' }}>
                {MOCK_TILES.map((tile) => (
                  <div
                    key={tile.usn}
                    style={{
                      aspectRatio: '16 / 9',
                      background: '#0F172A',
                      borderRadius: '10px',
                      position: 'relative',
                      overflow: 'hidden',
                      border: '1px solid #1E293B',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {/* Subtle Stylized Avatar Silhouette */}
                    <div
                      style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        background: 'rgba(15, 118, 110, 0.25)',
                        border: '1.5px solid rgba(153, 246, 228, 0.45)',
                        color: '#CCFBF1',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '0.9rem',
                      }}
                    >
                      {tile.name.split(' ').map((n) => n[0]).join('')}
                    </div>

                    {/* Top-Left Live Pill */}
                    <span
                      style={{
                        position: 'absolute',
                        top: '7px',
                        left: '7px',
                        padding: '0.12rem 0.45rem',
                        borderRadius: '9999px',
                        background: 'rgba(21, 128, 61, 0.9)',
                        color: '#FFFFFF',
                        fontSize: '0.62rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}
                    >
                      <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#86EFAC' }} />
                      {tile.cam}
                    </span>

                    {/* Top-Right Tab Focus OK Pill */}
                    <span
                      style={{
                        position: 'absolute',
                        top: '7px',
                        right: '7px',
                        padding: '0.12rem 0.45rem',
                        borderRadius: '4px',
                        background: 'rgba(30, 41, 59, 0.85)',
                        color: '#E2E8F0',
                        fontSize: '0.6rem',
                        fontWeight: 600,
                      }}
                    >
                      {tile.status}
                    </span>

                    {/* Bottom-Left Student Name + USN */}
                    <div
                      style={{
                        position: 'absolute',
                        bottom: '7px',
                        left: '7px',
                        padding: '0.15rem 0.5rem',
                        borderRadius: '5px',
                        background: 'rgba(15, 23, 42, 0.78)',
                        color: '#FFFFFF',
                        fontSize: '0.66rem',
                        fontWeight: 600,
                      }}
                    >
                      {tile.name} &middot; {tile.usn}
                    </div>
                  </div>
                ))}
              </div>

              {/* Clean Real-Time Telemetry Log Preview Strip */}
              <div
                style={{
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '10px',
                  padding: '0.65rem 0.85rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.35rem',
                  fontSize: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#475569' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600, color: '#0F172A' }}>
                    <CheckCircle2 size={13} color="#15803D" />
                    WebRTC TURN + Focus Heartbeat Active
                  </span>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '0.7rem' }}>4/4 Verified</span>
                </div>
                <div style={{ color: '#475569', display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span>20:14:08 &mdash; Priya Nair (1RV22CS048) &middot; Camera stream verified</span>
                  <span style={{ color: '#0F766E', fontWeight: 600 }}>OK</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Below-the-Fold 3-Column Academic Workflow */}
        <section className="landing-workflow-grid">
          <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0F766E', letterSpacing: '0.04em' }}>01.</span>
              <BookOpenCheck size={20} color="#0F766E" />
            </div>
            <h2 style={{ fontSize: '1.08rem', fontWeight: 700, color: '#0F172A' }}>
              Calibrated Paper Creation
            </h2>
            <p style={{ fontSize: '0.875rem', color: '#475569', lineHeight: 1.55 }}>
              Configure Subject, Question Count, and Foundation, Semester, GATE, or Engaging Academic standards with editable MCQs.
            </p>
          </div>

          <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1E3A8A', letterSpacing: '0.04em' }}>02.</span>
              <Eye size={20} color="#1E3A8A" />
            </div>
            <h2 style={{ fontSize: '1.08rem', fontWeight: 700, color: '#0F172A' }}>
              Live Meet-Style Supervision
            </h2>
            <p style={{ fontSize: '0.875rem', color: '#475569', lineHeight: 1.55 }}>
              Monitor candidate webcams, shared screens, tab switches, and window focus loss in real time across Wi-Fi and mobile data.
            </p>
          </div>

          <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0F766E', letterSpacing: '0.04em' }}>03.</span>
              <FileCheck2 size={20} color="#0F766E" />
            </div>
            <h2 style={{ fontSize: '1.08rem', fontWeight: 700, color: '#0F172A' }}>
              Automated Grading &amp; Answer Keys
            </h2>
            <p style={{ fontSize: '0.875rem', color: '#475569', lineHeight: 1.55 }}>
              Keep answer keys hidden from student browsers while giving instructors instant A/B/C/D solutions, explanations, and printable keys.
            </p>
          </div>
        </section>
      </main>

      <footer
        style={{
          borderTop: '1px solid #E2E8F0',
          background: '#FFFFFF',
          padding: '1.25rem 1.5rem',
          textAlign: 'center',
          fontSize: '0.82rem',
          color: '#475569',
        }}
      >
        ExamGuard &mdash; Academic Assessment &amp; Supervision Platform &copy; {new Date().getFullYear()}
      </footer>
    </div>
  );
};

export default LandingPage;
