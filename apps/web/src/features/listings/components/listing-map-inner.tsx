'use client';

import type { ListingCard } from '@homes/shared';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';
import { formatUsd } from '@/lib/utils';

/** Kiểu bản đồ miễn phí, không cần khoá API. Đổi sang nhà cung cấp trả phí khi có lưu lượng. */
const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const US_CENTER: [number, number] = [-98.5, 39.8];

export default function ListingMapInner({ listings }: { listings: ListingCard[] }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!container.current) return;
    const map = new maplibregl.Map({
      container: container.current,
      style: STYLE_URL,
      center: US_CENTER,
      zoom: 3,
      cooperativeGestures: true,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    const markerColor =
      getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim() ||
      'currentColor';
    const bounds = new maplibregl.LngLatBounds();
    for (const home of listings) {
      const lngLat: [number, number] = [home.longitude, home.latitude];
      new maplibregl.Marker({ color: markerColor })
        .setLngLat(lngLat)
        .setPopup(
          new maplibregl.Popup({ offset: 24 }).setText(
            `${formatUsd(home.priceUsd)} · ${home.addressLine}`,
          ),
        )
        .addTo(map);
      bounds.extend(lngLat);
    }
    if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 48, maxZoom: 14, duration: 0 });
    return () => map.remove();
  }, [listings]);

  return <div ref={container} className="size-full" />;
}
