import React from 'react';

export default function PageIntro({ section, title, description, children }) {
  return <div className="page-intro">
    <div>
      {section && <div className="page-eyebrow">{section}</div>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {children && <div className="page-intro-actions">{children}</div>}
  </div>;
}
