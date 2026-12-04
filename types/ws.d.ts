declare module "ws" {
  export type WebSocketMessage = string | ArrayBuffer | Buffer;

  export default class WebSocket {
    static readonly CONNECTING: number;
    static readonly OPEN: number;

    constructor(url: string, options?: { headers?: Record<string, string> });

    readonly readyState: number;

    close(): void;
    send(data: string | Buffer | Uint8Array): void;

    on(event: "unexpected-response", listener: (req: unknown, res: { statusCode?: number }) => void): this;
    on(event: "error", listener: (err: Error) => void): this;
    on(event: "open", listener: () => void): this;
    on(event: "message", listener: (message: WebSocketMessage, isBinary: boolean) => void): this;
    on(event: "close", listener: () => void): this;
  }
}
