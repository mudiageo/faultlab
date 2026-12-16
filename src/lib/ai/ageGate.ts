export const AGE_GATE_KEY = "faultlab-age-confirmed";

export function isAgeConfirmed(value: string | null | undefined): boolean {
  return value === "18+";
}
