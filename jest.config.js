module.exports = {
  preset: 'react-native',
  // v10 ships icon families as ESM; keep the React Native preset's allowlist
  // and let Babel transform those sources for Jest. mediasfu-shared resolves to
  // its ESM React Native build, which Metro also transforms. mediasoup-client and the
  // three small packages it loads: those are ES modules only since Dec 24, 2026.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|react-native-vector-icons|mediasfu-shared|mediasoup-client|awaitqueue|fake-mediastreamtrack|h264-profile-level-id)/)',
  ],
};
