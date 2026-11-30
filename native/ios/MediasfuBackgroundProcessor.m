#import "MediasfuBackgroundProcessor.h"

#import <CoreVideo/CoreVideo.h>
#import <Metal/Metal.h>
#import <Vision/Vision.h>
#import <WebRTC/RTCCVPixelBuffer.h>
#import <WebRTC/RTCVideoFrame.h>
#import <WebRTC/RTCVideoFrameBuffer.h>

#if __has_include(<react_native_webrtc/ProcessorProvider.h>)
#import <react_native_webrtc/ProcessorProvider.h>
#else
#import "ProcessorProvider.h"
#endif

static NSString *const kMediasfuBackgroundEffect = @"mediasfu-background";

static CGImagePropertyOrientation MediasfuUprightOrientation(RTCVideoRotation rotation) {
    // RTCVideoRotation says how far the buffer must turn clockwise to be shown upright.
    switch (rotation) {
        case RTCVideoRotation_90: return kCGImagePropertyOrientationRight;
        case RTCVideoRotation_180: return kCGImagePropertyOrientationDown;
        case RTCVideoRotation_270: return kCGImagePropertyOrientationLeft;
        default: return kCGImagePropertyOrientationUp;
    }
}

static CGImagePropertyOrientation MediasfuInverseOrientation(CGImagePropertyOrientation orientation) {
    switch (orientation) {
        case kCGImagePropertyOrientationRight: return kCGImagePropertyOrientationLeft;
        case kCGImagePropertyOrientationLeft: return kCGImagePropertyOrientationRight;
        default: return orientation;
    }
}

static CIImage *MediasfuAtOrigin(CIImage *image) {
    CGRect extent = image.extent;
    return [image imageByApplyingTransform:CGAffineTransformMakeTranslation(-extent.origin.x, -extent.origin.y)];
}

@implementation MediasfuBackgroundProcessor {
    dispatch_queue_t _settingsQueue;
    MediasfuBackgroundMode _mode;
    double _blurRadius;
    double _confidence;
    CIImage *_image;
    NSUInteger _imageVersion;

    CIContext *_context;
    VNGeneratePersonSegmentationRequest *_request API_AVAILABLE(ios(15.0));
    CVPixelBufferPoolRef _pool;
    size_t _poolWidth;
    size_t _poolHeight;

    CIImage *_cachedBackground;
    NSUInteger _cachedImageVersion;
    CGSize _cachedSize;
    CGImagePropertyOrientation _cachedOrientation;

    NSUInteger _errorCount;
}

+ (instancetype)shared {
    static MediasfuBackgroundProcessor *instance;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        instance = [[MediasfuBackgroundProcessor alloc] init];
    });
    return instance;
}

+ (void)registerProcessor {
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        [ProcessorProvider addProcessor:[MediasfuBackgroundProcessor shared] forName:kMediasfuBackgroundEffect];
    });
}

+ (BOOL)isSupported {
    if (@available(iOS 15.0, *)) {
        return YES;
    }
    return NO;
}

- (instancetype)init {
    self = [super init];
    if (self) {
        _settingsQueue = dispatch_queue_create("com.mediasfu.background.settings", DISPATCH_QUEUE_SERIAL);
        _mode = MediasfuBackgroundModeNone;
        _blurRadius = 12;
        _confidence = 0.6;
        id<MTLDevice> device = MTLCreateSystemDefaultDevice();
        NSDictionary *options = @{kCIContextWorkingColorSpace : [NSNull null], kCIContextCacheIntermediates : @NO};
        _context = device ? [CIContext contextWithMTLDevice:device options:options] : [CIContext contextWithOptions:options];
        if (@available(iOS 15.0, *)) {
            _request = [[VNGeneratePersonSegmentationRequest alloc] init];
            _request.qualityLevel = VNGeneratePersonSegmentationRequestQualityLevelBalanced;
            _request.outputPixelFormat = kCVPixelFormatType_OneComponent8;
        }
    }
    return self;
}

- (void)dealloc {
    if (_pool) {
        CVPixelBufferPoolRelease(_pool);
    }
}

- (void)setMode:(MediasfuBackgroundMode)mode blurRadius:(double)blurRadius confidence:(double)confidence image:(CIImage *)image {
    dispatch_sync(_settingsQueue, ^{
        self->_mode = mode;
        self->_blurRadius = MAX(1.0, MIN(25.0, blurRadius));
        self->_confidence = MAX(0.05, MIN(0.95, confidence));
        if (image != self->_image) {
            self->_image = image;
            self->_imageVersion += 1;
        }
    });
}

#pragma mark - VideoFrameProcessorDelegate

- (RTCVideoFrame *)capturer:(RTCVideoCapturer *)capturer didCaptureVideoFrame:(RTCVideoFrame *)frame {
    __block MediasfuBackgroundMode mode;
    __block double blurRadius;
    __block double confidence;
    __block CIImage *image;
    __block NSUInteger imageVersion;
    dispatch_sync(_settingsQueue, ^{
        mode = self->_mode;
        blurRadius = self->_blurRadius;
        confidence = self->_confidence;
        image = self->_image;
        imageVersion = self->_imageVersion;
    });

    if (mode == MediasfuBackgroundModeNone || (mode == MediasfuBackgroundModeImage && image == nil)) {
        return frame;
    }
    if (@available(iOS 15.0, *)) {
        @try {
            RTCVideoFrame *processed = [self process:frame
                                                mode:mode
                                          blurRadius:blurRadius
                                          confidence:confidence
                                               image:image
                                        imageVersion:imageVersion];
            return processed ?: frame;
        } @catch (NSException *exception) {
            if (_errorCount++ < 5) {
                NSLog(@"[MediasfuBackground] passing frame through: %@", exception);
            }
            return frame;
        }
    }
    return frame;
}

- (RTCVideoFrame *)process:(RTCVideoFrame *)frame
                      mode:(MediasfuBackgroundMode)mode
                blurRadius:(double)blurRadius
                confidence:(double)confidence
                     image:(CIImage *)image
              imageVersion:(NSUInteger)imageVersion API_AVAILABLE(ios(15.0)) {
    id<RTCVideoFrameBuffer> buffer = frame.buffer;
    if (![buffer isKindOfClass:[RTCCVPixelBuffer class]]) {
        return nil;
    }
    CVPixelBufferRef pixelBuffer = ((RTCCVPixelBuffer *)buffer).pixelBuffer;
    size_t width = CVPixelBufferGetWidth(pixelBuffer);
    size_t height = CVPixelBufferGetHeight(pixelBuffer);
    if (width < 16 || height < 16) {
        return nil;
    }

    CIImage *input = [CIImage imageWithCVPixelBuffer:pixelBuffer];
    CGRect extent = input.extent;
    CGImagePropertyOrientation upright = MediasfuUprightOrientation(frame.rotation);
    CGImagePropertyOrientation back = MediasfuInverseOrientation(upright);

    // Segment the upright picture, so the model sees the person the right way up.
    CIImage *uprightInput = MediasfuAtOrigin([input imageByApplyingCGOrientation:upright]);
    VNImageRequestHandler *handler = [[VNImageRequestHandler alloc] initWithCIImage:uprightInput options:@{}];
    NSError *error = nil;
    if (![handler performRequests:@[ _request ] error:&error]) {
        if (_errorCount++ < 5) {
            NSLog(@"[MediasfuBackground] segmentation failed: %@", error);
        }
        return nil;
    }
    VNPixelBufferObservation *observation = _request.results.firstObject;
    if (observation == nil) {
        return nil;
    }

    // Mask: upright -> buffer orientation -> frame size. Bilinear scaling plus a light blur feathers the edge.
    CIImage *mask = [CIImage imageWithCVPixelBuffer:observation.pixelBuffer];
    mask = MediasfuAtOrigin([mask imageByApplyingCGOrientation:back]);
    CGFloat sx = extent.size.width / mask.extent.size.width;
    CGFloat sy = extent.size.height / mask.extent.size.height;
    mask = [mask imageByApplyingTransform:CGAffineTransformMakeScale(sx, sy)];
    double low = MAX(0.0, confidence - 0.25);
    double high = MIN(1.0, confidence + 0.15);
    double gain = 1.0 / MAX(0.01, high - low);
    CIVector *channel = [CIVector vectorWithX:gain Y:0 Z:0 W:0];
    mask = [mask imageByApplyingFilter:@"CIColorMatrix"
                   withInputParameters:@{
                       @"inputRVector" : channel,
                       @"inputGVector" : channel,
                       @"inputBVector" : channel,
                       @"inputAVector" : [CIVector vectorWithX:0 Y:0 Z:0 W:1],
                       @"inputBiasVector" : [CIVector vectorWithX:-low * gain Y:-low * gain Z:-low * gain W:0],
                   }];
    mask = [mask imageByApplyingFilter:@"CIColorClamp" withInputParameters:@{}];
    CGFloat feather = MAX(1.0, MIN(extent.size.width, extent.size.height) / 300.0);
    mask = [[[mask imageByClampingToExtent] imageByApplyingGaussianBlurWithSigma:feather] imageByCroppingToRect:extent];

    CIImage *background = nil;
    if (mode == MediasfuBackgroundModeImage) {
        background = [self backgroundFromImage:image version:imageVersion size:extent.size orientation:back];
    } else {
        CGFloat shortSide = MIN(extent.size.width, extent.size.height);
        CGFloat sigma = blurRadius * 1.2 * (shortSide / 720.0);
        CGFloat scale = 0.25;
        CIImage *small = [[input imageByClampingToExtent] imageByApplyingTransform:CGAffineTransformMakeScale(scale, scale)];
        small = [small imageByApplyingGaussianBlurWithSigma:MAX(1.0, sigma * scale)];
        background = [[small imageByApplyingTransform:CGAffineTransformMakeScale(1.0 / scale, 1.0 / scale)]
            imageByCroppingToRect:extent];
    }
    if (background == nil) {
        return nil;
    }

    CIImage *output = [input imageByApplyingFilter:@"CIBlendWithMask"
                               withInputParameters:@{
                                   kCIInputBackgroundImageKey : background,
                                   kCIInputMaskImageKey : mask,
                               }];

    CVPixelBufferRef outBuffer = [self dequeueBufferWidth:width height:height];
    if (outBuffer == NULL) {
        return nil;
    }
    [_context render:output toCVPixelBuffer:outBuffer bounds:extent colorSpace:nil];
    RTCCVPixelBuffer *rtcBuffer = [[RTCCVPixelBuffer alloc] initWithPixelBuffer:outBuffer];
    CVPixelBufferRelease(outBuffer);
    return [[RTCVideoFrame alloc] initWithBuffer:rtcBuffer rotation:frame.rotation timeStampNs:frame.timeStampNs];
}

/// Cover-fits the image into the upright frame, then turns it into buffer orientation. Cached per shape.
- (CIImage *)backgroundFromImage:(CIImage *)image
                         version:(NSUInteger)version
                            size:(CGSize)size
                     orientation:(CGImagePropertyOrientation)back {
    if (_cachedBackground && _cachedImageVersion == version && CGSizeEqualToSize(_cachedSize, size)
        && _cachedOrientation == back) {
        return _cachedBackground;
    }
    BOOL swap = back == kCGImagePropertyOrientationLeft || back == kCGImagePropertyOrientationRight;
    CGSize upright = swap ? CGSizeMake(size.height, size.width) : size;
    CIImage *source = MediasfuAtOrigin(image);
    CGFloat scale = MAX(upright.width / source.extent.size.width, upright.height / source.extent.size.height);
    CIImage *scaled = [source imageByApplyingTransform:CGAffineTransformMakeScale(scale, scale)];
    CGFloat dx = (scaled.extent.size.width - upright.width) / 2.0;
    CGFloat dy = (scaled.extent.size.height - upright.height) / 2.0;
    CIImage *cropped = MediasfuAtOrigin([scaled imageByCroppingToRect:CGRectMake(dx, dy, upright.width, upright.height)]);
    CIImage *oriented = MediasfuAtOrigin([cropped imageByApplyingCGOrientation:back]);
    // Render once so later frames reuse pixels rather than re-running the scale.
    CGImageRef rendered = [_context createCGImage:oriented fromRect:oriented.extent];
    CIImage *result = rendered ? [CIImage imageWithCGImage:rendered] : oriented;
    if (rendered) {
        CGImageRelease(rendered);
    }
    _cachedBackground = result;
    _cachedImageVersion = version;
    _cachedSize = size;
    _cachedOrientation = back;
    return result;
}

- (CVPixelBufferRef)dequeueBufferWidth:(size_t)width height:(size_t)height {
    if (_pool == NULL || _poolWidth != width || _poolHeight != height) {
        if (_pool) {
            CVPixelBufferPoolRelease(_pool);
            _pool = NULL;
        }
        NSDictionary *attributes = @{
            (id)kCVPixelBufferPixelFormatTypeKey : @(kCVPixelFormatType_32BGRA),
            (id)kCVPixelBufferWidthKey : @(width),
            (id)kCVPixelBufferHeightKey : @(height),
            (id)kCVPixelBufferIOSurfacePropertiesKey : @{},
            (id)kCVPixelBufferMetalCompatibilityKey : @YES,
        };
        if (CVPixelBufferPoolCreate(kCFAllocatorDefault, NULL, (__bridge CFDictionaryRef)attributes, &_pool)
            != kCVReturnSuccess) {
            _pool = NULL;
            return NULL;
        }
        _poolWidth = width;
        _poolHeight = height;
    }
    CVPixelBufferRef out = NULL;
    if (CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, _pool, &out) != kCVReturnSuccess) {
        return NULL;
    }
    return out;
}

@end
