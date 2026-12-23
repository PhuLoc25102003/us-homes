/**
 * Cụm từ nói về kiểu người mua thay vì căn nhà, dễ vi phạm Fair Housing Act. Chỉ dùng để nhắc:
 * có cụm hợp lệ tuỳ ngữ cảnh (nhà cho người từ 55 tuổi, tên đường), nên người viết quyết định.
 */
const PHRASES = [
  // Gia đình có trẻ em, tuổi
  '(?:no|without) (?:children|kids)',
  'adults? only',
  '(?:perfect|ideal|great) for (?:singles?|couples?|newlyweds?|bachelors?|retirees|seniors)',
  'singles only',
  'mature (?:couples?|persons?|adults?)',
  'empty[ -]nesters?',
  'bachelor pad',
  // Chủng tộc, nguồn gốc
  '(?:white|black|asian|hispanic|latino|african[ -]american) (?:neighborhood|community|area|families|family|buyers?)',
  '(?:whites?|english) only',
  'no (?:immigrants?|foreigners?)',
  // Tôn giáo
  '(?:christian|catholic|jewish|muslim|mormon|hindu) (?:neighborhood|community|area|families|family|homes?|buyers?)',
  // Khuyết tật
  'able[ -]bodied',
  'no wheelchairs?',
  'not (?:suitable|suited) for (?:the )?(?:disabled|handicapped)',
  // Nguồn thu nhập (bị cấm ở nhiều bang)
  'no section 8',
  // Tiếng Tây Ban Nha
  '(?:sin|no) niños',
  '(?:solo|sólo|solamente) adultos',
  '(?:ideal|perfect[ao]) para (?:solteros?|parejas?|jubilados)',
  '(?:barrio|vecindario|comunidad) (?:cristian[ao]|católic[ao]|judí[ao]|musulm[aá]n[a]?|blanc[ao]|hispan[ao]|latin[ao])',
];
const PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${PHRASES.join('|').replaceAll(' ', '\\s+')})(?![\\p{L}\\p{N}])`,
  'giu',
);

/** Các cụm cần xem lại, viết đúng như trong văn bản, không lặp. */
export function findFairHousingPhrases(text: string): string[] {
  const found = new Map<string, string>();
  for (const [phrase] of text.matchAll(PATTERN)) {
    const key = phrase.toLowerCase();
    if (!found.has(key)) found.set(key, phrase);
  }
  return [...found.values()];
}
