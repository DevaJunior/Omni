import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../../src/contexts/AuthContext';
import type { GovernanceModule } from '../../../src/types';
import {
  canAccessGovernanceModule,
  hasGovernanceAccess,
} from '../../../src/utils/governanceUtils';
import OmniLoader from '../OmniLoader';

interface AdminRouteProps {
  children: React.ReactNode;
  requiredModule?: GovernanceModule;
}

const AdminRoute: React.FC<AdminRouteProps> = ({ children, requiredModule }) => {
  const { userProfile, loading } = useAuth();

  if (loading) {
    return (
      <OmniLoader
        variant="fullscreen"
        size="lg"
        icon="atom"
        message="Verificando Permissões..."
        submessage="Validando nível de acesso administrativo..."
      />
    );
  }

  if (!hasGovernanceAccess(userProfile)) {
    return <Navigate to="/" replace />;
  }

  if (requiredModule && !canAccessGovernanceModule(userProfile, requiredModule)) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <>{children}</>;
};

export default AdminRoute;
