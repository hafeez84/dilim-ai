#!/bin/sh
# Writes the icon SVGs (icons/make-svgs.py, D149, D150), then renders icon.png (1024, App Store), play-store.png (512, Google Play),
# android-icon-foreground.png, android-icon-monochrome.png, the 96px white notification-icon.png, and for the default and six
# seasonal alternate icons icons/<name>.png (1024 opaque, iOS) and icons/<name>-foreground.png (1024 transparent, Android
# adaptive foreground on the lime background); expo-alternate-app-icons takes 1024 px PNGs and Expo makes the smaller sizes
# with headless Chrome (as design/build.py does). Run from anywhere: sh mobile/assets/make-icons.sh
set -e
cd "$(dirname "$0")"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
render() { # svg png background [size]
  printf '<html><body style="margin:0;background:transparent"><img src="%s" width=%s height=%s style="display:block"></body></html>' "$PWD/$1" ${4:-1024} ${4:-1024} > "/tmp/f65-$$.html"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files --user-data-dir="/tmp/make-icons-chrome-$$" \
    --default-background-color="$3" --window-size=${4:-1024},${4:-1024} --screenshot="$PWD/$2" "file:///tmp/f65-$$.html" >/dev/null 2>&1
  rm -rf "/tmp/f65-$$.html" "/tmp/make-icons-chrome-$$"
}
python3 icons/make-svgs.py
render icon.svg icon.png FFA3E635
render icon.svg play-store.png FFA3E635 512
render android-icon-foreground.svg android-icon-foreground.png 00000000
render android-icon-monochrome.svg android-icon-monochrome.png 00000000
render notification-icon.svg notification-icon.png 00000000 96
for name in default yilbasi ramazan ilkbahar yaz sonbahar kis; do
  render "icons/$name.svg" "icons/$name.png" FFA3E635
  render "icons/$name-foreground.svg" "icons/$name-foreground.png" 00000000
done
