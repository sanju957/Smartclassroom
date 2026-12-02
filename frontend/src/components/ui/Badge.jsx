import React from 'react';

const VARIANT_MAP = {
  neutral: 'ui-badge-neutral',
  primary: 'ui-badge-primary',
  success: 'ui-badge-success',
  warning: 'ui-badge-warning',
  danger: 'ui-badge-danger',
};

export const Badge = ({
  children,
  variant = 'neutral',
  dot = false,
  dotClass = '',
  className = '',
  style,
}) => {
  const cls = VARIANT_MAP[variant] || VARIANT_MAP.neutral;
  return (
    <span className={`ui-badge ${cls} ${className}`.trim()} style={style}>
      {(dot || dotClass) && <span className={dotClass || `status-dot ${variant === 'success' ? 'online' : variant === 'warning' ? 'warning' : variant === 'danger' ? 'danger' : 'offline'}`} />}
      {children}
    </span>
  );
};

export default Badge;
