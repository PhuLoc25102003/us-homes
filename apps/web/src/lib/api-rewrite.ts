interface ApiRewriteOptions {
  siteUrl?: string;
  apiUrl?: string;
  internalApiUrl?: string;
}

/**
 * Khi web khai báo API nằm ở chính địa chỉ của web (bản demo chưa có tên miền), Next chuyển tiếp
 * `/api/v1` sang API thật. Trình duyệt chỉ thấy một địa chỉ nên cookie phiên hoạt động được.
 */
export function buildApiRewrites({ siteUrl, apiUrl, internalApiUrl }: ApiRewriteOptions) {
  if (!siteUrl || !apiUrl || !internalApiUrl) return [];
  const site = new URL(siteUrl).origin;
  const target = new URL(internalApiUrl).origin;
  if (new URL(apiUrl).origin !== site || target === site) return [];
  return [{ source: '/api/v1/:path*', destination: `${target}/api/v1/:path*` }];
}
