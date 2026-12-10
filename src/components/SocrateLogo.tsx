import React from 'react';

interface SocrateLogoProps {
  className?: string;
  alt?: string;
}

export function SocrateLogo({
  className = 'w-10 h-10 rounded-2xl',
  alt = 'Socrate',
}: SocrateLogoProps) {
  return (
    <img
      src="/socrate-logo.png?v=2"
      alt={alt}
      draggable={false}
      className={`${className} object-cover shadow-md shadow-indigo-950/25 select-none shrink-0`}
    />
  );
}
