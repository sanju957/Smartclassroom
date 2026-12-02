import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { ArrowLeft, Laptop } from 'lucide-react';
import { useStudent } from '../context/StudentContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

export const StudentLayout = () => {
  const { session, isInExam, leaveExam } = useStudent();

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#F8FAFC' }}>
      <header
        style={{
          background: '#FFFFFF',
          borderBottom: '1px solid #E2E8F0',
          padding: '0.85rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
          position: 'sticky',
          top: 0,
          zIndex: 30,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              background: '#2563EB',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF',
              flexShrink: 0,
            }}
          >
            <Laptop size={18} />
          </div>
          <div>
            <span
              style={{
                fontWeight: 600,
                fontSize: '0.98rem',
                color: '#0F172A',
                display: 'block',
                lineHeight: 1.25,
                letterSpacing: '-0.01em',
              }}
            >
              ExamGuard Examinee Portal
            </span>
            <span style={{ fontSize: '0.75rem', color: '#475569', fontWeight: 500 }}>
              Digital Examination Room
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {isInExam && (
            <Badge variant="success" dotClass="status-dot online">
              {session?.studentName} ({session?.studentIdentifier})
            </Badge>
          )}

          {!isInExam ? (
            <Link to="/" style={{ textDecoration: 'none' }}>
              <Button variant="secondary" size="sm" type="button">
                <ArrowLeft size={15} />
                <span>Back to Home</span>
              </Button>
            </Link>
          ) : (
            <Button variant="danger-outline" size="sm" type="button" onClick={leaveExam}>
              <span>Exit Exam</span>
            </Button>
          )}
        </div>
      </header>

      <main style={{ flex: 1, padding: '2rem 1.5rem', display: 'flex', justifyContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: '1040px' }}>
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default StudentLayout;
