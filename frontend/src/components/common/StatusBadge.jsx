import React from 'react';

export const StatusBadge = ({ status, type = 'status', label = null }) => {
  const normStatus = (status || '').toLowerCase();
  
  let badgeClass = 'badge badge-neutral';
  let dotClass = '';

  switch (normStatus) {
    case 'active':
    case 'online':
    case 'resolved':
    case 'connected':
      badgeClass = 'badge badge-success';
      dotClass = 'status-dot online';
      break;

    case 'warning':
    case 'scheduled':
    case 'acknowledged':
    case 'medium':
      badgeClass = 'badge badge-warning';
      dotClass = 'status-dot warning';
      break;

    case 'alert':
    case 'unresolved':
    case 'cancelled':
    case 'high':
    case 'critical':
      badgeClass = 'badge badge-danger';
      dotClass = 'status-dot alert';
      break;

    case 'offline':
    case 'inactive':
      badgeClass = 'badge badge-neutral';
      dotClass = 'status-dot offline';
      break;

    case 'completed':
    case 'low':
    case 'info':
      badgeClass = 'badge badge-info';
      dotClass = '';
      break;

    default:
      badgeClass = 'badge badge-neutral';
      dotClass = '';
  }

  const displayText = label || (status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown');

  return (
    <span className={badgeClass} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
      {dotClass && <span className={dotClass} />}
      {displayText}
    </span>
  );
};

export default StatusBadge;
