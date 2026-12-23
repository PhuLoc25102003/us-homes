import type { AppLocale, LeadStatus, TourPart } from '@homes/shared';
import { stringify } from 'csv-stringify/sync';
import type { LeadsRepository } from './leads.repository';

type Row = Awaited<ReturnType<LeadsRepository['forExport']>>[number];

interface Labels {
  columns: string[];
  parts: Record<TourPart, string>;
  status: Record<LeadStatus, string>;
  yes: string;
  no: string;
}

const LABELS: Record<AppLocale, Labels> = {
  en: {
    columns: [
      'Received (UTC)',
      'Name',
      'Email',
      'Phone',
      'OK to call or text',
      'Home',
      'Message',
      'Visit day',
      'Visit time',
      'Status',
      'Handled by',
      'Team note',
    ],
    parts: { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' },
    status: { new: 'New', contacted: 'Contacted', closed: 'Closed' },
    yes: 'Yes',
    no: 'No',
  },
  es: {
    columns: [
      'Recibido (UTC)',
      'Nombre',
      'Correo electrónico',
      'Teléfono',
      'Acepta llamadas o mensajes',
      'Casa',
      'Mensaje',
      'Día de visita',
      'Hora de visita',
      'Estado',
      'A cargo de',
      'Nota del equipo',
    ],
    parts: { morning: 'Mañana', afternoon: 'Tarde', evening: 'Noche' },
    status: { new: 'Nuevo', contacted: 'Contactado', closed: 'Cerrado' },
    yes: 'Sí',
    no: 'No',
  },
};

/** Bỏ dấu cộng ở đầu, vì ô bắt đầu bằng `+` bị coi là công thức. */
const usPhone = (phone: string) => phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3');

/**
 * Khách tự gõ tên và lời nhắn, nên `escape_formulas` bắt buộc phải bật: ô bắt đầu bằng `=`, `+`, `-`
 * hay `@` sẽ chạy như công thức khi mở bằng Excel. `bom` để Excel đọc đúng chữ có dấu.
 */
export function leadsCsv(rows: Row[], locale: AppLocale): string {
  const { columns, parts, status, yes, no } = LABELS[locale];
  return stringify(
    rows.map((row) => [
      row.createdAt.toISOString().slice(0, 16).replace('T', ' '),
      row.name,
      row.email,
      row.phone && usPhone(row.phone),
      row.contactConsent ? yes : no,
      `${row.listing.addressLine}, ${row.listing.city}, ${row.listing.state} ${row.listing.postalCode}`,
      row.message,
      row.tourDate?.toISOString().slice(0, 10),
      row.tourPart && parts[row.tourPart],
      status[row.status],
      row.assignee?.displayName,
      row.note,
    ]),
    { header: true, columns, bom: true, escape_formulas: true, record_delimiter: 'windows' },
  );
}
