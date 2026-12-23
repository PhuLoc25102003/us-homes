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
  zh: {
    columns: [
      '收到时间（UTC）',
      '姓名',
      '电子邮箱',
      '电话',
      '可致电或发短信',
      '房屋',
      '留言',
      '看房日期',
      '看房时段',
      '状态',
      '负责人',
      '团队备注',
    ],
    parts: { morning: '上午', afternoon: '下午', evening: '晚上' },
    status: { new: '新', contacted: '已联系', closed: '已关闭' },
    yes: '是',
    no: '否',
  },
  tl: {
    columns: [
      'Natanggap (UTC)',
      'Pangalan',
      'Email',
      'Telepono',
      'Puwedeng tawagan o i-text',
      'Bahay',
      'Mensahe',
      'Araw ng pagbisita',
      'Oras ng pagbisita',
      'Status',
      'Hawak ni',
      'Tala ng team',
    ],
    parts: { morning: 'Umaga', afternoon: 'Hapon', evening: 'Gabi' },
    status: { new: 'Bago', contacted: 'Nakontak', closed: 'Sarado' },
    yes: 'Oo',
    no: 'Hindi',
  },
  vi: {
    columns: [
      'Nhận lúc (UTC)',
      'Tên',
      'Email',
      'Điện thoại',
      'Đồng ý gọi hoặc nhắn tin',
      'Nhà',
      'Lời nhắn',
      'Ngày xem nhà',
      'Buổi xem nhà',
      'Trạng thái',
      'Người phụ trách',
      'Ghi chú của nhóm',
    ],
    parts: { morning: 'Buổi sáng', afternoon: 'Buổi chiều', evening: 'Buổi tối' },
    status: { new: 'Mới', contacted: 'Đã liên hệ', closed: 'Đã đóng' },
    yes: 'Có',
    no: 'Không',
  },
  ar: {
    columns: [
      'تاريخ الاستلام (UTC)',
      'الاسم',
      'البريد الإلكتروني',
      'الهاتف',
      'يوافق على الاتصال أو الرسائل',
      'المنزل',
      'الرسالة',
      'يوم الزيارة',
      'وقت الزيارة',
      'الحالة',
      'المسؤول',
      'ملاحظة الفريق',
    ],
    parts: { morning: 'صباحاً', afternoon: 'بعد الظهر', evening: 'مساءً' },
    status: { new: 'جديد', contacted: 'تم التواصل', closed: 'مغلق' },
    yes: 'نعم',
    no: 'لا',
  },
  ko: {
    columns: [
      '받은 시간(UTC)',
      '이름',
      '이메일',
      '전화번호',
      '전화 또는 문자 동의',
      '집',
      '메시지',
      '방문 날짜',
      '방문 시간대',
      '상태',
      '담당자',
      '팀 메모',
    ],
    parts: { morning: '오전', afternoon: '오후', evening: '저녁' },
    status: { new: '신규', contacted: '연락 완료', closed: '종료' },
    yes: '예',
    no: '아니요',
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
