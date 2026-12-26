export default function RaayLensLogo({ size = 26, showWordmark = true }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {/* Bespoke geometric refracting prism & ray mark */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Solid architectural lens wedge */}
        <path
          d="M4 5.5C4 4.67157 4.67157 4 5.5 4H12.5C17.4706 4 21.5 8.02944 21.5 13C21.5 15.88 20.1471 18.4443 18.0422 20.0928L12.6 13.4H9.2V24H4V5.5Z"
          fill="#141817"
        />
        {/* Refracted teal signal ray */}
        <path
          d="M14.2 15.2L23.5 24H17.2L10.8 16.2L14.2 15.2Z"
          fill="#0D6E6E"
        />
        <rect x="9.2" y="8.8" width="5.6" height="2.8" rx="1.4" fill="#F6F7F5" />
      </svg>

      {showWordmark && (
        <span className="text-[18px] font-bold tracking-[-0.03em] text-[#141817]">
          Raay<span className="font-semibold text-[#0D6E6E]">Lens</span>
        </span>
      )}
    </span>
  );
}
