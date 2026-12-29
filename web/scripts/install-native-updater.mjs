import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = process.cwd();
const app = resolve(root, 'android/app/src/main');
const javaRoot = join(app, 'java/com/ne0gl1tch/techyclicker');
mkdirSync(javaRoot, { recursive: true });
copyFileSync(resolve(root, 'native/android/BundleUpdaterPlugin.java'), join(javaRoot, 'BundleUpdaterPlugin.java'));
copyFileSync(resolve(root, 'native/android/SharedAudioPlugin.java'), join(javaRoot, 'SharedAudioPlugin.java'));
copyFileSync(resolve(root, 'native/android/DevicePerformancePlugin.java'), join(javaRoot, 'DevicePerformancePlugin.java'));
copyFileSync(resolve(root, 'native/android/NearbyBluetoothPlugin.java'), join(javaRoot, 'NearbyBluetoothPlugin.java'));
copyFileSync(resolve(root, 'native/android/NearbyWifiPlugin.java'), join(javaRoot, 'NearbyWifiPlugin.java'));
copyFileSync(resolve(root, 'native/android/SaveStoragePlugin.java'), join(javaRoot, 'SaveStoragePlugin.java'));
copyFileSync(resolve(root, 'native/android/MainActivity.java'), join(javaRoot, 'MainActivity.java'));

const xmlRoot = join(app, 'res/xml');
mkdirSync(xmlRoot, { recursive: true });
writeFileSync(join(xmlRoot, 'techy_clicker_file_paths.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n' +
  '<paths xmlns:android="http://schemas.android.com/apk/res/android">' +
  '<files-path name="apk_downloads" path="apk-downloads/" />' +
  '</paths>\n');

const manifest = join(app, 'AndroidManifest.xml');
let xml = readFileSync(manifest, 'utf8');
for (const permission of [
  'android.permission.INTERNET',
  'android.permission.REQUEST_INSTALL_PACKAGES',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.BLUETOOTH',
  'android.permission.BLUETOOTH_ADMIN',
  'android.permission.BLUETOOTH_SCAN',
  'android.permission.BLUETOOTH_CONNECT',
  'android.permission.BLUETOOTH_ADVERTISE',
  'android.permission.ACCESS_FINE_LOCATION'
]) {
  if (!xml.includes(permission)) {
    xml = xml.replace(/(<application[\s>])/, '    <uses-permission android:name="' + permission + '" />\n$1');
  }
}

// Replace any generated FileProvider declaration instead of trusting a
// pre-existing provider whose paths metadata may point somewhere else.
xml = xml.replace(
  /<provider\b(?=[^>]*android:name=["']androidx\.core\.content\.FileProvider["'])[^>]*(?:\/>|>[\s\S]*?<\/provider>)/g,
  ''
);
const applicationClose = xml.lastIndexOf('</application>');
if (applicationClose < 0) throw new Error('Could not find Android application element.');
const provider = [
  '        <provider',
  '            android:name="androidx.core.content.FileProvider"',
  '            android:authorities="\${applicationId}.fileprovider"',
  '            android:exported="false"',
  '            android:grantUriPermissions="true">',
  '            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/techy_clicker_file_paths" />',
  '        </provider>',
  ''
].join('\n');
xml = xml.slice(0, applicationClose) + provider + xml.slice(applicationClose);

if (!xml.includes('android.intent.action.SEND_MULTIPLE')) {
  const activity = xml.match(/<activity\b(?=[^>]*android:name="[^"]*MainActivity")[\s\S]*?<\/activity>/);
  if (!activity) throw new Error('Could not find MainActivity in generated Android manifest.');
  const shareFilters = [
    '            <intent-filter>',
    '                <action android:name="android.intent.action.SEND" />',
    '                <category android:name="android.intent.category.DEFAULT" />',
    '                <data android:mimeType="audio/*" />',
    '            </intent-filter>',
    '            <intent-filter>',
    '                <action android:name="android.intent.action.SEND_MULTIPLE" />',
    '                <category android:name="android.intent.category.DEFAULT" />',
    '                <data android:mimeType="audio/*" />',
    '            </intent-filter>'
  ].join('\n');
  xml = xml.replace(activity[0], activity[0].replace('</activity>', shareFilters + '\n        </activity>'));
}
writeFileSync(manifest, xml);

const packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const gradle = join(root, 'android/app/build.gradle');
if (existsSync(gradle)) {
  let build = readFileSync(gradle, 'utf8');
  const versionCode = Math.max(1, Number(process.env.GITHUB_RUN_NUMBER) || 1);
  build = build.replace(/versionCode\s+\d+/, 'versionCode ' + versionCode);
  build = build.replace(/versionName\s+['"][^'"]+['"]/, 'versionName "' + packageJson.version + '"');
  writeFileSync(gradle, build);
}
console.log('Installed custom BundleUpdater, SharedAudio, DevicePerformance, NearbyBluetooth, NearbyWifi and SaveStorage Capacitor plugins.');
