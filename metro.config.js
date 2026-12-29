// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

const WEB_SHIMS = {
  '@maplibre/maplibre-react-native': path.resolve(__dirname, 'src/web/shims/maplibre.web.tsx'),
  'react-native-razorpay': path.resolve(__dirname, 'src/web/shims/razorpay.web.ts'),
};

const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // When running in staging mode (EXPO_PUBLIC_APP_ENV === 'staging'), ensure
  // 'expo/virtual/env' resolves to our staging virtual env module.
  if (process.env.EXPO_PUBLIC_APP_ENV === 'staging' && moduleName === 'expo/virtual/env') {
    return {
      filePath: path.resolve(__dirname, 'scripts/staging-virtual-env.js'),
      type: 'sourceFile',
    };
  }

  // Resolve native-only packages to graceful shims on web builds.
  if (platform === 'web' && WEB_SHIMS[moduleName]) {
    return {
      filePath: WEB_SHIMS[moduleName],
      type: 'sourceFile',
    };
  }

  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
