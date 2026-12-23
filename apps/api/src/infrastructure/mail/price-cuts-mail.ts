import type { AppLocale } from '@homes/shared';
import { digestMail, type DigestFooter } from './digest-mail';
import type { Mail } from './mail.service';
import { usd } from './usd';

const WORDS = {
  en: {
    subject: (count: number) =>
      count === 1 ? 'Price cut on a home you saved' : `Price cuts on ${count} homes you saved`,
    intro: 'These homes you saved now cost less:',
    detail: (price: string, cut: string) => `now ${price}, down ${cut}`,
    reason: 'You get this email because you asked to hear about price cuts on your saved homes.',
  },
  es: {
    subject: (count: number) =>
      count === 1
        ? 'Bajó de precio una casa que guardaste'
        : `Bajaron de precio ${count} casas que guardaste`,
    intro: 'Estas casas que guardaste ahora cuestan menos:',
    detail: (price: string, cut: string) => `ahora ${price}, ${cut} menos`,
    reason: 'Recibes este correo porque pediste avisos de bajas de precio de tus casas guardadas.',
  },
};

export interface PriceCut {
  address: string;
  priceUsd: number;
  cutUsd: number;
  url: string;
}

export function priceCutsMail({
  to,
  locale,
  cuts,
  footer,
}: {
  to: string;
  locale: AppLocale;
  cuts: PriceCut[];
  footer: DigestFooter;
}): Mail {
  const words = WORDS[locale];
  return digestMail({
    to,
    locale,
    subject: words.subject(cuts.length),
    intro: words.intro,
    rows: cuts.map(({ address, priceUsd, cutUsd, url }) => ({
      name: address,
      detail: words.detail(usd.format(priceUsd), usd.format(cutUsd)),
      url,
    })),
    reason: words.reason,
    footer,
  });
}
