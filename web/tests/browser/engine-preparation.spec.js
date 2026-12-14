import { test, expect } from '@playwright/test';

test('real same-origin iframe completes the engine-preparation handshake', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { prepareStagedGameEngine } = await import('/src/core/engine-preparation-bridge.js');
    const progress = [];
    const result = await prepareStagedGameEngine({
      document,
      window,
      Capacitor: { convertFileSrc: path => new URL(path, location.origin).href },
      stagedPath: '/test-fixtures/engine-preparation',
      timeoutMs: 5000,
      onProgress: (stage, detail) => progress.push({ stage, detail })
    });
    return { result, progress, receiverCleaned: !window.__TC_ENGINE_PREPARATION_RECEIVE__ };
  });
  expect(result.result).toEqual({ shaders: 'ready' });
  expect(result.progress.map(item => item.stage)).toEqual([
    'iframe-start', 'frame-load', 'javascript', 'shaders', 'shaders-ready'
  ]);
  expect(result.receiverCleaned).toBe(true);
});

test('real iframe startup failure is reported with its diagnostic', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { prepareStagedGameEngine } = await import('/src/core/engine-preparation-bridge.js');
    try {
      await prepareStagedGameEngine({
        document, window,
        Capacitor: { convertFileSrc: path => new URL(path, location.origin).href },
        stagedPath: '/test-fixtures/engine-preparation?mode=failure',
        timeoutMs: 5000
      });
      return { rejected: false };
    } catch (error) {
      return { rejected: true, message: error.message };
    }
  });
  expect(result.rejected).toBe(true);
  expect(result.message).toContain('Fixture startup failure');
});
