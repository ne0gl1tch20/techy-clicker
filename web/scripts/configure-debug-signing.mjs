import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const names = [
  'TECHY_CLICKER_DEBUG_KEYSTORE_BASE64',
  'TECHY_CLICKER_DEBUG_STORE_PASSWORD',
  'TECHY_CLICKER_DEBUG_KEY_ALIAS',
  'TECHY_CLICKER_DEBUG_KEY_PASSWORD'
];
const values = names.map(name => process.env[name] || '');
const provided = values.filter(Boolean).length;

if (provided === 0) {
  console.warn('Stable APK signing secrets are not configured. This build will use the temporary Android debug key and cannot be relied on for install-over-existing updates.');
  process.exit(0);
}
if (provided !== names.length) {
  throw new Error('Persistent APK signing is partially configured. Add all four TECHY_CLICKER_DEBUG_* GitHub Actions secrets.');
}

const androidRoot = resolve(process.cwd(), 'android');
const gradlePath = join(androidRoot, 'app/build.gradle');
if (!existsSync(gradlePath)) throw new Error('Generated Android app/build.gradle was not found.');
const keystorePath = join(androidRoot, 'app/techy-clicker-debug.jks');
mkdirSync(dirname(keystorePath), { recursive: true });
writeFileSync(keystorePath, Buffer.from(values[0].replace(/\s+/g, ''), 'base64'));

let gradle = readFileSync(gradlePath, 'utf8');
if (gradle.includes('stableTechyClickerDebug')) {
  console.log('Persistent Techy Clicker debug signing is already configured.');
  process.exit(0);
}
const androidOpen = gradle.indexOf('android {');
if (androidOpen < 0) throw new Error('Could not locate the android block in app/build.gradle.');
const insertAt = androidOpen + 'android {'.length;
const signingBlock = '\\n    signingConfigs {\\n        stableTechyClickerDebug {\\n            storeFile file("techy-clicker-debug.jks")\\n            storePassword System.getenv("TECHY_CLICKER_DEBUG_STORE_PASSWORD")\\n            keyAlias System.getenv("TECHY_CLICKER_DEBUG_KEY_ALIAS")\\n            keyPassword System.getenv("TECHY_CLICKER_DEBUG_KEY_PASSWORD")\\n        }\\n    }\\n';
gradle = gradle.slice(0, insertAt) + signingBlock + gradle.slice(insertAt);

const buildTypes = gradle.indexOf('buildTypes {');
if (buildTypes < 0) throw new Error('Could not locate buildTypes in app/build.gradle.');
const buildTypesOpen = buildTypes + 'buildTypes {'.length;
const debugBlock = '\\n        debug {\\n            signingConfig signingConfigs.stableTechyClickerDebug\\n        }\\n';
gradle = gradle.slice(0, buildTypesOpen) + debugBlock + gradle.slice(buildTypesOpen);
writeFileSync(gradlePath, gradle);
console.log('Persistent Techy Clicker debug APK signing configured.');
