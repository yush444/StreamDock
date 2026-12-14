interface IOSBridge {
    postMessage(
        message:
            | { operation: 'fetch'; url: string; userAgent: string }
            | { operation: 'keepAwake'; active: boolean }
    ): Promise<string>;
}

/** The handler is installed by the iPhone app, not by Safari. */
export function iosBridge(): IOSBridge | undefined {
    const browser = globalThis.window as
        | (Window & { webkit?: { messageHandlers?: { streamDock?: IOSBridge } } })
        | undefined;
    const handler = browser?.webkit?.messageHandlers?.streamDock;
    return typeof handler?.postMessage === 'function' ? handler : undefined;
}
