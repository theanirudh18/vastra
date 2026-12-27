export type BinType = "men" | "women" | "kids" | "mixed";

export interface RawBin {
  id: number;
  bin_code: string;
  name: string;
  type: BinType;
  address: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  capacity: number | string | null;
  created_at?: string;
}

export interface Bin {
  id: number;
  bin_code: string;
  name: string;
  type: BinType;
  address: string;
  latitude: number | null;
  longitude: number | null;
  capacity: number;
  created_at?: string;
}

function toFiniteNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

export function normalizeBin(raw: RawBin): Bin {
  const validTypes: BinType[] = ["men", "women", "kids", "mixed"];
  const type: BinType = validTypes.includes(raw.type) ? raw.type : "mixed";

  const lat = toFiniteNumber(raw.latitude);
  const lng = toFiniteNumber(raw.longitude);
  const hasValidCoords =
    lat !== null && lng !== null && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

  return {
    id: Number(raw.id),
    bin_code: String(raw.bin_code),
    name: String(raw.name),
    type,
    address: raw.address ? String(raw.address) : "Address not listed",
    latitude: hasValidCoords ? lat : null,
    longitude: hasValidCoords ? lng : null,
    capacity: toFiniteNumber(raw.capacity) ?? 0,
    created_at: raw.created_at,
  };
}
