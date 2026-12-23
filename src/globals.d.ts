interface Window {
  claude?: {
    use?: (name: string) => Promise<any>;
    hot?: {
      snapshot(fn: () => unknown): void;
      ready?: (fn: (data: any) => void) => void;
      data?: unknown;
    };
  };
}

interface Window { __fail?: (e: unknown) => void }

/** 빌드할 때 넣는 값 */
declare const process: { env: { APP_VERSION: string } };
