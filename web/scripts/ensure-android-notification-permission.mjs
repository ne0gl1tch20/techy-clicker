import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const manifestPath = resolve('android/app/src/main/AndroidManifest.xml');
let manifest;
try {
  manifest = await readFile(manifestPath, 'utf8');
} catch (error) {
  throw new Error('AndroidManifest.xml was not found. Run Capacitor sync before applying Android notification permissions.', { cause: error });
}

const permission = '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />';
if (!manifest.includes('android.permission.POST_NOTIFICATIONS')) {
  const applicationTag = /\s*<application\b/;
  if (!applicationTag.test(manifest)) throw new Error('Could not find the application element in AndroidManifest.xml.');
  manifest = manifest.replace(applicationTag, '\n    ' + permission + '\n\n    <application');
  await writeFile(manifestPath, manifest, 'utf8');
  process.stdout.write('Added Android 13+ notification runtime permission.\n');
} else {
  process.stdout.write('Android notification permission is already declared.\n');
}
