import type { AppLocale, TimeZone } from '@homes/shared';
import { escapeHtml } from './account-mails';
import { mailHtml } from './mail-html';
import type { Mail } from './mail.service';

interface Words {
  subject: (address: string) => string;
  body: (agent: string, address: string) => string;
  button: string;
  note: string;
}

/** Tiếng Pháp của Canada mới có tên múi giờ thay vì UTC−8. */
const DATE_LOCALE: Partial<Record<AppLocale, string>> = { tl: 'fil', fr: 'fr-CA' };

const WORDS: Record<AppLocale, Words> = {
  en: {
    subject: (address) => `Your visit to ${address}`,
    body: (agent, address) => `${agent} can show you ${address} at this time:`,
    button: 'Confirm or ask for another time',
    note: 'You can also add the visit to your calendar on that page. The link is only for you.',
  },
  es: {
    subject: (address) => `Tu visita a ${address}`,
    body: (agent, address) => `${agent} puede mostrarte ${address} a esta hora:`,
    button: 'Confirmar o pedir otra hora',
    note: 'En esa página también puedes agregar la visita a tu calendario. El enlace es solo para ti.',
  },
  zh: {
    subject: (address) => `看房预约：${address}`,
    body: (agent, address) => `${agent} 可以在以下时间带你看 ${address}：`,
    button: '确认或要求改时间',
    note: '你也可以在该页面把看房时间加入日历。此链接仅供你使用。',
  },
  tl: {
    subject: (address) => `Ang pagbisita mo sa ${address}`,
    body: (agent, address) => `Maipapakita sa iyo ni ${agent} ang ${address} sa oras na ito:`,
    button: 'Kumpirmahin o humiling ng ibang oras',
    note: 'Maidaragdag mo rin ang pagbisita sa kalendaryo mo sa page na iyon. Para sa iyo lang ang link.',
  },
  vi: {
    subject: (address) => `Lịch xem nhà ${address}`,
    body: (agent, address) => `${agent} có thể dẫn bạn xem ${address} vào lúc:`,
    button: 'Đồng ý hoặc xin giờ khác',
    note: 'Bạn cũng thêm được buổi hẹn vào lịch ở trang đó. Link này chỉ dành cho bạn.',
  },
  ar: {
    subject: (address) => `زيارتك إلى ${address}`,
    body: (agent, address) => `يمكن لـ ${agent} أن يريك ${address} في هذا الموعد:`,
    button: 'تأكيد الموعد أو طلب موعد آخر',
    note: 'يمكنك أيضاً إضافة الزيارة إلى تقويمك من تلك الصفحة. هذا الرابط لك وحدك.',
  },
  fr: {
    subject: (address) => `Votre visite de ${address}`,
    body: (agent, address) => `${agent} peut vous faire visiter ${address} à cet horaire\u00a0:`,
    button: 'Confirmer ou demander un autre horaire',
    note: 'Vous pouvez aussi ajouter la visite à votre agenda sur cette page. Le lien est réservé à vous seul.',
  },
  ko: {
    subject: (address) => `집 방문 일정: ${address}`,
    body: (agent, address) =>
      `${agent} 에이전트가 다음 시간에 ${address}을(를) 보여 드릴 수 있습니다:`,
    button: '확인하거나 다른 시간 요청하기',
    note: '해당 페이지에서 방문 일정을 캘린더에 추가할 수도 있습니다. 이 링크는 본인만 사용하세요.',
  },
};

export function tourTimeMail({
  to,
  locale,
  address,
  startsAt,
  timeZone,
  agentName,
  url,
}: {
  to: string;
  locale: AppLocale;
  address: string;
  startsAt: Date;
  timeZone: TimeZone;
  agentName: string;
  url: string;
}): Mail {
  const { subject, body, button, note } = WORDS[locale];
  const when = new Intl.DateTimeFormat(DATE_LOCALE[locale] ?? locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(startsAt);
  const intro = body(agentName, address);
  return {
    to,
    subject: subject(address),
    text: `${intro}\n\n${when}\n\n${button}: ${url}\n\n${note}\n`,
    html: mailHtml(
      locale,
      `<p>${escapeHtml(intro)}</p><p><strong>${escapeHtml(when)}</strong></p><p><a href="${escapeHtml(url)}">${button}</a></p><p>${note}</p>`,
    ),
  };
}
