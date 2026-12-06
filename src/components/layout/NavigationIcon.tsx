import type { NavigationIcon as NavigationIconName } from "@/types/dealership";

const navigationIconPaths: Record<NavigationIconName, string> = {
  overview:
    "M3.5 3.5h7v7h-7zM13.5 3.5h7v4h-7zM13.5 10.5h7v10h-7zM3.5 13.5h7v7h-7z",
  vehicles:
    "M3 13l1.8-5.2A2 2 0 0 1 6.7 6.5h10.6a2 2 0 0 1 1.9 1.3L21 13v5h-2v-2H5v2H3zm3.3-4.5-1.1 3h13.6l-1.1-3a.6.6 0 0 0-.6-.4H6.9a.6.6 0 0 0-.6.4zM6 13.5h2v1H6zm10 0h2v1h-2z",
  inventory: "M4 4.5h16v4H4zM4 10h16v4H4zM4 15.5h16v4H4z",
  customers:
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm7-1a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 20v-1.5A5.5 5.5 0 0 1 8 13h2a5.5 5.5 0 0 1 5.5 5.5V20zm14-6.5h1A4 4 0 0 1 21.5 17v3h-4v-1.5a7 7 0 0 0-1-3.7z",
  sales: "M4 17.5 9.2 12l3.5 3.5L20 7.5M14.5 7.5H20V13",
  "test-drives":
    "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zm0 2v3m-6.1 2.8 2.8 1.2m6.6-1.2-2.8 1.2m-5.3 4.3 2-2m4.5 2-2-2",
  inquiries:
    "M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.3 2.3-2.1-.6-.6-2.1 2-2.6z",
  reports: "M4 19.5h16M6.5 16v-5m5 5V6m5 10v-8",
  staff:
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm7-1a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 20v-1.5A5.5 5.5 0 0 1 8 13h2a5.5 5.5 0 0 1 5.5 5.5V20zm14-6.5h1A4 4 0 0 1 21.5 17v3h-4v-1.5a7 7 0 0 0-1-3.7z",
  activity: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7v5l3.5 2",
  bell: "M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9zm-8 12h4",
};

export default function NavigationIcon({
  name,
}: {
  name: NavigationIconName;
}) {
  const isFilled = name === "overview" || name === "inventory";

  return (
    <svg
      aria-hidden="true"
      className="navigation-icon"
      viewBox="0 0 24 24"
      fill={isFilled ? "currentColor" : "none"}
      stroke={isFilled ? "none" : "currentColor"}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={navigationIconPaths[name]} />
    </svg>
  );
}
