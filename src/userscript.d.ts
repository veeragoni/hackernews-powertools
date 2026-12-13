declare module '*.css' {
  const css: string;
  export default css;
}

interface GMStreamResponse {
  status: number;
  // A manager without stream support (Tampermonkey on mobile) answers the same request with the whole body, or nothing.
  response: ReadableStream<Uint8Array> | string | ArrayBuffer | Blob | object | null;
  responseText?: string;
}
declare const GM: {
  getValue(key: string, fallback: string): Promise<string>;
  setValue(key: string, value: string): Promise<void>;
  deleteValue(key: string): Promise<void>;
  xmlHttpRequest(options: {
    method: 'POST'; url: string; headers: Record<string, string>; data: string;
    anonymous: true; redirect: 'error'; responseType: 'stream';
    onloadstart: (result: GMStreamResponse) => void;
  }): Promise<GMStreamResponse> & { abort(): void };
  xmlHttpRequest<T>(options: {
    method: 'GET' | 'POST'; url: string; headers: Record<string, string>; data?: string;
    anonymous: true; redirect: 'error'; responseType: 'json';
  }): Promise<{ status: number; response: T }> & { abort(): void };
  xmlHttpRequest(options: {
    method: 'GET';
    url: string;
    anonymous: boolean;
    timeout?: number;
    responseType: 'blob';
  }): Promise<{ status: number; response: Blob }>;
};
