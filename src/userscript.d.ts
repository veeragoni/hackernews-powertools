declare module '*.css' {
  const css: string;
  export default css;
}

declare const GM: {
  getValue(key: string, fallback: string): Promise<string>;
  setValue(key: string, value: string): Promise<void>;
  deleteValue(key: string): Promise<void>;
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
