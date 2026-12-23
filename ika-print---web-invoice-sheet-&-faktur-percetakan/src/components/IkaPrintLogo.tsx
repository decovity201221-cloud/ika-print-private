import React from 'react';

interface IkaPrintLogoProps {
  className?: string;
  showTagline?: boolean;
  taglineClassName?: string;
  variant?: 'auto' | 'light' | 'dark';
}

export const IkaPrintLogo: React.FC<IkaPrintLogoProps> = ({
  className = 'h-11 w-auto',
}) => {
  return (
    <div className={`flex items-center select-none shrink-0 ${className}`}>
      <img
        src="/LOGO%20IKA%20PRINT-05%20PUTIH.png"
        alt="Ika Print"
        className="h-full w-auto max-h-14 object-contain"
        loading="eager"
      />
    </div>
  );
};
