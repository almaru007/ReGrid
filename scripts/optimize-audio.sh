#!/usr/bin/env bash
set -euo pipefail

# Compresses audio tracks in www/assets/audio/ to 64 kbps AAC-LC (.m4a)
# using macOS built-in afconvert (or ffmpeg if present).
AUDIO_DIR="www/assets/audio"

compress_track() {
  local src="$1"
  local base="${src%.*}"
  local out="${base}.m4a"
  local tmp="${base}.tmp.m4a"

  if [ ! -f "$src" ]; then
    return 0
  fi

  local before
  before=$(wc -c < "$src")

  if command -v afconvert >/dev/null 2>&1; then
    afconvert -f m4af -d aac -s 2 -b 64000 -q 127 --no-filler "$src" "$tmp"
  elif command -v ffmpeg >/dev/null 2>&1; then
    ffmpeg -y -i "$src" -vn -map_metadata -1 -c:a aac -b:a 64k -movflags +faststart "$tmp"
  else
    echo "Neither afconvert nor ffmpeg found."
    exit 1
  fi

  mv "$tmp" "$out"
  if [ "$src" != "$out" ]; then
    rm -f "$src"
  fi
  local after
  after=$(wc -c < "$out")
  echo "Compressed $src -> $out (${before} bytes -> ${after} bytes)"
}

for f in "$AUDIO_DIR"/*.mp3 "$AUDIO_DIR"/*.wav "$AUDIO_DIR"/*.m4a; do
  [ -e "$f" ] || continue
  compress_track "$f"
done
