
import type { SVGProps } from "react";

export default function HousekeepingIcon(
  props: SVGProps<SVGSVGElement>
) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width="48"
      height="48"
      fill="none"
      {...props}
    >
      <circle cx="32" cy="32" r="30" fill="#FFF2E7" />

      {/* Broom */}
      <g transform="rotate(27 32 32)">
        {/* Handle */}
        <rect
          x="29"
          y="8"
          width="6"
          height="32"
          rx="3"
          fill="#E52C43"
        />

        {/* Joint */}
        <rect
          x="28"
          y="36"
          width="8"
          height="5"
          rx="1.5"
          fill="#3054C8"
        />

        {/* Bristles */}
        <path
          d="M24 40H40L47 56H17Z"
          fill="#FFBD19"
        />

        <path
          d="M24 42L20 56M29 42L27 56M35 42L37 56M40 42L44 56"
          stroke="#EE8E0C"
          strokeWidth="2"
        />

        <path
          d="M17 56H47"
          stroke="#3556D9"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>

      {/* Sparkles */}
      <path
        d="M14 24L16 29L21 31L16 33L14 38L12 33L7 31L12 29Z"
        fill="#FFA500"
      />
    </svg>
  );
}
