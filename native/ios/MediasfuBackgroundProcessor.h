#import <Foundation/Foundation.h>
#import <CoreImage/CoreImage.h>

#if __has_include(<react_native_webrtc/VideoFrameProcessor.h>)
#import <react_native_webrtc/VideoFrameProcessor.h>
#else
#import "VideoFrameProcessor.h"
#endif

NS_ASSUME_NONNULL_BEGIN

typedef NS_ENUM(NSInteger, MediasfuBackgroundMode) {
    MediasfuBackgroundModeNone = 0,
    MediasfuBackgroundModeBlur = 1,
    MediasfuBackgroundModeImage = 2,
};

/// The `mediasfu-background` video effect: person segmentation with Vision (iOS 15+), then blur or an image behind
/// the person, composited with Core Image on the GPU. Frames keep their rotation and timestamp.
@interface MediasfuBackgroundProcessor : NSObject <VideoFrameProcessorDelegate>

+ (instancetype)shared;
/// Registers the shared processor with react-native-webrtc's ProcessorProvider (idempotent).
+ (void)registerProcessor;
+ (BOOL)isSupported;

- (void)setMode:(MediasfuBackgroundMode)mode
     blurRadius:(double)blurRadius
     confidence:(double)confidence
          image:(nullable CIImage *)image;

@end

NS_ASSUME_NONNULL_END
