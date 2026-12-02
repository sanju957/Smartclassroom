import React from 'react';
import { Badge } from '../ui/Badge';

export const StatusBadge = ({ status, label = null }) => {
  const normStatus = (status || '').toLowerCase();

  let variant = 'neutral';
  let dotClass = '';

  switch (normStatus) {
    case 'active':
    case 'online':
    case 'resolved':
    case 'connected':
      variant = 'success';
      dotClass = 'status-dot online';
      break;

    case 'warning':
    case 'scheduled':
    case 'acknowledged':
    case 'medium':
      variant = 'warning';
      dotClass = 'status-dot warning';
      break;

    case 'alert':
    case 'unresolved':
    case 'cancelled':
    case 'high':
    case 'critical':
      variant = 'danger';
      dotClass = 'status-dot alert';
      break;

    case 'offline':
    case 'inactive':
      variant = 'neutral';
      dotClass = 'status-dot offline';
      break;

    case 'completed':
    case 'low':
    case 'info':
      variant = 'primary';
      dotClass = '';
      break;

    default:
      variant = 'neutral';
      dotClass = '';
  }

  const displayText = label || (status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown');

  return (
    <Badge variant={variant} dotClass={dotClass}>
      {displayText}
    </Badge>
  );
};

export default StatusBadge;
