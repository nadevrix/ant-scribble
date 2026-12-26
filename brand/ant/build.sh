#!/bin/sh
# Renders every animation of the ant. Needs Blender 4.5, Python with numpy, opencv and pillow, and the CC0 model.
# BLENDER=... PYTHON=... MODEL=ant.blend sh build.sh <output folder>
set -e
here=$(cd "$(dirname "$0")" && pwd); out=${1:-$here/../../web/public/ants}; tmp=${TMP_RENDERS:-/tmp/ant-renders}
mkdir -p "$out" "$tmp"
while read -r clip who size fps; do
  [ -z "$clip" ] && continue
  "$BLENDER" -b --factory-startup --disable-autoexec "$MODEL" -P "$here/ant.py" -- "$clip" "$who" "$tmp/$clip-$who" 512 </dev/null | grep -E '^DONE|Error' || true
  "$PYTHON" "$here/pencil.py" "$tmp/$clip-$who" "$out/$who-$clip.webp" "$size" "$fps"
done <<LIST
idle mascot 320 7
wave mascot 320 7
think mascot 320 7
cheer mascot 320 8
write mascot 320 7
oops mascot 320 7
walk mascot 320 8
carry mascot 320 8
idle teacher 320 7
think teacher 320 7
write engineer 320 7
think engineer 320 7
walk organizer 320 8
carry organizer 320 8
write literary 320 7
think literary 320 7
march mascot 96 14
look mascot 400 1
LIST
"$PYTHON" "$here/finish.py" "$tmp" "$out"
