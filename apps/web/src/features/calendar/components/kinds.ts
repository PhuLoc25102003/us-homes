import type { CalendarItem } from '@homes/shared';
import {
  CalendarOff,
  DoorOpen,
  KeyRound,
  PhoneCall,
  StickyNote,
  type LucideIcon,
} from 'lucide-react';

/** Hình và màu của từng loại việc, dùng chung cho ô lịch, chú thích và danh sách trong ngày. */
export const KINDS: Record<CalendarItem['kind'], { icon: LucideIcon; chip: string }> = {
  visit: { icon: KeyRound, chip: 'bg-primary text-primary-fg' },
  openHouse: { icon: DoorOpen, chip: 'bg-warning-soft text-warning' },
  callBack: { icon: PhoneCall, chip: 'bg-primary-soft text-primary' },
  sellerCallBack: { icon: PhoneCall, chip: 'bg-primary-soft text-primary' },
  timeOff: { icon: CalendarOff, chip: 'bg-surface-muted text-text-muted' },
  note: { icon: StickyNote, chip: 'border border-border-strong text-text' },
};
