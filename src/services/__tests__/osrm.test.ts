import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchRoadGeometry } from '../osrm';

describe('fetchRoadGeometry (OSRM street routing + кеш + fallback)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('возвращает прямые координаты без сетевого запроса, если точек меньше двух', async () => {
    const spy = vi.fn();
    globalThis.fetch = spy as unknown as typeof fetch;

    const single = await fetchRoadGeometry([{ lat: 55.75, lon: 37.61 }], 'car');
    expect(single).toEqual([[55.75, 37.61]]);
    expect(spy).not.toHaveBeenCalled();
  });

  it('конвертирует GeoJSON [lon, lat] в Leaflet [lat, lon] и кеширует повторный запрос', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        routes: [
          {
            geometry: {
              coordinates: [
                [37.611, 55.751],
                [37.615, 55.755],
                [37.621, 55.761],
              ],
            },
          },
        ],
      }),
    });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const pts = [
      { lat: 55.7511, lon: 37.6111 },
      { lat: 55.7611, lon: 37.6211 },
    ];

    const first = await fetchRoadGeometry(pts, 'car');
    const second = await fetchRoadGeometry(pts, 'car');

    expect(first).toEqual([
      [55.751, 37.611],
      [55.755, 37.615],
      [55.761, 37.621],
    ]);
    expect(second).toEqual(first);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(String(mockFetch.mock.calls[0][0])).toContain('/route/v1/driving/');
  });

  it('использует корректные OSRM-профили для пешего (foot) и велосипедного (cycling) маршрутов', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        routes: [{ geometry: { coordinates: [[37.6, 55.7], [37.62, 55.72]] } }],
      }),
    });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const ptsWalk = [
      { lat: 55.701, lon: 37.601 },
      { lat: 55.721, lon: 37.621 },
    ];
    const ptsBike = [
      { lat: 55.702, lon: 37.602 },
      { lat: 55.722, lon: 37.622 },
    ];

    await fetchRoadGeometry(ptsWalk, 'walk');
    await fetchRoadGeometry(ptsBike, 'bike');

    expect(String(mockFetch.mock.calls[0][0])).toContain('/route/v1/foot/');
    expect(String(mockFetch.mock.calls[1][0])).toContain('/route/v1/cycling/');
  });

  it('возвращает прямую линию при HTTP-ошибке сервера OSRM', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 503 }) as unknown as typeof fetch;

    const pts = [
      { lat: 55.711, lon: 37.611 },
      { lat: 55.731, lon: 37.631 },
    ];
    const res = await fetchRoadGeometry(pts, 'car');
    expect(res).toEqual([
      [55.711, 37.611],
      [55.731, 37.631],
    ]);
  });

  it('возвращает прямую линию при сетевом сбое или оффлайне', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;

    const pts = [
      { lat: 55.712, lon: 37.612 },
      { lat: 55.732, lon: 37.632 },
    ];
    const res = await fetchRoadGeometry(pts, 'bike');
    expect(res).toEqual([
      [55.712, 37.612],
      [55.732, 37.632],
    ]);
  });
});
