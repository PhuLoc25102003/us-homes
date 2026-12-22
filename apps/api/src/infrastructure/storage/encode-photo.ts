import pLimit from 'p-limit';
import sharp from 'sharp';

/** Ảnh lớn hơn số điểm ảnh này bị từ chối, để một file nhỏ không bung ra hết bộ nhớ. */
const MAX_PIXELS = 120_000_000;
const QUALITY = 82;

// Chỉ mở bộ đọc của ba định dạng được nhận. SVG, PDF, TIFF và phần còn lại không bao giờ được đọc.
sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({
  operation: ['VipsForeignLoadJpeg', 'VipsForeignLoadPng', 'VipsForeignLoadWebp'],
});

/** Giải mã ảnh tốn bộ nhớ, nên mỗi lúc chỉ làm hai ảnh; ảnh khác đợi tới lượt. */
const limit = pLimit(2);

export interface EncodedPhoto {
  body: Buffer;
  width: number;
  height: number;
}

/**
 * Mã hoá lại thành JPEG: xoay đúng chiều, bỏ EXIF (có toạ độ GPS), cạnh dài tối đa `maxEdge`.
 * Trả `null` khi nội dung không phải JPEG, PNG hay WebP đọc được.
 */
export function encodePhoto(file: Buffer, maxEdge: number): Promise<EncodedPhoto | null> {
  return limit(async () => {
    try {
      const { data, info } = await sharp(file, { limitInputPixels: MAX_PIXELS })
        .autoOrient()
        .resize({ width: maxEdge, height: maxEdge, fit: 'inside', withoutEnlargement: true })
        .flatten({ background: 'white' })
        .jpeg({ quality: QUALITY, mozjpeg: true })
        .toBuffer({ resolveWithObject: true });
      return { body: data, width: info.width, height: info.height };
    } catch {
      return null;
    }
  });
}
