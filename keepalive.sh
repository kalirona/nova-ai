#!/bin/bash
# Keepalive watchdog for Next.js dev server
cd /home/z/my-project
while true; do
  if ! lsof -i :3000 > /dev/null 2>&1; then
    echo "[$(date)] Server died, restarting..." >> dev.log
    npx next dev -p 3000 >> dev.log 2>&1 &
    echo "[$(date)] Restarted with PID $!" >> dev.log
  fi
  sleep 10
done
