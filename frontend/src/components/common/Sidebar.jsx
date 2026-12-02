import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  Video,
  Users,
  Activity,
  FileText,
  Settings,
  ShieldCheck,
  ExternalLink,
  Sliders,
  CheckCircle2,
  X,
} from 'lucide-react';
import Modal from './Modal';

export const Sidebar = ({ mobileOpen = false, onCloseMobile }) => {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const navItems = [
    { label: 'Overview', path: '/teacher/dashboard', icon: LayoutDashboard },
    { label: 'Examinations', path: '/teacher/exams', icon: BookOpen },
    { label: 'Live Classroom', path: '/teacher/monitoring', icon: Video },
    { label: 'Students', path: '/teacher/students', icon: Users },
    { label: 'Monitoring Events', path: '/teacher/alerts', icon: Activity },
    { label: 'Reports', path: '/teacher/reports', icon: FileText },
  ];

  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        {/* Project Logo & Name */}
        <div className="sidebar-brand" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="sidebar-logo">
              <ShieldCheck size={22} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--text-main)', letterSpacing: '-0.02em', lineHeight: 1.2 }}>
                ExamGuard
              </span>
              <span style={{ fontSize: '0.72rem', color: 'var(--primary)', fontWeight: 600 }}>
                Digital Classroom
              </span>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            style={{
              background: '#F1F5F9',
              border: '1px solid #E2E8F0',
              borderRadius: '6px',
              width: '30px',
              height: '30px',
              color: '#475569',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => onCloseMobile?.()}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          {/* Settings Trigger */}
          <button
            type="button"
            className="sidebar-link"
            onClick={() => {
              onCloseMobile?.();
              setIsSettingsOpen(true);
            }}
            style={{ width: '100%', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer' }}
          >
            <Settings size={18} />
            <span>Settings</span>
          </button>
        </nav>

        {/* Sidebar Footer: System Status & Student Portal link */}
        <div className="sidebar-footer">
          <div
            style={{
              padding: '0.75rem',
              borderRadius: '8px',
              background: 'var(--primary-subtle)',
              border: '1px solid var(--primary-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <span className="status-dot online" />
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-main)' }}>
                Proctoring Engine Online
              </span>
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Live Monitoring Ready
            </span>
            <NavLink
              to="/student/join"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                fontSize: '0.75rem',
                color: 'var(--primary)',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                marginTop: '0.2rem',
                fontWeight: 600,
              }}
            >
              Open Student Portal <ExternalLink size={12} />
            </NavLink>
          </div>
        </div>
      </aside>

      {/* Settings Modal */}
      {isSettingsOpen && (
        <Modal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          title="Digital Classroom Settings"
          size="md"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: 'var(--primary-light)', border: '1px solid var(--primary-border)', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <Sliders size={20} color="var(--primary)" />
              <div>
                <span style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--primary-text)', display: 'block' }}>
                  Automated Integrity Configuration
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Active policy settings applied to student examination sessions.
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.65rem 0', borderBottom: '1px solid var(--border-subtle)' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-main)' }}>Tab Switching Detection</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Instantly triggers violation alert on tab change</div>
                </div>
                <span className="badge badge-success">
                  <CheckCircle2 size={12} /> Enabled
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.65rem 0', borderBottom: '1px solid var(--border-subtle)' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-main)' }}>Window Focus & Blur Monitoring</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Captures background app launch & alt-tabbing</div>
                </div>
                <span className="badge badge-success">
                  <CheckCircle2 size={12} /> Enabled
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.65rem 0', borderBottom: '1px solid var(--border-subtle)' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-main)' }}>Screen Preview Verification</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Candidate desktop display stream verification</div>
                </div>
                <span className="badge badge-success">
                  <CheckCircle2 size={12} /> Native WebRTC
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.65rem 0' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-main)' }}>Heartbeat Keepalive Period</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Device ping interval for connection health</div>
                </div>
                <span className="badge badge-info">30 Seconds</span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setIsSettingsOpen(false)}
              >
                Close Settings
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};

export default Sidebar;
