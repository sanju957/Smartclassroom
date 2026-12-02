import React from 'react';

export const Card = ({ children, className = '', style, ...props }) => {
  return (
    <div className={`ui-card ${className}`.trim()} style={style} {...props}>
      {children}
    </div>
  );
};

export default Card;
