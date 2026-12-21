// The web's own version, written into the bundle from the repository's version.txt (`vite.config.ts`).
declare const __WEB_VERSION__: string | undefined;

export const WEB_VERSION: string = typeof __WEB_VERSION__ === 'string' ? __WEB_VERSION__ : '';
