import type { AppLocale } from '@homes/shared';
import { escapeHtml } from './account-mails';
import { mailHtml } from './mail-html';
import type { Mail } from './mail.service';

interface Words {
  subject: (agent: string) => string;
  body: (agent: string) => string;
  button: string;
  note: string;
}

const WORDS: Record<AppLocale, Words> = {
  en: {
    subject: (agent) => `${agent} picked homes for you`,
    body: (agent) =>
      `${agent} picked some homes for you. Look through them and say which ones you like.`,
    button: 'See the homes',
    note: 'You do not need an account. The link is only for you.',
  },
  es: {
    subject: (agent) => `${agent} eligió casas para ti`,
    body: (agent) => `${agent} eligió algunas casas para ti. Míralas y di cuáles te gustan.`,
    button: 'Ver las casas',
    note: 'No necesitas una cuenta. El enlace es solo para ti.',
  },
  zh: {
    subject: (agent) => `${agent} 为你挑选了房源`,
    body: (agent) => `${agent} 为你挑选了几套房源。看一看，告诉对方你喜欢哪些。`,
    button: '查看房源',
    note: '无需注册账户。此链接仅供你使用。',
  },
  tl: {
    subject: (agent) => `Pumili si ${agent} ng mga bahay para sa iyo`,
    body: (agent) =>
      `Pumili si ${agent} ng ilang bahay para sa iyo. Tingnan ang mga ito at sabihin kung alin ang gusto mo.`,
    button: 'Tingnan ang mga bahay',
    note: 'Hindi mo kailangan ng account. Para sa iyo lang ang link.',
  },
  vi: {
    subject: (agent) => `${agent} chọn nhà cho bạn`,
    body: (agent) => `${agent} đã chọn vài căn nhà cho bạn. Xem thử và cho biết bạn thích căn nào.`,
    button: 'Xem các căn nhà',
    note: 'Bạn không cần tài khoản. Link này chỉ dành cho bạn.',
  },
  ar: {
    subject: (agent) => `اختار ${agent} منازل لك`,
    body: (agent) => `اختار ${agent} بعض المنازل لك. ألقِ نظرة عليها وأخبره بما يعجبك.`,
    button: 'عرض المنازل',
    note: 'لا تحتاج إلى حساب. هذا الرابط لك وحدك.',
  },
  fr: {
    subject: (agent) => `${agent} a choisi des maisons pour vous`,
    body: (agent) =>
      `${agent} a choisi quelques maisons pour vous. Parcourez-les et dites lesquelles vous plaisent.`,
    button: 'Voir les maisons',
    note: 'Vous n’avez pas besoin de compte. Le lien est réservé à vous seul.',
  },
  ko: {
    subject: (agent) => `${agent} 에이전트가 집을 골라 드렸습니다`,
    body: (agent) =>
      `${agent} 에이전트가 집 몇 곳을 골랐습니다. 둘러보고 마음에 드는 집을 알려 주세요.`,
    button: '집 보기',
    note: '계정이 없어도 됩니다. 이 링크는 본인만 사용하세요.',
  },
};

/** Không nêu địa chỉ hay ảnh nhà: nhiều MLS không cho gửi nhà của họ qua email. */
export function homeSetMail({
  to,
  locale,
  agentName,
  message,
  url,
}: {
  to: string;
  locale: AppLocale;
  agentName: string;
  message: string;
  url: string;
}): Mail {
  const { subject, body, button, note } = WORDS[locale];
  const intro = body(agentName);
  return {
    to,
    subject: subject(agentName),
    text: [intro, message, `${button}: ${url}`, note].filter(Boolean).join('\n\n') + '\n',
    html: mailHtml(
      locale,
      `<p>${escapeHtml(intro)}</p>${
        message
          ? `<blockquote style="white-space:pre-line">${escapeHtml(message)}</blockquote>`
          : ''
      }<p><a href="${escapeHtml(url)}">${button}</a></p><p>${note}</p>`,
    ),
  };
}
