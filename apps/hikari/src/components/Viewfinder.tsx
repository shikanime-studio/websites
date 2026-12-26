/** An empty frame, as the camera shows it: where a photo will be. */
export function Viewfinder({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      stroke="currentColor"
      viewBox="0 0 320 200"
    >
      <path
        d="M106.7 0V200M213.3 0V200M0 66.7H320M0 133.3H320"
        stroke="var(--studio-hairline)"
      />
      <path d="M24 44V24H44M276 24H296V44M296 156V176H276M44 176H24V156" />
      <circle cx="160" cy="100" r="26" />
      <path d="M160 62V80M160 120V138M122 100H140M180 100H198" />
      <circle cx="160" cy="100" fill="var(--studio-signal)" r="4" stroke="none" />
    </svg>
  );
}
