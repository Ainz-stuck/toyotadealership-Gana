export default function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`brand-logo ${className}`.trim()}
      viewBox="0 0 360 152"
      role="img"
      aria-label="Toyota — Global Agri-Food, Hardware & Automotive Group (GANA)"
    >
      <rect x="26" y="8" width="308" height="10" fill="#eb0a1e" />
      <text
        x="180"
        y="84"
        textAnchor="middle"
        fill="#eb0a1e"
        fontSize="74"
        fontWeight="900"
        letterSpacing="2"
        fontFamily="var(--font-geist-sans), 'Arial Black', system-ui, sans-serif"
      >
        TOYOTA
      </text>
      <rect
        x="26"
        y="98"
        width="308"
        height="1.6"
        fill="currentColor"
        opacity="0.82"
      />
      <text
        x="180"
        y="121"
        textAnchor="middle"
        fill="currentColor"
        fontSize="14.2"
        fontWeight="800"
        letterSpacing="1.15"
        fontFamily="var(--font-geist-sans), system-ui, sans-serif"
      >
        GLOBAL AGRI-FOOD, HARDWARE &amp;
      </text>
      <text
        x="180"
        y="142"
        textAnchor="middle"
        fill="currentColor"
        fontSize="14.2"
        fontWeight="800"
        letterSpacing="1.15"
        fontFamily="var(--font-geist-sans), system-ui, sans-serif"
      >
        AUTOMOTIVE GROUP (GANA)
      </text>
    </svg>
  );
}
