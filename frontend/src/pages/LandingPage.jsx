import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowRight,
  Monitor,
  Laptop,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';

export const LandingPage = () => {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#F8FAFC', color: '#0F172A' }}>
      {/* Clean Top Bar (64px) */}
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
                background: '#2563EB',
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
                fontWeight: 600,
                fontSize: '1.08rem',
                color: '#0F172A',
                letterSpacing: '-0.01em',
              }}
            >
              ExamGuard
            </span>
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div className="hide-on-mobile">
              <Badge variant="success" dotClass="status-dot online">
                System Connected
              </Badge>
            </div>

            <Link to="/teacher/login" style={{ textDecoration: 'none' }}>
              <Button variant="primary" size="sm" type="button">
                Teacher Sign In
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Clean Centered Two-Portal Section */}
      <main
        style={{
          flex: 1,
          background: '#F8FAFC',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '896px',
            margin: '0 auto',
            padding: '3.5rem 1.5rem 4rem',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
            <h1
              style={{
                fontSize: 'clamp(1.75rem, 3vw, 2.2rem)',
                fontWeight: 600,
                color: '#0F172A',
                marginBottom: '0.75rem',
                letterSpacing: '-0.025em',
                lineHeight: 1.2,
              }}
            >
              Classroom Examination &amp; Live Monitoring
            </h1>
            <p
              style={{
                fontSize: '1rem',
                color: '#475569',
                maxWidth: '580px',
                margin: '0 auto',
                lineHeight: 1.6,
              }}
            >
              Create subject-calibrated exams, supervise examinees with live video and focus telemetry, and review instant assessment results.
            </p>
          </div>

          {/* Two Equal-Height White Portal Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: '1.5rem',
              alignItems: 'stretch',
            }}
          >
            {/* Teacher & Proctor Console */}
            <Card
              style={{
                padding: '1.75rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '1.5rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.1rem' }}>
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
                    <Monitor size={20} />
                  </div>
                  <div>
                    <h2 style={{ fontSize: '1.125rem', fontWeight: 600, color: '#0F172A', margin: 0 }}>
                      Teacher &amp; Proctor Console
                    </h2>
                    <span style={{ fontSize: '0.78rem', color: '#475569' }}>
                      Instructor &amp; Supervisor Workspace
                    </span>
                  </div>
                </div>

                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.88rem', color: '#475569' }}>
                    <CheckCircle2 size={16} color="#2563EB" style={{ flexShrink: 0 }} />
                    <span>Build multi-subject papers &amp; answer keys</span>
                  </li>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.88rem', color: '#475569' }}>
                    <CheckCircle2 size={16} color="#2563EB" style={{ flexShrink: 0 }} />
                    <span>Monitor live student webcams &amp; tab alerts</span>
                  </li>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.88rem', color: '#475569' }}>
                    <CheckCircle2 size={16} color="#2563EB" style={{ flexShrink: 0 }} />
                    <span>Review attempted &amp; correct exam scores</span>
                  </li>
                </ul>
              </div>

              <Link to="/teacher/dashboard" style={{ textDecoration: 'none', display: 'block' }}>
                <Button variant="primary" size="lg" style={{ width: '100%' }}>
                  <span>Open Proctor Console</span>
                  <ArrowRight size={16} />
                </Button>
              </Link>
            </Card>

            {/* Student Examination Portal */}
            <Card
              style={{
                padding: '1.75rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '1.5rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.1rem' }}>
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '10px',
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      color: '#0F172A',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Laptop size={20} />
                  </div>
                  <div>
                    <h2 style={{ fontSize: '1.125rem', fontWeight: 600, color: '#0F172A', margin: 0 }}>
                      Student Examination Portal
                    </h2>
                    <span style={{ fontSize: '0.78rem', color: '#475569' }}>
                      Examinee Entry &amp; Assessment Room
                    </span>
                  </div>
                </div>

                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.88rem', color: '#475569' }}>
                    <CheckCircle2 size={16} color="#16A34A" style={{ flexShrink: 0 }} />
                    <span>Join quickly with instructor Exam Code</span>
                  </li>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.88rem', color: '#475569' }}>
                    <CheckCircle2 size={16} color="#16A34A" style={{ flexShrink: 0 }} />
                    <span>Enable webcam &amp; screen supervision</span>
                  </li>
                  <li style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.88rem', color: '#475569' }}>
                    <CheckCircle2 size={16} color="#16A34A" style={{ flexShrink: 0 }} />
                    <span>Answer and submit questions cleanly</span>
                  </li>
                </ul>
              </div>

              <Link to="/student/join" style={{ textDecoration: 'none', display: 'block' }}>
                <Button variant="secondary" size="lg" style={{ width: '100%', borderColor: '#CBD5E1', color: '#0F172A' }}>
                  <span>Join Examination</span>
                  <ArrowRight size={16} color="#2563EB" />
                </Button>
              </Link>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
};

export default LandingPage;
