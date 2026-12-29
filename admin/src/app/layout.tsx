import './globals.css';
import type { Metadata } from 'next';
import { getAdminContext } from '../lib/auth/rbac';
import { AdminShell } from '../components/layout/AdminShell';

export const metadata: Metadata = {
  title: 'FORAY Control — Enterprise Operating Platform',
  description:
    'Administrative operating platform for FORAY mobile application and business operations.',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const adminContext = await getAdminContext();

  return (
    <html lang="en" className="dark">
      <body className="bg-foray-bg text-foray-text antialiased selection:bg-foray-accent/20 selection:text-foray-accent">
        <AdminShell adminContext={adminContext}>{children}</AdminShell>
      </body>
    </html>
  );
}

