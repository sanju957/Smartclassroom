import React from 'react';

export const Select = ({
  label,
  id,
  error,
  hint,
  className = '',
  containerStyle,
  children,
  ...props
}) => {
  return (
    <div className="form-group" style={containerStyle}>
      {label && (
        <label className="form-label" htmlFor={id}>
          {label}
        </label>
      )}
      <select
        id={id}
        className={`form-select ${className}`.trim()}
        aria-invalid={Boolean(error)}
        {...props}
      >
        {children}
      </select>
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

export default Select;
