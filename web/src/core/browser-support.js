export function isChromeBrowser(navigatorLike = typeof navigator !== 'undefined' ? navigator : null) {
  if (!navigatorLike) return false;
  const brands = navigatorLike.userAgentData?.brands;
  if (Array.isArray(brands) && brands.length) {
    return brands.some(({ brand }) => brand === 'Google Chrome');
  }
  const ua = navigatorLike.userAgent || '';
  return /\bChrome\/[\d.]+/.test(ua)
    && !/\b(?:Edg|OPR|Opera|SamsungBrowser)\//.test(ua);
}
