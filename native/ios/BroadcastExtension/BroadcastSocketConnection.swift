import Darwin
import Foundation

/// A Unix-socket client to the app's screen-capture socket. Writes run on one serial queue; a read source notices
/// when the app closes its end (the share was stopped in the app) and calls `onClose` once.
final class BroadcastSocketConnection {
    var onClose: (() -> Void)?

    private let filePath: String
    private let queue = DispatchQueue(label: "com.mediasfu.broadcast.socket", qos: .userInitiated)
    private var socketHandle: Int32 = -1
    private var readSource: DispatchSourceRead?
    private var closed = false

    init(filePath: String) {
        self.filePath = filePath
    }

    deinit {
        closeSocket()
    }

    /// Connects; returns false when the app is not listening yet.
    func open() -> Bool {
        let handle = socket(AF_UNIX, SOCK_STREAM, 0)
        guard handle >= 0 else { return false }

        var noSigPipe: Int32 = 1
        setsockopt(handle, SOL_SOCKET, SO_NOSIGPIPE, &noSigPipe, socklen_t(MemoryLayout<Int32>.size))

        var address = sockaddr_un()
        address.sun_family = sa_family_t(AF_UNIX)
        let pathBytes = Array(filePath.utf8CString)
        let capacity = MemoryLayout.size(ofValue: address.sun_path)
        guard pathBytes.count <= capacity else {
            Darwin.close(handle)
            return false
        }
        withUnsafeMutablePointer(to: &address.sun_path) { pointer in
            pointer.withMemoryRebound(to: CChar.self, capacity: capacity) { dest in
                for (index, byte) in pathBytes.enumerated() { dest[index] = byte }
            }
        }
        let length = socklen_t(MemoryLayout<sockaddr_un>.size)
        let result = withUnsafePointer(to: &address) { pointer in
            pointer.withMemoryRebound(to: sockaddr.self, capacity: 1) { connect(handle, $0, length) }
        }
        guard result == 0 else {
            Darwin.close(handle)
            return false
        }

        socketHandle = handle
        closed = false
        let source = DispatchSource.makeReadSource(fileDescriptor: handle, queue: queue)
        source.setEventHandler { [weak self] in
            guard let self = self else { return }
            var scratch = [UInt8](repeating: 0, count: 64)
            let count = read(handle, &scratch, scratch.count)
            if count <= 0 { self.handleClosed() }
        }
        readSource = source
        source.resume()
        return true
    }

    /// Writes the whole message; calls back on the socket queue with false if the app went away.
    func write(_ data: Data, completion: @escaping (Bool) -> Void) {
        queue.async { [weak self] in
            guard let self = self, self.socketHandle >= 0, !self.closed else {
                completion(false)
                return
            }
            let ok = data.withUnsafeBytes { (raw: UnsafeRawBufferPointer) -> Bool in
                guard var pointer = raw.baseAddress else { return false }
                var remaining = raw.count
                while remaining > 0 {
                    let sent = Darwin.write(self.socketHandle, pointer, remaining)
                    if sent < 0 {
                        if errno == EINTR || errno == EAGAIN { continue }
                        return false
                    }
                    remaining -= sent
                    pointer = pointer.advanced(by: sent)
                }
                return true
            }
            if !ok { self.handleClosed() }
            completion(ok)
        }
    }

    func close() {
        queue.async { [weak self] in self?.closeSocket() }
    }

    private func handleClosed() {
        if closed { return }
        closeSocket()
        let callback = onClose
        DispatchQueue.main.async { callback?() }
    }

    private func closeSocket() {
        closed = true
        readSource?.cancel()
        readSource = nil
        if socketHandle >= 0 {
            Darwin.close(socketHandle)
            socketHandle = -1
        }
    }
}
