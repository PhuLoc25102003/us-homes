'use client';

import type { Bbox, ListingCard } from '@homes/shared';
import { setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import MapView, {
  Layer,
  Marker,
  NavigationControl,
  Popup,
  Source,
  type MapRef,
  type MarkerInstance,
} from 'react-map-gl/maplibre';
import { AppLink } from '@/components/common/app-link';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';

// MapLibre 6 không tự tìm được file worker khi đã qua bundler; thiếu thì bản đồ trống.
setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());

/** Kiểu bản đồ miễn phí, không cần khoá API. Đổi sang nhà cung cấp trả phí khi có lưu lượng. */
const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const US_VIEW = { longitude: -98.5, latitude: 39.8, zoom: 3 };
const FIT = { padding: 64, maxZoom: 14 };

function boundsOf(listings: ListingCard[]): Bbox | null {
  if (listings.length === 0) return null;
  const lngs = listings.map((home) => home.longitude);
  const lats = listings.map((home) => home.latitude);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

/** MapLibre tự gán vai trò nút cho khung marker nếu chưa có, nhưng nút thật nằm bên trong. */
function clearMarkerRole(marker: MarkerInstance | null) {
  const element = marker?.getElement();
  element?.setAttribute('role', 'presentation');
  element?.setAttribute('aria-label', '');
}

const SOURCE = 'homes';

type Mark =
  | { kind: 'home'; id: string }
  | { kind: 'cluster'; id: number; count: number; longitude: number; latitude: number };

function toGeoJson(listings: ListingCard[]) {
  return {
    type: 'FeatureCollection' as const,
    features: listings.map(({ id, longitude, latitude }) => ({
      type: 'Feature' as const,
      properties: { id },
      geometry: { type: 'Point' as const, coordinates: [longitude, latitude] },
    })),
  };
}

/** Cụm và nhà lẻ mà MapLibre đang hiện. Một điểm có thể nằm ở nhiều tile nên phải bỏ trùng. */
function readMarks(map: MapRef): Mark[] {
  if (!map.getSource(SOURCE)) return [];
  const marks = new Map<string, Mark>();
  for (const { geometry, properties } of map.querySourceFeatures(SOURCE)) {
    if (geometry.type !== 'Point') continue;
    if (properties.cluster) {
      const [longitude = 0, latitude = 0] = geometry.coordinates;
      const id = Number(properties.cluster_id);
      const count = Number(properties.point_count);
      marks.set(`cluster-${id}`, { kind: 'cluster', id, count, longitude, latitude });
    } else {
      const id = String(properties.id);
      marks.set(id, { kind: 'home', id });
    }
  }
  return [...marks.values()];
}

/** Khung đang xem, cắt về giới hạn kinh độ vì bản đồ thu nhỏ có thể lặp lại thế giới. */
function visibleBbox(map: MapRef): Bbox {
  const [[west, south], [east, north]] = map.getBounds().toArray();
  return [Math.max(west, -180), Math.max(south, -90), Math.min(east, 180), Math.min(north, 90)];
}

export interface ListingMapProps {
  listings: ListingCard[];
  /** Vùng đang tìm. `null` thì bản đồ tự ôm vừa danh sách. */
  bbox: Bbox | null;
  /**
   * Gọi khi người dùng tự dời hoặc phóng bản đồ, không gọi khi bản đồ tự dời. Bỏ trống ở trang của
   * một căn nhà: điểm trên bản đồ là chính nhà đó nên không bấm được.
   */
  onMove?: (bbox: Bbox) => void;
  /** Căn nhà cần làm nổi. */
  pointedId?: string | null;
}

/** Bản đồ chỉ tạo một lần. Danh sách nhà đổi thì React thêm bớt marker và dời khung nhìn. */
export default function ListingMapInner({ listings, bbox, onMove, pointedId }: ListingMapProps) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const map = useRef<MapRef>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const homes = new Map(listings.map((home) => [home.id, home]));
  const selected = selectedId ? homes.get(selectedId) : undefined;

  const [initialViewState] = useState(() => {
    if (bbox) return { bounds: bbox };
    const bounds = boundsOf(listings);
    return bounds ? { bounds, fitBoundsOptions: FIT } : US_VIEW;
  });

  // Bản đồ còn trôi sau khi thả tay mà bộ lọc đổi thì phải dừng nó lại. Lần dừng đó cũng báo
  // `moveend` kèm sự kiện kéo cũ, nên đánh dấu để không hiểu nhầm là người dùng vừa dời bản đồ.
  const isAutoMoving = useRef(false);
  useEffect(() => {
    if (bbox || !map.current) return;
    const bounds = boundsOf(listings);
    isAutoMoving.current = true;
    map.current.stop();
    if (bounds) map.current.fitBounds(bounds, { ...FIT, duration: 0 });
    isAutoMoving.current = false;
  }, [listings, bbox]);

  const refreshMarks = () => {
    if (!map.current) return;
    const next = readMarks(map.current);
    // Bản đồ báo rất nhiều lần khi tải; giống hệt lần trước thì không render lại.
    setMarks((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
  };

  const openCluster = async (
    { id, longitude, latitude }: Extract<Mark, { kind: 'cluster' }>,
    originalEvent: MouseEvent,
  ) => {
    const source = map.current?.getSource<GeoJSONSource>(SOURCE);
    if (!source) return;
    const zoom = await source.getClusterExpansionZoom(id);
    // Cụm biến mất sau khi mở, nên trả focus về bản đồ cho người dùng bàn phím.
    map.current?.getCanvas().focus();
    map.current?.easeTo({ center: [longitude, latitude], zoom }, { originalEvent });
  };

  return (
    <MapView
      ref={map}
      initialViewState={initialViewState}
      mapStyle={STYLE_URL}
      cooperativeGestures
      onIdle={refreshMarks}
      onMoveEnd={(event) => {
        refreshMarks();
        if (isAutoMoving.current) return;
        if ('originalEvent' in event && event.originalEvent && map.current) {
          onMove?.(visibleBbox(map.current));
        }
      }}
      onSourceData={(event) => {
        if (event.sourceId === SOURCE && event.isSourceLoaded) refreshMarks();
      }}
      locale={{
        'Map.Title': t('map.label'),
        'NavigationControl.ZoomIn': t('map.zoomIn'),
        'NavigationControl.ZoomOut': t('map.zoomOut'),
        'AttributionControl.ToggleAttribution': t('map.attribution'),
        'CooperativeGesturesHandler.WindowsHelpText': t('map.scrollZoom'),
        'CooperativeGesturesHandler.MacHelpText': t('map.scrollZoomMac'),
        'CooperativeGesturesHandler.MobileHelpText': t('map.touchMove'),
      }}
    >
      <NavigationControl position="top-right" showCompass={false} />
      <Source
        id={SOURCE}
        type="geojson"
        data={toGeoJson(listings)}
        cluster
        clusterRadius={60}
        clusterMaxZoom={16}
      >
        {/* Lớp ẩn: MapLibre chỉ tính cụm cho nguồn đang có lớp dùng. Marker thật là nút HTML. */}
        <Layer id="homes-points" type="circle" paint={{ 'circle-opacity': 0 }} />
      </Source>
      {marks.map((mark) => {
        if (mark.kind === 'cluster') {
          return (
            <Marker
              key={`cluster-${mark.id}`}
              ref={clearMarkerRole}
              longitude={mark.longitude}
              latitude={mark.latitude}
              onClick={({ originalEvent }) => void openCluster(mark, originalEvent)}
            >
              <button
                type="button"
                aria-label={t('map.cluster', { count: mark.count })}
                className="grid size-11 cursor-pointer place-items-center rounded-full border-2 border-primary-fg bg-primary font-semibold text-primary-fg shadow-md"
              >
                {mark.count}
              </button>
            </Marker>
          );
        }
        const home = homes.get(mark.id);
        if (!home) return null;
        const price = (
          <span
            className={cn(
              'rounded-full px-2.5 py-1 text-tiny font-semibold shadow-md',
              home.id === pointedId
                ? 'bg-highlight text-highlight-fg outline-2 outline-primary'
                : 'bg-primary text-primary-fg',
            )}
          >
            {formatUsd(home.priceUsd)}
          </span>
        );
        if (!onMove) {
          return (
            <Marker
              key={home.id}
              ref={clearMarkerRole}
              longitude={home.longitude}
              latitude={home.latitude}
            >
              {price}
            </Marker>
          );
        }
        return (
          <Marker
            key={home.id}
            ref={clearMarkerRole}
            longitude={home.longitude}
            latitude={home.latitude}
            onClick={(event) => {
              // Không để bản đồ nhận cùng lần bấm, vì nó sẽ đóng popup vừa mở.
              event.originalEvent.stopPropagation();
              setSelectedId(home.id);
            }}
          >
            <button
              type="button"
              aria-label={`${formatUsd(home.priceUsd)}, ${home.addressLine}`}
              className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center"
            >
              {price}
            </button>
          </Marker>
        );
      })}
      {selected ? (
        <Popup
          key={selected.id}
          longitude={selected.longitude}
          latitude={selected.latitude}
          offset={18}
          closeButton={false}
          onClose={() => setSelectedId(null)}
        >
          <AppLink
            href={toPath(routes.listing(selected))}
            className="flex min-h-11 flex-col justify-center"
          >
            <span className="text-body font-semibold">{formatUsd(selected.priceUsd)}</span>
            <span className="text-small underline">{selected.addressLine}</span>
          </AppLink>
        </Popup>
      ) : null}
    </MapView>
  );
}
