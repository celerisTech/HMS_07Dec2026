export interface WardTypeItem {
  key: string;
  label: string;
}

export const DEFAULT_WARD_TYPES: WardTypeItem[] = [
  { key: 'ICCU', label: 'ICCU' },
  { key: 'Single', label: 'Single' },
  { key: 'General Ward', label: 'General Ward' },
  { key: 'Special', label: 'Special' },
  { key: 'VIP', label: 'VIP' },
  { key: 'ICU', label: 'ICU' },
  { key: 'NICU', label: 'NICU' },
  { key: 'Suite', label: 'Suite' },
];

export function normalizeWardTypes(raw: unknown): WardTypeItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_WARD_TYPES;
  }
  const seen = new Set<string>();
  const result: WardTypeItem[] = [];
  for (const item of raw) {
    const label = typeof item === 'string'
      ? item.trim()
      : String((item as any)?.label || (item as any)?.key || '').trim();
    const key = typeof item === 'string'
      ? item.trim()
      : String((item as any)?.key || (item as any)?.label || '').trim();
    if (!label || !key) continue;
    const norm = label.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    result.push({ key, label });
  }
  return result.length > 0 ? result : DEFAULT_WARD_TYPES;
}
