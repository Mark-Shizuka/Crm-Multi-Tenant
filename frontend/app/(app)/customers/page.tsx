'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiError, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Customer, CustomerStatus, Paginated } from '@/lib/types';

const STATUS_LABEL: Record<CustomerStatus, string> = {
  LEAD: 'Lead',
  ACTIVE: 'Ativo',
  INACTIVE: 'Inativo',
};
const EMPTY_FORM = { name: '', email: '', phone: '', company: '' };

export default function CustomersPage() {
  const { me, refresh } = useAuth();
  const [data, setData] = useState<Paginated<Customer> | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'' | CustomerStatus>('');
  const [error, setError] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const canDelete = me ? me.user.role !== 'MEMBER' : false;

  // debounce da busca
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ page: String(page), limit: '10' });
    if (query) qs.set('search', query);
    if (status) qs.set('status', status);
    try {
      setData(await api<Paginated<Customer>>(`/customers?${qs.toString()}`));
      setError(null);
    } catch (err) {
      setError(errMsg(err));
    }
  }, [page, query, status]);

  useEffect(() => {
    load();
  }, [load]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setLimitReached(false);
    // não envia campos vazios (o backend valida e-mail só quando presente)
    const payload = Object.fromEntries(Object.entries(form).filter(([, v]) => v.trim() !== ''));
    try {
      await api('/customers', { method: 'POST', body: JSON.stringify(payload) });
      setForm(EMPTY_FORM);
      setShowForm(false);
      setPage(1);
      await Promise.all([load(), refresh()]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) setLimitReached(true);
      else setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  }

  async function onStatusChange(id: string, next: CustomerStatus) {
    try {
      await api(`/customers/${id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  async function onDelete(c: Customer) {
    if (!window.confirm(`Remover "${c.name}"?`)) return;
    try {
      await api(`/customers/${c.id}`, { method: 'DELETE' });
      await Promise.all([load(), refresh()]);
    } catch (err) {
      setError(errMsg(err));
    }
  }

  const limit = me?.limits.customers;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Clientes</h1>
          {me && (
            <p className="muted small">
              {me.usage.customers} {limit ? `de ${limit}` : ''} clientes
              {limit === null ? ' (ilimitado)' : ''}
            </p>
          )}
        </div>
        <button className="btn primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Cancelar' : 'Novo cliente'}
        </button>
      </div>

      {limitReached && (
        <div className="alert">
          Você atingiu o limite do plano gratuito. <Link href="/billing">Faça upgrade para o PRO</Link> para
          cadastrar mais clientes.
        </div>
      )}
      {error && <p className="error">{error}</p>}

      {showForm && (
        <form className="card form-grid" onSubmit={onCreate}>
          <label>
            Nome
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} />
          </label>
          <label>
            E-mail
            <input
              type="email"
              value={form.email}
              placeholder="nome@gmail.com"
              pattern=".+@[Gg][Mm][Aa][Ii][Ll]\.com"
              title="O e-mail deve terminar com @gmail.com"
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label>
            Telefone
            <input
              type="tel"
              value={form.phone}
              placeholder="+55 81 99999-0000"
              required
              pattern="(?=(?:\D*\d){8,})[0-9+ \(\)\-]{8,30}"
              title="Informe ao menos 8 números (pode usar espaços, +, ( ) e -)"
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label>
            Empresa
            <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
          </label>
          <div className="form-actions">
            <button className="btn primary" disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </form>
      )}

      <div className="toolbar">
        <input
          placeholder="Buscar por nome, e-mail ou empresa…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as '' | CustomerStatus);
            setPage(1);
          }}
        >
          <option value="">Todos os status</option>
          {(Object.keys(STATUS_LABEL) as CustomerStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nome</th>
              <th>Contato</th>
              <th>Empresa</th>
              <th>Status</th>
              {canDelete && <th />}
            </tr>
          </thead>
          <tbody>
            {data?.items.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>
                  {c.email ?? '—'}
                  {c.phone && <div className="muted small">{c.phone}</div>}
                </td>
                <td>{c.company ?? '—'}</td>
                <td>
                  <select
                    className={`status status-${c.status.toLowerCase()}`}
                    value={c.status}
                    onChange={(e) => onStatusChange(c.id, e.target.value as CustomerStatus)}
                  >
                    {(Object.keys(STATUS_LABEL) as CustomerStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABEL[s]}
                      </option>
                    ))}
                  </select>
                </td>
                {canDelete && (
                  <td className="right">
                    <button className="btn danger" onClick={() => onDelete(c)}>
                      Remover
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {data && data.items.length === 0 && (
              <tr>
                <td colSpan={canDelete ? 5 : 4} className="muted center">
                  Nenhum cliente encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {data && data.totalPages > 1 && (
        <div className="pager">
          <button className="btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Anterior
          </button>
          <span className="muted small">
            Página {data.page} de {data.totalPages}
          </span>
          <button className="btn" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>
            Próxima
          </button>
        </div>
      )}
    </>
  );
}
