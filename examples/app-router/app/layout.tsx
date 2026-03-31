import type { Metadata } from 'next';
import { MainlayerProvider } from '@mainlayer/nextjs';

export const metadata: Metadata = {
  title: 'Mainlayer App Router Example',
  description: 'Example Next.js app using @mainlayer/nextjs for payment gating.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {/*
         * Wrap your app in MainlayerProvider to make the context available
         * to all useMainlayer / useAccess / usePayment hooks.
         *
         * NEXT_PUBLIC_MAINLAYER_KEY is a public key safe for the browser.
         * Never use your server-side MAINLAYER_API_KEY here.
         */}
        <MainlayerProvider apiKey={process.env.NEXT_PUBLIC_MAINLAYER_KEY}>
          {children}
        </MainlayerProvider>
      </body>
    </html>
  );
}
