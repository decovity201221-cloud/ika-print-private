
import React from 'react';

interface IkaPrintLogoProps {
  className?: string;
  showTagline?: boolean;
  taglineClassName?: string;
  variant?: 'auto' | 'light' | 'dark';
}

export const IkaPrintLogo: React.FC<IkaPrintLogoProps> = ({
  className = 'h-11 w-auto',
  showTagline = true,
}) => {
  return (
    <div className={`flex items-center select-none shrink-0 ${className}`}>
      <img
        src="/ika-print-logo.png"
        alt="Ika Print - Print Invoice Solution"
        className="h-full w-auto max-h-14 object-contain"
        loading="eager"
      />
    </div>
  );
};
