import type { ListingDetail } from '@homes/shared';
import {
  Accessibility,
  ArrowUpDown,
  Bath,
  Building2,
  CookingPot,
  Dumbbell,
  Fence,
  Flame,
  Hammer,
  House,
  LampDesk,
  Mountain,
  MoveVertical,
  PlugZap,
  Shirt,
  SolarPanel,
  Sprout,
  SunMedium,
  Trees,
  UtensilsCrossed,
  Warehouse,
  Waves,
  WavesLadder,
  type LucideIcon,
} from 'lucide-react';
import { SHEET } from '@/components/common/frame';
import type { Translate } from '@/lib/i18n/server';
import { highlightsOf, type Highlight, type StandOut } from '../home-details';

const ICONS: Record<StandOut, LucideIcon> = {
  water_view: Waves,
  mountain_view: Mountain,
  city_view: Building2,
  park_view: Trees,
  pool: WavesLadder,
  guest_house: House,
  solar_panels: SolarPanel,
  ev_charger: PlugZap,
  hot_tub: Bath,
  fireplace: Flame,
  finished_basement: Warehouse,
  high_ceilings: MoveVertical,
  kitchen_island: CookingPot,
  home_office: LampDesk,
  outdoor_kitchen: UtensilsCrossed,
  balcony: SunMedium,
  deck: SunMedium,
  garden: Sprout,
  fenced_yard: Fence,
  walk_in_closet: Shirt,
  step_free_entry: Accessibility,
  elevator: ArrowUpDown,
  hoa_pool: WavesLadder,
  hoa_gym: Dumbbell,
};

function look(highlight: Highlight, t: Translate): [LucideIcon, string] {
  if ('feature' in highlight) {
    return [ICONS[highlight.feature], t(`features.names.${highlight.feature}`)];
  }
  const { kind, year } = highlight;
  return kind === 'renovated'
    ? [Hammer, t('facts.renovatedIn', { year })]
    : [House, t('facts.roofIn', { year })];
}

/** Lời giới thiệu, và vài điểm đáng nói nhất rút ra từ thông tin của căn nhà. */
export function HomeAbout({ listing, t }: { listing: ListingDetail; t: Translate }) {
  const highlights = highlightsOf(listing, new Date().getFullYear());
  if (!listing.description && highlights.length === 0) return null;
  return (
    <section aria-labelledby="about-title" className={SHEET}>
      <h2 id="about-title" className="font-display text-h1 font-light text-balance">
        {t('listing.description')}
      </h2>
      {highlights.length > 0 ? (
        <ul
          aria-label={t('facts.highlights')}
          className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3"
        >
          {highlights.map((highlight) => {
            const [Icon, label] = look(highlight, t);
            return (
              <li key={label} className="flex items-center gap-3 font-medium">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                  <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0">{label}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
      {listing.description ? (
        <p className="mt-6 max-w-[65ch] whitespace-pre-line">{listing.description}</p>
      ) : null}
    </section>
  );
}
