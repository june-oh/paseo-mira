#!/usr/bin/env bash
# Opens Paseo with Mira in a fresh simulator, next to an empty host on this machine.
set -euo pipefail
out="$PWD/ios-out"; mkdir -p "$out"
plugin="$PWD"

xcrun simctl list devices available | tee "$out/devices.txt"
udid=$(xcrun simctl list devices available -j | node -e '
  const all = JSON.parse(require("fs").readFileSync(0)).devices;
  const phones = Object.entries(all).filter(([os]) => /iOS/.test(os)).sort(([a], [b]) => b.localeCompare(a, "en", { numeric: true }))
    .flatMap(([, list]) => list).filter(d => d.name.startsWith("iPhone"));
  console.log((phones.find(d => /^iPhone \d+$/.test(d.name)) ?? phones[0]).udid);')

export PASEO_HOME="$RUNNER_TEMP/paseo-home"
(paseo daemon start --home "$PASEO_HOME" > "$out/daemon.log" 2>&1) &
for _ in $(seq 60); do curl -sf http://127.0.0.1:6767/api/health >/dev/null && break; sleep 2; done
paseo plugin install "$plugin" | tee "$out/plugin.txt" || true
paseo plugin ls | tee -a "$out/plugin.txt" || true
mkdir -p "$RUNNER_TEMP/demo"
paseo workspace create --isolation local --path "$RUNNER_TEMP/demo" --title "[Web] Demo" --no-background | tee "$out/workspace.txt" || true

xcrun simctl boot "$udid"
xcrun simctl bootstatus "$udid" -b
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
ditto -x -k app/paseo.zip "$RUNNER_TEMP/app"
xcrun simctl install "$udid" "$RUNNER_TEMP"/app/*.app
xcrun simctl launch "$udid" sh.paseo
for n in 1 2 3; do sleep 15; xcrun simctl io "$udid" screenshot "$out/start-$n.png"; done
agent-device open sh.paseo --platform ios --udid "$udid" --session mira | tee "$out/agent-device.txt" || true
agent-device snapshot -i --session mira | tee "$out/snapshot.txt" || true
