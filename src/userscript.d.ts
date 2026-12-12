declare module '*.css' {
  const css: string;
  export default css;
}

declare const GM: {
  xmlHttpRequest(options: {
    method: 'GET';
    url: string;
    anonymous: boolean;
    responseType: 'blob';
  }): Promise<{ status: number; response: Blob }>;
};
