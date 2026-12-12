export default function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`brand-logo ${className}`.trim()}
      viewBox="0 0 360 152"
      role="img"
      aria-label="Toyota — Global Agri-Food, Hardware & Automotive Group (GANA)"
    >
      <rect x="20" y="8" width="320" height="10" fill="#eb0a1e" />
      <text
        x="180"
        y="78"
        textAnchor="middle"
        fill="#eb0a1e"
        fontSize="64"
        fontWeight="900"
        letterSpacing="1.5"
        fontFamily="var(--font-geist-sans), 'Arial Black', system-ui, sans-serif"
      >
        TOYOTA
      </text>
      <rect
        x="20"
        y="94"
        width="320"
        height="1.6"
        fill="currentColor"
        opacity="0.82"
      />
      <text
        x="180"
        y="116"
        textAnchor="middle"
        fill="currentColor"
        fontSize="12.4"
        fontWeight="800"
        letterSpacing="0.85"
        fontFamily="var(--font-geist-sans), system-ui, sans-serif"
      >
        GLOBAL AGRI-FOOD, HARDWARE &amp;
      </text>
      <text
        x="180"
        y="135"
        textAnchor="middle"
        fill="currentColor"
        fontSize="12.4"
        fontWeight="800"
        letterSpacing="0.85"
        fontFamily="var(--font-geist-sans), system-ui, sans-serif"
      >
        AUTOMOTIVE GROUP (GANA)
      </text>
    </svg>
  );
}
