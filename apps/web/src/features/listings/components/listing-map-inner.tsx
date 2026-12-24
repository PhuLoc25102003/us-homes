'use client';

import type { Bbox, ListingCard, MultiPolygonCoordinates } from '@homes/shared';
import { Layers } from 'lucide-react';
import { setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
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
import { Button } from '@/components/ui/button';
import { cn, formatUsd, formatUsdShort } from '@/lib/utils';
import { MapHomeCard } from './map-home-card';

// MapLibre 6 không tự tìm được file worker khi đã qua bundler; thiếu thì bản đồ trống.
setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());

/** Kiểu bản đồ miễn phí, không cần khoá API. Đổi sang nhà cung cấp trả phí khi có lưu lượng. */
const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
/** Ảnh vệ tinh của USGS: miễn phí, chỉ có nước Mỹ, nét tới mức phóng 16. */
const SATELLITE = {
  tiles: [
    'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}',
  ],
  maxzoom: 16,
  attribution: 'USGS The National Map',
};
const US_VIEW = { longitude: -98.5, latitude: 39.8, zoom: 3 };
const FIT = { padding: 64, maxZoom: 14 };

/** Khung ôm cả nơi đang tìm, chưa có ranh giới thì ôm các căn nhà. */
function boundsOf(listings: ListingCard[], boundary: MultiPolygonCoordinates | null): Bbox | null {
  const points: number[][] = boundary
    ? // Vài đảo của Alaska nằm bên kia kinh tuyến 180, tính vào thì khung ôm cả trái đất.
      boundary.flatMap(([outer = []]) => outer).filter(([lng = 0]) => lng < 0)
    : listings.map(({ longitude, latitude }) => [longitude, latitude]);
  if (points.length === 0) return null;
  const box: Bbox = [180, 90, -180, -90];
  for (const [lng = 0, lat = 0] of points) {
    box[0] = Math.min(box[0], lng);
    box[1] = Math.min(box[1], lat);
    box[2] = Math.max(box[2], lng);
    box[3] = Math.max(box[3], lat);
  }
  return box;
}

/** MapLibre không đọc được biến CSS. Hai màu này không đổi theo giao diện sáng hay tối. */
function brandColors() {
  const style = getComputedStyle(document.documentElement);
  return {
    line: style.getPropertyValue('--brand').trim(),
    casing: style.getPropertyValue('--brand-fg').trim(),
  };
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
  /** Nhà khách đã xem: giá có nền nhạt để khỏi mở lại. */
  seenIds?: string[];
  /** Ranh giới của nơi đang tìm. */
  boundary?: MultiPolygonCoordinates | null;
  /** Nút và nhãn nằm trên góc trên của bản đồ. */
  children?: ReactNode;
}

const NONE: string[] = [];

/** Bản đồ chỉ tạo một lần. Danh sách nhà đổi thì React thêm bớt marker và dời khung nhìn. */
export default function ListingMapInner({
  listings,
  bbox,
  onMove,
  pointedId,
  seenIds = NONE,
  boundary = null,
  children,
}: ListingMapProps) {
  const { t } = useTranslation();
  const map = useRef<MapRef>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isSatellite, setIsSatellite] = useState(false);
  /** Lớp chữ đầu tiên của kiểu bản đồ: ảnh vệ tinh và ranh giới nằm dưới, để tên đường vẫn đọc được. */
  const [labelLayer, setLabelLayer] = useState<string>();
  const [colors] = useState(brandColors);
  const homes = new Map(listings.map((home) => [home.id, home]));
  const selected = selectedId ? homes.get(selectedId) : undefined;

  const [initialViewState] = useState(() => {
    if (bbox) return { bounds: bbox };
    const bounds = boundsOf(listings, boundary);
    return bounds ? { bounds, fitBoundsOptions: FIT } : US_VIEW;
  });

  // Bản đồ còn trôi sau khi thả tay mà bộ lọc đổi thì phải dừng nó lại. Lần dừng đó cũng báo
  // `moveend` kèm sự kiện kéo cũ, nên đánh dấu để không hiểu nhầm là người dùng vừa dời bản đồ.
  const isAutoMoving = useRef(false);
  useEffect(() => {
    if (bbox || !map.current) return;
    const bounds = boundsOf(listings, boundary);
    isAutoMoving.current = true;
    map.current.stop();
    if (bounds) map.current.fitBounds(bounds, { ...FIT, duration: 0 });
    isAutoMoving.current = false;
  }, [listings, bbox, boundary]);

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
      // Bản đồ nhỏ giữa một trang dài thì không được giữ mất thao tác cuộn trang.
      cooperativeGestures={!onMove}
      onLoad={({ target }) =>
        setLabelLayer(target.getStyle().layers.find(({ type }) => type === 'symbol')?.id)
      }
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
      <NavigationControl position="bottom-right" showCompass={false} />
      {isSatellite ? (
        <Source id="satellite" type="raster" tileSize={256} {...SATELLITE}>
          <Layer id="satellite" type="raster" beforeId={labelLayer} />
        </Source>
      ) : null}
      {boundary ? (
        <Source
          id="boundary"
          type="geojson"
          data={{
            type: 'Feature',
            properties: {},
            geometry: { type: 'MultiPolygon', coordinates: boundary },
          }}
        >
          <Layer
            id="boundary-casing"
            type="line"
            paint={{ 'line-color': colors.casing, 'line-width': 5 }}
          />
          <Layer
            id="boundary-line"
            type="line"
            paint={{ 'line-color': colors.line, 'line-width': 2.5 }}
          />
        </Source>
      ) : null}
      <Source
        id={SOURCE}
        type="geojson"
        data={toGeoJson(listings)}
        cluster
        clusterRadius={44}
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
              home.id === pointedId || home.id === selectedId
                ? 'bg-highlight text-highlight-fg outline-2 outline-primary'
                : seenIds.includes(home.id)
                  ? 'border border-primary bg-surface text-text'
                  : 'bg-primary text-primary-fg',
            )}
          >
            {onMove ? formatUsdShort(home.priceUsd) : formatUsd(home.priceUsd)}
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
              // Bắt đầu bằng đúng chữ đang thấy, để người điều khiển bằng giọng nói gọi được.
              aria-label={`${formatUsdShort(home.priceUsd)}, ${home.addressLine}`}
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
          maxWidth="none"
          onClose={() => setSelectedId(null)}
        >
          <MapHomeCard home={selected} />
        </Popup>
      ) : null}
      {onMove ? (
        <>
          <div className="pointer-events-none absolute inset-x-3 top-3 flex text-body flex-wrap items-start gap-2 *:pointer-events-auto">
            {children}
          </div>
          <Button
            variant="secondary"
            aria-pressed={isSatellite}
            onClick={() => setIsSatellite(!isSatellite)}
            className={cn(
              // Bên trái ở mọi ngôn ngữ: MapLibre luôn đặt nút phóng ở bên phải.
              'absolute bottom-16 left-3 text-body shadow-md lg:bottom-3',
              isSatellite && 'border-primary bg-primary-soft hover:bg-primary-soft',
            )}
          >
            <Layers aria-hidden className="size-5" />
            {t('map.satellite')}
          </Button>
        </>
      ) : null}
    </MapView>
  );
}
