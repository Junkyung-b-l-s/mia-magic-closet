#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17}"
export ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/build-tools/36.0.0:$PATH"
platform="$ANDROID_HOME/platforms/android-36/android.jar"
version="$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' android/AndroidManifest.xml)"
test -n "$version"
test -r "$platform"
npm run build
out="$PWD/releases/Mia-Showcase-$version.apk"
tmp="$(mktemp -d "${TMPDIR:-/tmp}/mia-android.XXXXXXXX")"
trap 'rm -rf "$tmp"' EXIT
mkdir -p releases "$tmp/classes" "$tmp/web"
cp -R dist/{index.html,assets,notices,models,sounds,vision,outfits,places,tales,mia,voice-input.js,crown.svg,sparkle.svg} "$tmp/web/"
# Keep browser development connections and local project files out of the package.
node - "$tmp/web" <<'JS'
const fs=require('fs'), dir=process.argv[2], file=dir+'/index.html';
const html=fs.readFileSync(file,'utf8').replace(/ ws:\/\/[^;]+/,'');
fs.writeFileSync(file, html);
const files=fs.readdirSync(dir,{recursive:true});
if(files.some(f=>/\.env|\.p12|\.keystore|\.pem|\.map$|\.local|\.sh$|\.java$|\.git|\.DS_Store/.test(f))) throw Error("Unexpected file in the APK");
for(const f of files.filter(f=>/\.(js|html)$/.test(f))){
  if(/agent_[a-z0-9]{24,}|sk-[A-Za-z0-9]{18,}/i.test(fs.readFileSync(dir+'/'+f,'utf8'))) throw Error("Check identifiers in "+f);
}
JS
aapt2 compile --dir android/res -o "$tmp/res.zip"
aapt2 link -o "$tmp/base.apk" -I "$platform" --manifest android/AndroidManifest.xml \
  --no-compress -A "$tmp/web" "$tmp/res.zip"
javac --release 8 -classpath "$platform" -d "$tmp/classes" android/MiaActivity.java
d8 --min-api 26 --lib "$platform" --output "$tmp" "$tmp"/classes/kr/jk/miacloset/showcase/*.class
(cd "$tmp" && zip -q base.apk classes.dex)
zipalign -f 4 "$tmp/base.apk" "$tmp/aligned.apk"
# Use a stable app-specific signing identity, outside the repo and Vite server.
keys="${SHOWCASE_SIGNING_DIR:-$HOME/.android/mia-showcase}"
(
  umask 077
  mkdir -p "$keys"
  if [[ ! -e "$keys/release.p12" && ! -e "$keys/pass" ]]; then
    openssl rand -hex 32 > "$keys/pass"
    keytool -genkeypair -keystore "$keys/release.p12" -storetype PKCS12 \
      -storepass:file "$keys/pass" -alias mia -dname "CN=Mia Showcase" \
      -keyalg RSA -keysize 3072 -validity 11000
  fi
)
apksigner sign --ks "$keys/release.p12" --ks-key-alias mia --ks-pass "file:$keys/pass" \
  --v4-signing-enabled false --out "$tmp/signed.apk" "$tmp/aligned.apk"
apksigner verify --verbose "$tmp/signed.apk"
zipalign -c 4 "$tmp/signed.apk"
mv "$tmp/signed.apk" "$out"
aapt2 dump badging "$out" | grep -E "^(package:|application-label:|sdkVersion:|targetSdkVersion:|uses-permission:)"
(cd releases && shasum -a 256 "$(basename "$out")" | tee "$(basename "$out").sha256")
