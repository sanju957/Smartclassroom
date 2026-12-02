import React from 'react';

export const Input = ({
  label,
  id,
  error,
  hint,
  icon: Icon,
  className = '',
  containerStyle,
  style,
  ...props
}) => {
  return (
    <div className="form-group" style={containerStyle}>
      {label && (
        <label className="form-label" htmlFor={id}>
          {label}
        </label>
      )}
      <div style={{ position: 'relative' }}>
        {Icon && (
          <Icon
            size={16}
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#475569',
              pointerEvents: 'none',
            }}
          />
        )}
        <input
          id={id}
          className={`form-control ${className}`.trim()}
          style={{
            ...(Icon ? { paddingLeft: '36px' } : {}),
            ...(error ? { borderColor: 'var(--color-danger)' } : {}),
            ...style,
          }}
          aria-invalid={Boolean(error)}
          {...props}
        />
      </div>
      {hint && !error && (
        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{hint}</span>
      )}
      {error && (
        <span role="alert" style={{ fontSize: '12px', color: 'var(--color-danger-text)', fontWeight: 500 }}>
          {error}
        </span>
      )}
    </div>
  );
};

export default Input;
