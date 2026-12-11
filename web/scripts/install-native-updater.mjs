import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = process.cwd();
const app = resolve(root, 'android/app/src/main');
const javaRoot = join(app, 'java/com/ne0gl1tch/techyclicker');
mkdirSync(javaRoot, { recursive: true });
copyFileSync(resolve(root, 'native/android/BundleUpdaterPlugin.java'), join(javaRoot, 'BundleUpdaterPlugin.java'));
copyFileSync(resolve(root, 'native/android/MainActivity.java'), join(javaRoot, 'MainActivity.java'));
const manifest = join(app, 'AndroidManifest.xml');
let xml = readFileSync(manifest, 'utf8');
if (!xml.includes('android.permission.INTERNET')) {
  xml = xml.replace('<manifest', '<manifest');
  xml = xml.replace(/(<application[\\s>])/, '    <uses-permission android:name="android.permission.INTERNET" />\\n$1');
  writeFileSync(manifest, xml);
}
console.log('Installed custom BundleUpdater Capacitor plugin and MainActivity registration.');
