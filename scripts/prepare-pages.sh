#!/usr/bin/env bash
# GitHub Pages はアプリ内のURLを知らないため、直接開かれる画面の分だけ index.html を置く。
# それ以外（/swings/:id など）は 404.html からアプリを起動する。
set -euo pipefail
cd "$(dirname "$0")/../dist"
for route in lp welcome login signup measure history compare goals settings plans; do
  mkdir -p "$route"
  cp index.html "$route/index.html"
done
cp index.html 404.html
