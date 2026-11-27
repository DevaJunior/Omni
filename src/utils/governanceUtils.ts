import type { GovernanceModule, GovernanceRole, IUser } from '../types';

export interface GovernanceRoleMeta {
  value: GovernanceRole;
  label: string;
  shortLabel: string;
  description: string;
  defaultModules: GovernanceModule[];
}

export const ALL_GOVERNANCE_MODULES: GovernanceModule[] = [
  'dashboard',
  'institutions',
  'labs',
  'users',
  'reports',
];

export const GOVERNANCE_MODULE_LABELS: Record<GovernanceModule, string> = {
  dashboard: 'Dashboard',
  institutions: 'Instituições',
  labs: 'Laboratórios',
  users: 'Usuários',
  reports: 'Moderação',
};

export const GOVERNANCE_ROLE_META: Record<GovernanceRole, GovernanceRoleMeta> = {
  super_admin: {
    value: 'super_admin',
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    description: 'Acesso total a todos os módulos e gestão de operadores.',
    defaultModules: ['dashboard', 'institutions', 'labs', 'users', 'reports'],
  },
  institutional_manager: {
    value: 'institutional_manager',
    label: 'Gestor Institucional',
    shortLabel: 'Gestor',
    description: 'Gerencia instituições cadastradas e aprovação de laboratórios.',
    defaultModules: ['dashboard', 'institutions', 'labs'],
  },
  moderator: {
    value: 'moderator',
    label: 'Moderador',
    shortLabel: 'Moderador',
    description: 'Avalia denúncias na moderação e gerencia bloqueios de contas.',
    defaultModules: ['dashboard', 'reports', 'users'],
  },
};

export const GOVERNANCE_ROLE_LIST: GovernanceRoleMeta[] = [
  GOVERNANCE_ROLE_META.super_admin,
  GOVERNANCE_ROLE_META.institutional_manager,
  GOVERNANCE_ROLE_META.moderator,
];

/**
 * Resolve o papel efetivo na Matriz de Governança.
 * Mantém retrocompatibilidade com contas que possuem apenas `role: 'admin'`.
 */
export function getEffectiveGovernanceRole(user?: IUser | null): GovernanceRole | null {
  if (!user) return null;
  if (user.governance?.role) return user.governance.role;
  if (user.role === 'admin') return 'super_admin';
  return null;
}

export function hasGovernanceAccess(user?: IUser | null): boolean {
  if (!user || user.blocked) return false;
  return getEffectiveGovernanceRole(user) !== null;
}

export function isSuperAdmin(user?: IUser | null): boolean {
  return getEffectiveGovernanceRole(user) === 'super_admin' && !user?.blocked;
}

export function getEffectiveGovernanceModules(user?: IUser | null): GovernanceModule[] {
  const role = getEffectiveGovernanceRole(user);
  if (!role) return [];
  if (role === 'super_admin') return ALL_GOVERNANCE_MODULES;

  const custom = user?.governance?.modules;
  if (custom && custom.length > 0) {
    const withDashboard = custom.includes('dashboard') ? custom : (['dashboard', ...custom] as GovernanceModule[]);
    return ALL_GOVERNANCE_MODULES.filter((m) => withDashboard.includes(m));
  }

  return GOVERNANCE_ROLE_META[role].defaultModules;
}

export function canAccessGovernanceModule(
  user: IUser | null | undefined,
  module: GovernanceModule
): boolean {
  if (!hasGovernanceAccess(user)) return false;
  if (isSuperAdmin(user)) return true;
  return getEffectiveGovernanceModules(user).includes(module);
}
