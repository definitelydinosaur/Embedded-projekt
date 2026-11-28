import type { ReactNode, SVGProps } from "react";

export type IconName =
  | "activity"
  | "board"
  | "bulb"
  | "chevron"
  | "clock"
  | "gauge"
  | "pulse"
  | "sliders"
  | "wifi";

type IconProps = SVGProps<SVGSVGElement> & {
  name: IconName;
};

const paths: Record<IconName, ReactNode> = {
  activity: (
    <>
      <path d="M3 12h3l2-7 4 14 2-7h7" />
    </>
  ),
  board: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  bulb: (
    <>
      <path d="M9 18h6M10 22h4M8.2 14.5A7 7 0 1 1 15.8 14.5c-.9.8-1.3 1.6-1.4 2.5h-5c-.1-.9-.5-1.7-1.2-2.5Z" />
    </>
  ),
  chevron: <path d="m9 18 6-6-6-6" />,
  clock: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.1-5.6" />
      <path d="M3 4v4h4M12 7v5l3 2" />
    </>
  ),
  gauge: (
    <>
      <path d="M4.9 19a9 9 0 1 1 14.2 0" />
      <path d="m12 13 4-4M7 19h10" />
      <circle cx="12" cy="13" r="1" />
    </>
  ),
  pulse: <path d="M3 12h4l3-8 4 16 3-8h4" />,
  sliders: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
      <path d="M8 4v4m8 2v4m-5 2v4" />
    </>
  ),
  wifi: (
    <>
      <path d="M5 10.5a11 11 0 0 1 14 0M8 13.5a6.5 6.5 0 0 1 8 0M11 16.5a2 2 0 0 1 2 0" />
      <circle cx="12" cy="19" r=".7" fill="currentColor" stroke="none" />
    </>
  ),
};

export function Icon({ name, ...props }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}
