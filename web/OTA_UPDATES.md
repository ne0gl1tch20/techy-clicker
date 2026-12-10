# Signed Android live updates

Techy Clicker uses Capgo's Capacitor 7 updater to replace the HTML, CSS and JavaScript bundle inside the installed Android app. It does not update native Android code, Capacitor plugins, permissions or the APK itself.

The updater downloads only when a newer manifest version is published. Capgo verifies the encrypted bundle using the public key embedded in the APK and checks the signed checksum before it can be activated. The update is queued and becomes active after the app is closed and opened again. The bundled app remains available offline.

## One-time APK signing setup in Termux

This is separate from the OTA bundle key below. The APK keystore keeps the Android package signature identical across GitHub Actions builds, so a new APK can install over the previous Techy Clicker APK. Do not reuse a keystore belonging to a different app.

Generate a permanent JKS keystore. Keytool will prompt for the passwords and certificate details. Press Enter at the key-password prompt to reuse the keystore password:

~~~sh
keytool -genkeypair -v \
  -keystore "$HOME/techy-clicker-debug.jks" \
  -storetype JKS \
  -keyalg RSA -keysize 4096 -validity 10000 \
  -alias techy-clicker-debug
~~~

Convert it to Base64 for GitHub Actions:

~~~sh
base64 "$HOME/techy-clicker-debug.jks" | tr -d '\n' > "$HOME/techy-clicker-debug.jks.b64"
cat "$HOME/techy-clicker-debug.jks.b64"
~~~

In GitHub, open **Settings → Secrets and variables → Actions → New repository secret** and add these four secrets:

| Secret name | Value |
|---|---|
| TECHY_CLICKER_DEBUG_KEYSTORE_BASE64 | Entire contents of the .b64 file |
| TECHY_CLICKER_DEBUG_STORE_PASSWORD | Keystore password |
| TECHY_CLICKER_DEBUG_KEY_ALIAS | techy-clicker-debug |
| TECHY_CLICKER_DEBUG_KEY_PASSWORD | Key password (same as store password if you pressed Enter) |

Keep the JKS and passwords private. Never commit the keystore or paste its contents into chat. The Android workflow reads these secrets, places the keystore only in the temporary runner and signs every debug APK with the same identity.

**Important first install:** if the APK currently installed was signed with a temporary GitHub runner debug key, Android will reject an APK signed with this new keystore as an update. You must uninstall that old build once, then install the first APK produced after all four secrets are configured. Uninstalling removes that app's local save data, so preserve anything important before doing this. After the first stable-signed install, future APKs signed with this same keystore can update it normally.

## One-time OTA bundle key setup in Termux

Run these commands from the repository. Node.js, Git and the Android build tools are assumed to be installed already.

~~~sh
git clone https://github.com/ne0gl1tch20/techy-clicker.git
cd techy-clicker/web
npm install
npx @capgo/cli@latest key create
~~~

Capgo creates two files:

- .capgo_key_v2: private signing key. Keep this only on your device. Never upload it, paste it into chat, or commit it.
- .capgo_key_v2.pub: public key. This is safe to include in the app.

Save the public key into the Capacitor config, then sync the Android project:

~~~sh
npx @capgo/cli@latest key save --key ./.capgo_key_v2.pub
npm run build
npx cap add android
npx cap sync android
~~~

If the Android project already exists locally, skip npx cap add android and run npx cap sync android. Do not install a locally assembled APK signed with a temporary debug key. Commit the updated capacitor.config.ts, package.json and any lockfile changes, then push them to GitHub. The Android Actions workflow will build the APK using the persistent JKS keystore from the four repository secrets. Install that APK artifact. It is the first APK containing the OTA public key and the stable Android signing identity.

## Publish a web update

After changing game HTML, CSS or JavaScript, run this from the web/ directory:

~~~sh
npm install
npm test
npm run build
npm run ota:publish
~~~

The publisher script:

1. Creates a Capgo-compatible ZIP from dist/.
2. Signs the bundle checksum with your local private key and encrypts the ZIP.
3. Writes the encrypted archive and its version/checksum/session-key manifest into public/ota/.
4. Keeps the two newest OTA archives so the previous bundle is available for recovery.

Then commit and push the generated OTA files:

~~~sh
git add public/ota
git commit -m "Publish signed Android game update"
git push
~~~

The existing Web Play publish workflow runs the tests and build before deploying GitHub Pages. The Android app checks the OTA manifest on startup, when it returns to the foreground, when connectivity returns and every ten minutes while open. It downloads a newer signed bundle in the background and queues it for the next restart.

To publish a specific version instead of automatically incrementing the patch number:

~~~sh
OTA_VERSION=0.2.25 npm run ota:publish
~~~

## What still needs a new APK

A live update can change game screens, PixiJS code, styles, text and bundled web assets. Build and install a new APK for changes to:

- Android Java/Kotlin source or native configuration.
- Capacitor plugins or plugin versions.
- App permissions, application ID or signing identity.
- The updater's public key.

Do not rotate the private/public key pair casually. Existing APKs contain the old public key and cannot verify bundles signed with a replacement key.

## Troubleshooting

- No Android update is published: check that public/ota/manifest.json has enabled set to true and that the Pages deployment succeeded.
- Signature/decryption failure: make sure the private key used by npm run ota:publish matches the public key embedded in the installed APK.
- The app does not change immediately: updates are queued for the next app restart. Close and reopen the app.
- Native code changed: an OTA bundle cannot replace native code. Build and install a new APK.
- Private key safety: .gitignore excludes web/.capgo_key_v2. Verify with git status --short before every push.
