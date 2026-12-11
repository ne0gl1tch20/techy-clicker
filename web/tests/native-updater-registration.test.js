import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const androidRoot = resolve(process.env.ANDROID_PROJECT_DIR || 'android');
const readAndroid = path => {
  const fullPath = resolve(androidRoot, path);
  assert.ok(existsSync(fullPath), 'Required Android file is missing: ' + path);
  return readFileSync(fullPath, 'utf8');
};

const webMain = readFileSync(resolve('src/main.js'), 'utf8');
const capacitorConfig = readFileSync(resolve('capacitor.config.ts'), 'utf8');

test('Capgo updater is configured for the Capacitor 7 app', () => {
  assert.match(capacitorConfig, /appId:\s*'com\.ne0gl1tch\.techyclicker'/);
  assert.match(capacitorConfig, /CapacitorUpdater:\s*\{/);
  assert.ok(webMain.includes("import { CapacitorUpdater } from '@capgo/capacitor-updater'"));
  assert.ok(webMain.includes("Capacitor.isPluginAvailable('CapacitorUpdater')"));
  assert.ok(webMain.includes('CapacitorUpdater.notifyAppReady()'));
});

test('native WebView cleanup runs before app initialization', () => {
  assert.ok(webMain.includes('async function clearStaleNativeServiceWorkers()'));
  assert.ok(
    webMain.indexOf('if (await clearStaleNativeServiceWorkers()) return;') <
    webMain.indexOf('installDeveloperLogging();'),
    'stale service-worker cleanup must run before app initialization'
  );
});

if (!existsSync(resolve(androidRoot, 'app/src/main'))) {
  test('generated Android registration checks wait for Capacitor sync', { skip: true }, () => {});
} else {
  test('Capacitor generated registry automatically registers Capgo updater exactly once', () => {
    const registry = JSON.parse(readAndroid('app/src/main/assets/capacitor.plugins.json'));
    assert.ok(Array.isArray(registry), 'Capacitor plugin registry must be an array');
    const updaterEntries = registry.filter(plugin =>
      plugin.pkg === '@capgo/capacitor-updater' &&
      plugin.classpath === 'ee.forgr.capacitor_updater.CapacitorUpdaterPlugin'
    );
    assert.equal(updaterEntries.length, 1, 'Capgo updater must appear exactly once in Capacitor auto-registration');
  });

  test('Android manifest launches the generated Capacitor MainActivity', () => {
    const manifest = readAndroid('app/src/main/AndroidManifest.xml');
    assert.match(manifest, /android:name="(?:\.MainActivity|com\.ne0gl1tch\.techyclicker\.MainActivity)"/);
  });

  test('Gradle namespace and application ID match the Capacitor app ID', () => {
    const gradle = readAndroid('app/build.gradle');
    assert.match(gradle, /namespace\s+['"]com\.ne0gl1tch\.techyclicker['"]/);
    assert.match(gradle, /applicationId\s+['"]com\.ne0gl1tch\.techyclicker['"]/);
  });
}

const apkPath = process.env.ANDROID_UPDATER_APK;
if (apkPath) {
  test('built APK contains Capgo updater native classes', () => {
    const apk = resolve(apkPath);
    assert.ok(existsSync(apk), 'APK does not exist: ' + apk);
    const entries = execFileSync('unzip', ['-Z1', apk], { encoding: 'utf8' })
      .split(/\r?\n/).filter(name => /^classes(?:\d+)?\.dex$/.test(name));
    assert.ok(entries.length > 0, 'APK must contain compiled DEX files');
    const dexText = entries.map(entry =>
      execFileSync('unzip', ['-p', apk, entry], { encoding: 'latin1', maxBuffer: 64 * 1024 * 1024 })
    ).join('');
    assert.ok(dexText.includes('ee/forgr/capacitor_updater/CapacitorUpdaterPlugin'),
      'Capgo CapacitorUpdaterPlugin was not found in compiled DEX');

    const packagedRegistry = execFileSync('unzip', ['-p', apk, 'assets/capacitor.plugins.json'], { encoding: 'utf8' });
    const plugins = JSON.parse(packagedRegistry);
    assert.equal(plugins.filter(plugin =>
      plugin.pkg === '@capgo/capacitor-updater' &&
      plugin.classpath === 'ee.forgr.capacitor_updater.CapacitorUpdaterPlugin'
    ).length, 1, 'Packaged APK registry must contain exactly one Capgo updater entry');

    const packagedConfig = JSON.parse(execFileSync('unzip', ['-p', apk, 'assets/capacitor.config.json'], { encoding: 'utf8' }));
    assert.equal(packagedConfig.appId, 'com.ne0gl1tch.techyclicker');
    assert.equal(packagedConfig.plugins?.CapacitorUpdater?.appId, 'techy-clicker',
      'Packaged Capacitor config must include the updater app ID');
  });
}
