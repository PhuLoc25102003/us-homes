'use client';

import type { ListingCard } from '@homes/shared';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import MapView, {
  Marker,
  NavigationControl,
  Popup,
  type MapRef,
  type MarkerInstance,
} from 'react-map-gl/maplibre';
import { AppLink } from '@/components/common/app-link';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { formatUsd } from '@/lib/utils';

/** Kiểu bản đồ miễn phí, không cần khoá API. Đổi sang nhà cung cấp trả phí khi có lưu lượng. */
const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const US_VIEW = { longitude: -98.5, latitude: 39.8, zoom: 3 };
const FIT = { padding: 64, maxZoom: 14 };

type Bounds = [west: number, south: number, east: number, north: number];

function boundsOf(listings: ListingCard[]): Bounds | null {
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

/** Bản đồ chỉ tạo một lần. Danh sách nhà đổi thì React thêm bớt marker và dời khung nhìn. */
export default function ListingMapInner({ listings }: { listings: ListingCard[] }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const map = useRef<MapRef>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = listings.find((home) => home.id === selectedId);

  const [initialViewState] = useState(() => {
    const bounds = boundsOf(listings);
    return bounds ? { bounds, fitBoundsOptions: FIT } : US_VIEW;
  });

  useEffect(() => {
    const bounds = boundsOf(listings);
    if (bounds) map.current?.fitBounds(bounds, { ...FIT, duration: 0 });
  }, [listings]);

  return (
    <MapView
      ref={map}
      initialViewState={initialViewState}
      mapStyle={STYLE_URL}
      cooperativeGestures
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
      {listings.map((home) => (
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
            <span className="rounded-full bg-primary px-2.5 py-1 text-tiny font-semibold text-primary-fg shadow-md">
              {formatUsd(home.priceUsd)}
            </span>
          </button>
        </Marker>
      ))}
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
