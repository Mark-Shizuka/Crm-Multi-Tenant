'use client';

import { ReactNode, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';

const LINKS = [
  { href: '/customers', label: 'Clientes' },
  { href: '/team', label: 'Equipe' },
  { href: '/billing', label: 'Plano' },
];

const ROLE_LABEL = { OWNER: 'Proprietário', ADMIN: 'Admin', MEMBER: 'Membro' } as const;

export default function AppLayout({ children }: { children: ReactNode }) {
  const { me, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !me) router.replace('/login');
  }, [loading, me, router]);

  if (loading || !me) return <p className="center-note">Carregando…</p>;

  return (
    <div>
      <header className="topbar">
        <div className="topbar-inner">
          <strong className="brand">{me.tenant.name}</strong>
          <span className={`badge plan-${me.tenant.plan.toLowerCase()}`}>{me.tenant.plan}</span>
          <nav>
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={pathname === l.href ? 'active' : ''}>
                {l.label}
              </Link>
            ))}
          </nav>
          <span className="spacer" />
          <span className="muted small">
            {me.user.name} · {ROLE_LABEL[me.user.role]}
          </span>
          <button
            className="btn"
            onClick={() => {
              logout();
              router.replace('/login');
            }}
          >
            Sair
          </button>
        </div>
      </header>
      <main className="container">{children}</main>
    </div>
  );
}
