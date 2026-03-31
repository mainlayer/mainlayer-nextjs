import { withMainlayerAuth } from '@mainlayer/nextjs';

/**
 * Pages Router middleware — gates all /premium routes.
 *
 * Note: middleware.ts at the project root works for both App Router and
 * Pages Router projects. Place it alongside pages/ directory.
 */
export default withMainlayerAuth({
  resourceId: process.env.MAINLAYER_RESOURCE_ID!,
  apiKey: process.env.MAINLAYER_API_KEY!,
  paymentUrl: '/upgrade',
  authUrl: '/connect',
});

export const config = {
  matcher: ['/premium/:path*'],
};
