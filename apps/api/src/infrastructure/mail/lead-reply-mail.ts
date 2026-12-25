import type { AppLocale } from '@homes/shared';
import { escapeHtml } from './account-mails';
import { mailHtml } from './mail-html';
import type { Mail } from './mail.service';

interface Words {
  subject: (address: string) => string;
  note: (sender: string) => string;
}

const WORDS: Record<AppLocale, Words> = {
  en: {
    subject: (address) => `About ${address}`,
    note: (sender) => `Reply to this email and your answer goes to ${sender}.`,
  },
  es: {
    subject: (address) => `Sobre ${address}`,
    note: (sender) => `Responde a este correo y tu respuesta le llegará a ${sender}.`,
  },
  zh: {
    subject: (address) => `关于 ${address}`,
    note: (sender) => `直接回复此邮件，${sender} 就会收到你的回复。`,
  },
  tl: {
    subject: (address) => `Tungkol sa ${address}`,
    note: (sender) => `Sagutin ang email na ito at mapupunta ang sagot mo kay ${sender}.`,
  },
  vi: {
    subject: (address) => `Về căn nhà ${address}`,
    note: (sender) => `Trả lời email này thì ${sender} sẽ nhận được.`,
  },
  ar: {
    subject: (address) => `بخصوص ${address}`,
    note: (sender) => `أجب على هذه الرسالة وسيصل ردك إلى ${sender}.`,
  },
  fr: {
    subject: (address) => `Au sujet de ${address}`,
    note: (sender) => `Répondez à cet e-mail\u00a0: votre réponse ira à ${sender}.`,
  },
  ko: {
    subject: (address) => `${address} 관련 안내`,
    note: (sender) => `이 이메일에 답장하면 ${sender}에게 전달됩니다.`,
  },
};

/** Lời nhân viên viết cho khách, giữ nguyên chữ. Tiêu đề và câu cuối theo ngôn ngữ của khách. */
export function leadReplyMail({
  to,
  locale,
  address,
  sender,
  message,
}: {
  to: string;
  locale: AppLocale;
  address: string;
  sender: { name: string; address: string };
  message: string;
}): Mail {
  const { subject, note } = WORDS[locale];
  const ending = note(sender.name);
  return {
    to,
    replyTo: sender,
    subject: subject(address),
    text: `${message}\n\n${ending}\n`,
    html: mailHtml(
      locale,
      `<p dir="auto" style="white-space:pre-line">${escapeHtml(message)}</p><p>${escapeHtml(ending)}</p>`,
    ),
  };
}
