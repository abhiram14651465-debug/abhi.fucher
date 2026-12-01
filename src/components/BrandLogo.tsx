import React, { useId } from "react";

interface BrandLogoProps {
  className?: string;
  variant?: "icon" | "emblem";
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = "h-9 w-9",
  variant = "icon",
}) => {
  const uid = useId().replace(/:/g, "");
  const bgId = `abhiBg_${uid}`;
  const topGlowId = `abhiTopGlow_${uid}`;
  const sparkleGlowId = `abhiSparkleGlow_${uid}`;
  const letterId = `abhiLetter_${uid}`;
  const starId = `abhiStar_${uid}`;

  return (
    <svg
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="32" y1="24" x2="480" y2="488" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="50%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <radialGradient
          id={topGlowId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(150 110) rotate(45) scale(360)"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={variant === "emblem" ? "0.36" : "0.28"} />
          <stop offset="55%" stopColor="#A855F7" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <radialGradient
          id={sparkleGlowId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(394 118) scale(104)"
        >
          <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.85" />
          <stop offset="45%" stopColor="#FDE047" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#EC4899" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={letterId} x1="110" y1="156" x2="404" y2="370" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="75%" stopColor="#F5F3FF" />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>
        <linearGradient id={starId} x1="356" y1="80" x2="432" y2="156" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
      </defs>

      {/* Rounded App Tile */}
      <rect x="16" y="16" width="480" height="480" rx="116" fill={`url(#${bgId})`} />
      <rect x="16" y="16" width="480" height="480" rx="116" fill={`url(#${topGlowId})`} />
      <rect
        x="22"
        y="22"
        width="468"
        height="468"
        rx="110"
        stroke="#FFFFFF"
        strokeOpacity={variant === "emblem" ? "0.42" : "0.3"}
        strokeWidth="8"
      />

      {/* Ambient Glow Behind Sparkle */}
      <circle cx="394" cy="118" r="104" fill={`url(#${sparkleGlowId})`} />

      {/* Subtle Depth Shadow Behind AF Monogram */}
      <g opacity="0.24" transform="translate(0, 12)">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M108 370L168 160H212L272 370H224L211 320H169L156 370H108ZM175 280H205L190 212L175 280Z"
          fill="#1E1B4B"
        />
        <path d="M292 160H404V204H340V246H388V288H340V370H292V160Z" fill="#1E1B4B" />
      </g>

      {/* Sleek Bold AF Monogram */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M108 370L168 160H212L272 370H224L211 320H169L156 370H108ZM175 280H205L190 212L175 280Z"
        fill={`url(#${letterId})`}
      />
      <path d="M292 160H404V204H340V246H388V288H340V370H292V160Z" fill={`url(#${letterId})`} />

      {/* Glowing AI Sparkle Stars */}
      <path
        d="M394 72C397 100 407 110 436 113C407 116 397 126 394 154C391 126 381 116 352 113C381 110 391 100 394 72Z"
        fill={`url(#${starId})`}
      />
      <path
        d="M428 148C430 160 434 164 446 166C434 168 430 172 428 184C426 172 422 168 410 166C422 164 426 160 428 148Z"
        fill="#FFFFFF"
        fillOpacity="0.94"
      />
      <path
        d="M114 110C116 121 120 125 131 127C120 129 116 133 114 144C112 133 108 129 97 127C108 125 112 121 114 110Z"
        fill="#A5F3FC"
        fillOpacity="0.9"
      />
    </svg>
  );
};
