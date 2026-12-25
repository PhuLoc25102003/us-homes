import type { AppLocale } from '@homes/shared';
import { escapeHtml } from './account-mails';
import { mailHtml } from './mail-html';
import type { Mail } from './mail.service';

const CONTENT: Record<
  AppLocale,
  (brokerage: string) => { subject: string; body: string; button: string; note: string }
> = {
  en: (brokerage) => ({
    subject: `Join ${brokerage} on Homes`,
    body: `${brokerage} invited you to join their staff on Homes.`,
    button: 'See the invite',
    note: 'The link works once, for 7 days. Do not forward it. If you do not know this brokerage, ignore this email.',
  }),
  es: (brokerage) => ({
    subject: `Únete a ${brokerage} en Homes`,
    body: `${brokerage} te invitó a formar parte de su equipo en Homes.`,
    button: 'Ver la invitación',
    note: 'El enlace funciona una sola vez, durante 7 días. No lo reenvíes. Si no conoces esta agencia, ignora este correo.',
  }),
  zh: (brokerage) => ({
    subject: `加入 Homes 上的 ${brokerage}`,
    body: `${brokerage} 邀请你成为其在 Homes 上的员工。`,
    button: '查看邀请',
    note: '链接只能使用一次，7 天内有效。请勿转发。如果你不认识这家经纪公司，请忽略此邮件。',
  }),
  tl: (brokerage) => ({
    subject: `Sumali sa ${brokerage} sa Homes`,
    body: `Inimbitahan ka ng ${brokerage} na sumali sa staff nila sa Homes.`,
    button: 'Tingnan ang imbitasyon',
    note: 'Isang beses lang gagana ang link, sa loob ng 7 araw. Huwag itong ipasa. Kung hindi mo kilala ang brokerage na ito, huwag pansinin ang email na ito.',
  }),
  vi: (brokerage) => ({
    subject: `Tham gia ${brokerage} trên Homes`,
    body: `${brokerage} mời bạn làm nhân viên của họ trên Homes.`,
    button: 'Xem lời mời',
    note: 'Link chỉ dùng được một lần, trong 7 ngày. Đừng chuyển tiếp. Nếu bạn không biết công ty này, hãy bỏ qua email.',
  }),
  ar: (brokerage) => ({
    subject: `انضم إلى ${brokerage} على Homes`,
    body: `دعتك ${brokerage} للانضمام إلى موظفيها على Homes.`,
    button: 'عرض الدعوة',
    note: 'يعمل الرابط مرة واحدة خلال 7 أيام. لا تُعد توجيهه. إذا كنت لا تعرف هذه الشركة فتجاهل هذه الرسالة.',
  }),
  fr: (brokerage) => ({
    subject: `Rejoignez ${brokerage} sur Homes`,
    body: `${brokerage} vous invite à rejoindre son équipe sur Homes.`,
    button: 'Voir l’invitation',
    note: 'Le lien fonctionne une seule fois, pendant 7 jours. Ne le transférez pas. Si vous ne connaissez pas cette agence, ignorez cet e-mail.',
  }),
  ko: (brokerage) => ({
    subject: `Homes에서 ${brokerage}에 참여하세요`,
    body: `${brokerage}에서 Homes 직원으로 초대했습니다.`,
    button: '초대 보기',
    note: '링크는 7일 동안 한 번만 사용할 수 있습니다. 다른 사람에게 전달하지 마세요. 모르는 중개회사라면 이 이메일을 무시하세요.',
  }),
};

/** Tên công ty do quản trị hệ thống đặt, không phải chữ người dùng tự nhập. */
export function staffInviteMail(
  to: string,
  locale: AppLocale,
  brokerage: string,
  url: string,
): Mail {
  const { subject, body, button, note } = CONTENT[locale](brokerage);
  return {
    to,
    subject,
    text: `${body}\n\n${button}: ${url}\n\n${note}\n`,
    html: mailHtml(
      locale,
      `<p>${escapeHtml(body)}</p><p><a href="${escapeHtml(url)}">${button}</a></p><p>${note}</p>`,
    ),
  };
}
