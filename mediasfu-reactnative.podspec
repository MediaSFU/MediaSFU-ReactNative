require 'json'

package = JSON.parse(File.read(File.join(__dir__, 'package.json')))

# Native part of mediasfu-reactnative: screen-share broadcast relay and the Vision-based background effect for
# react-native-webrtc. The broadcast extension sources in native/ios/BroadcastExtension are copied into the app's own
# extension target (see docs/SCREEN_SHARE_AND_BACKGROUNDS.md); they are not part of this pod.
Pod::Spec.new do |s|
  s.name         = 'mediasfu-reactnative'
  s.version      = package['version']
  s.summary      = 'MediaSFU React Native native helpers (screen share, virtual backgrounds)'
  s.homepage     = 'https://github.com/MediaSFU/MediaSFU-ReactNative'
  s.license      = package['license']
  s.author       = 'MediaSFU'
  s.source       = { :git => 'https://github.com/MediaSFU/MediaSFU-ReactNative.git', :tag => s.version.to_s }
  s.platforms    = { :ios => '13.0' }

  s.source_files = 'native/ios/*.{h,m}'
  s.frameworks   = 'CoreImage', 'CoreVideo', 'Metal', 'Vision'
  s.weak_frameworks = 'Vision'
  s.dependency 'React-Core'
  s.dependency 'react-native-webrtc'
end
