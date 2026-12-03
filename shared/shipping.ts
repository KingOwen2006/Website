export type ShippingAddress = {
  name: string; line1: string; line2: string; city: string; state: string; postal_code: string; country: string;
};

export function parseShippingAddress(value: unknown, countries: readonly string[]): ShippingAddress | undefined {
  if (!value || typeof value !== 'object') return;
  const data = value as Record<string, unknown>;
  const fields = {name: 100, line1: 200, line2: 200, city: 100, state: 100, postal_code: 20, country: 2} as const;
  const result = {} as ShippingAddress;
  for (const [field, limit] of Object.entries(fields)) {
    const key = field as keyof ShippingAddress;
    const raw = data[key] ?? '';
    if (typeof raw !== 'string' || raw.length > limit || /[\u0000-\u001f\u007f]/.test(raw)) return;
    result[key] = raw.trim();
  }
  result.country = result.country.toUpperCase();
  if (!result.name || !result.line1 || !result.city || !result.postal_code || !countries.includes(result.country)) return;
  return result;
}
