import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const androidRoot = resolve(process.env.ANDROID_PROJECT_DIR || 'android');
const read = path => {
  const fullPath = resolve(androidRoot, path);
  assert.ok(existsSync(fullPath), `Required Android file is missing: ${path}`);
  return readFileSync(fullPath, 'utf8');
};

if (!existsSync(resolve(androidRoot, 'app/src/main'))) {
  test('native updater registration checks wait for generated Android project', { skip: true }, () => {});
} else {
  test('Capacitor generated registry automatically registers Capgo updater exactly once', () => {
    const registry = JSON.parse(read('app/src/main/assets/capacitor.plugins.json'));
    assert.ok(Array.isArray(registry), 'Capacitor plugin registry must be an array');
    const updaterEntries = registry.filter(plugin =>
      plugin.pkg === '@capgo/capacitor-updater' &&
      plugin.classpath === 'ee.forgr.capacitor_updater.CapacitorUpdaterPlugin'
    );
    assert.equal(updaterEntries.length, 1, 'Capgo updater must appear exactly once in Capacitor auto-registration');
  });

  test('Android manifest launches Capacitor generated MainActivity', () => {
    const manifest = read('app/src/main/AndroidManifest.xml');
    assert.match(manifest, /android:name="(?:\\.MainActivity|com\\.ne0gl1tch\\.techyclicker\\.MainActivity)"/,
      'Manifest must point to the generated Capacitor MainActivity');
  });

  test('Gradle namespace and application ID match the app package', () => {
    const gradle = read('app/build.gradle');
    assert.match(gradle, /namespace\\s+['"]com\\.ne0gl1tch\\.techyclicker['"]/);
    assert.match(gradle, /applicationId\\s+['"]com\\.ne0gl1tch\\.techyclicker['"]/);
  });

  test('web runtime imports and checks the Capgo updater bridge', () => {
    const source = readFileSync(resolve(androidRoot, '../src/main.js'), 'utf8');
    assert.match(source, /import \\{ CapacitorUpdater \\} from '@capgo\\/capacitor-updater'/);
    assert.match(source, /Capacitor\\.isPluginAvailable\\('CapacitorUpdater'\\)/);
    assert.match(source, /await CapacitorUpdater\\.notifyAppReady\\(\\)/);
    assert.match(source, /async function setupNativeUpdates\\(\\)/);
  });
}

const apkPath = process.env.ANDROID_UPDATER_APK;
if (apkPath) {
  test('built APK contains Capgo updater native classes', () => {
    const apk = resolve(apkPath);
    assert.ok(existsSync(apk), `APK does not exist: ${apk}`);
    const entries = execFileSync('unzip', ['-Z1', apk], { encoding: 'utf8' })
      .split(/\\r?\\n/).filter(name => /^classes(?:\\d+)?\\.dex$/.test(name));
    assert.ok(entries.length > 0, 'APK must contain compiled DEX files');
    const dexText = entries.map(entry =>
      execFileSync('unzip', ['-p', apk, entry], { encoding: 'latin1', maxBuffer: 64 * 1024 * 1024 })
    ).join('');
    assert.ok(dexText.includes('ee/forgr/capacitor_updater/CapacitorUpdaterPlugin'),
      'Capgo CapacitorUpdaterPlugin was not found in compiled DEX');
  });
}
