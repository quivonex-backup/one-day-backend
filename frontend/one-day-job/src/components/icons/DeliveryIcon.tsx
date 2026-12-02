
import type { SVGProps } from "react";

export default function DeliveryIcon(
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
      <circle cx="32" cy="32" r="30" fill="#FFF1E5" />

      {/* Delivery box */}
      <rect
        x="10"
        y="21"
        width="30"
        height="25"
        rx="4"
        fill="#FFB82A"
      />

      <rect
        x="14"
        y="25"
        width="22"
        height="17"
        rx="2"
        fill="#FFE29B"
      />

      {/* Truck cabin */}
      <path
        d="M40 29H49L57 38V46H40Z"
        fill="#FF7515"
      />

      {/* Window */}
      <path
        d="M44 32H49L54 38H44Z"
        fill="#D6F3FF"
      />

      {/* Wheels */}
      <circle cx="21" cy="47" r="6" fill="#1D3358" />
      <circle cx="21" cy="47" r="2.5" fill="#E3EDF5" />

      <circle cx="48" cy="47" r="6" fill="#1D3358" />
      <circle cx="48" cy="47" r="2.5" fill="#E3EDF5" />

      {/* Motion lines */}
      <path
        d="M5 30H10M3 36H10"
        stroke="#FFB12A"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
