import React, { useState, useEffect } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  LogOut,
  Radio,
  CheckCircle,
  Wifi,
  WifiOff,
  User,
  ExternalLink,
  Menu,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import examService from '../../services/examService';

export const Navbar = ({ showTeacherLinks = true, onMenuToggle }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const examIdParam = searchParams.get('exam_id');

  const [activeExamTitle, setActiveExamTitle] = useState('');
  const [backendConnected, setBackendConnected] = useState(true);

  const isTeacherPortal = location.pathname.startsWith('/teacher');

  // Determine current page title
  const getPageTitle = () => {
    if (location.pathname.includes('/monitoring')) return 'Live Classroom';
    if (location.pathname.includes('/exams')) return 'Examinations';
    if (location.pathname.includes('/students')) return 'Students & Workstations';
    if (location.pathname.includes('/alerts')) return 'Monitoring Events';
    if (location.pathname.includes('/reports')) return 'Reports & Audit';
    if (location.pathname.includes('/dashboard')) return 'Classroom Overview';
    return 'Digital Classroom';
  };

  // Check active exam title if on teacher portal
  useEffect(() => {
    if (!isTeacherPortal || !isAuthenticated) return;

    let isMounted = true;
    const fetchExamContext = async () => {
      try {
        const exams = await examService.listExams(0, 20);
        if (isMounted && Array.isArray(exams) && exams.length > 0) {
          const match = examIdParam
            ? exams.find((e) => (e.id || e._id) === examIdParam)
            : exams.find((e) => e.status === 'active') || exams[0];
          if (match) {
            setActiveExamTitle(match.title);
          }
          setBackendConnected(true);
        }
      } catch (err) {
        if (isMounted) setBackendConnected(false);
      }
    };

    fetchExamContext();
    return () => { isMounted = false; };
  }, [isTeacherPortal, isAuthenticated, examIdParam]);

  return (
    <header className="top-navbar">
      {/* Left side: Mobile Drawer Trigger, Page Title & Current Exam Session Context */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0 }}>
        {showTeacherLinks && onMenuToggle && (
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={onMenuToggle}
            aria-label="Open navigation menu"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              background: '#FFFFFF',
              color: 'var(--text-main)',
              flexShrink: 0,
            }}
          >
            <Menu size={18} />
          </button>
        )}
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: '1.18rem', fontWeight: 700, color: 'var(--text-main)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {getPageTitle()}
          </h1>
        </div>

        {/* Current Examination Session Context */}
        {isTeacherPortal && activeExamTitle && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.25rem 0.65rem',
              borderRadius: '6px',
              background: 'var(--primary-light)',
              border: '1px solid var(--primary-border)',
              fontSize: '0.8rem',
              color: 'var(--primary-text)',
              fontWeight: 600,
            }}
          >
            <Radio size={14} color="var(--primary)" />
            <span style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {activeExamTitle}
            </span>
          </div>
        )}
      </div>

      {/* Right side: Real Connectivity Status & Teacher Profile */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
        {/* Connection status based on actual backend connectivity */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.25rem 0.65rem',
            borderRadius: 'var(--radius-full)',
            background: backendConnected ? 'var(--success-light)' : 'var(--danger-light)',
            border: `1px solid ${backendConnected ? '#c8e6c9' : '#ffcdd2'}`,
            fontSize: '0.75rem',
            fontWeight: 600,
            color: backendConnected ? 'var(--success-text)' : 'var(--danger-text)',
          }}
        >
          <span className={`status-dot ${backendConnected ? 'online' : 'offline'}`} />
          <span>{backendConnected ? 'System Connected' : 'Offline'}</span>
        </div>

        {/* Teacher Profile Section */}
        {isAuthenticated && user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  background: 'var(--primary-light)',
                  border: '1px solid var(--primary-border)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                }}
              >
                {user.name ? user.name.charAt(0).toUpperCase() : 'T'}
              </div>

              <div className="hide-on-mobile" style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)', lineHeight: 1.2 }}>
                  {user.name}
                </span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  Instructor
                </span>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={logout}
              title="Sign Out"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <LogOut size={14} />
              <span className="hide-on-mobile">Logout</span>
            </button>
          </div>
        ) : (
          !isTeacherPortal && (
            <Link to="/teacher/login" className="btn btn-primary btn-sm">
              Teacher Sign In
            </Link>
          )
        )}
      </div>
    </header>
  );
};

export default Navbar;
