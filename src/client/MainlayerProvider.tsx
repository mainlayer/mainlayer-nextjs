import React, { createContext, useContext, useMemo } from 'react';
import type { MainlayerContextValue, MainlayerProviderProps } from '../types';

const DEFAULT_BASE_URL = 'https://api.mainlayer.fr';

const MainlayerContext = createContext<MainlayerContextValue>({
  baseUrl: DEFAULT_BASE_URL,
});

/**
 * Provides Mainlayer configuration to all child components via React context.
 *
 * Place this at the root of your application (e.g. `app/layout.tsx`) to
 * configure the base URL and public API key once.
 *
 * @example
 * ```tsx
 * // app/layout.tsx
 * import { MainlayerProvider } from '@mainlayer/nextjs'
 *
 * export default function RootLayout({ children }: { children: React.ReactNode }) {
 *   return (
 *     <html>
 *       <body>
 *         <MainlayerProvider apiKey={process.env.NEXT_PUBLIC_MAINLAYER_KEY}>
 *           {children}
 *         </MainlayerProvider>
 *       </body>
 *     </html>
 *   )
 * }
 * ```
 */
export function MainlayerProvider({
  apiKey,
  baseUrl = DEFAULT_BASE_URL,
  children,
}: MainlayerProviderProps) {
  const value = useMemo<MainlayerContextValue>(
    () => ({ apiKey, baseUrl }),
    [apiKey, baseUrl]
  );

  return (
    <MainlayerContext.Provider value={value}>
      {children}
    </MainlayerContext.Provider>
  );
}

/**
 * Returns the nearest MainlayerProvider context value.
 * Throws if used outside a MainlayerProvider.
 */
export function useMainlayerContext(): MainlayerContextValue {
  return useContext(MainlayerContext);
}
