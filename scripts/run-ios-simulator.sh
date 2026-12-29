#!/usr/bin/env bash
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_PATH="$DIR/ios-simulator-build/HobbiCircle.app"
BUNDLE_ID="com.hobbicircle"

echo "========================================================"
echo "🚀 FORAY — iOS Simulator Installation & Launch Runner"
echo "========================================================"

if [ ! -d "$APP_PATH" ]; then
  echo "❌ Error: $APP_PATH does not exist."
  exit 1
fi

if ! command -v xcrun &> /dev/null || ! xcrun simctl help &> /dev/null; then
  echo "⚠️ Xcode is not yet configured as the active developer toolchain."
  if [ -d "/Applications/Xcode.app" ]; then
    echo "Found /Applications/Xcode.app. Setting developer directory..."
    sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
  else
    echo "❌ Xcode is not installed in /Applications/Xcode.app."
    echo "Please install Xcode from the Mac App Store to enable the iOS Simulator."
    exit 1
  fi
fi

# Find or boot an iPhone simulator
BOOTED_DEVICE=$(xcrun simctl list devices | grep "(Booted)" | head -n 1 | sed -E 's/.*\(([0-9A-F-]+)\).*/\1/' || true)

if [ -z "$BOOTED_DEVICE" ]; then
  echo "Searching for an available iPhone simulator..."
  TARGET_DEVICE=$(xcrun simctl list devices available | grep "iPhone" | head -n 1 | sed -E 's/.*\(([0-9A-F-]+)\).*/\1/' || true)
  if [ -z "$TARGET_DEVICE" ]; then
    echo "❌ No available iPhone simulator runtime found. Please install an iOS runtime via Xcode → Settings → Components."
    exit 1
  fi
  echo "Booting simulator ($TARGET_DEVICE)..."
  xcrun simctl boot "$TARGET_DEVICE" || true
  BOOTED_DEVICE="$TARGET_DEVICE"
fi

echo "Opening Simulator app..."
open -a Simulator || true

echo "Installing FORAY ($BUNDLE_ID) onto simulator..."
xcrun simctl install booted "$APP_PATH"

echo "Injecting initial simulated location (Bangalore: 12.9352, 77.6245)..."
xcrun simctl location booted set 12.9352 77.6245 || true

echo "Launching FORAY..."
xcrun simctl launch booted "$BUNDLE_ID"

echo "========================================================"
echo "✅ FORAY is now running in your iOS Simulator!"
echo "========================================================"
