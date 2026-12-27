'use client';

import { getImageProps } from 'next/image';
import { useRef, useState, type CSSProperties } from 'react';

/** Mạng chậm thì đổi ảnh luôn, không bắt khách đợi ảnh lớn. */
const PATIENCE_MS = 900;

export interface Layer<T> {
  key: number;
  item: T;
  /** Chỗ của khung ảnh lúc bấm, để ảnh nở ra từ đó. Không có thì ảnh hiện dần tại chỗ. */
  from?: CSSProperties;
}

/** Đo khung vừa bấm so với ảnh lớn: vùng nhìn thấy và tỉ lệ ảnh lúc bắt đầu nở. */
function openFrom(stage: HTMLElement, frame: HTMLElement): CSSProperties {
  const outer = stage.getBoundingClientRect();
  const inner = frame.getBoundingClientRect();
  const photo = frame.querySelector('img');
  const [width, height] = [photo?.naturalWidth || 3, photo?.naturalHeight || 2];
  // Hai ảnh đều `object-cover` và căn giữa, nên chỉ cần thu theo tỉ lệ này là trùng khít.
  const cover = (box: DOMRect) => Math.max(box.width / width, box.height / height);
  const edges = [
    inner.top - outer.top,
    outer.right - inner.right,
    outer.bottom - inner.bottom,
    inner.left - outer.left,
  ];
  const x = inner.left + inner.width / 2 - outer.left - outer.width / 2;
  const y = inner.top + inner.height / 2 - outer.top - outer.height / 2;
  return {
    '--frame': `inset(${edges.map((edge) => `${edge}px`).join(' ')} round var(--radius-lg))`,
    '--photo': `translate(${x}px, ${y}px) scale(${cover(inner) / cover(outer)})`,
  } as CSSProperties;
}

/** Tải và giải nén sẵn ảnh lớn, để lúc đổi ảnh không có khoảng trống. */
function loadPhoto(url: string, sizes: string) {
  const { props } = getImageProps({ src: url, alt: '', fill: true, sizes });
  const image = new window.Image();
  image.sizes = props.sizes ?? '';
  image.srcset = props.srcSet ?? '';
  image.src = props.src;
  return image.decode().catch(() => undefined);
}

/**
 * Các tấm ảnh chồng lên nhau ở đầu trang chủ và trang nhà. Tấm mới nằm trên cùng, nở ra từ khung vừa bấm hoặc
 * hiện dần; tấm ngay trước nằm lại bên dưới cho tới khi tấm mới phủ kín.
 */
export function usePhotoLayers<T>(first: T, urlOf: (item: T) => string, sizes: string) {
  const stage = useRef<HTMLDivElement>(null);
  /** Lần đổi mới nhất: ảnh của lần trước tải xong muộn thì bỏ qua. */
  const turn = useRef(0);
  const [layers, setLayers] = useState<Layer<T>[]>([{ key: 0, item: first }]);

  const load = (item: T) => loadPhoto(urlOf(item), sizes);
  /** Trả `false` khi khách đã bấm sang ảnh khác trong lúc chờ. */
  const show = async (item: T, frame?: HTMLElement) => {
    turn.current += 1;
    const key = turn.current;
    await Promise.race([load(item), new Promise((resolve) => setTimeout(resolve, PATIENCE_MS))]);
    if (key !== turn.current || !stage.current) return false;
    const from = frame && openFrom(stage.current, frame);
    setLayers((now) => [...now.slice(-1), { key, item, from }]);
    return true;
  };
  return { stage, layers, load, show };
}
