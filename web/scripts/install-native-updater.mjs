i
if (!xml.includes('android.permission.ACCESS_NETWORK_STATE')) {
  xml = xml.replace(/(<application[\\s>])/, '    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\\n$1');
}mport { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = process.cwd();
const app = resolve(root, 'android/app/src/main');
const javaRoot = join(app, 'java/com/ne0gl1tch/techyclicker');
mkdirSync(javaRoot, { recursive: true });
copyFileSync(resolve(root, 'native/android/BundleUpdaterPlugin.java'), join(javaRoot, 'BundleUpdaterPlugin.java'));
copyFileSync(resolve(root, 'native/android/SharedAudioPlugin.java'), join(javaRoot, 'SharedAudioPlugin.java'));
copyFileSync(resolve(root, 'native/android/MainActivity.java'), join(javaRoot, 'MainActivity.java'));


const xmlRoot = join(app, 'res/xml');
mkdirSync(xmlRoot, { recursive: true });
writeFileSync(join(xmlRoot, 'techy_clicker_file_paths.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\\n<paths xmlns:android="http://schemas.android.com/apk/res/android"><external-files-path name="apk_downloads" path="Download/" /><files-path name="private_downloads" path="." /></paths>\\n');

const manifest = join(app, 'AndroidManifest.xml');
let xml = readFileSync(manifest, 'utf8');
if (!xml.includes('android.permission.INTERNET')) {
  xml = xml.replace(/(<application[\s>])/, '    <uses-permission android:name="android.permission.INTERNET" />\n$1');
}

if (!xml.includes('androidx.core.content.FileProvider')) {
  const applicationClose = xml.lastIndexOf('</application>');
  if (applicationClose < 0) throw new Error('Could not find Android application element.');
  const provider = [
    '        <provider',
    '            android:name="androidx.core.content.FileProvider"',
    '            android:authorities="${applicationId}.fileprovider"',
    '            android:exported="false"',
    '            android:grantUriPermissions="true">',
    '            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/techy_clicker_file_paths" />',
    '        </provider>',
    ''
  ].join('\\n');
  xml = xml.slice(0, applicationClose) + provider + xml.slice(applicationClose);
}
\nif (!xml.includes('android.intent.action.SEND_MULTIPLE')) {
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
console.log('Installed custom BundleUpdater and SharedAudio Capacitor plugins.');
