export const GOLD_ACCENTS = [
  { label: "Antique gold", value: "#8c6729" },
  { label: "Champagne gold", value: "#8b6a35" },
  { label: "Muted gold", value: "#936f32" },
  { label: "Bronze gold", value: "#805f2b" },
] as const;

export const GOLD_ACCENT_VALUES = GOLD_ACCENTS.map(({ value }) => value) as [
  (typeof GOLD_ACCENTS)[number]["value"],
  ...(typeof GOLD_ACCENTS)[number]["value"][],
];

export const DEFAULT_GOLD_ACCENT = GOLD_ACCENTS[0].value;

export function normalizeWeddingAccent(value: string | null | undefined): string {
  return GOLD_ACCENT_VALUES.find((gold) => gold === value?.toLowerCase()) ?? DEFAULT_GOLD_ACCENT;
}
