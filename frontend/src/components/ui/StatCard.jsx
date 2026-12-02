import React from 'react';

export const StatCard = ({
  title,
  value,
  icon: Icon,
  description,
  color = 'var(--color-primary)',
  bgIcon = 'var(--color-primary-soft)',
  accent = false,
}) => {
  return (
    <div
      className="summary-card"
      style={accent ? { borderLeft: `3px solid ${color}` } : undefined}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
        <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)' }}>
          {title}
        </span>
        <span style={{ fontSize: '26px', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.15 }}>
          {value}
        </span>
        {description && (
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
            {description}
          </span>
        )}
      </div>

      {Icon && (
        <div
          className="summary-card-icon"
          style={{ background: bgIcon, color }}
          aria-hidden="true"
        >
          <Icon size={20} />
        </div>
      )}
    </div>
  );
};

export default StatCard;
