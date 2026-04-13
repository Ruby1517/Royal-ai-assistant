export function formatCurrency(amount: number, currency = "USD", locale = "en-US") {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function toCents(amount: number) {
  return Math.round(amount * 100);
}

export function fromCents(amountInCents: number) {
  return amountInCents / 100;
}

export function sumCurrency(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}
