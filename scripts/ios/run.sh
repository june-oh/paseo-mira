#!/usr/bin/env bash
# Opens Paseo with Mira in a fresh simulator, next to an empty host on this machine.
set -euo pipefail
out="$PWD/ios-out"; mkdir -p "$out"
step() { echo "$(date +%T) $*"; }

udid=$(xcrun simctl list devices available -j | node -e '
  const all = JSON.parse(require("fs").readFileSync(0)).devices;
  const phones = Object.entries(all).filter(([os]) => /iOS/.test(os)).sort(([a], [b]) => b.localeCompare(a, "en", { numeric: true }))
    .flatMap(([, list]) => list).filter(d => d.name.startsWith("iPhone"));
  console.log((phones.find(d => /^iPhone \d+$/.test(d.name)) ?? phones[0]).udid);')
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
step boot; xcrun simctl boot "$udid"
(xcrun simctl bootstatus "$udid" -b > "$out/boot.log" 2>&1) & boot=$!

export PASEO_HOME="$RUNNER_TEMP/paseo-home"
mkdir -p "$PASEO_HOME" "$RUNNER_TEMP/demo"
echo '{"version":1,"pluginsEnabled":true}' > "$PASEO_HOME/config.json"
# Development mode adds Paseo's built-in mock provider, so demo chats need no account.
export PASEO_NODE_ENV=development
save() { cp "$PASEO_HOME/daemon.log" "$out/host.log" 2>/dev/null || true; paseo plugin logs mira > "$out/plugin.log" 2>&1 || true
  xcrun simctl spawn "$udid" log show --last 15m --style compact --predicate 'process == "Paseo"' 2>/dev/null | grep -iE "javascript|plugin|error" | tail -400 > "$out/app.log" || true; }
trap save EXIT
step host; paseo daemon start --home "$PASEO_HOME" > "$out/daemon.log" 2>&1 < /dev/null
paseo plugin install "$PWD" > "$out/plugin.txt" 2>&1 || true
bash scripts/ios/seed.sh > "$out/seed.txt" 2>&1 || true
paseo plugin ls | tee -a "$out/plugin.txt"

ditto -x -k app/paseo.zip "$RUNNER_TEMP/app"
wait "$boot"; step booted
xcrun simctl ui "$udid" appearance dark
xcrun simctl install "$udid" "$RUNNER_TEMP"/app/*.app
step ui; UDID="$udid" OUT="$out" node scripts/ios/input.mjs
step done
