#!/bin/bash
# Double-click to run Oddball. Close this window to stop it.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null; then echo "Oddball needs Node.js 20 or newer: https://nodejs.org"; read -r -p "Press Return to close."; exit 1; fi
(sleep 1.5; open "http://localhost:4848") &
node server.mjs
