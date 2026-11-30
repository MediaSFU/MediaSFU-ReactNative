import CoreImage
import CoreMedia
import ImageIO
import ReplayKit

/// Turns ReplayKit video samples into JPEG messages for the app. Drops frames while a send is in flight and caps the
/// rate, so the extension stays well under its memory limit (about 50 MB).
final class BroadcastSampleUploader {
    /// Longest side sent to the app; the SDK publishes screen share at 1280x720 by default.
    private static let maxLongSide: CGFloat = 1280
    private static let minFrameInterval: CFTimeInterval = 1.0 / 24.0
    private static let jpegQuality: CGFloat = 0.7

    private let connection: BroadcastSocketConnection
    private let context = CIContext(options: [.cacheIntermediates: false])
    private let colorSpace = CGColorSpaceCreateDeviceRGB()
    private let lock = NSLock()
    private var sending = false
    private var lastSent: CFTimeInterval = 0

    init(connection: BroadcastSocketConnection) {
        self.connection = connection
    }

    func send(_ sampleBuffer: CMSampleBuffer) {
        let now = CACurrentMediaTime()
        lock.lock()
        if sending || now - lastSent < Self.minFrameInterval {
            lock.unlock()
            return
        }
        sending = true
        lastSent = now
        lock.unlock()

        guard let message = makeMessage(sampleBuffer) else {
            finishSend()
            return
        }
        connection.write(message) { [weak self] _ in self?.finishSend() }
    }

    private func finishSend() {
        lock.lock()
        sending = false
        lock.unlock()
    }

    private func makeMessage(_ sampleBuffer: CMSampleBuffer) -> Data? {
        guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return nil }
        return autoreleasepool { () -> Data? in
            var image = CIImage(cvPixelBuffer: pixelBuffer)
            let longSide = max(image.extent.width, image.extent.height)
            if longSide > Self.maxLongSide {
                let scale = Self.maxLongSide / longSide
                image = image.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
            }
            // The app sizes its pixel buffer from the headers, so the JPEG must be exactly that many pixels.
            let width = max(2, Int(image.extent.width.rounded(.down)) & ~1)
            let height = max(2, Int(image.extent.height.rounded(.down)) & ~1)
            image = image.transformed(by: CGAffineTransform(translationX: -image.extent.origin.x,
                                                            y: -image.extent.origin.y))
                .cropped(to: CGRect(x: 0, y: 0, width: width, height: height))
            let options = [kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption: Self.jpegQuality]
            guard let jpeg = context.jpegRepresentation(of: image, colorSpace: colorSpace, options: options) else {
                return nil
            }

            var orientation: UInt32 = CGImagePropertyOrientation.up.rawValue
            if let value = CMGetAttachment(sampleBuffer, key: RPVideoSampleOrientationKey as CFString,
                                           attachmentModeOut: nil) as? NSNumber {
                orientation = value.uint32Value
            }

            let message = CFHTTPMessageCreateResponse(nil, 200, nil, kCFHTTPVersion1_1).takeRetainedValue()
            CFHTTPMessageSetHeaderFieldValue(message, "Content-Length" as CFString, "\(jpeg.count)" as CFString)
            CFHTTPMessageSetHeaderFieldValue(message, "Buffer-Width" as CFString, "\(width)" as CFString)
            CFHTTPMessageSetHeaderFieldValue(message, "Buffer-Height" as CFString, "\(height)" as CFString)
            CFHTTPMessageSetHeaderFieldValue(message, "Buffer-Orientation" as CFString, "\(orientation)" as CFString)
            CFHTTPMessageSetBody(message, jpeg as CFData)
            return CFHTTPMessageCopySerializedMessage(message)?.takeRetainedValue() as Data?
        }
    }
}
