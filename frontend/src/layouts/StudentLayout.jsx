import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { ArrowLeft, Laptop } from 'lucide-react';
import { useStudent } from '../context/StudentContext';

export const StudentLayout = () => {
  const { session, isInExam, leaveExam } = useStudent();

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-page)' }}>
      {/* Clean Student Header */}
      <header
        style={{
          background: '#ffffff',
          borderBottom: '1px solid var(--border-color)',
          padding: '0.85rem 2rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              background: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
            }}
          >
            <Laptop size={20} />
          </div>
          <div>
            <span style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-main)', display: 'block', lineHeight: 1.2 }}>
              ExamGuard Examinee Portal
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>
              Digital Examination Room
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {isInExam && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="status-dot online" />
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)' }}>
                {session?.studentName} ({session?.studentIdentifier})
              </span>
            </div>
          )}

          {!isInExam ? (
            <Link
              to="/"
              className="btn btn-secondary btn-sm"
              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <ArrowLeft size={15} />
              <span>Back to Home</span>
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={leaveExam}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <span>Exit Exam</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Student Workspace */}
      <main style={{ flex: 1, padding: '2rem 1.5rem', display: 'flex', justifyContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: '960px' }}>
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default StudentLayout;
