'use client';

import { useEffect, useState } from 'react';
import { api, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function BillingPage() {
  const { me, refresh } = useAuth();
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showManage, setShowManage] = useState(false);

  const isOwner = me?.user.role === 'OWNER';
  const isPro = me?.tenant.plan === 'PRO';

  // Volta do Stripe Checkout: ?status=success | cancel
  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get('status');
    if (status === 'success') {
      setBanner('Pagamento recebido! Estamos ativando o seu plano PRO.');
      refresh();
      // o webhook do Stripe pode chegar alguns segundos depois do redirecionamento
      const t = setTimeout(refresh, 3000);
      return () => clearTimeout(t);
    }
    if (status === 'cancel') setBanner('Checkout cancelado. Nada foi cobrado.');
  }, [refresh]);

  async function go(path: '/billing/checkout' | '/billing/portal') {
    setBusy(true);
    setError(null);
    try {
      const { url } = await api<{ url: string | null }>(path, { method: 'POST' });
      if (url) {
        window.location.href = url;
        return; // a página vai navegar; mantém o botão desabilitado
      }
      // Modo demonstração: não há portal do Stripe, então o painel é aberto aqui mesmo
      setShowManage(true);
    } catch (err) {
      setError(errMsg(err));
    }
    setBusy(false);
  }

  async function cancelSubscription() {
    const ok = window.confirm(
      'Cancelar a assinatura PRO? Seus dados continuam salvos, mas a empresa volta ao plano gratuito (limite de 10 clientes e 3 usuários).',
    );
    if (!ok) return;

    setBusy(true);
    setError(null);
    try {
      await api('/billing/cancel', { method: 'POST' });
      await refresh();
      setShowManage(false);
      setBanner('Assinatura cancelada. Sua empresa voltou ao plano gratuito.');
    } catch (err) {
      setError(errMsg(err));
    }
    setBusy(false);
  }

  return (
    <>
      <div className="page-head">
        <h1>Plano e cobrança</h1>
      </div>

      {banner && <div className="alert info">{banner}</div>}
      {error && <p className="error">{error}</p>}

      <div className="plans">
        <div className={`card plan ${!isPro ? 'current' : ''}`}>
          <h2>Gratuito</h2>
          <p className="price">R$ 0</p>
          <ul>
            <li>Até 10 clientes</li>
            <li>Até 3 usuários</li>
          </ul>
          {!isPro && <span className="badge">Plano atual</span>}
        </div>

        <div className={`card plan ${isPro ? 'current' : ''}`}>
          <h2>PRO</h2>
          <p className="price">Assinatura mensal</p>
          <ul>
            <li>Clientes ilimitados</li>
            <li>Até 25 usuários</li>
          </ul>
          {isPro ? (
            <>
              <span className="badge plan-pro">Plano atual</span>
              {isOwner && (
                <button className="btn" disabled={busy} onClick={() => go('/billing/portal')}>
                  {busy ? 'Abrindo…' : 'Gerenciar assinatura'}
                </button>
              )}
            </>
          ) : isOwner ? (
            <button className="btn primary" disabled={busy} onClick={() => go('/billing/checkout')}>
              {busy ? 'Redirecionando…' : 'Fazer upgrade'}
            </button>
          ) : (
            <p className="muted small">Apenas o proprietário da conta pode alterar o plano.</p>
          )}
        </div>
      </div>

      {isPro && isOwner && showManage && (
        <div className="card manage">
          <h2>Gerenciar assinatura</h2>
          <p className="muted small">
            Plano atual: <strong>PRO</strong> (assinatura mensal). Modo de demonstração: a cobrança é simulada e
            nenhum cartão é cobrado.
          </p>
          <div className="manage-actions">
            <button className="btn danger" disabled={busy} onClick={cancelSubscription}>
              {busy ? 'Cancelando…' : 'Cancelar assinatura'}
            </button>
            <button className="btn" disabled={busy} onClick={() => setShowManage(false)}>
              Fechar
            </button>
          </div>
        </div>
      )}

      <p className="muted small">
        Pagamentos processados pelo Stripe em modo de teste. Use o cartão <code>4242 4242 4242 4242</code>.
      </p>
    </>
  );
}
