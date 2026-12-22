#!/bin/sh
# Renders icon.png, android-icon-foreground.png, android-icon-monochrome.png and the 96px white notification-icon.png from the SVGs here
# with headless Chrome (as design/build.py does). Run from anywhere: sh mobile/assets/make-icons.sh
set -e
cd "$(dirname "$0")"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
render() { # svg png background [size]
  printf '<html><body style="margin:0;background:transparent"><img src="%s" width=${4:-1024} height=${4:-1024} style="display:block"></body></html>' "$PWD/$1" > "/tmp/f65-$$.html"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --default-background-color="$3" --window-size=${4:-1024},${4:-1024} --screenshot="$PWD/$2" "file:///tmp/f65-$$.html" >/dev/null 2>&1
  rm -f "/tmp/f65-$$.html"
}
render icon.svg icon.png FF0F1110
render android-icon-foreground.svg android-icon-foreground.png 00000000
render android-icon-monochrome.svg android-icon-monochrome.png 00000000
render notification-icon.svg notification-icon.png 00000000 96
