export function compareVersions(left, right) {
  const a = String(left || '0.0.0').split(/[.+-]/).slice(0, 3).map(Number);
  const b = String(right || '0.0.0').split(/[.+-]/).slice(0, 3).map(Number);
  for (let i = 0; i < 3; i++) {
    const delta = (a[i] || 0) - (b[i] || 0);
    if (delta) return Math.sign(delta);
  }
  return 0;
}
