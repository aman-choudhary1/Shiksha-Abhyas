#!/bin/bash
# Swaps the app's colour palette: purple (original) <-> sky blue (light try-out).
#   bash theme_swap.sh sky     -> light blue palette
#   bash theme_swap.sh purple  -> back to the original purple palette
# Run from anywhere. Each colour maps to its own unique value, so it is reversible.
APP="$(cd "$(dirname "$0")/../shiksha_abhiyas_app" && pwd)"
PAIRS="
F4F2FF F2F7FF
E6E3F5 DEE9F8
17143B 12264A
2A2563 1E3A6E
6C63FF 4F86F7
7C3AED 2D63D8
9B5DE5 6FB1FC
BA68C8 8FB8FF
3B2F8F 1F3C88
E9E4FF E3EDFF
FBE7F4 E4F4FF
FFEFE4 FFF2E5
F6E9FB E6F3FD
FFEFE8 FFF3EA
F1EEFB EAF2FE
F1ECFF EBF3FF
EFEAFF E7F0FE
EFE9FF E8F1FF
E4E0F5 D8E4F6
E4DEFF DCE9FF
FFDDEC DDF1FF
FFF0D6 FFF2DA
A5B4FC 93C5FD
"
mode="$1"
[ "$mode" = "sky" ] || [ "$mode" = "purple" ] || { echo "usage: $0 sky|purple"; exit 1; }
files=$(find "$APP/lib" "$APP/test" -name '*.dart')
echo "$PAIRS" | while read -r a b; do
  [ -z "$a" ] && continue
  if [ "$mode" = "sky" ]; then from=$a; to=$b; else from=$b; to=$a; fi
  sed -i "s/0xFF$from/0xFF$to/g" $files
done
echo "palette: $mode"
