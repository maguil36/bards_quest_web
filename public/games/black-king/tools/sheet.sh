#!/bin/sh
# sheet.sh <clip,clip> <out.png> [cols] [yaw] [more of the query]: a contact sheet (sheet.html) as a picture, without opening a browser.
# Needs the static server: python3 -m http.server 8131 --directory public. PORT, W and H can be set.
D=$(mktemp -d)
COLS=${3:-0.05,0.12,0.19,0.26,0.33,0.4,0.47,0.54,0.61,0.68,0.75,0.82,0.89,0.96}
CHROME=${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}
"$CHROME" --headless=new --user-data-dir="$D" --no-first-run --disable-extensions --hide-scrollbars --window-size=${W:-1500},${H:-900} --virtual-time-budget=9000 --screenshot="$2" \
  "http://localhost:${PORT:-8131}/games/black-king/tools/sheet.html?clips=$1&cols=$COLS&w=205&h=215&dist=7&cy=1.3&cz=0.5&yaw=${4:-1.2}${5}" >/dev/null 2>&1
rm -rf "$D"
