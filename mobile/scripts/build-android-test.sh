#!/bin/sh
# Local test APKs. Use the Expo-generated Android project's development signing key.
set -eu
cd "$(dirname "$0")/.."
case "${1:-all}" in
  all) set -- mobile tablet ;;
  mobile|tablet) set -- "$1" ;;
  *) echo "Usage: $0 [mobile|tablet|all]" >&2; exit 2 ;;
esac
[ -x android/gradlew ] || npx expo prebuild --platform android --no-install
export NODE_ENV=production
export EXPO_PUBLIC_STORY_TEST=1
for edition do
  export EXPO_PUBLIC_READER_EDITION="$edition"
  # The Gradle bundle task does not track Expo environment changes as inputs.
  (cd android && ./gradlew :app:createBundleReleaseJsAndAssets --rerun :app:assembleRelease --max-workers=4)
  dest="dist/devices/$edition"
  mkdir -p "$dest"
  cp android/app/build/outputs/apk/release/app-release.apk "$dest/Munjangsai-$edition.apk"
done
