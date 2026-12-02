import React from 'react';

export const StatCard = ({ title, value, icon: Icon, description, color = 'var(--primary)', bgIcon = 'var(--primary-light)' }) => {
  return (
    <div className="summary-card">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>
          {title}
        </span>
        <span style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-main)', lineHeight: 1 }}>
          {value}
        </span>
        {description && (
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {description}
          </span>
        )}
      </div>

      {Icon && (
        <div
          className="summary-card-icon"
          style={{
            background: bgIcon,
            color: color,
          }}
        >
          <Icon size={22} />
        </div>
      )}
    </div>
  );
};

export default StatCard;
