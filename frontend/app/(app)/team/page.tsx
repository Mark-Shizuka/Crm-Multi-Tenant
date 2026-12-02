'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiError, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Member, Role } from '@/lib/types';

const ROLE_LABEL: Record<Role, string> = { OWNER: 'Proprietário', ADMIN: 'Admin', MEMBER: 'Membro' };
const EMPTY_FORM = { name: '', email: '', password: '', role: '' as '' | 'ADMIN' | 'MEMBER' };

export default function TeamPage() {
  const { me, refresh } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const [saving, setSaving] = useState(false);

  const myRole = me?.user.role;
  const isOwner = myRole === 'OWNER';
  const canManage = myRole === 'OWNER' || myRole === 'ADMIN';

  const load = useCallback(async () => {
    try {
      setMembers(await api<Member[]>('/team'));
    } catch (err) {
      setError(errMsg(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setLimitReached(false);
    try {
      await api('/team', { method: 'POST', body: JSON.stringify(form) });
      setForm(EMPTY_FORM);
      await Promise.all([load(), refresh()]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) setLimitReached(true);
      else setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  }

  async function onRoleChange(id: string, role: 'ADMIN' | 'MEMBER') {
    try {
      await api(`/team/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) });
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  async function onRemove(m: Member) {
    if (!window.confirm(`Remover ${m.name} da equipe?`)) return;
    try {
      await api(`/team/${m.id}`, { method: 'DELETE' });
      await Promise.all([load(), refresh()]);
    } catch (err) {
      setError(errMsg(err));
    }
  }

  // Espelha as regras do backend (a API é quem realmente protege)
  const canRemove = (m: Member) =>
    m.id !== me?.user.id && m.role !== 'OWNER' && (isOwner || (myRole === 'ADMIN' && m.role === 'MEMBER'));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Equipe</h1>
          {me && (
            <p className="muted small">
              {me.usage.users} {me.limits.users ? `de ${me.limits.users}` : ''} usuários
            </p>
          )}
        </div>
      </div>

      {limitReached && (
        <div className="alert">
          Limite de usuários do plano atingido. <Link href="/billing">Faça upgrade para o PRO</Link>.
        </div>
      )}
      {error && <p className="error">{error}</p>}

      {canManage && (
        <form className="card form-grid" onSubmit={onCreate}>
          <label>
            Nome
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} />
          </label>
          <label>
            E-mail
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </label>
          <label>
            Senha (mínimo 8 caracteres)
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
              minLength={8}
            />
          </label>
          <label>
            Cargo
            <select
              value={form.role}
              required
              onChange={(e) => setForm({ ...form, role: e.target.value as 'ADMIN' | 'MEMBER' })}
            >
              <option value="" disabled>
                Selecione o cargo
              </option>
              <option value="MEMBER">Membro</option>
              {isOwner && <option value="ADMIN">Admin</option>}
            </select>
          </label>
          <div className="form-actions">
            <button className="btn primary" disabled={saving}>
              {saving ? 'Adicionando…' : 'Adicionar à equipe'}
            </button>
          </div>
        </form>
      )}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nome</th>
              <th>E-mail</th>
              <th>Cargo</th>
              {canManage && <th />}
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td>
                  {m.name} {m.id === me?.user.id && <span className="muted small">(você)</span>}
                </td>
                <td>{m.email}</td>
                <td>
                  {isOwner && m.role !== 'OWNER' ? (
                    <select value={m.role} onChange={(e) => onRoleChange(m.id, e.target.value as 'ADMIN' | 'MEMBER')}>
                      <option value="ADMIN">Admin</option>
                      <option value="MEMBER">Membro</option>
                    </select>
                  ) : (
                    ROLE_LABEL[m.role]
                  )}
                </td>
                {canManage && (
                  <td className="right">
                    {canRemove(m) && (
                      <button className="btn danger" onClick={() => onRemove(m)}>
                        Remover
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
