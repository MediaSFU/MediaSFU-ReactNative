import Foundation

/// Names shared with the app's MediasfuNative module.
enum MediasfuBroadcastNotification {
    static let started = "com.mediasfu.broadcast.started"
    static let finished = "com.mediasfu.broadcast.finished"
    static let stop = "com.mediasfu.broadcast.stop"
}

enum DarwinNotificationCenter {
    static func post(_ name: String) {
        CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(),
                                             CFNotificationName(name as CFString), nil, nil, true)
    }
}

/// Calls `handler` on the main queue whenever the Darwin notification `name` is posted. Stops when released.
final class DarwinNotificationObserver {
    private let name: String
    fileprivate let handler: () -> Void

    init(name: String, handler: @escaping () -> Void) {
        self.name = name
        self.handler = handler
        let observer = Unmanaged.passUnretained(self).toOpaque()
        CFNotificationCenterAddObserver(CFNotificationCenterGetDarwinNotifyCenter(), observer, { _, observer, _, _, _ in
            guard let observer = observer else { return }
            let me = Unmanaged<DarwinNotificationObserver>.fromOpaque(observer).takeUnretainedValue()
            DispatchQueue.main.async { me.handler() }
        }, name as CFString, nil, .deliverImmediately)
    }

    deinit {
        let observer = Unmanaged.passUnretained(self).toOpaque()
        CFNotificationCenterRemoveObserver(CFNotificationCenterGetDarwinNotifyCenter(), observer,
                                           CFNotificationName(name as CFString), nil)
    }
}
