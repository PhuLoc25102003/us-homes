import { describe, expect, it } from 'vitest';
import { buildApiRewrites } from './api-rewrite';

const SITE = 'https://homes-demo.vercel.app';
const API = 'https://homes-api.onrender.com';

describe('buildApiRewrites', () => {
  it('forwards API calls when the API is declared on the address of the web', () => {
    expect(buildApiRewrites({ siteUrl: SITE, apiUrl: `${SITE}/`, internalApiUrl: API })).toEqual([
      { source: '/api/v1/:path*', destination: `${API}/api/v1/:path*` },
    ]);
  });

  it('forwards nothing when the browser calls the API directly', () => {
    expect(buildApiRewrites({ siteUrl: SITE, apiUrl: API, internalApiUrl: API })).toEqual([]);
    expect(buildApiRewrites({})).toEqual([]);
  });

  it('never forwards the web to itself', () => {
    expect(buildApiRewrites({ siteUrl: SITE, apiUrl: SITE, internalApiUrl: SITE })).toEqual([]);
    expect(buildApiRewrites({ siteUrl: SITE, apiUrl: SITE, internalApiUrl: '' })).toEqual([]);
  });
});
