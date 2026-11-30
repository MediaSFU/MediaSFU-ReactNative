// Autolinking for the SDK's native part (React Native CLI and Expo prebuild both read this).
const nativePlatforms = {
  android: {
    sourceDir: './native/android',
    packageImportPath: 'import com.mediasfu.reactnative.MediasfuNativePackage;',
    packageInstance: 'new MediasfuNativePackage()',
  },
  ios: {
    podspecPath: `${__dirname}/mediasfu-reactnative.podspec`,
  },
};

module.exports = {
  // Read when mediasfu-reactnative is installed in an app.
  dependency: {
    platforms: nativePlatforms,
  },
  // Read only when this repository's own sample app is built: it links the SDK's native part from source.
  dependencies: {
    'mediasfu-reactnative': {
      root: __dirname,
    },
  },
};
