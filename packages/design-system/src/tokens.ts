/**
 * Design tokens shared by Core HR (admin console) and ESS (employee portal).
 * Both apps' Tailwind configs should reference these rather than declaring their own values,
 * so the two frontends stay visually consistent as one platform.
 */

export const color = {
  bg: "#f4f6f6",
  bgPanel: "#ffffff",
  ink: "#16211f",
  inkDim: "#4b5a57",
  border: "#d7dede",
  accent: "#2f6f6b",
  accentStrong: "#1e4f4c",
  amber: "#b4762a",
  green: "#3e7a52",
  red: "#a6423a",
} as const;

export const font = {
  display: 'Georgia, "Iowan Old Style", "Palatino Linotype", serif',
  body: '-apple-system, "Segoe UI", system-ui, sans-serif',
  mono: 'ui-monospace, "SF Mono", "Cascadia Code", Consolas, monospace',
} as const;

export const radius = {
  sm: "4px",
  md: "6px",
  lg: "8px",
} as const;
