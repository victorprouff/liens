export interface AddressData {
  line1: string;
  line2: string;
  postalCode: string;
  city: string;
  country: string;
  phone: string;
}

export const DEFAULT_ADDRESS: AddressData = {
  line1: "",
  line2: "",
  postalCode: "",
  city: "",
  country: "France",
  phone: "",
};

export function parseAddressData(metadata: unknown): AddressData {
  try {
    const m = metadata as { address?: Partial<AddressData> };
    if (m?.address && typeof m.address === "object") {
      return { ...DEFAULT_ADDRESS, ...m.address };
    }
  } catch {}
  return DEFAULT_ADDRESS;
}

export function formatAddressLine(a: AddressData): string {
  return [a.line1, a.postalCode && a.city ? `${a.postalCode} ${a.city}` : a.city]
    .filter(Boolean)
    .join(", ");
}

export function buildMapUrl(a: AddressData): string {
  const query = [a.line1, a.line2, a.postalCode, a.city, a.country]
    .filter(Boolean)
    .join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
