#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>
#import <UIKit/UIKit.h>

#import "MediasfuBackgroundProcessor.h"

// Darwin notifications shared with the broadcast extension (native/ios/BroadcastExtension).
static NSString *const kMediasfuBroadcastStarted = @"com.mediasfu.broadcast.started";
static NSString *const kMediasfuBroadcastFinished = @"com.mediasfu.broadcast.finished";
static NSString *const kMediasfuBroadcastStop = @"com.mediasfu.broadcast.stop";

@interface MediasfuNative : RCTEventEmitter <RCTBridgeModule>
- (void)handleDarwinNotification:(NSString *)name;
@end

static void MediasfuDarwinCallback(CFNotificationCenterRef center, void *observer, CFNotificationName name,
                                   const void *object, CFDictionaryRef userInfo) {
    MediasfuNative *module = (__bridge MediasfuNative *)observer;
    [module handleDarwinNotification:(__bridge NSString *)name];
}

@implementation MediasfuNative {
    BOOL _hasListeners;
}

RCT_EXPORT_MODULE()

+ (BOOL)requiresMainQueueSetup {
    return NO;
}

- (instancetype)init {
    self = [super init];
    if (self) {
        [MediasfuBackgroundProcessor registerProcessor];
        CFNotificationCenterRef center = CFNotificationCenterGetDarwinNotifyCenter();
        for (NSString *name in @[ kMediasfuBroadcastStarted, kMediasfuBroadcastFinished ]) {
            CFNotificationCenterAddObserver(center, (__bridge const void *)self, MediasfuDarwinCallback,
                                            (__bridge CFStringRef)name, NULL,
                                            CFNotificationSuspensionBehaviorDeliverImmediately);
        }
    }
    return self;
}

- (void)invalidate {
    CFNotificationCenterRemoveEveryObserver(CFNotificationCenterGetDarwinNotifyCenter(), (__bridge const void *)self);
    [super invalidate];
}

- (void)dealloc {
    CFNotificationCenterRemoveEveryObserver(CFNotificationCenterGetDarwinNotifyCenter(), (__bridge const void *)self);
}

- (NSArray<NSString *> *)supportedEvents {
    return @[ @"MediasfuBroadcast" ];
}

- (void)startObserving {
    _hasListeners = YES;
}

- (void)stopObserving {
    _hasListeners = NO;
}

- (void)handleDarwinNotification:(NSString *)name {
    NSString *state = [name isEqualToString:kMediasfuBroadcastStarted] ? @"started" : @"finished";
    dispatch_async(dispatch_get_main_queue(), ^{
        if (self->_hasListeners) {
            [self sendEventWithName:@"MediasfuBroadcast" body:@{@"state" : state}];
        }
    });
}

/// The broadcast extension embedded in this app with the given bundle id, if any.
- (BOOL)hasEmbeddedExtension:(NSString *)bundleId {
    NSURL *plugins = NSBundle.mainBundle.builtInPlugInsURL;
    if (plugins == nil) {
        return NO;
    }
    NSArray<NSURL *> *items = [NSFileManager.defaultManager contentsOfDirectoryAtURL:plugins
                                                          includingPropertiesForKeys:nil
                                                                             options:0
                                                                               error:nil];
    for (NSURL *item in items) {
        if (![item.pathExtension isEqualToString:@"appex"]) {
            continue;
        }
        NSBundle *bundle = [NSBundle bundleWithURL:item];
        if ([bundle.bundleIdentifier isEqualToString:bundleId]) {
            return YES;
        }
    }
    return NO;
}

RCT_EXPORT_METHOD(getCapabilities : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    NSDictionary *info = NSBundle.mainBundle.infoDictionary;
    NSString *group = info[@"RTCAppGroupIdentifier"];
    NSString *extension = info[@"RTCScreenSharingExtension"];
    NSMutableDictionary *result = [NSMutableDictionary dictionary];

    NSString *screenIssue = nil;
    if (group.length == 0 || extension.length == 0) {
        screenIssue = @"Info.plist needs RTCAppGroupIdentifier and RTCScreenSharingExtension.";
    } else if ([NSFileManager.defaultManager containerURLForSecurityApplicationGroupIdentifier:group] == nil) {
        screenIssue = [NSString stringWithFormat:@"The app is not signed with the app group %@.", group];
    } else if (![self hasEmbeddedExtension:extension]) {
        screenIssue = [NSString stringWithFormat:@"The broadcast extension %@ is not embedded in the app.", extension];
    }
    result[@"screenCapture"] = @(screenIssue == nil);
    if (screenIssue) {
        result[@"screenCaptureIssue"] = screenIssue;
    }
    if (group) {
        result[@"appGroup"] = group;
    }
    if (extension) {
        result[@"broadcastExtension"] = extension;
    }

    BOOL backgrounds = [MediasfuBackgroundProcessor isSupported];
    result[@"virtualBackground"] = @(backgrounds);
    if (!backgrounds) {
        result[@"virtualBackgroundIssue"] = @"Virtual backgrounds need iOS 15 or later.";
    }
    resolve(result);
}

RCT_EXPORT_METHOD(stopBroadcast) {
    CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(),
                                         (__bridge CFStringRef)kMediasfuBroadcastStop, NULL, NULL, true);
}

RCT_EXPORT_METHOD(setBackgroundOptions : (NSDictionary *)options resolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
    NSString *modeName = options[@"mode"] ?: @"none";
    double blurRadius = [options[@"blurRadius"] ?: @12 doubleValue];
    double confidence = [options[@"confidence"] ?: @0.6 doubleValue];
    NSString *uri = options[@"imageUri"] ?: @"";
    MediasfuBackgroundProcessor *processor = [MediasfuBackgroundProcessor shared];

    if (![modeName isEqualToString:@"image"]) {
        MediasfuBackgroundMode mode = [modeName isEqualToString:@"blur"] ? MediasfuBackgroundModeBlur : MediasfuBackgroundModeNone;
        [processor setMode:mode blurRadius:blurRadius confidence:confidence image:nil];
        resolve(@YES);
        return;
    }

    [self loadImage:uri completion:^(CIImage *image) {
        if (image == nil) {
            reject(@"E_BACKGROUND_IMAGE", @"Could not load the background image", nil);
            return;
        }
        [processor setMode:MediasfuBackgroundModeImage blurRadius:blurRadius confidence:confidence image:image];
        resolve(@YES);
    }];
}

- (void)loadImage:(NSString *)uri completion:(void (^)(CIImage *_Nullable))completion {
    void (^finish)(NSData *) = ^(NSData *data) {
        UIImage *ui = data ? [UIImage imageWithData:data] : nil;
        if (ui == nil) {
            completion(nil);
            return;
        }
        // Respect EXIF orientation, then downsize very large pictures.
        CIImage *image = ui.CGImage ? [CIImage imageWithCGImage:ui.CGImage] : nil;
        if (image && ui.imageOrientation != UIImageOrientationUp) {
            image = [image imageByApplyingCGOrientation:(CGImagePropertyOrientation)[self cgOrientation:ui.imageOrientation]];
        }
        CGFloat longSide = MAX(image.extent.size.width, image.extent.size.height);
        if (image && longSide > 1920) {
            CGFloat s = 1920 / longSide;
            image = [image imageByApplyingTransform:CGAffineTransformMakeScale(s, s)];
        }
        completion(image);
    };

    if ([uri hasPrefix:@"data:"]) {
        NSRange comma = [uri rangeOfString:@","];
        NSData *data = comma.location == NSNotFound
            ? nil
            : [[NSData alloc] initWithBase64EncodedString:[uri substringFromIndex:comma.location + 1]
                                                  options:NSDataBase64DecodingIgnoreUnknownCharacters];
        finish(data);
        return;
    }
    NSURL *url = nil;
    if ([uri hasPrefix:@"http://"] || [uri hasPrefix:@"https://"] || [uri hasPrefix:@"file://"]) {
        url = [NSURL URLWithString:uri];
    } else if ([uri hasPrefix:@"/"]) {
        url = [NSURL fileURLWithPath:uri];
    }
    if (url == nil) {
        // A bundled asset name (release builds): look in the main bundle.
        UIImage *named = [UIImage imageNamed:uri];
        finish(named ? UIImagePNGRepresentation(named) : nil);
        return;
    }
    if (url.isFileURL) {
        finish([NSData dataWithContentsOfURL:url]);
        return;
    }
    NSURLSessionDataTask *task = [NSURLSession.sharedSession dataTaskWithURL:url
                                                           completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
                                                               finish(error ? nil : data);
                                                           }];
    [task resume];
}

- (uint32_t)cgOrientation:(UIImageOrientation)orientation {
    switch (orientation) {
        case UIImageOrientationDown: return kCGImagePropertyOrientationDown;
        case UIImageOrientationLeft: return kCGImagePropertyOrientationLeft;
        case UIImageOrientationRight: return kCGImagePropertyOrientationRight;
        case UIImageOrientationUpMirrored: return kCGImagePropertyOrientationUpMirrored;
        case UIImageOrientationDownMirrored: return kCGImagePropertyOrientationDownMirrored;
        case UIImageOrientationLeftMirrored: return kCGImagePropertyOrientationLeftMirrored;
        case UIImageOrientationRightMirrored: return kCGImagePropertyOrientationRightMirrored;
        default: return kCGImagePropertyOrientationUp;
    }
}

@end
