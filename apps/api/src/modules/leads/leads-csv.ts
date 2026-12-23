import type { AppLocale, LeadOutcome, LeadStatus, TourPart } from '@homes/shared';
import { stringify } from 'csv-stringify/sync';
import type { LeadsRepository } from './leads.repository';

type Row = Awaited<ReturnType<LeadsRepository['forExport']>>[number];

interface Labels {
  columns: string[];
  parts: Record<TourPart, string>;
  status: Record<LeadStatus, string>;
  outcome: Record<LeadOutcome, string>;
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
      'Result',
      'Handled by',
      'Team note',
    ],
    parts: { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' },
    status: { new: 'New', contacted: 'Contacted', closed: 'Closed' },
    outcome: {
      bought: 'Bought with us',
      bought_elsewhere: 'Bought another home',
      price: 'Price too high',
      financing: 'No loan',
      stopped_looking: 'Stopped looking',
      no_reply: 'No reply',
      other: 'Other',
    },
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
      'Resultado',
      'A cargo de',
      'Nota del equipo',
    ],
    parts: { morning: 'Mañana', afternoon: 'Tarde', evening: 'Noche' },
    status: { new: 'Nuevo', contacted: 'Contactado', closed: 'Cerrado' },
    outcome: {
      bought: 'Compró con nosotros',
      bought_elsewhere: 'Compró otra casa',
      price: 'Precio muy alto',
      financing: 'Sin préstamo',
      stopped_looking: 'Dejó de buscar',
      no_reply: 'No respondió',
      other: 'Otro',
    },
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
      '结果',
      '负责人',
      '团队备注',
    ],
    parts: { morning: '上午', afternoon: '下午', evening: '晚上' },
    status: { new: '新', contacted: '已联系', closed: '已关闭' },
    outcome: {
      bought: '通过我们购买',
      bought_elsewhere: '买了别的房屋',
      price: '价格太高',
      financing: '贷款未批',
      stopped_looking: '不再找房',
      no_reply: '没有回复',
      other: '其他',
    },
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
      'Resulta',
      'Hawak ni',
      'Tala ng team',
    ],
    parts: { morning: 'Umaga', afternoon: 'Hapon', evening: 'Gabi' },
    status: { new: 'Bago', contacted: 'Nakontak', closed: 'Sarado' },
    outcome: {
      bought: 'Bumili sa atin',
      bought_elsewhere: 'Bumili ng ibang bahay',
      price: 'Masyadong mahal',
      financing: 'Walang loan',
      stopped_looking: 'Huminto sa paghahanap',
      no_reply: 'Hindi sumagot',
      other: 'Iba pa',
    },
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
      'Kết quả',
      'Người phụ trách',
      'Ghi chú của nhóm',
    ],
    parts: { morning: 'Buổi sáng', afternoon: 'Buổi chiều', evening: 'Buổi tối' },
    status: { new: 'Mới', contacted: 'Đã liên hệ', closed: 'Đã đóng' },
    outcome: {
      bought: 'Mua qua mình',
      bought_elsewhere: 'Mua căn khác',
      price: 'Giá quá cao',
      financing: 'Không vay được',
      stopped_looking: 'Ngừng tìm nhà',
      no_reply: 'Không trả lời',
      other: 'Lý do khác',
    },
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
      'النتيجة',
      'المسؤول',
      'ملاحظة الفريق',
    ],
    parts: { morning: 'صباحاً', afternoon: 'بعد الظهر', evening: 'مساءً' },
    status: { new: 'جديد', contacted: 'تم التواصل', closed: 'مغلق' },
    outcome: {
      bought: 'اشترى من خلالنا',
      bought_elsewhere: 'اشترى منزلاً آخر',
      price: 'السعر مرتفع',
      financing: 'لم يحصل على قرض',
      stopped_looking: 'توقف عن البحث',
      no_reply: 'لم يرد',
      other: 'سبب آخر',
    },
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
      '결과',
      '담당자',
      '팀 메모',
    ],
    parts: { morning: '오전', afternoon: '오후', evening: '저녁' },
    status: { new: '신규', contacted: '연락 완료', closed: '종료' },
    outcome: {
      bought: '우리를 통해 구매',
      bought_elsewhere: '다른 집 구매',
      price: '가격이 높음',
      financing: '대출 불가',
      stopped_looking: '집 찾기 중단',
      no_reply: '답변 없음',
      other: '기타',
    },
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
  const { columns, parts, status, outcome, yes, no } = LABELS[locale];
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
      row.outcome && outcome[row.outcome],
      row.assignee?.displayName,
      row.note,
    ]),
    { header: true, columns, bom: true, escape_formulas: true, record_delimiter: 'windows' },
  );
}
