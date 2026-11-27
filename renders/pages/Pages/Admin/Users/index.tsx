import React, { useEffect, useState } from 'react';
import {
  Search,
  Shield,
  ShieldCheck,
  User,
  Copy,
  Check,
  Ban,
  RotateCcw,
  Plus,
  SquarePen,
  UserMinus,
  SlidersHorizontal,
  X,
  Lock,
  Building2,
  ShieldAlert,
} from 'lucide-react';
import { adminService } from '../../../../../src/services/adminService';
import type { GovernanceModule, GovernanceRole, IUser } from '../../../../../src/types';
import {
  ALL_GOVERNANCE_MODULES,
  GOVERNANCE_MODULE_LABELS,
  GOVERNANCE_ROLE_LIST,
  GOVERNANCE_ROLE_META,
  getEffectiveGovernanceModules,
  getEffectiveGovernanceRole,
  hasGovernanceAccess,
  isSuperAdmin,
} from '../../../../../src/utils/governanceUtils';
import { useToastStore } from '../../../../../src/stores/toastStore';
import { useConfirmStore } from '../../../../../src/stores/confirmStore';
import { useAuth } from '../../../../../src/contexts/AuthContext';
import OmniLoader from '../../../../components/OmniLoader';
import './styles.css';

type PrimaryTab = 'governance' | 'directory';
type GovSubFilter = 'all' | GovernanceRole;
type DirSubFilter = 'all' | 'active' | 'governance' | 'blocked';

interface UserAvatarStyle {
  bg: string;
  color: string;
}

const AVATAR_PALETTE: UserAvatarStyle[] = [
  { bg: '#fde68a', color: '#78350f' },
  { bg: '#e2e8f0', color: '#1e293b' },
  { bg: '#047857', color: '#ffffff' },
  { bg: '#9333ea', color: '#ffffff' },
  { bg: '#dbeafe', color: '#1d4ed8' },
  { bg: '#fce7f3', color: '#be185d' },
];

function getUserInitials(name?: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'U';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1 || words.length >= 3) {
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

function formatDateBR(dateStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('pt-BR');
}

function renderRolePill(role: GovernanceRole | null) {
  if (role === 'super_admin') {
    return (
      <span className="gov-role-pill super-admin">
        <ShieldCheck size={13} />
        <span>Super Admin</span>
      </span>
    );
  }
  if (role === 'institutional_manager') {
    return (
      <span className="gov-role-pill manager">
        <Building2 size={13} />
        <span>Gestor Institucional</span>
      </span>
    );
  }
  if (role === 'moderator') {
    return (
      <span className="gov-role-pill moderator">
        <ShieldAlert size={13} />
        <span>Moderador</span>
      </span>
    );
  }
  return (
    <span className="gov-role-pill standard">
      <User size={13} />
      <span>Padrão</span>
    </span>
  );
}

const AdminUsers: React.FC = () => {
  const [users, setUsers] = useState<IUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>('governance');
  const [govFilter, setGovFilter] = useState<GovSubFilter>('all');
  const [dirFilter, setDirFilter] = useState<DirSubFilter>('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal: Adicionar / Editar Acesso à Governança
  const [isGovModalOpen, setIsGovModalOpen] = useState(false);
  const [govTargetUser, setGovTargetUser] = useState<IUser | null>(null);
  const [isAddingNewOperator, setIsAddingNewOperator] = useState(false);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [selectedGovRole, setSelectedGovRole] = useState<GovernanceRole>('moderator');
  const [selectedModules, setSelectedModules] = useState<GovernanceModule[]>(
    GOVERNANCE_ROLE_META.moderator.defaultModules
  );
  const [savingGov, setSavingGov] = useState(false);

  // Modal: Editar Usuário (Diretório Global)
  const [editingUser, setEditingUser] = useState<IUser | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    headline: '',
    department: '',
    location: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Modal: Bloquear Conta
  const [blockingUser, setBlockingUser] = useState<IUser | null>(null);
  const [blockReason, setBlockReason] = useState('');
  const [savingBlock, setSavingBlock] = useState(false);

  const { addToast } = useToastStore();
  const { requestConfirm } = useConfirmStore();
  const { userProfile } = useAuth();

  const canManageGovernance = isSuperAdmin(userProfile);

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

  useEffect(() => {
    const anyModalOpen = isGovModalOpen || Boolean(editingUser) || Boolean(blockingUser);
    if (!anyModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsGovModalOpen(false);
        setEditingUser(null);
        setBlockingUser(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isGovModalOpen, editingUser, blockingUser]);

  // Classificações
  const governanceUsers = users.filter((u) => hasGovernanceAccess(u));
  const superAdminUsers = governanceUsers.filter(
    (u) => getEffectiveGovernanceRole(u) === 'super_admin'
  );
  const managerUsers = governanceUsers.filter(
    (u) => getEffectiveGovernanceRole(u) === 'institutional_manager'
  );
  const moderatorUsers = governanceUsers.filter(
    (u) => getEffectiveGovernanceRole(u) === 'moderator'
  );

  const activeDirUsers = users.filter((u) => !u.blocked);
  const blockedDirUsers = users.filter((u) => Boolean(u.blocked));

  // Candidatos elegíveis para adicionar à governança (não bloqueados e sem acesso ainda)
  const eligibleCandidates = users.filter((u) => !u.blocked && !hasGovernanceAccess(u));
  const candidateTerm = candidateSearch.trim().toLowerCase();
  const filteredCandidates = eligibleCandidates.filter((u) => {
    if (!candidateTerm) return true;
    return (
      (u.name || '').toLowerCase().includes(candidateTerm) ||
      (u.email || '').toLowerCase().includes(candidateTerm) ||
      (u.headline || '').toLowerCase().includes(candidateTerm)
    );
  });

  // Filtros de tabela
  const searchTerm = search.trim().toLowerCase();

  const filteredGovernanceUsers = governanceUsers.filter((u) => {
    const effRole = getEffectiveGovernanceRole(u);
    if (govFilter !== 'all' && effRole !== govFilter) return false;
    if (!searchTerm) return true;
    const roleLabel = effRole ? GOVERNANCE_ROLE_META[effRole].label.toLowerCase() : '';
    return (
      (u.name || '').toLowerCase().includes(searchTerm) ||
      (u.email || '').toLowerCase().includes(searchTerm) ||
      (u.headline || '').toLowerCase().includes(searchTerm) ||
      roleLabel.includes(searchTerm)
    );
  });

  const filteredDirectoryUsers = users.filter((u) => {
    if (dirFilter === 'active' && u.blocked) return false;
    if (dirFilter === 'governance' && !hasGovernanceAccess(u)) return false;
    if (dirFilter === 'blocked' && !u.blocked) return false;
    if (!searchTerm) return true;
    const effRole = getEffectiveGovernanceRole(u);
    const roleLabel = effRole ? GOVERNANCE_ROLE_META[effRole].label.toLowerCase() : 'padrão padrao';
    return (
      (u.name || '').toLowerCase().includes(searchTerm) ||
      (u.email || '').toLowerCase().includes(searchTerm) ||
      (u.headline || '').toLowerCase().includes(searchTerm) ||
      (u.department || '').toLowerCase().includes(searchTerm) ||
      roleLabel.includes(searchTerm)
    );
  });

  // Abrir Modal de Governança (Novo Operador)
  const handleOpenAddOperatorModal = () => {
    if (!canManageGovernance) {
      addToast('Apenas Super Admins podem gerenciar operadores da governança.', 'error');
      return;
    }
    setIsAddingNewOperator(true);
    setGovTargetUser(null);
    setCandidateSearch('');
    setSelectedGovRole('moderator');
    setSelectedModules(GOVERNANCE_ROLE_META.moderator.defaultModules);
    setIsGovModalOpen(true);
  };

  // Abrir Modal de Governança (Editar Operador ou Promover do Diretório)
  const handleOpenEditGovernanceModal = (user: IUser) => {
    if (!canManageGovernance) {
      addToast('Apenas Super Admins podem alterar níveis de acesso.', 'error');
      return;
    }
    if (user.id === userProfile?.id) {
      addToast('Você não pode alterar seu próprio nível de permissão por aqui.', 'error');
      return;
    }
    if (user.blocked) {
      addToast('Desbloqueie a conta antes de conceder acesso à governança.', 'error');
      return;
    }
    const currentRole = getEffectiveGovernanceRole(user) || 'moderator';
    const currentModules = hasGovernanceAccess(user)
      ? getEffectiveGovernanceModules(user)
      : GOVERNANCE_ROLE_META[currentRole].defaultModules;

    setIsAddingNewOperator(false);
    setGovTargetUser(user);
    setSelectedGovRole(currentRole);
    setSelectedModules(currentModules);
    setIsGovModalOpen(true);
  };

  const handleSelectGovRoleCard = (role: GovernanceRole) => {
    setSelectedGovRole(role);
    setSelectedModules(GOVERNANCE_ROLE_META[role].defaultModules);
  };

  const handleToggleModule = (mod: GovernanceModule) => {
    if (selectedGovRole === 'super_admin' || mod === 'dashboard') return;
    setSelectedModules((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  const handleSaveGovernance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!govTargetUser) {
      addToast('Selecione um usuário para conceder acesso.', 'error');
      return;
    }

    const wasSuperAdmin = getEffectiveGovernanceRole(govTargetUser) === 'super_admin';
    if (wasSuperAdmin && selectedGovRole !== 'super_admin' && superAdminUsers.length <= 1) {
      addToast('A plataforma precisa manter pelo menos um Super Admin ativo.', 'error');
      return;
    }

    const finalModules: GovernanceModule[] =
      selectedGovRole === 'super_admin'
        ? ALL_GOVERNANCE_MODULES
        : Array.from(new Set<GovernanceModule>(['dashboard', ...selectedModules]));

    setSavingGov(true);
    try {
      await adminService.updateUserGovernance(govTargetUser.id, {
        role: selectedGovRole,
        modules: finalModules,
        grantedBy: userProfile?.name || 'Super Admin',
        grantedAt: new Date().toISOString(),
      });
      addToast(
        hasGovernanceAccess(govTargetUser)
          ? `Permissões de ${govTargetUser.name} atualizadas.`
          : `${govTargetUser.name} adicionado à Matriz de Governança.`,
        'success'
      );
      setIsGovModalOpen(false);
      setGovTargetUser(null);
      fetchUsers();
    } catch {
      addToast('Erro ao salvar permissões de governança.', 'error');
    } finally {
      setSavingGov(false);
    }
  };

  // Revogar acesso à Governança
  const handleRevokeGovernance = (user: IUser) => {
    if (!canManageGovernance) {
      addToast('Apenas Super Admins podem revogar acesso à governança.', 'error');
      return;
    }
    if (user.id === userProfile?.id) {
      addToast('Você não pode revogar seu próprio acesso.', 'error');
      return;
    }
    if (getEffectiveGovernanceRole(user) === 'super_admin' && superAdminUsers.length <= 1) {
      addToast('Não é possível remover o único Super Admin restante.', 'error');
      return;
    }

    requestConfirm({
      title: 'Revogar Acesso à Governança',
      message: `Remover ${user.name} da Matriz de Governança? A conta continuará ativa normalmente como usuário padrão na plataforma.`,
      confirmText: 'Sim, revogar acesso',
      onConfirm: async () => {
        try {
          await adminService.updateUserGovernance(user.id, null);
          addToast(`Acesso administrativo de ${user.name} revogado.`, 'success');
          fetchUsers();
        } catch {
          addToast('Erro ao revogar acesso.', 'error');
        }
      },
    });
  };

  // Editar perfil do usuário (Diretório Global)
  const handleOpenEditUserModal = (user: IUser) => {
    setEditingUser(user);
    setEditForm({
      name: user.name || '',
      headline: user.headline || '',
      department: user.department || '',
      location: user.location || '',
    });
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const cleanedName = editForm.name.trim();
    if (!cleanedName) {
      addToast('O nome do usuário é obrigatório.', 'error');
      return;
    }

    setSavingEdit(true);
    try {
      await adminService.updateUserProfileAdmin(editingUser.id, {
        name: cleanedName,
        headline: editForm.headline.trim(),
        department: editForm.department.trim(),
        location: editForm.location.trim(),
      });
      addToast('Dados do usuário atualizados com sucesso.', 'success');
      setEditingUser(null);
      fetchUsers();
    } catch {
      addToast('Erro ao atualizar dados do usuário.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  // Bloquear / Desbloquear
  const handleRequestBlockToggle = (user: IUser) => {
    if (user.id === userProfile?.id) {
      addToast('Você não pode bloquear sua própria conta.', 'error');
      return;
    }
    if (!user.blocked && getEffectiveGovernanceRole(user) === 'super_admin' && !canManageGovernance) {
      addToast('Apenas Super Admins podem bloquear outro Super Admin.', 'error');
      return;
    }
    if (!user.blocked && getEffectiveGovernanceRole(user) === 'super_admin' && superAdminUsers.length <= 1) {
      addToast('Não é possível bloquear o único Super Admin restante.', 'error');
      return;
    }

    if (user.blocked) {
      requestConfirm({
        title: 'Desbloquear Usuário',
        message: `Restaurar o acesso de ${user.name} à plataforma Omni?`,
        confirmText: 'Sim, desbloquear',
        onConfirm: async () => {
          try {
            await adminService.updateUserBlocked(user.id, false);
            addToast('Usuário desbloqueado com sucesso.', 'success');
            fetchUsers();
          } catch {
            addToast('Erro ao desbloquear usuário.', 'error');
          }
        },
      });
      return;
    }

    setBlockingUser(user);
    setBlockReason('');
  };

  const handleConfirmBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockingUser) return;

    setSavingBlock(true);
    try {
      await adminService.updateUserBlocked(blockingUser.id, true, {
        blockedReason: blockReason.trim() || 'Violação das diretrizes da plataforma.',
        blockedBy: userProfile?.name || 'Moderação',
      });
      addToast(`Conta de ${blockingUser.name} bloqueada.`, 'success');
      setBlockingUser(null);
      setBlockReason('');
      fetchUsers();
    } catch {
      addToast('Erro ao bloquear usuário.', 'error');
    } finally {
      setSavingBlock(false);
    }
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

  return (
    <div className="gov-users-page">
      <div className="gov-users-inner">
        {/* Header */}
        <header className="gov-users-header">
          <div className="gov-users-title-block">
            <h1>Gestão de Usuários</h1>
            <p>
              Configure operadores da Matriz de Governança e gerencie todas as contas da plataforma.
            </p>
          </div>

          <div className="gov-users-header-right">
            <div className="gov-users-summary-pill">
              <span className="gov-summary-dot" />
              <span>
                {users.length} {users.length === 1 ? 'conta' : 'contas'} • {governanceUsers.length}{' '}
                na governança
              </span>
            </div>

            {canManageGovernance && (
              <button
                type="button"
                className="gov-users-add-btn"
                onClick={handleOpenAddOperatorModal}
              >
                <Plus size={16} />
                <span>Adicionar à Governança</span>
              </button>
            )}
          </div>
        </header>

        {/* Primary Tabs (Governança vs Diretório Global) */}
        <div className="gov-users-primary-bar">
          <div className="gov-users-primary-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={primaryTab === 'governance'}
              className={`gov-primary-tab ${primaryTab === 'governance' ? 'active' : ''}`}
              onClick={() => {
                setPrimaryTab('governance');
                setSearch('');
              }}
            >
              <ShieldCheck size={16} />
              <span>Governança</span>
              <span className="gov-primary-tab-count">{governanceUsers.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={primaryTab === 'directory'}
              className={`gov-primary-tab ${primaryTab === 'directory' ? 'active' : ''}`}
              onClick={() => {
                setPrimaryTab('directory');
                setSearch('');
              }}
            >
              <User size={16} />
              <span>Diretório Global</span>
              <span className="gov-primary-tab-count">{users.length}</span>
            </button>
          </div>

          <div className="gov-users-search">
            <Search size={16} className="gov-users-search-icon" />
            <input
              type="text"
              placeholder={
                primaryTab === 'governance'
                  ? 'Buscar operador por nome, nível ou e-mail...'
                  : 'Buscar por nome, cargo ou e-mail...'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Subfilters Bar */}
        <div className="gov-users-subfilters">
          {primaryTab === 'governance' ? (
            <>
              <button
                type="button"
                className={`gov-subfilter-pill ${govFilter === 'all' ? 'active' : ''}`}
                onClick={() => setGovFilter('all')}
              >
                Todos <span>{governanceUsers.length}</span>
              </button>
              <button
                type="button"
                className={`gov-subfilter-pill ${govFilter === 'super_admin' ? 'active' : ''}`}
                onClick={() => setGovFilter('super_admin')}
              >
                Super Admin <span>{superAdminUsers.length}</span>
              </button>
              <button
                type="button"
                className={`gov-subfilter-pill ${govFilter === 'institutional_manager' ? 'active' : ''}`}
                onClick={() => setGovFilter('institutional_manager')}
              >
                Gestor Institucional <span>{managerUsers.length}</span>
              </button>
              <button
                type="button"
                className={`gov-subfilter-pill ${govFilter === 'moderator' ? 'active' : ''}`}
                onClick={() => setGovFilter('moderator')}
              >
                Moderador <span>{moderatorUsers.length}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`gov-subfilter-pill ${dirFilter === 'all' ? 'active' : ''}`}
                onClick={() => setDirFilter('all')}
              >
                Todos <span>{users.length}</span>
              </button>
              <button
                type="button"
                className={`gov-subfilter-pill ${dirFilter === 'active' ? 'active' : ''}`}
                onClick={() => setDirFilter('active')}
              >
                Ativos <span>{activeDirUsers.length}</span>
              </button>
              <button
                type="button"
                className={`gov-subfilter-pill ${dirFilter === 'governance' ? 'active' : ''}`}
                onClick={() => setDirFilter('governance')}
              >
                Na Governança <span>{governanceUsers.length}</span>
              </button>
              <button
                type="button"
                className={`gov-subfilter-pill ${dirFilter === 'blocked' ? 'active' : ''}`}
                onClick={() => setDirFilter('blocked')}
              >
                Bloqueados <span>{blockedDirUsers.length}</span>
              </button>
            </>
          )}
        </div>

        {/* Table Card */}
        <div className="gov-users-table-card">
          {loading ? (
            <div className="gov-users-loader">
              <OmniLoader
                variant="section"
                size="sm"
                message="Carregando usuários..."
                submessage="Sincronizando contas e permissões da Matriz de Governança..."
                icon="atom"
                showLine={false}
              />
            </div>
          ) : primaryTab === 'governance' ? (
            <>
              <div className="gov-users-table-scroll">
                <table className="gov-users-table">
                  <thead>
                    <tr>
                      <th>OPERADOR</th>
                      <th>NÍVEL DE ACESSO</th>
                      <th>MÓDULOS LIBERADOS</th>
                      <th>CONCEDIDO</th>
                      <th className="gov-th-actions">AÇÕES</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGovernanceUsers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="gov-users-empty-cell">
                          Nenhum operador encontrado neste filtro.
                        </td>
                      </tr>
                    ) : (
                      filteredGovernanceUsers.map((u, idx) => {
                        const isSelf = u.id === userProfile?.id;
                        const effRole = getEffectiveGovernanceRole(u);
                        const effModules = getEffectiveGovernanceModules(u);
                        const avatarStyle = getUserAvatarStyle(u, idx);
                        const initials = getUserInitials(u.name);
                        const grantedDate = formatDateBR(u.governance?.grantedAt);

                        return (
                          <tr key={u.id}>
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
                                  </div>
                                  <span className="gov-user-headline" title={u.email || ''}>
                                    {u.email || u.headline || 'Sem e-mail'}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td>{renderRolePill(effRole)}</td>

                            <td>
                              <div className="gov-module-chips">
                                {effRole === 'super_admin' ? (
                                  <span className="gov-module-chip all">Acesso Total</span>
                                ) : (
                                  effModules.map((mod) => (
                                    <span key={mod} className="gov-module-chip">
                                      {GOVERNANCE_MODULE_LABELS[mod]}
                                    </span>
                                  ))
                                )}
                              </div>
                            </td>

                            <td>
                              <div className="gov-audit-cell">
                                <span className="gov-audit-by">
                                  {u.governance?.grantedBy
                                    ? `Por ${u.governance.grantedBy}`
                                    : 'Acesso nativo'}
                                </span>
                                {grantedDate && (
                                  <span className="gov-audit-date">{grantedDate}</span>
                                )}
                              </div>
                            </td>

                            <td className="gov-td-actions">
                              <div className="gov-row-actions">
                                <button
                                  type="button"
                                  className="gov-role-action-btn"
                                  disabled={isSelf || !canManageGovernance}
                                  onClick={() => handleOpenEditGovernanceModal(u)}
                                  title={
                                    isSelf
                                      ? 'Você não pode editar seu próprio acesso'
                                      : !canManageGovernance
                                        ? 'Apenas Super Admins podem editar acessos'
                                        : 'Editar nível e módulos'
                                  }
                                >
                                  <SlidersHorizontal size={14} />
                                  <span>Editar Acesso</span>
                                </button>

                                {!isSelf && canManageGovernance ? (
                                  <button
                                    type="button"
                                    className="gov-block-icon-btn"
                                    onClick={() => handleRevokeGovernance(u)}
                                    title="Revogar acesso à governança"
                                    aria-label={`Revogar acesso de ${u.name}`}
                                  >
                                    <UserMinus size={16} />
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

              <div className="gov-users-table-footer">
                <span>
                  Exibindo {filteredGovernanceUsers.length} de {governanceUsers.length}{' '}
                  {governanceUsers.length === 1
                    ? 'operador da governança'
                    : 'operadores da governança'}
                </span>
                <span className="gov-users-footer-hint">
                  Revogar acesso mantém a conta ativa na plataforma
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="gov-users-table-scroll">
                <table className="gov-users-table">
                  <thead>
                    <tr>
                      <th>USUÁRIO</th>
                      <th>E-MAIL</th>
                      <th>NÍVEL</th>
                      <th className="gov-th-actions">AÇÕES</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDirectoryUsers.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="gov-users-empty-cell">
                          Nenhum usuário encontrado neste filtro.
                        </td>
                      </tr>
                    ) : (
                      filteredDirectoryUsers.map((u, idx) => {
                        const isSelf = u.id === userProfile?.id;
                        const isBlocked = Boolean(u.blocked);
                        const effRole = getEffectiveGovernanceRole(u);
                        const inGov = hasGovernanceAccess(u);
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
                                    {isBlocked && (
                                      <span
                                        className="gov-blocked-pill"
                                        title={u.blockedReason || 'Conta suspensa'}
                                      >
                                        Bloqueado
                                      </span>
                                    )}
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

                            <td>{renderRolePill(inGov ? effRole : null)}</td>

                            <td className="gov-td-actions">
                              <div className="gov-row-actions">
                                <button
                                  type="button"
                                  className="gov-edit-icon-btn"
                                  onClick={() => handleOpenEditUserModal(u)}
                                  title="Editar dados do usuário"
                                  aria-label={`Editar ${u.name}`}
                                >
                                  <SquarePen size={15} />
                                </button>

                                <button
                                  type="button"
                                  className="gov-role-action-btn"
                                  disabled={isSelf || isBlocked || !canManageGovernance}
                                  onClick={() => handleOpenEditGovernanceModal(u)}
                                  title={
                                    isSelf
                                      ? 'Você não pode alterar seu próprio cargo'
                                      : isBlocked
                                        ? 'Desbloqueie a conta primeiro'
                                        : !canManageGovernance
                                          ? 'Apenas Super Admins podem gerenciar governança'
                                          : inGov
                                            ? 'Gerir acesso na governança'
                                            : 'Promover à Matriz de Governança'
                                  }
                                >
                                  <Shield size={14} />
                                  <span>{inGov ? 'Gerir Acesso' : 'Promover'}</span>
                                </button>

                                {!isSelf ? (
                                  <button
                                    type="button"
                                    className={`gov-block-icon-btn ${isBlocked ? 'is-unblock' : ''}`}
                                    onClick={() => handleRequestBlockToggle(u)}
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

              <div className="gov-users-table-footer">
                <span>
                  Exibindo {filteredDirectoryUsers.length} de {users.length}{' '}
                  {users.length === 1 ? 'usuário cadastrado' : 'usuários cadastrados'}
                </span>
                <span className="gov-users-footer-hint">
                  Clique no ícone ao lado do e-mail para copiar rapidamente
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* =========================================================
          MODAL 1: ADICIONAR / EDITAR ACESSO À GOVERNANÇA
         ========================================================= */}
      {isGovModalOpen && (
        <div
          className="gov-u-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gov-access-modal-title"
          onClick={() => setIsGovModalOpen(false)}
        >
          <div className="gov-u-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gov-u-modal-header">
              <div className="gov-u-modal-heading">
                <div className="gov-u-modal-badge">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h2 id="gov-access-modal-title">
                    {isAddingNewOperator
                      ? 'Adicionar à Governança'
                      : hasGovernanceAccess(govTargetUser)
                        ? 'Editar Acesso à Governança'
                        : 'Promover à Governança'}
                  </h2>
                  <p>Defina o nível administrativo e os módulos liberados no painel.</p>
                </div>
              </div>

              <button
                type="button"
                className="gov-u-modal-close"
                aria-label="Fechar modal"
                onClick={() => setIsGovModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveGovernance} className="gov-u-modal-form">
              {/* Seleção de usuário (modo adicionar) ou card fixo (modo editar) */}
              {isAddingNewOperator ? (
                <div className="gov-u-field">
                  <label>
                    Selecionar Usuário da Plataforma <span className="gov-req">*</span>
                  </label>
                  <div className="gov-candidate-search">
                    <Search size={15} />
                    <input
                      type="text"
                      placeholder="Filtrar por nome ou e-mail..."
                      value={candidateSearch}
                      onChange={(e) => setCandidateSearch(e.target.value)}
                    />
                  </div>
                  <div className="gov-candidate-list">
                    {filteredCandidates.length === 0 ? (
                      <div className="gov-candidate-empty">
                        Nenhum usuário disponível fora da governança.
                      </div>
                    ) : (
                      filteredCandidates.map((cand, idx) => {
                        const selected = govTargetUser?.id === cand.id;
                        const av = getUserAvatarStyle(cand, idx);
                        return (
                          <button
                            key={cand.id}
                            type="button"
                            className={`gov-candidate-item ${selected ? 'selected' : ''}`}
                            onClick={() => setGovTargetUser(cand)}
                          >
                            <div
                              className="gov-candidate-avatar"
                              style={{ backgroundColor: av.bg, color: av.color }}
                            >
                              {getUserInitials(cand.name)}
                            </div>
                            <div className="gov-candidate-info">
                              <strong>{cand.name}</strong>
                              <span>{cand.email || 'Sem e-mail'}</span>
                            </div>
                            {selected && <Check size={16} className="gov-candidate-check" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : (
                govTargetUser && (
                  <div className="gov-selected-user-banner">
                    <div
                      className="gov-candidate-avatar"
                      style={{
                        backgroundColor: getUserAvatarStyle(govTargetUser, 0).bg,
                        color: getUserAvatarStyle(govTargetUser, 0).color,
                      }}
                    >
                      {getUserInitials(govTargetUser.name)}
                    </div>
                    <div className="gov-candidate-info">
                      <strong>{govTargetUser.name}</strong>
                      <span>{govTargetUser.email || govTargetUser.headline}</span>
                    </div>
                  </div>
                )
              )}

              {/* Seleção de Nível de Acesso */}
              <div className="gov-u-field">
                <label>
                  Nível de Acesso <span className="gov-req">*</span>
                </label>
                <div className="gov-role-cards-grid" role="radiogroup">
                  {GOVERNANCE_ROLE_LIST.map((roleMeta) => {
                    const isSelected = selectedGovRole === roleMeta.value;
                    return (
                      <button
                        key={roleMeta.value}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`gov-role-select-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => handleSelectGovRoleCard(roleMeta.value)}
                      >
                        <span className="gov-role-card-title">{roleMeta.shortLabel}</span>
                        <span className="gov-role-card-desc">{roleMeta.description}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Módulos Liberados */}
              <div className="gov-u-field">
                <label>Módulos da Matriz de Governança</label>
                <div className="gov-modules-picker">
                  {ALL_GOVERNANCE_MODULES.map((mod) => {
                    const isLocked = selectedGovRole === 'super_admin' || mod === 'dashboard';
                    const isChecked =
                      selectedGovRole === 'super_admin' ||
                      mod === 'dashboard' ||
                      selectedModules.includes(mod);

                    return (
                      <button
                        key={mod}
                        type="button"
                        disabled={isLocked}
                        className={`gov-module-toggle ${isChecked ? 'checked' : ''} ${
                          isLocked ? 'locked' : ''
                        }`}
                        onClick={() => handleToggleModule(mod)}
                      >
                        {isLocked ? (
                          <Lock size={13} />
                        ) : isChecked ? (
                          <Check size={13} />
                        ) : (
                          <span className="gov-module-box" />
                        )}
                        <span>{GOVERNANCE_MODULE_LABELS[mod]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="gov-u-modal-footer">
                <button
                  type="button"
                  className="gov-u-btn-cancel"
                  onClick={() => setIsGovModalOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="gov-u-btn-save"
                  disabled={savingGov || !govTargetUser}
                >
                  {savingGov
                    ? 'Salvando...'
                    : isAddingNewOperator
                      ? 'Conceder Acesso'
                      : 'Salvar Permissões'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 2: EDITAR DADOS DO USUÁRIO (DIRETÓRIO GLOBAL)
         ========================================================= */}
      {editingUser && (
        <div
          className="gov-u-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gov-edit-user-title"
          onClick={() => setEditingUser(null)}
        >
          <div className="gov-u-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gov-u-modal-header">
              <div className="gov-u-modal-heading">
                <div className="gov-u-modal-badge">
                  <SquarePen size={20} />
                </div>
                <div>
                  <h2 id="gov-edit-user-title">Editar Usuário</h2>
                  <p>Atualize os dados cadastrais exibidos na plataforma Omni.</p>
                </div>
              </div>

              <button
                type="button"
                className="gov-u-modal-close"
                aria-label="Fechar modal"
                onClick={() => setEditingUser(null)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveUserEdit} className="gov-u-modal-form">
              <div className="gov-u-field">
                <label htmlFor="edit-user-name">
                  Nome Completo <span className="gov-req">*</span>
                </label>
                <input
                  id="edit-user-name"
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  placeholder="Nome do pesquisador"
                  autoFocus
                />
              </div>

              <div className="gov-u-field">
                <label htmlFor="edit-user-headline">Cargo / Headline Acadêmica</label>
                <input
                  id="edit-user-headline"
                  type="text"
                  value={editForm.headline}
                  onChange={(e) => setEditForm({ ...editForm, headline: e.target.value })}
                  placeholder="Ex: Mestrando em Biotecnologia"
                />
              </div>

              <div className="gov-u-field-grid">
                <div className="gov-u-field">
                  <label htmlFor="edit-user-dept">Departamento</label>
                  <input
                    id="edit-user-dept"
                    type="text"
                    value={editForm.department}
                    onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                    placeholder="Ex: Depto. de Bioquímica"
                  />
                </div>

                <div className="gov-u-field">
                  <label htmlFor="edit-user-loc">Localização</label>
                  <input
                    id="edit-user-loc"
                    type="text"
                    value={editForm.location}
                    onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                    placeholder="Ex: Alfenas, MG - Brasil"
                  />
                </div>
              </div>

              <div className="gov-u-modal-footer">
                <button
                  type="button"
                  className="gov-u-btn-cancel"
                  onClick={() => setEditingUser(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="gov-u-btn-save" disabled={savingEdit}>
                  {savingEdit ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 3: BLOQUEAR CONTA
         ========================================================= */}
      {blockingUser && (
        <div
          className="gov-u-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gov-block-user-title"
          onClick={() => setBlockingUser(null)}
        >
          <div className="gov-u-modal gov-u-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="gov-u-modal-header">
              <div className="gov-u-modal-heading">
                <div className="gov-u-modal-badge danger">
                  <Ban size={20} />
                </div>
                <div>
                  <h2 id="gov-block-user-title">Bloquear Conta</h2>
                  <p>O usuário perderá acesso imediato à plataforma até ser desbloqueado.</p>
                </div>
              </div>

              <button
                type="button"
                className="gov-u-modal-close"
                aria-label="Fechar modal"
                onClick={() => setBlockingUser(null)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmBlock} className="gov-u-modal-form">
              <div className="gov-selected-user-banner">
                <div
                  className="gov-candidate-avatar"
                  style={{
                    backgroundColor: getUserAvatarStyle(blockingUser, 0).bg,
                    color: getUserAvatarStyle(blockingUser, 0).color,
                  }}
                >
                  {getUserInitials(blockingUser.name)}
                </div>
                <div className="gov-candidate-info">
                  <strong>{blockingUser.name}</strong>
                  <span>{blockingUser.email || 'Sem e-mail'}</span>
                </div>
              </div>

              <div className="gov-u-field">
                <label htmlFor="block-reason">Motivo do bloqueio (exibido ao usuário)</label>
                <textarea
                  id="block-reason"
                  rows={3}
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="Ex: Conduta inadequada ou violação das diretrizes científicas da plataforma..."
                  autoFocus
                />
              </div>

              <div className="gov-u-modal-footer">
                <button
                  type="button"
                  className="gov-u-btn-cancel"
                  onClick={() => setBlockingUser(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="gov-u-btn-danger" disabled={savingBlock}>
                  {savingBlock ? 'Bloqueando...' : 'Confirmar Bloqueio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUsers;
