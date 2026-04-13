export function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function isPhoneNumber(value: string) {
  return /^\+?[1-9]\d{7,14}$/.test(value.replace(/[\s()-]/g, ""));
}

export function isVin(value: string) {
  return /^[A-HJ-NPR-Z0-9]{17}$/i.test(value.trim());
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
