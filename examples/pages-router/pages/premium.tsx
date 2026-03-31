import type { GetServerSideProps } from 'next';
import { checkAccess } from '@mainlayer/nextjs/server';
import type { EntitlementRecord } from '@mainlayer/nextjs';

interface PremiumPageProps {
  wallet: string;
  entitlement: EntitlementRecord | null;
}

/**
 * Pages Router — server-side gated page.
 *
 * Uses getServerSideProps to redirect unpaid users before rendering.
 */
export default function PremiumPage({ wallet, entitlement }: PremiumPageProps) {
  return (
    <main style={{ padding: '2rem' }}>
      <h1>Premium Content</h1>
      <p style={{ color: 'green' }}>Access granted for wallet: {wallet}</p>
      {entitlement && (
        <pre style={{ background: '#f1f5f9', padding: '1rem' }}>
          {JSON.stringify(entitlement, null, 2)}
        </pre>
      )}
      <section>
        <h2>Exclusive Content</h2>
        <p>This content is only visible to paid members.</p>
      </section>
    </main>
  );
}

export const getServerSideProps: GetServerSideProps<PremiumPageProps> = async (ctx) => {
  const wallet =
    (ctx.req.headers['x-wallet-address'] as string | undefined) ??
    (ctx.req.cookies['wallet'] as string | undefined);

  if (!wallet) {
    return {
      redirect: {
        destination: '/connect?next=/premium',
        permanent: false,
      },
    };
  }

  const { hasAccess, entitlement } = await checkAccess({
    resourceId: process.env.MAINLAYER_RESOURCE_ID!,
    payerWallet: wallet,
    apiKey: process.env.MAINLAYER_API_KEY!,
  });

  if (!hasAccess) {
    return {
      redirect: {
        destination: `/upgrade?resource=${process.env.MAINLAYER_RESOURCE_ID}&next=/premium`,
        permanent: false,
      },
    };
  }

  return {
    props: {
      wallet,
      entitlement: entitlement ?? null,
    },
  };
};
