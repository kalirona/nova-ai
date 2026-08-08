while true; do
  if ! ss -tlnp | grep -q ':3000'; then
    cd /home/z/my-project && NODE_OPTIONS="--max-old-space-size=1800" npx next dev -p 3000 >> /home/z/my-project/dev.log 2>&1 &
  fi
  sleep 30
done
