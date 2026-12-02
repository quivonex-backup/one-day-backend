
import type { SVGProps } from "react";

export default function ConstructionIcon(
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
      <circle cx="32" cy="32" r="30" fill="#FFF1E4" />

      {/* Helmet body */}
      <path
        d="M16 38V30C16 22 21 16 28 14V35H36V14C43 16 48 22 48 30V38Z"
        fill="#FF9B00"
      />

      {/* Helmet center */}
      <rect
        x="28"
        y="11"
        width="8"
        height="26"
        rx="3"
        fill="#FFC342"
      />

      {/* Helmet base */}
      <rect
        x="13"
        y="36"
        width="38"
        height="8"
        rx="4"
        fill="#FF7900"
      />

      <rect
        x="19"
        y="43"
        width="26"
        height="4"
        rx="2"
        fill="#E85A05"
      />

      {/* Highlights */}
      <path
        d="M21 28V36M43 28V36"
        stroke="#FFE7A0"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
