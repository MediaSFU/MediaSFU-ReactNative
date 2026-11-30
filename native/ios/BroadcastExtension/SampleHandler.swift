// MediaSFU screen-share broadcast extension (ReplayKit Broadcast Upload Extension).
//
// The app (react-native-webrtc's ScreenCapturer) listens on a Unix socket named `rtc_SSFD` in the shared app group.
// This extension connects to it and sends each screen frame as a small HTTP-style message: JPEG body plus
// Content-Length, Buffer-Width, Buffer-Height and Buffer-Orientation headers.
//
// Setup: docs/SCREEN_SHARE_AND_BACKGROUNDS.md. The Expo config plugin adds this target for you.

import CoreImage
import ReplayKit

final class SampleHandler: RPBroadcastSampleHandler {
    private var connection: BroadcastSocketConnection?
    private var uploader: BroadcastSampleUploader?
    private var stopObserver: DarwinNotificationObserver?
    private var finished = false

    override func broadcastStarted(withSetupInfo setupInfo: [String: NSObject]?) {
        guard let group = Bundle.main.object(forInfoDictionaryKey: "RTCAppGroupIdentifier") as? String,
              let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)
        else {
            end(reason: "Screen sharing is not set up: the extension has no app group.")
            return
        }

        let socketPath = container.appendingPathComponent("rtc_SSFD").path
        let connection = BroadcastSocketConnection(filePath: socketPath)
        connection.onClose = { [weak self] in
            self?.end(reason: "Screen sharing stopped.")
        }
        self.connection = connection
        uploader = BroadcastSampleUploader(connection: connection)

        stopObserver = DarwinNotificationObserver(name: MediasfuBroadcastNotification.stop) { [weak self] in
            self?.end(reason: "Screen sharing stopped.")
        }
        connect(attempt: 0)
    }

    /// The app opens its socket just before showing the picker; retry briefly in case it is not listening yet.
    private func connect(attempt: Int) {
        guard let connection = connection, !finished else { return }
        if connection.open() {
            DarwinNotificationCenter.post(MediasfuBroadcastNotification.started)
            return
        }
        if attempt >= 40 {
            end(reason: "Could not reach the app. Start screen sharing from inside the app.")
            return
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { [weak self] in
            self?.connect(attempt: attempt + 1)
        }
    }

    override func processSampleBuffer(_ sampleBuffer: CMSampleBuffer, with sampleBufferType: RPSampleBufferType) {
        guard sampleBufferType == .video, !finished else { return }
        uploader?.send(sampleBuffer)
    }

    override func broadcastPaused() {}

    override func broadcastResumed() {}

    override func broadcastFinished() {
        // Stopped from Control Center or the status bar.
        finished = true
        DarwinNotificationCenter.post(MediasfuBroadcastNotification.finished)
        connection?.close()
        connection = nil
        uploader = nil
        stopObserver = nil
    }

    private func end(reason: String) {
        if finished { return }
        finished = true
        DarwinNotificationCenter.post(MediasfuBroadcastNotification.finished)
        connection?.onClose = nil
        connection?.close()
        connection = nil
        uploader = nil
        stopObserver = nil
        let error = NSError(domain: "com.mediasfu.broadcast", code: 0,
                            userInfo: [NSLocalizedDescriptionKey: reason])
        finishBroadcastWithError(error)
    }
}
