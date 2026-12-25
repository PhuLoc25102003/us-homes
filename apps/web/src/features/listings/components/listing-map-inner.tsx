'use client';

import type { Bbox, ListingCard, MultiPolygonCoordinates } from '@homes/shared';
import { setWorkerUrl } from 'maplibre-gl';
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
import { cn, formatUsd, formatUsdShort } from '@/lib/utils';
import { crowdedIds } from '../map-dots';
import { homeTag } from '../home-tag';
import { TAG_ICON } from './home-tags';
import { MapHomeCard } from './map-home-card';

// MapLibre 6 không tự tìm được file worker khi đã qua bundler; thiếu thì bản đồ trống.
setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());

/** Kiểu bản đồ miễn phí, không cần khoá API. Đổi sang nhà cung cấp trả phí khi có lưu lượng. */
const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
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
  /** Chưa biết mức phóng thì nhà nào cũng là chấm. */
  const [zoom, setZoom] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [colors] = useState(brandColors);
  const [openedAt] = useState(() => Date.now());
  const selected = listings.find(({ id }) => id === selectedId);
  const crowded = crowdedIds(listings, zoom);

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

  return (
    <MapView
      ref={map}
      initialViewState={initialViewState}
      mapStyle={STYLE_URL}
      // Bản đồ nhỏ giữa một trang dài thì không được giữ mất thao tác cuộn trang.
      cooperativeGestures={!onMove}
      onLoad={({ target }) => {
        setZoom(target.getZoom());
      }}
      onMoveEnd={(event) => {
        setZoom(event.viewState.zoom);
        if (isAutoMoving.current) return;
        if ('originalEvent' in event && event.originalEvent && map.current) {
          onMove?.(visibleBbox(map.current));
        }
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
      {listings.map((home) => {
        const isPointed = home.id === pointedId || home.id === selectedId;
        // Căn đang chỉ tới thì luôn hiện giá, nằm trên các chấm khác.
        const isDot = crowded.has(home.id) && !isPointed;
        const tone = isPointed
          ? 'bg-highlight text-highlight-fg outline-2 outline-primary'
          : seenIds.includes(home.id)
            ? 'border-primary bg-surface text-text'
            : 'border-primary-fg bg-primary text-primary-fg';
        const tag = onMove ? homeTag(home, openedAt) : null;
        const Icon = tag && TAG_ICON[tag];
        const mark = isDot ? (
          <span
            className={cn(
              'grid place-items-center rounded-full border-2 shadow-md',
              Icon ? 'size-5.5' : 'size-3.5',
              tone,
            )}
          >
            {Icon ? <Icon aria-hidden className="size-3" /> : null}
          </span>
        ) : (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-tiny font-semibold shadow-md',
              tone,
            )}
          >
            {Icon ? <Icon aria-hidden className="size-3.5" /> : null}
            {onMove ? formatUsdShort(home.priceUsd) : formatUsd(home.priceUsd)}
          </span>
        );
        return (
          <Marker
            key={home.id}
            ref={clearMarkerRole}
            longitude={home.longitude}
            latitude={home.latitude}
            style={{ zIndex: isPointed ? 1 : undefined }}
            onClick={
              onMove
                ? (event) => {
                    // Không để bản đồ nhận cùng lần bấm, vì nó sẽ đóng popup vừa mở. Bấm lại thì đóng.
                    event.originalEvent.stopPropagation();
                    setSelectedId(home.id === selectedId ? null : home.id);
                  }
                : undefined
            }
          >
            {onMove ? (
              <button
                type="button"
                // Bắt đầu bằng đúng chữ đang thấy, để người điều khiển bằng giọng nói gọi được.
                aria-label={[
                  formatUsdShort(home.priceUsd),
                  home.addressLine,
                  tag && t(`listing.tags.${tag}`),
                ]
                  .filter(Boolean)
                  .join(', ')}
                aria-expanded={home.id === selectedId}
                title={tag ? t(`listing.tags.${tag}`) : undefined}
                className={cn(
                  'flex cursor-pointer items-center justify-center rounded-full',
                  // Các chấm đứng sát nhau: vùng bấm 44 px sẽ che mất chấm bên cạnh.
                  isDot ? 'size-6 transition-transform hover:scale-125' : 'min-h-11 min-w-11',
                )}
              >
                {mark}
              </button>
            ) : (
              mark
            )}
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
        <div className="pointer-events-none absolute inset-x-3 top-3 flex text-body flex-wrap items-start gap-2 *:pointer-events-auto">
          {children}
        </div>
      ) : null}
    </MapView>
  );
}
