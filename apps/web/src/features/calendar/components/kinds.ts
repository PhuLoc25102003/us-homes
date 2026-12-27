import type { CalendarItem } from '@homes/shared';
import {
  CalendarOff,
  DoorOpen,
  KeyRound,
  PhoneCall,
  StickyNote,
  type LucideIcon,
} from 'lucide-react';

/**
 * Hình và màu của từng loại việc. Màu nhạt để cả tháng vẫn dễ đọc; màu đậm duy nhất trên lịch là hôm nay. Dùng chung
 * cho ô lịch, chú thích và danh sách trong ngày.
 */
export const KINDS: Record<CalendarItem['kind'], { icon: LucideIcon; chip: string }> = {
  visit: { icon: KeyRound, chip: 'bg-primary-soft text-primary' },
  openHouse: { icon: DoorOpen, chip: 'bg-warning-soft text-warning' },
  callBack: { icon: PhoneCall, chip: 'border border-primary/50 text-primary' },
  sellerCallBack: { icon: PhoneCall, chip: 'border border-primary/50 text-primary' },
  timeOff: { icon: CalendarOff, chip: 'bg-surface-muted text-text-muted' },
  note: { icon: StickyNote, chip: 'border border-border-strong text-text' },
};
