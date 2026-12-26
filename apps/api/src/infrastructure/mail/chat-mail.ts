import type { AppLocale } from '@homes/shared';
import { escapeHtml } from './account-mails';
import { mailHtml } from './mail-html';
import type { Mail } from './mail.service';

interface Words {
  subject: (address: string) => string;
  hello: (name: string) => string;
  button: string;
  note: (sender: string) => string;
}

const WORDS: Record<AppLocale, Words> = {
  en: {
    subject: (address) => `About ${address}`,
    hello: (name) => `Hi ${name},`,
    button: 'Open the conversation',
    note: (sender) => `You can also reply to this email and your answer goes to ${sender}.`,
  },
  es: {
    subject: (address) => `Sobre ${address}`,
    hello: (name) => `Hola, ${name}:`,
    button: 'Abrir la conversación',
    note: (sender) =>
      `También puedes responder a este correo y tu respuesta le llegará a ${sender}.`,
  },
  zh: {
    subject: (address) => `关于 ${address}`,
    hello: (name) => `${name}，你好：`,
    button: '打开对话',
    note: (sender) => `你也可以直接回复此邮件，${sender} 就会收到你的回复。`,
  },
  tl: {
    subject: (address) => `Tungkol sa ${address}`,
    hello: (name) => `Kumusta ${name},`,
    button: 'Buksan ang usapan',
    note: (sender) =>
      `Puwede mo ring sagutin ang email na ito at mapupunta ang sagot mo kay ${sender}.`,
  },
  vi: {
    subject: (address) => `Về căn nhà ${address}`,
    hello: (name) => `Chào ${name},`,
    button: 'Mở cuộc trò chuyện',
    note: (sender) => `Bạn cũng có thể trả lời email này, ${sender} sẽ nhận được.`,
  },
  ar: {
    subject: (address) => `بخصوص ${address}`,
    hello: (name) => `مرحبًا ${name}،`,
    button: 'فتح المحادثة',
    note: (sender) => `يمكنك أيضًا الرد على هذه الرسالة وسيصل ردك إلى ${sender}.`,
  },
  fr: {
    subject: (address) => `Au sujet de ${address}`,
    hello: (name) => `Bonjour ${name},`,
    button: 'Ouvrir la conversation',
    note: (sender) =>
      `Vous pouvez aussi répondre à cet e-mail\u00a0: votre réponse ira à ${sender}.`,
  },
  ko: {
    subject: (address) => `${address} 관련 안내`,
    hello: (name) => `${name} 님, 안녕하세요.`,
    button: '대화 열기',
    note: (sender) => `이 이메일에 답장해도 ${sender}에게 전달됩니다.`,
  },
};

/**
 * Những lời agent vừa viết liền nhau, gộp một mail. Trong khung trò chuyện không cần chào và ký tên, nên
 * mail tự thêm theo ngôn ngữ của khách.
 */
export function chatMail({
  to,
  locale,
  name,
  address,
  sender,
  messages,
  url,
}: {
  to: string;
  locale: AppLocale;
  name: string;
  address: string;
  sender: { name: string; address: string };
  messages: string[];
  url: string;
}): Mail {
  const { subject, hello, button, note } = WORDS[locale];
  const greeting = hello(name);
  const ending = note(sender.name);
  return {
    to,
    replyTo: sender,
    subject: subject(address),
    text: `${[greeting, ...messages, sender.name, `${button}: ${url}`, ending].join('\n\n')}\n`,
    html: mailHtml(
      locale,
      [
        `<p>${escapeHtml(greeting)}</p>`,
        ...messages.map(
          (message) => `<p dir="auto" style="white-space:pre-line">${escapeHtml(message)}</p>`,
        ),
        `<p>${escapeHtml(sender.name)}</p>`,
        `<p><a href="${escapeHtml(url)}">${button}</a></p>`,
        `<p>${escapeHtml(ending)}</p>`,
      ].join(''),
    ),
  };
}
