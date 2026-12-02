import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { IconLine, IconRoute } from './X5Icons';
import { FamilyProfile, FoodBatchItem, Store, Volunteer, VolunteerRoute } from '../types';
import { formatNum } from '../data/mockData';
import { fetchRoadGeometry } from '../services/osrm';

interface MapViewProps {
  stores: Store[];
  items: FoodBatchItem[];
  families: FamilyProfile[];
  volunteers: Volunteer[];
  routes: VolunteerRoute[];
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
  routeMode: 'ai' | 'naive';
  onChangeRouteMode: (mode: 'ai' | 'naive') => void;
}

// Сдержанная корпоративная палитра маршрутов X5 (лесной, бренд-зелёный, тёплый терракот, сирень X5, графит)
const ROUTE_COLORS = ['#4E9C1F', '#0F5A05', '#A064DC', '#1D4ED8', '#0D9488', '#C2410C'];

function transportGlyphSvg(transport: Volunteer['transport']): string {
  if (transport === 'car') {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>`;
  }
  if (transport === 'bike') {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>`;
  }
  return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2"/><path d="m9 20 3-6 3 6"/><path d="m6 12 6-2 6 2"/><path d="M12 10v4"/></svg>`;
}

export function MapView({
  stores,
  items,
  families,
  volunteers,
  routes,
  selectedRouteId,
  onSelectRoute,
  routeMode,
  onChangeRouteMode,
}: MapViewProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const layerGroup = useRef<L.LayerGroup | null>(null);
  const [useRoadGeometry, setUseRoadGeometry] = useState(true);
  const [roadPaths, setRoadPaths] = useState<Record<string, [number, number][]>>({});
  const [isLoadingRoads, setIsLoadingRoads] = useState(false);

  useEffect(() => {
    if (!mapRef.current || leafletMap.current) return;

    const map = L.map(mapRef.current, {
      center: [55.7605, 37.624],
      zoom: 13,
      zoomControl: true,
    });

    // Убираем дефолтный префикс Leaflet с флагом — оставляем только чистый копирайт OSM
    map.attributionControl.setPrefix(false);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    layerGroup.current = L.layerGroup().addTo(map);
    leafletMap.current = map;

    return () => {
      map.remove();
      leafletMap.current = null;
      layerGroup.current = null;
    };
  }, []);

  useEffect(() => {
    if (!useRoadGeometry) {
      setIsLoadingRoads(false);
      return;
    }
    let cancelled = false;
    setIsLoadingRoads(true);

    const loadAll = async () => {
      const entries = await Promise.all(
        routes.map(async (route) => {
          const activeStops = routeMode === 'naive' ? route.naiveStops : route.stops;
          const key = `${route.id}:${routeMode}:${activeStops.map((s) => s.id).join('-')}`;
          const geometry = await fetchRoadGeometry(
            activeStops.map((s) => s.coords),
            route.volunteer.transport
          );
          return [key, geometry] as const;
        })
      );

      if (!cancelled) {
        setRoadPaths((prev) => {
          const next = { ...prev };
          for (const [k, v] of entries) {
            next[k] = v;
          }
          return next;
        });
        setIsLoadingRoads(false);
      }
    };

    void loadAll();
    return () => {
      cancelled = true;
    };
  }, [routes, routeMode, useRoadGeometry]);

  useEffect(() => {
    const group = layerGroup.current;
    if (!group) return;
    group.clearLayers();

    // 1. Маршруты
    routes.forEach((route, idx) => {
      const activeStops = routeMode === 'naive' ? route.naiveStops : route.stops;
      const color =
        routeMode === 'naive' ? '#D82A13' : ROUTE_COLORS[idx % ROUTE_COLORS.length];
      const isSelected = !selectedRouteId || selectedRouteId === route.id;
      const key = `${route.id}:${routeMode}:${activeStops.map((s) => s.id).join('-')}`;
      const fallbackLatLngs: [number, number][] = activeStops.map((s) => [
        s.coords.lat,
        s.coords.lon,
      ]);
      const latlngs = useRoadGeometry && roadPaths[key] ? roadPaths[key] : fallbackLatLngs;

      const polyline = L.polyline(latlngs, {
        color,
        weight: isSelected ? 4 : 2,
        opacity: isSelected ? 0.92 : 0.22,
        dashArray: routeMode === 'naive' ? '6 8' : route.completed ? undefined : '10 6',
      });

      polyline.on('click', () => onSelectRoute(route.id));
      polyline.bindTooltip(
        routeMode === 'naive'
          ? `<div style="font-size:12px"><b>Ручной разбор · ${route.volunteer.name}</b><br/><span style="color:#616860">${formatNum(route.naiveDistanceKm)} км, ${route.naiveDurationMinutes} мин</span></div>`
          : `<div style="font-size:12px"><b>${route.volunteer.name}</b> · ${route.store.name}<br/><span style="color:#3A8918">${formatNum(route.totalWeightKg)} кг, ${formatNum(route.totalDistanceKm)} км, ${route.totalDurationMinutes} мин (быстрее на ${route.savedMinutes} мин)</span></div>`,
        { sticky: true }
      );
      polyline.addTo(group);

      if (selectedRouteId === route.id) {
        activeStops.slice(2).forEach((stop, stopIdx) => {
          const stepBadge = L.divIcon({
            className: 'custom-step-badge',
            html: `<div style="display:inline-flex;align-items:center;justify-content:center;background:${color};color:#ffffff;border:2px solid #ffffff;border-radius:999px;width:22px;height:22px;font-size:11px;font-weight:700;box-shadow:0 2px 6px rgba(4,46,9,0.28);transform:translate(8px,-22px);">
              ${stopIdx + 1}
            </div>`,
            iconSize: [0, 0],
          });
          L.marker([stop.coords.lat, stop.coords.lon], {
            icon: stepBadge,
            interactive: false,
            zIndexOffset: 500,
          }).addTo(group);
        });
      }
    });

    // 2. Магазины X5 — строгие пилюли в цветах X5 (без эмодзи)
    stores.forEach((store) => {
      const storeItems = items.filter((i) => i.storeId === store.id && !i.rejectedReason);
      const minTtl =
        storeItems.length > 0 ? Math.min(...storeItems.map((i) => i.ttlHours)) : 99;
      const totalKg = Number(
        storeItems.reduce((s, i) => s + i.quantity * i.weightKgPerUnit, 0).toFixed(1)
      );

      const dotColor = minTtl < 4 ? '#D82A13' : minTtl < 10 ? '#D97706' : '#5FAF2D';
      const pillBg = minTtl < 4 ? '#D82A13' : '#042E09';

      const icon = L.divIcon({
        className: 'custom-store-marker',
        html: `<div style="display:inline-flex;align-items:center;gap:6px;width:max-content;background:${pillBg};color:#ffffff;border:1.5px solid #ffffff;border-radius:999px;padding:4px 10px 4px 7px;font-size:11px;font-weight:600;line-height:1.1;white-space:nowrap;box-shadow:0 4px 12px rgba(4,46,9,0.28);transform:translate(-50%,-50%);">
          <span style="width:7px;height:7px;border-radius:999px;background:${minTtl < 4 ? '#FFFFFF' : dotColor};display:inline-block;"></span>
          <span>${store.chain}</span>
          <span style="opacity:0.78;font-weight:500">${formatNum(totalKg)} кг</span>
        </div>`,
        iconSize: [0, 0],
      });

      L.marker([store.coords.lat, store.coords.lon], { icon, zIndexOffset: 300 })
        .bindPopup(
          `<div style="min-width:190px;font-size:12px">
            <div style="font-weight:600;font-size:13px;color:#042E09">${store.name}</div>
            <div style="color:#616860;font-size:11px;margin-bottom:6px">${store.address}</div>
            <div>Партия: <b>${formatNum(totalKg)} кг</b> (${storeItems.length} поз.)</div>
            <div>Срок годности: <b style="color:${dotColor}">${minTtl < 99 ? `до ${formatNum(minTtl)} ч` : 'нет партий'}</b></div>
            <div style="color:#616860;font-size:11px;margin-top:4px">${store.hasColdChain ? 'Есть термозона' : 'Магазин у дома'}</div>
          </div>`
        )
        .addTo(group);
    });

    // 3. Семьи-получатели — чистые белые маркеры с точкой и обводкой
    families.forEach((fam) => {
      const icon = L.divIcon({
        className: 'custom-family-marker',
        html: `<div style="display:inline-flex;align-items:center;justify-content:center;background:#ffffff;border:2px solid #042E09;border-radius:999px;width:22px;height:22px;box-shadow:0 2px 6px rgba(4,46,9,0.2);transform:translate(-50%,-50%);">
          <span style="width:7px;height:7px;border-radius:999px;background:#5FAF2D;display:block;"></span>
        </div>`,
        iconSize: [0, 0],
      });

      L.marker([fam.coords.lat, fam.coords.lon], { icon })
        .bindPopup(
          `<div style="min-width:195px;font-size:12px">
            <div style="font-weight:600;font-size:13px;color:#042E09">${fam.label}</div>
            <div style="color:#696C67;font-size:11px">${fam.district} · ${fam.membersCount} чел.</div>
            <div style="margin-top:4px">Без помощи: <b>${fam.daysSinceLastHelp} дн.</b></div>
            <div style="font-size:11px;color:#A064DC;margin-top:2px">${fam.restrictionNotes}</div>
          </div>`
        )
        .addTo(group);
    });

    // 4. Волонтёры — тёмно-зелёные круги с минималистичным SVG-глифом транспорта
    volunteers.forEach((vol) => {
      const icon = L.divIcon({
        className: 'custom-vol-marker',
        html: `<div style="display:inline-flex;align-items:center;justify-content:center;background:#5FAF2D;color:#ffffff;border:2px solid #ffffff;border-radius:999px;width:26px;height:26px;box-shadow:0 3px 10px rgba(4,46,9,0.28);transform:translate(-50%,-50%);">
          ${transportGlyphSvg(vol.transport)}
        </div>`,
        iconSize: [0, 0],
      });

      L.marker([vol.coords.lat, vol.coords.lon], { icon, zIndexOffset: 200 })
        .bindPopup(
          `<div style="font-size:12px">
            <div style="font-weight:600;font-size:13px;color:#042E09">${vol.name}</div>
            <div style="color:#696C67;font-size:11px;margin-bottom:4px">${vol.organization}</div>
            <div>Вместимость: <b>${vol.maxCapacityKg} кг</b> · Окно: <b>${vol.availableMinutes} мин</b></div>
            <div style="color:#3A8918">X5 Клуб: <b>${vol.x5ClubPoints} б.</b></div>
          </div>`
        )
        .addTo(group);
    });
  }, [
    stores,
    items,
    families,
    volunteers,
    routes,
    selectedRouteId,
    onSelectRoute,
    routeMode,
    useRoadGeometry,
    roadPaths,
  ]);

  return (
    <div className="isolate relative z-0 flex h-full w-full flex-col overflow-hidden rounded-card border border-x5-border bg-white">
      {/* Встроенная верхняя панель управления картой */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-x5-border bg-[#F4F6F3] px-3.5 py-2.5">
        <div className="inline-flex items-center rounded-lg border border-x5-border bg-white p-0.5">
          <button
            type="button"
            onClick={() => onChangeRouteMode('ai')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              routeMode === 'ai'
                ? 'bg-x5-forest text-white'
                : 'text-x5-charcoal hover:text-x5-forest'
            }`}
          >
            Оптимальные маршруты
          </button>
          <button
            type="button"
            onClick={() => onChangeRouteMode('naive')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              routeMode === 'naive'
                ? 'bg-x5-red text-white'
                : 'text-x5-charcoal hover:text-x5-red'
            }`}
          >
            Как было (ручной разбор)
          </button>
        </div>

        <div className="flex items-center gap-2">
          {isLoadingRoads && useRoadGeometry && (
            <div
              className="hidden items-center gap-1.5 rounded-md border border-x5-border bg-white px-2.5 py-1 text-[11px] text-x5-muted sm:inline-flex"
              aria-live="polite"
            >
              <span className="h-2 w-12 animate-pulse rounded bg-x5-border" />
              <span>улицы...</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setUseRoadGeometry((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              useRoadGeometry
                ? 'border-x5-forest/30 bg-white text-x5-forest'
                : 'border-x5-border bg-white text-x5-muted hover:text-x5-ink'
            }`}
            title="Переключить отображение по дорогам или по прямой"
          >
            {useRoadGeometry ? (
              <>
                <IconRoute className="h-3.5 w-3.5 text-x5-green" />
                По улицам
              </>
            ) : (
              <>
                <IconLine className="h-3.5 w-3.5" />
                По прямой
              </>
            )}
          </button>
        </div>
      </div>

      {/* Канвас карты Leaflet */}
      <div className="relative flex-1">
        <div ref={mapRef} className="h-full w-full min-h-[400px]" />
      </div>

      {/* Чистая нижняя легенда карты */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-x5-border bg-white px-4 py-2.5 text-xs text-x5-muted">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-x5-ink">
            <span className="h-2 w-2 rounded-full bg-x5-red" /> Срочно, до 4 ч
          </span>
          <span className="inline-flex items-center gap-1.5 text-x5-ink">
            <span className="h-2 w-2 rounded-full bg-amber-500" /> 4–10 ч
          </span>
          <span className="inline-flex items-center gap-1.5 text-x5-ink">
            <span className="h-2 w-2 rounded-full bg-x5-green" /> Более 10 ч
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-full bg-x5-forest" /> Магазин X5
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="flex h-3 w-3 items-center justify-center rounded-full border-2 border-x5-forest bg-white">
              <span className="h-1 w-1 rounded-full bg-x5-green" />
            </span>
            Семья
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-x5-green" /> Волонтёр
          </span>
        </div>
      </div>
    </div>
  );
}
