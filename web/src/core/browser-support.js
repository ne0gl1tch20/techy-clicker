export function isChromeBrowser(navigatorLike = typeof navigator !== 'undefined' ? navigator : null) {
  if (!navigatorLike || navigatorLike.brave) return false;
  const brands = navigatorLike.userAgentData?.brands;
  if (Array.isArray(brands) && brands.length) {
    const names = brands.map(({ brand }) => brand);
    const isGoogleChrome = names.includes('Google Chrome');
    const isOtherBrowser = names.some(name => /Microsoft Edge|Opera|Samsung Internet|Brave/i.test(name));
    return isGoogleChrome && !isOtherBrowser;
  }
  const ua = navigatorLike.userAgent || '';
  return /\bChrome\/[\d.]+/.test(ua)
    && !/\b(?:Edg|OPR|Opera|SamsungBrowser|Brave)\//.test(ua);
}
