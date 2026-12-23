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
  variant = 'auto',
}) => {
  const textColor =
    variant === 'light'
      ? '#0F172A'
      : variant === 'dark'
      ? '#F8FAFC'
      : 'currentColor';
  const redColor = '#E30613';

  return (
    <div className={`flex flex-col items-start select-none shrink-0 ${className}`}>
      <svg
        viewBox="0 0 560 115"
        className="h-full w-auto max-h-14 overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <g id="ika-print-logo-group">
          <g transform="skewX(-16)">
            <rect x="35" y="4" width="46" height="74" rx="1.5" fill={redColor} />
            <text
              x="58"
              y="66"
              fill="#FFFFFF"
              fontFamily="'Arial Black', 'Plus Jakarta Sans', Impact, sans-serif"
              fontWeight="900"
              fontSize="66"
              textAnchor="middle"
            >
              I
            </text>
            <rect x="85" y="4" width="70" height="74" rx="1.5" fill={redColor} />
            <text
              x="120"
              y="66"
              fill="#FFFFFF"
              fontFamily="'Arial Black', 'Plus Jakarta Sans', Impact, sans-serif"
              fontWeight="900"
              fontSize="66"
              textAnchor="middle"
            >
              K
            </text>
            <rect x="159" y="4" width="76" height="74" rx="1.5" fill={redColor} />
            <text
              x="197"
              y="66"
              fill="#FFFFFF"
              fontFamily="'Arial Black', 'Plus Jakarta Sans', Impact, sans-serif"
              fontWeight="900"
              fontSize="66"
              textAnchor="middle"
            >
              A
            </text>
          </g>
          <text
            x="248"
            y="70"
            fill={textColor}
            fontFamily="'Arial Black', 'Plus Jakarta Sans', Impact, sans-serif"
            fontWeight="900"
            fontStyle="italic"
            fontSize="78"
            letterSpacing="-1"
          >
            Pr
          </text>
          <circle cx="438" cy="18" r="11" fill={redColor} />
          <g id="i-speed-stem">
            <polygon points="380,29 444,29 442,34 395,34" fill={redColor} />
            <polygon points="370,36 442,36 440,41 385,41" fill={redColor} />
            <polygon points="364,43 439,43 437,48 376,48" fill={redColor} />
            <polygon points="360,50 436,50 434,55 372,55" fill={redColor} />
            <polygon points="358,57 433,57 431,62 370,62" fill={redColor} />
            <polygon points="355,64 430,64 427,70 365,70" fill={redColor} />
            <polygon points="352,71 426,71 423,76 360,76" fill={redColor} />
            <polygon points="418,29 444,29 423,76 405,76" fill={redColor} />
          </g>
          <text
            x="442"
            y="70"
            fill={textColor}
            fontFamily="'Arial Black', 'Plus Jakarta Sans', Impact, sans-serif"
            fontWeight="900"
            fontStyle="italic"
            fontSize="78"
            letterSpacing="-1"
          >
            nt
          </text>
          {showTagline && (
            <text
              x="5"
              y="108"
              fill={textColor}
              fontFamily="'Plus Jakarta Sans', 'Arial', sans-serif"
              fontWeight="900"
              fontSize="23.5"
              letterSpacing="2.8"
            >
              CETAK CEPAT TEPAT HEMAT KUALITAS HEBAT
            </text>
          )}
        </g>
      </svg>
    </div>
  );
};
