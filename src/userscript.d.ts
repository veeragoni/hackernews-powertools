declare module '*.css' {
  const css: string;
  export default css;
}

declare const GM: {
  xmlHttpRequest(options: {
    method: 'GET';
    url: string;
    anonymous: boolean;
    timeout?: number;
    responseType: 'blob';
  }): Promise<{ status: number; response: Blob }>;
};
