export async function loadVerifiedResources() {
  const base = new URL(import.meta.env.BASE_URL, document.baseURI);
  const manifestUrl = new URL('resources/manifest.json', base);
  const response = await fetch(manifestUrl, { cache: 'no-cache' });
  if (!response.ok) throw new Error('Resource manifest request failed: ' + response.status);
  const manifest = await response.json();
  if (manifest.schema !== 1 || !Array.isArray(manifest.assets)) throw new Error('Unsupported resource manifest');
  if (!globalThis.crypto?.subtle) throw new Error('SHA-256 verification is unavailable in this runtime');
  const verified = {};
  for (const asset of manifest.assets) {
    if (!asset.id || !asset.path || !/^[a-f0-9]{64}$/i.test(asset.sha256 || '')) throw new Error('Invalid resource entry');
    const assetUrl = new URL(asset.path, manifestUrl);
    const assetResponse = await fetch(assetUrl);
    if (!assetResponse.ok) throw new Error('Resource missing: ' + asset.id);
    const bytes = await assetResponse.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    if (actual !== asset.sha256.toLowerCase()) throw new Error('Resource integrity check failed: ' + asset.id);
    const mime = asset.mime || 'application/octet-stream';
    verified[asset.id] = URL.createObjectURL(new Blob([bytes], { type: mime }));
  }
  return verified;
}
