import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldBan, LogOut } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

import OmniLoader from '../../renders/components/OmniLoader';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, userProfile, loading, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <OmniLoader
        variant="fullscreen"
        size="lg"
        icon="atom"
        message="Verificando Autenticação..."
        submessage="Validando credenciais e acessos do pesquisador..."
      />
    );
  }

  if (!currentUser) {
    // Redireciona para o login caso não tenha autorização, salvando de onde veio
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (userProfile?.blocked) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f8fafc',
          padding: '1.5rem',
        }}
      >
        <div
          style={{
            maxWidth: '440px',
            width: '100%',
            backgroundColor: '#ffffff',
            border: '1px solid #e5e7eb',
            borderRadius: '20px',
            padding: '2rem',
            textAlign: 'center',
            boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.1)',
          }}
        >
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '14px',
              backgroundColor: '#fef2f2',
              color: '#dc2626',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '1rem',
            }}
          >
            <ShieldBan size={24} />
          </div>
          <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', color: '#0f172a', fontWeight: 700 }}>
            Conta Suspensa
          </h2>
          <p style={{ margin: '0 0 1.25rem', fontSize: '0.9rem', color: '#64748b', lineHeight: 1.6 }}>
            Seu acesso à plataforma Omni foi temporariamente bloqueado pela equipe de moderação.
          </p>
          {userProfile.blockedReason && (
            <div
              style={{
                backgroundColor: '#fff5f5',
                borderLeft: '3px solid #f87171',
                borderRadius: '0 10px 10px 0',
                padding: '0.85rem 1rem',
                marginBottom: '1.5rem',
                textAlign: 'left',
                fontSize: '0.85rem',
                color: '#334155',
              }}
            >
              <strong style={{ display: 'block', fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '4px' }}>
                Motivo informado
              </strong>
              {userProfile.blockedReason}
            </div>
          )}
          <button
            type="button"
            onClick={() => logout()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '10px 20px',
              borderRadius: '12px',
              border: 'none',
              backgroundColor: '#0b1120',
              color: '#ffffff',
              fontSize: '0.88rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <LogOut size={16} />
            Sair da Conta
          </button>
        </div>
      </div>
    );
  }

  // Se tudo certo (Auth OK como ALLOW), exibe componente interno
  return <>{children}</>;
};

export default ProtectedRoute;
