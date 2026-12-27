'use client';

import Image, { getImageProps } from 'next/image';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { cn, formatUsd, formatUsdShort } from '@/lib/utils';
import type { OpeningHome } from '../opening';
import { homePhoto } from '../photo-return';
import { HomeTransition, useHomeLink } from './home-transition';

/** Ảnh ngang phủ khung cao: màn dọc phải tải theo chiều cao, nếu không sẽ mờ. */
const STAGE_SIZES = '(min-width: 1024px) 100vw, 60rem';
const FRAME_SIZES = '8rem';
/** Mạng chậm thì mở luôn, không bắt khách đợi ảnh lớn. */
const PATIENCE_MS = 900;
/** Tiêu đề và các khung chỉ trồi lên lần đầu; quay lại trang chủ thì đứng yên. */
let hasRisen = false;

/** Bức treo ở đầu trang: một căn nhà, hoặc `null` là ảnh phòng khách lúc mới mở trang. */
type Picture = OpeningHome | null;

interface Layer {
  key: number;
  picture: Picture;
  /** Chỗ của khung ảnh lúc bấm, để ảnh nở ra từ đó. Tấm đầu tiên không có. */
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

const stageImage = (src: string) =>
  getImageProps({ src, alt: '', fill: true, sizes: STAGE_SIZES }).props;

/** Tải và giải nén sẵn ảnh lớn, để lúc nở ra không có khoảng trống. */
function loadStage(src: string) {
  const { srcSet, sizes, src: fallback } = stageImage(src);
  const image = new window.Image();
  image.sizes = sizes ?? '';
  image.srcset = srcSet ?? '';
  image.src = fallback;
  return image.decode().catch(() => undefined);
}

/**
 * Ảnh đầu trang chủ và các khung nhỏ bên cạnh, mỗi khung là một căn đang bán. Bấm một khung thì ảnh rời
 * khung, nở ra phủ đầu trang; bức đang treo về nằm vào khung đó, bấm lại là như cũ. Bấm tiếp thì chính
 * ảnh này thành đầu trang của căn nhà.
 */
export function HomeOpening({ homes, photoUrl }: { homes: OpeningHome[]; photoUrl: string }) {
  const { t } = useTranslation();
  const link = useHomeLink();
  const [rise] = useState(() => (hasRisen ? undefined : 'rise-in'));
  const stage = useRef<HTMLDivElement>(null);
  /** Lần bấm mới nhất: ảnh của lần trước tải xong muộn thì bỏ qua. */
  const turn = useRef(0);
  const [layers, setLayers] = useState<Layer[]>([{ key: 0, picture: null }]);
  const [frames, setFrames] = useState<Picture[]>(homes);

  useEffect(() => {
    hasRisen = true;
  }, []);

  const shown = layers.at(-1)?.picture ?? null;
  const urlOf = (picture: Picture) => picture?.photoUrl ?? photoUrl;

  const open = async (slot: number, frame: HTMLElement) => {
    const picture = frames[slot];
    if (picture === undefined) return;
    turn.current += 1;
    const key = turn.current;
    await Promise.race([
      loadStage(urlOf(picture)),
      new Promise((resolve) => setTimeout(resolve, PATIENCE_MS)),
    ]);
    if (key !== turn.current || !stage.current) return;
    const from = openFrom(stage.current, frame);
    // Tấm ngay trước nằm lại bên dưới cho tới khi tấm mới phủ kín.
    setLayers([...layers.slice(-1), { key, picture, from }]);
    setFrames(frames.with(slot, shown));
  };

  return (
    <>
      <div ref={stage} className="absolute inset-0 overflow-hidden rounded-2xl bg-brand">
        {layers.map(({ key, picture, from }, index) => {
          const image = (
            <div
              style={from}
              className={cn('absolute inset-0 overflow-hidden rounded-2xl', from && 'photo-opens')}
            >
              <Image
                src={urlOf(picture)}
                alt=""
                fill
                priority={key === 0}
                decoding={key === 0 ? undefined : 'sync'}
                sizes={STAGE_SIZES}
                className="object-cover"
              />
            </div>
          );
          const isTop = index === layers.length - 1;
          return picture && isTop ? (
            <HomeTransition key={key} part="photo" id={picture.id} isOn={link.isOpened}>
              {image}
            </HomeTransition>
          ) : (
            <div key={key} className="contents">
              {image}
            </div>
          );
        })}
        <div className="absolute inset-0 bg-linear-to-b from-scrim/65 via-scrim/20 via-60% to-scrim/10" />
        {/* Ảnh nhà thường có trời sáng: phủ đậm hơn để chữ đọc được. */}
        <div
          className={cn(
            'absolute inset-0 bg-linear-to-b from-scrim/45 via-scrim/40 via-40% to-scrim/0 to-65% transition-opacity duration-500',
            !shown && 'opacity-0',
          )}
        />
      </div>

      <h1
        className={cn(
          rise,
          'relative px-5 pt-22 text-center font-display text-hero font-light text-balance text-on-scrim lg:px-32 lg:pt-30',
          shown && 'sr-only',
        )}
      >
        {t('home.title')}
      </h1>
      <div aria-live="polite">
        {shown ? (
          <div
            key={shown.id}
            className="relative flex flex-col items-center px-5 pt-22 text-center text-on-scrim [--focus:var(--highlight)] lg:px-32 lg:pt-30"
          >
            <p className="rise-in font-display text-hero font-light text-balance">
              {shown.addressLine}
            </p>
            <p className="mt-4 flex flex-wrap justify-center gap-x-4 text-h2">
              <span>{shown.place}</span>
              <span className="font-bold tracking-tight">{formatUsd(shown.priceUsd)}</span>
            </p>
            <Button asChild variant="highlight" className="mt-6 px-6">
              <AppLink href={shown.href} onNavigate={link.onNavigate}>
                {t('home.openHome')}
              </AppLink>
            </Button>
          </div>
        ) : null}
      </div>

      {frames.length > 0 ? (
        <ul
          aria-label={t('search.title')}
          className="no-script:hidden pointer-events-none absolute inset-x-5 bottom-15 flex justify-center gap-2.5 [--focus:var(--highlight)] *:pointer-events-auto lg:inset-x-0 lg:bottom-22 lg:-mx-2 lg:flex-col lg:items-end lg:gap-3 lg:gutter"
        >
          {frames.map((picture, slot) => (
            <li key={slot} className={cn(rise, 'w-full max-w-20 lg:w-24 lg:max-w-none xl:w-28')}>
              <button
                {...(picture && homePhoto(picture.id))}
                type="button"
                aria-label={
                  picture
                    ? t('home.showHome', {
                        address: `${picture.addressLine}, ${picture.place}`,
                        // Viết như nhãn trên khung, để ra lệnh bằng giọng nói vẫn khớp.
                        price: formatUsdShort(picture.priceUsd),
                      })
                    : t('home.showFirst')
                }
                onPointerEnter={() => void loadStage(urlOf(picture))}
                onFocus={() => void loadStage(urlOf(picture))}
                onClick={(event) => void open(slot, event.currentTarget)}
                className="group/frame relative block aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-lg shadow-md ring-2 ring-on-scrim transition-[scale] duration-200 hover:scale-105"
              >
                <Image
                  key={urlOf(picture)}
                  src={urlOf(picture)}
                  alt=""
                  fill
                  fetchPriority="low"
                  sizes={FRAME_SIZES}
                  className="modal-fade object-cover"
                />
                {picture ? (
                  <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-scrim/90 to-scrim/0 px-2 pt-5 pb-1 text-start text-small font-bold text-on-scrim max-lg:hidden">
                    {formatUsdShort(picture.priceUsd)}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
