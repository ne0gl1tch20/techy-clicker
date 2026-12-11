import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = process.cwd();
const app = resolve(root, 'android/app/src/main');
const javaRoot = join(app, 'java/com/ne0gl1tch/techyclicker');
mkdirSync(javaRoot, { recursive: true });
copyFileSync(resolve(root, 'native/android/BundleUpdaterPlugin.java'), join(javaRoot, 'BundleUpdaterPlugin.java'));\ncopyFileSync(resolve(root, 'native/android/SharedAudioPlugin.java'), join(javaRoot, 'SharedAudioPlugin.java'));
copyFileSync(resolve(root, 'native/android/MainActivity.java'), join(javaRoot, 'MainActivity.java'));
const manifest = join(app, 'AndroidManifest.xml');
let xml = readFileSync(manifest, 'utf8');
if (!xml.includes('android.permission.INTERNET')) {
  xml = xml.replace('<manifest', '<manifest');
  xml = xml.replace(/(<application[\s>])/, '    <uses-permission android:name="android.permission.INTERNET" />\n$1');
  writeFileSync(manifest, xml);
}
if (!xml.includes('android.intent.action.SEND_MULTIPLE')) {
  const activity = xml.match(/<activity\\b(?=[^>]*android:name="[^"]*MainActivity")[\\s\\S]*?<\\/activity>/);
  if (!activity) throw new Error('Could not find MainActivity in generated Android manifest.');
  const shareFilters = `
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="audio/*" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND_MULTIPLE" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="audio/*" />
            </intent-filter>`;
  xml = xml.replace(activity[0], activity[0].replace('</activity>', shareFilters + '\\n        </activity>'));
  writeFileSync(manifest, xml);
}
const packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const gradle = join(root, 'android/app/build.gradle');
if (existsSync(gradle)) {
  let build = readFileSync(gradle, 'utf8');
  const versionCode = Math.max(1, Number(process.env.GITHUB_RUN_NUMBER) || 1);
  build = build.replace(/versionCode\s+\d+/, 'versionCode ' + versionCode);
  build = build.replace(/versionName\s+['"][^'"]+['"]/, 'versionName "' + packageJson.version + '"');
  writeFileSync(gradle, build);
}
console.log('Installed custom BundleUpdater Capacitor plugin and MainActivity registration.');
