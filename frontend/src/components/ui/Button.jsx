import React from 'react';

const VARIANT_CLASSES = {
  primary: 'ui-btn-primary',
  secondary: 'ui-btn-secondary',
  ghost: 'ui-btn-ghost',
  danger: 'ui-btn-danger',
  'danger-outline': 'ui-btn-danger-outline',
};

const SIZE_CLASSES = {
  sm: 'ui-btn-sm',
  md: '',
  lg: 'ui-btn-lg',
};

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...props
}) => {
  const variantCls = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeCls = SIZE_CLASSES[size] || '';

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`ui-btn ${variantCls} ${sizeCls} ${className}`.trim()}
      {...props}
    >
      {loading && (
        <span
          className="spinner"
          aria-hidden="true"
          style={{
            width: '14px',
            height: '14px',
            borderWidth: '2px',
            borderColor: variant === 'primary' || variant === 'danger' ? 'rgba(255,255,255,0.35)' : undefined,
            borderTopColor: variant === 'primary' || variant === 'danger' ? '#FFFFFF' : undefined,
          }}
        />
      )}
      {children}
    </button>
  );
};

export default Button;
