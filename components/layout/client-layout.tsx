'use client';

import { useSession } from 'next-auth/react';
import Navbar from '../ui/navbar';

interface ClientLayoutProps {
  children: React.ReactNode;
}

export default function ClientLayout({ children }: ClientLayoutProps) {
  const { data: session, status } = useSession();

  return (
    <>
      <Navbar user={session?.user} loading={status === 'loading'} />
      {children}
    </>
  );
}
