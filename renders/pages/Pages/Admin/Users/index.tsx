import React, { useEffect, useState } from 'react';
import { Search, Shield, User, Copy, Check, Ban, RotateCcw } from 'lucide-react';
import { adminService } from '../../../../../src/services/adminService';
import type { IUser } from '../../../../../src/types';
import { useToastStore } from '../../../../../src/stores/toastStore';
import { useConfirmStore } from '../../../../../src/stores/confirmStore';
import { useAuth } from '../../../../../src/contexts/AuthContext';
import OmniLoader from '../../../../components/OmniLoader';
import './styles.css';

type FilterTab = 'all' | 'admins' | 'standard' | 'blocked';

interface UserAvatarStyle {
  bg: string;
  color: string;
}

const AVATAR_PALETTE: UserAvatarStyle[] = [
  { bg: '#fde68a', color: '#78350f' }, // Soft warm yellow
  { bg: '#e2e8f0', color: '#1e293b' }, // Cool light slate
  { bg: '#047857', color: '#ffffff' }, // Deep emerald
  { bg: '#9333ea', color: '#ffffff' }, // Vibrant purple
  { bg: '#dbeafe', color: '#1d4ed8' }, // Soft blue
  { bg: '#fce7f3', color: '#be185d' }, // Soft rose
];

function getUserInitials(name?: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'U';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return words[0][0].toUpperCase();
  }
  if (words.length >= 3) {
    return words[0][0].toUpperCase();
  }
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function getUserAvatarStyle(user: IUser, index: number): UserAvatarStyle {
  const seed = (user.name || user.id || '').trim().toLowerCase();
  if (!seed) return AVATAR_PALETTE[index % AVATAR_PALETTE.length];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % AVATAR_PALETTE.length;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

const AdminUsers: React.FC = () => {
  const [users, setUsers] = useState<IUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { addToast } = useToastStore();
  const { requestConfirm } = useConfirmStore();
  const { userProfile } = useAuth();

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const data = await adminService.getUsers();
      setUsers(data);
    } catch (err) {
      addToast('Erro ao buscar usuários.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleUpdateRole = (id: string, newRole: string, userName: string) => {
    if (id === userProfile?.id) {
      addToast('Você não pode alterar seu próprio nível de permissão por aqui.', 'error');
      return;
    }

    const actionDesc =
      newRole === 'admin' ? 'promover para Administrador' : 'rebaixar para Usuário Padrão';

    requestConfirm({
      title: 'Alterar Permissão',
      message: `Tem certeza que deseja ${actionDesc} o usuário ${userName}?`,
      confirmText: 'Sim, alterar',
      onConfirm: async () => {
        try {
          await adminService.updateUserRole(id, newRole);
          addToast('Permissão atualizada com sucesso.', 'success');
          fetchUsers();
        } catch (err) {
          addToast('Erro ao atualizar permissão.', 'error');
        }
      },
    });
  };

  const handleToggleBlock = (user: IUser) => {
    if (user.id === userProfile?.id) {
      addToast('Você não pode bloquear sua própria conta.', 'error');
      return;
    }

    const willBlock = !user.blocked;
    requestConfirm({
      title: willBlock ? 'Bloquear Usuário' : 'Desbloquear Usuário',
      message: willBlock
        ? `Tem certeza que deseja bloquear a conta de ${user.name}?`
        : `Tem certeza que deseja desbloquear a conta de ${user.name}?`,
      confirmText: willBlock ? 'Sim, bloquear' : 'Sim, desbloquear',
      onConfirm: async () => {
        try {
          await adminService.updateUserBlocked(user.id, willBlock);
          addToast(
            willBlock ? 'Usuário bloqueado com sucesso.' : 'Usuário desbloqueado com sucesso.',
            'success'
          );
          fetchUsers();
        } catch (err) {
          addToast('Erro ao atualizar status de bloqueio.', 'error');
        }
      },
    });
  };

  const handleCopyEmail = async (id: string, email?: string) => {
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      setCopiedId(id);
      addToast('E-mail copiado para a área de transferência.', 'success');
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      addToast('Não foi possível copiar o e-mail.', 'error');
    }
  };

  const adminUsers = users.filter((u) => u.role === 'admin' && !u.blocked);
  const standardUsers = users.filter((u) => u.role !== 'admin' && !u.blocked);
  const blockedUsers = users.filter((u) => Boolean(u.blocked));

  const tabUsers = (() => {
    switch (activeTab) {
      case 'admins':
        return adminUsers;
      case 'standard':
        return standardUsers;
      case 'blocked':
        return blockedUsers;
      default:
        return users;
    }
  })();

  const searchTerm = search.trim().toLowerCase();
  const filteredUsers = tabUsers.filter((u) => {
    if (!searchTerm) return true;
    const roleText = u.role === 'admin' ? 'admin administrador' : 'padrão padrao usuario user';
    return (
      (u.name || '').toLowerCase().includes(searchTerm) ||
      (u.email || '').toLowerCase().includes(searchTerm) ||
      (u.headline || '').toLowerCase().includes(searchTerm) ||
      roleText.includes(searchTerm)
    );
  });

  const totalAdminsAll = users.filter((u) => u.role === 'admin').length;

  return (
    <div className="gov-users-page">
      <div className="gov-users-inner">
        {/* Header */}
        <header className="gov-users-header">
          <div className="gov-users-title-block">
            <h1>Gestão de Usuários</h1>
            <p>Gerencie as contas da plataforma, níveis de acesso e bloqueios.</p>
          </div>

          <div className="gov-users-summary-pill">
            <span className="gov-summary-dot" />
            <span>
              {users.length} {users.length === 1 ? 'conta' : 'contas'} • {totalAdminsAll}{' '}
              {totalAdminsAll === 1 ? 'admin' : 'admins'}
            </span>
          </div>
        </header>

        {/* Tabs & Search Toolbar */}
        <div className="gov-users-toolbar">
          <div className="gov-users-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              className={`gov-users-tab ${activeTab === 'all' ? 'active' : ''}`}
              onClick={() => setActiveTab('all')}
            >
              <span>Todos</span>
              <span className="gov-users-tab-count">{users.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'admins'}
              className={`gov-users-tab ${activeTab === 'admins' ? 'active' : ''}`}
              onClick={() => setActiveTab('admins')}
            >
              <span>Administradores</span>
              <span className="gov-users-tab-count">{adminUsers.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'standard'}
              className={`gov-users-tab ${activeTab === 'standard' ? 'active' : ''}`}
              onClick={() => setActiveTab('standard')}
            >
              <span>Padrão</span>
              <span className="gov-users-tab-count">{standardUsers.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'blocked'}
              className={`gov-users-tab ${activeTab === 'blocked' ? 'active' : ''}`}
              onClick={() => setActiveTab('blocked')}
            >
              <span>Bloqueados</span>
              <span className="gov-users-tab-count">{blockedUsers.length}</span>
            </button>
          </div>

          <div className="gov-users-search">
            <Search size={16} className="gov-users-search-icon" />
            <input
              type="text"
              placeholder="Buscar por nome, cargo ou e-mail..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Users Table Card */}
        <div className="gov-users-table-card">
          {loading ? (
            <div className="gov-users-loader">
              <OmniLoader
                variant="section"
                size="sm"
                message="Carregando usuários..."
                submessage="Sincronizando contas e níveis de acesso..."
                icon="atom"
                showLine={false}
              />
            </div>
          ) : (
            <div className="gov-users-table-scroll">
              <table className="gov-users-table">
                <thead>
                  <tr>
                    <th>USUÁRIO</th>
                    <th>E-MAIL</th>
                    <th>CARGO / NÍVEL</th>
                    <th className="gov-th-actions">AÇÕES</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="gov-users-empty-cell">
                        Nenhum usuário encontrado neste filtro.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u, idx) => {
                      const isSelf = u.id === userProfile?.id;
                      const isAdmin = u.role === 'admin';
                      const isBlocked = Boolean(u.blocked);
                      const avatarStyle = getUserAvatarStyle(u, idx);
                      const initials = getUserInitials(u.name);

                      return (
                        <tr key={u.id} className={isBlocked ? 'is-blocked-row' : ''}>
                          <td>
                            <div className="gov-user-cell">
                              <div
                                className="gov-user-avatar"
                                style={{
                                  backgroundColor: avatarStyle.bg,
                                  color: avatarStyle.color,
                                }}
                              >
                                {initials}
                              </div>

                              <div className="gov-user-meta">
                                <div className="gov-user-name-row">
                                  <span className="gov-user-name">{u.name || 'Sem nome'}</span>
                                  {isSelf && <span className="gov-self-badge">Você</span>}
                                  {isBlocked && <span className="gov-blocked-pill">Bloqueado</span>}
                                </div>
                                <span className="gov-user-headline" title={u.headline || ''}>
                                  {u.headline || 'Pesquisador / Estudante'}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td>
                            <div className="gov-email-cell">
                              <span className="gov-email-text" title={u.email || 'Não informado'}>
                                {u.email || 'Não informado'}
                              </span>
                              {u.email && (
                                <button
                                  type="button"
                                  className={`gov-copy-btn ${copiedId === u.id ? 'copied' : ''}`}
                                  onClick={() => handleCopyEmail(u.id, u.email)}
                                  title="Copiar e-mail"
                                  aria-label={`Copiar e-mail de ${u.name}`}
                                >
                                  {copiedId === u.id ? <Check size={14} /> : <Copy size={14} />}
                                </button>
                              )}
                            </div>
                          </td>

                          <td>
                            {isAdmin ? (
                              <span className="gov-role-pill admin">
                                <Shield size={13} />
                                <span>Admin</span>
                              </span>
                            ) : (
                              <span className="gov-role-pill standard">
                                <User size={13} />
                                <span>Padrão</span>
                              </span>
                            )}
                          </td>

                          <td className="gov-td-actions">
                            <div className="gov-row-actions">
                              <button
                                type="button"
                                className="gov-role-action-btn"
                                disabled={isSelf}
                                onClick={() =>
                                  handleUpdateRole(u.id, isAdmin ? 'user' : 'admin', u.name)
                                }
                                title={
                                  isSelf
                                    ? 'Você não pode alterar seu próprio cargo'
                                    : isAdmin
                                      ? 'Remover Admin'
                                      : 'Tornar Admin'
                                }
                              >
                                <Shield size={14} />
                                <span>{isAdmin ? 'Remover Admin' : 'Tornar Admin'}</span>
                              </button>

                              {!isSelf ? (
                                <button
                                  type="button"
                                  className={`gov-block-icon-btn ${isBlocked ? 'is-unblock' : ''}`}
                                  onClick={() => handleToggleBlock(u)}
                                  title={isBlocked ? 'Desbloquear conta' : 'Bloquear conta'}
                                  aria-label={
                                    isBlocked
                                      ? `Desbloquear ${u.name}`
                                      : `Bloquear ${u.name}`
                                  }
                                >
                                  {isBlocked ? <RotateCcw size={16} /> : <Ban size={16} />}
                                </button>
                              ) : (
                                <span className="gov-block-spacer" aria-hidden="true" />
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminUsers;
