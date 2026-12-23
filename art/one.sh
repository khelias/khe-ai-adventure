#!/bin/bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python scene.py -- "$4" "$1/$4.png" "$2" "$3" > "$1/$4.log" 2>&1 || { echo "$4 FAILED"; grep -A14 Traceback "$1/$4.log" | tail -15; }
