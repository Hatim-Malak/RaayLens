export default function RaayLensLogo({ size = 28, showWordmark = true }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Outer optical ring (broken into two precision arcs) */}
        <path
          d="M25.5 11.2A11 11 0 0 0 6.5 11.2"
          stroke="#141817"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M6.5 20.8A11 11 0 0 0 25.5 20.8"
          stroke="#0D6E6E"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Inner prism aperture lines */}
        <path
          d="M11.2 16L14.8 11.2M17.2 20.8L20.8 16"
          stroke="#141817"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Focal point */}
        <circle cx="16" cy="16" r="2.3" fill="#0D6E6E" />
      </svg>

      {showWordmark && (
        <span className="text-[19px] font-bold tracking-[-0.025em] text-[#141817]">
          Raay<span className="font-medium text-[#0D6E6E]">Lens</span>
        </span>
      )}
    </span>
  );
}
