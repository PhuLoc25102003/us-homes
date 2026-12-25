/** Khách và căn nhà đang nói tới, để câu lưu một lần dùng được cho mọi người. */
export interface Subject {
  name: string;
  address: string;
}

const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? '';
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Chỉ thay khi đứng riêng thành từ: khách tên "Ann" thì không đụng vào "Annual". */
const swapWord = (text: string, word: string, slot: string) =>
  word.length < 2
    ? text
    : text.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped(word)}(?![\\p{L}\\p{N}])`, 'gu'), slot);

/** Câu vừa viết cho một khách thành câu dùng lại được. */
export function toReusable(text: string, { name, address }: Subject): string {
  const street = address.split(',')[0]!.trim();
  return [
    [address.trim(), '{address}'],
    [street, '{address}'],
    [name.trim(), '{name}'],
    [firstNameOf(name), '{firstName}'],
  ].reduce((next, [word, slot]) => swapWord(next, word!, slot!), text.trim());
}

/** Điền khách đang trả lời vào câu đã lưu. */
export const fillIn = (text: string, { name, address }: Subject): string =>
  text.replace(/\{(name|firstName|address)\}/g, (_, slot: string) =>
    slot === 'address' ? address : slot === 'name' ? name : firstNameOf(name),
  );
