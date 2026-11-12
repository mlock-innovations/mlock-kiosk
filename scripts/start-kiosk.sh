#!/bin/bash

# MLock Kiosk Launch Script
# Runs on Raspberry Pi — starts Chromium in full kiosk mode
# pointing at the local Nginx server serving the React PWA.

# Wait for the display to be ready
sleep 5

# Disable screen blanking and power saving
xset s off
xset s noblank
xset -dpms

# Hide the mouse cursor after 0.1 seconds of inactivity
# Requires: sudo apt install unclutter
unclutter -idle 0.1 -root &

# Launch Chromium in kiosk mode
chromium-browser \
  --kiosk \
  --noerrdialogs \
  --disable-infobars \
  --no-first-run \
  --disable-session-crashed-bubble \
  --disable-translate \
  --disable-features=TranslateUI \
  --disable-pinch \
  --overscroll-history-navigation=0 \
  --app=http://localhost:3003
