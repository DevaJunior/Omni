export type GovernanceRole = 'super_admin' | 'institutional_manager' | 'moderator';

export type GovernanceModule = 'dashboard' | 'institutions' | 'labs' | 'users' | 'reports';

export interface GovernanceAccess {
  role: GovernanceRole;
  modules?: GovernanceModule[];
  grantedBy?: string;
  grantedAt?: string;
}

export interface IUser {
  id: string;
  name: string;
  email: string;
  avatar: string;
  cover?: string;
  bio?: string;
  headline?: string;
  role?: string;
  governance?: GovernanceAccess | null;
  github?: string;
  linkedin?: string;
  website?: string;
  location?: string;
  department?: string;
  skills?: string[];
  following?: string[];
  lab?: {
    id: string;
    role: string;
    name?: string;
  };
  labs?: {
    id: string;
    name: string;
    role: string;
  }[];
  publicBookmarks?: boolean;
  blocked?: boolean;
  blockedReason?: string;
  blockedAt?: string;
  blockedBy?: string;
}

export interface IInstitution {
  id: string;
  name: string;
  acronym?: string;
  campus?: string;
  location?: string;
  website?: string;
  domain: string;
  leaderId?: string;
  logo?: string;
  plan: 'free' | 'pro' | 'premium' | 'enterprise';
  createdAt: string;
}
