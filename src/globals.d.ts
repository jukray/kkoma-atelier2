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
