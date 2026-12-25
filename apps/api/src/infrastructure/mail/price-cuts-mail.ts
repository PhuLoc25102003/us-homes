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
  zh: {
    subject: (count: number) =>
      count === 1 ? '你收藏的一套房屋降价了' : `你收藏的 ${count} 套房屋降价了`,
    intro: '你收藏的这些房屋现在更便宜了：',
    detail: (price: string, cut: string) => `现价 ${price}，降了 ${cut}`,
    reason: '你收到此邮件，是因为你要求在收藏的房屋降价时通知你。',
  },
  tl: {
    subject: (count: number) =>
      count === 1
        ? 'Bumaba ang presyo ng bahay na na-save mo'
        : `Bumaba ang presyo ng ${count} bahay na na-save mo`,
    intro: 'Mas mura na ngayon ang mga bahay na ito na na-save mo:',
    detail: (price: string, cut: string) => `ngayon ay ${price}, bumaba ng ${cut}`,
    reason:
      'Natanggap mo ang email na ito dahil hiniling mong malaman ang mga bawas-presyo sa mga naka-save mong bahay.',
  },
  vi: {
    subject: (count: number) =>
      count === 1 ? 'Căn nhà bạn lưu vừa giảm giá' : `${count} căn nhà bạn lưu vừa giảm giá`,
    intro: 'Những căn nhà bạn lưu nay rẻ hơn:',
    detail: (price: string, cut: string) => `nay còn ${price}, giảm ${cut}`,
    reason: 'Bạn nhận email này vì đã bật thông báo giảm giá cho nhà đã lưu.',
  },
  ar: {
    subject: (count: number) =>
      count === 1 ? 'انخفض سعر منزل حفظته' : `انخفضت أسعار منازل حفظتها (${count})`,
    intro: 'انخفضت أسعار هذه المنازل التي حفظتها:',
    detail: (price: string, cut: string) => `السعر الآن ${price}، بانخفاض ${cut}`,
    reason: 'تصلك هذه الرسالة لأنك طلبت إبلاغك بانخفاض أسعار منازلك المحفوظة.',
  },
  fr: {
    subject: (count: number) =>
      count === 1
        ? 'Baisse de prix sur une maison enregistrée'
        : `Baisse de prix sur ${count} maisons enregistrées`,
    intro: 'Ces maisons que vous avez enregistrées coûtent maintenant moins cher :',
    detail: (price: string, cut: string) => `maintenant ${price}, soit ${cut} de moins`,
    reason:
      'Vous recevez cet e-mail car vous avez demandé à suivre les baisses de prix de vos maisons enregistrées.',
  },
  ko: {
    subject: (count: number) =>
      count === 1
        ? '저장한 집의 가격이 내려갔습니다'
        : `저장한 집 ${count}채의 가격이 내려갔습니다`,
    intro: '저장한 집의 가격이 내려갔습니다:',
    detail: (price: string, cut: string) => `현재 ${price}, ${cut} 인하`,
    reason: '저장한 집의 가격 인하 알림을 켜서 보내 드리는 이메일입니다.',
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
