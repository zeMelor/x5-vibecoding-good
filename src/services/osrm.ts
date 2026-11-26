import { Coordinates, TransportType } from '../types';

const roadCache = new Map<string, [number, number][]>();

function cacheKey(points: Coordinates[], transport: TransportType): string {
  const profile = transport === 'walk' ? 'foot' : transport === 'bike' ? 'bike' : 'driving';
  const coords = points.map((p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`).join('|');
  return `${profile}:${coords}`;
}

/**
 * Подтягивает реальную дорожную геометрию маршрута через публичный OSRM.
 * При таймауте или оффлайне мгновенно возвращает прямые сегменты (fallback).
 */
export async function fetchRoadGeometry(
  points: Coordinates[],
  transport: TransportType
): Promise<[number, number][]> {
  const straight: [number, number][] = points.map((p) => [p.lat, p.lon]);
  if (points.length < 2) return straight;

  const key = cacheKey(points, transport);
  const cached = roadCache.get(key);
  if (cached) return cached;

  const profile = transport === 'walk' ? 'foot' : transport === 'bike' ? 'cycling' : 'driving';
  const coordsParam = points.map((p) => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/${profile}/${coordsParam}?overview=full&geometries=geojson`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) return straight;
    const data = (await res.json()) as {
      routes?: Array<{ geometry?: { coordinates?: [number, number][] } }>;
    };

    const coords = data.routes?.[0]?.geometry?.coordinates;
    if (!coords || coords.length < 2) return straight;

    const latlngs: [number, number][] = coords.map(([lon, lat]) => [lat, lon]);
    roadCache.set(key, latlngs);
    return latlngs;
  } catch {
    return straight;
  }
}
