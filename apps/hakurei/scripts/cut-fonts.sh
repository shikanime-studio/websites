#!/bin/sh
# Cuts the typefaces down to the characters that the site says. Run it after a
# change to the words: a test fails when a character is missing.
#
# It needs pyftsubset (pip install fonttools brotli) and gets the typefaces from
# Google Fonts, all under the SIL Open Font License 1.1.
set -eu
cd "$(dirname "$0")/../src"
work=$(mktemp -d)
from=https://raw.githubusercontent.com/google/fonts/main/ofl

# The quotes are for node, not for the shell.
# shellcheck disable=SC1112,SC2016
node --input-type=module -e '
  import { writeFileSync } from "node:fs";
  import { messages } from "./i18n/messages.ts";
  import { isName } from "./i18n/names.ts";
  const latin = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))
    .concat(..."àâæçéèêëîïôœùûüÿÀÂÆÇÉÈÊËÎÏÔŒÙÛÜŸ«»‘’“”…\u00a0\u202f");
  const said = Object.values(messages).flatMap(Object.entries);
  const write = (file, entries, more) =>
    writeFileSync(
      `assets/fonts/${file}.txt`,
      [...new Set([...latin, ...more, ...entries.flatMap(([, text]) => [...text])])]
        .sort()
        .join(""),
    );
  write("print", said, "日本語");
  write("brush", said.filter(([key]) => isName(key)), "博麗");
'

# Only pages in Japanese load the second half of a typeface, which is the large
# one. The arguments are the typeface, its characters, and the name of the files.
cut() {
  curl -sSfL "$from/$1.ttf" -o "$work/font.ttf"
  perl -CSD -pe 's/[^\x{0}-\x{2e7f}]//g' "assets/fonts/$2.txt" >"$work/latin.txt"
  perl -CSD -pe 's/[\x{0}-\x{2e7f}]//g' "assets/fonts/$2.txt" >"$work/japanese.txt"
  pyftsubset "$work/font.ttf" --text-file="$work/latin.txt" \
    --layout-features='*' --name-IDs='0,1,2,3,4,5,6,13,14' --flavor=woff2 \
    --output-file="assets/fonts/$3.woff2"
  pyftsubset "$work/font.ttf" --text-file="$work/japanese.txt" \
    --layout-features='*' --name-IDs='0,1,2,3,4,5,6,13,14' --flavor=woff2 \
    --output-file="assets/fonts/$3-japanese.woff2"
}
cut yujiboku/YujiBoku-Regular brush brush
cut zenantique/ZenAntique-Regular print title
cut zenkakugothicnew/ZenKakuGothicNew-Regular print print
cut zenkakugothicnew/ZenKakuGothicNew-Bold print print-bold
