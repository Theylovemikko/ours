export type Place = { name: string; detail: string; lat: number; lon: number; tz: string };

/** City search via Open-Meteo geocoding (free, no key). */
export async function searchCities(query: string, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=uk&format=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const json = await res.json();
  type R = { name: string; country?: string; admin1?: string; latitude: number; longitude: number; timezone?: string };
  return ((json.results ?? []) as R[]).map((r) => ({
    name: r.name,
    detail: [r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude,
    tz: r.timezone ?? 'UTC',
  }));
}

const codes: Array<[number[], string]> = [
  [[0], 'ясно'],
  [[1, 2], 'хмарно з проясненнями'],
  [[3], 'хмарно'],
  [[45, 48], 'туман'],
  [[51, 53, 55, 56, 57], 'мряка'],
  [[61, 63, 65, 66, 67, 80, 81, 82], 'дощ'],
  [[71, 73, 75, 77, 85, 86], 'сніг'],
  [[95, 96, 99], 'гроза'],
];

export function weatherLabel(code: number): string {
  for (const [list, label] of codes) if (list.includes(code)) return label;
  return '';
}

export async function getWeather(lat: number, lon: number): Promise<{ temp: number; label: string } | null> {
  const key = `ours-weather-${lat.toFixed(2)},${lon.toFixed(2)}`;
  try {
    const cached = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (cached && Date.now() - cached.at < 30 * 60_000) return cached.value;
  } catch { /* storage unavailable */ }
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`);
    if (!res.ok) return null;
    const j = await res.json();
    const value = { temp: Math.round(j.current.temperature_2m), label: weatherLabel(j.current.weather_code) };
    try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), value })); } catch { /* ignore */ }
    return value;
  } catch {
    return null;
  }
}
