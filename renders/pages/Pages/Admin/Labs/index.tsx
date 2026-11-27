import React, { useEffect, useState } from 'react';
import {
  Search,
  List,
  LayoutGrid,
  GraduationCap,
  MapPin,
  Globe,
  Mail,
  Clock,
  Check,
  X,
  ChevronRight,
  FlaskConical,
} from 'lucide-react';
import { adminService } from '../../../../../src/services/adminService';
import type { LabProfile } from '../../../../../src/types/lab';
import { useToastStore } from '../../../../../src/stores/toastStore';
import { useConfirmStore } from '../../../../../src/stores/confirmStore';
import OmniLoader from '../../../../components/OmniLoader';
import './styles.css';

type ViewMode = 'list' | 'grid';

interface AvatarTheme {
  bg: string;
  color: string;
  border: string;
}

const AVATAR_THEMES: AvatarTheme[] = [
  { bg: '#eef2ff', color: '#4338ca', border: '#e0e7ff' }, // Soft indigo (BS)
  { bg: '#0f172a', color: '#818cf8', border: '#0f172a' }, // Deep slate + violet (PR)
  { bg: '#fdf2f8', color: '#db2777', border: '#fce7f3' }, // Soft rose (BG)
  { bg: '#ecfeff', color: '#0e7490', border: '#cffafe' }, // Soft cyan (NM)
  { bg: '#ecfdf5', color: '#047857', border: '#d1fae5' }, // Soft emerald (ND)
];

const PT_MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function getLabInitials(name: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'LB';

  const words = cleaned.split(/\s+/).filter(Boolean);
  const firstWord = words[0];

  // Se a primeira palavra usa CamelCase (ex: BioSintese, NanoMat, NeuroData), usa as 2 primeiras maiúsculas
  const upperMatches = firstWord.match(/[A-ZÀ-Ý]/g);
  if (upperMatches && upperMatches.length >= 2) {
    return `${upperMatches[0]}${upperMatches[1]}`;
  }

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }

  if (cleaned.toLowerCase() === 'biogen') {
    return 'BG';
  }

  return cleaned.slice(0, 2).toUpperCase();
}

function getLabAvatarTheme(lab: LabProfile, index: number): AvatarTheme {
  const lower = (lab.name || '').toLowerCase();
  if (lower.includes('biosintese')) return AVATAR_THEMES[0];
  if (lower.includes('phyton')) return AVATAR_THEMES[1];
  if (lower.includes('biogen')) return AVATAR_THEMES[2];
  if (lower.includes('nano') || lower.includes('neurolab')) return AVATAR_THEMES[3];
  if (lower.includes('genesis') || lower.includes('neurodata')) return AVATAR_THEMES[4];

  let hash = index;
  for (let i = 0; i < lower.length; i++) {
    hash = (hash * 31 + lower.charCodeAt(i)) % AVATAR_THEMES.length;
  }
  return AVATAR_THEMES[Math.abs(hash) % AVATAR_THEMES.length];
}

function formatPendingTime(dateStr?: string): string {
  if (!dateStr) return 'Solicitado recentemente';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return 'Solicitado recentemente';

  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.max(1, Math.floor(diffMs / 60000));
  if (diffMins < 60) {
    return diffMins === 1 ? 'Solicitado há 1 minuto' : `Solicitado há ${diffMins} minutos`;
  }
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) {
    return diffHours === 1 ? 'Solicitado há 1 hora' : `Solicitado há ${diffHours} horas`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) {
    return diffDays === 1 ? 'Solicitado há 1 dia' : `Solicitado há ${diffDays} dias`;
  }
  const month = PT_MONTHS[date.getMonth()];
  return `Solicitado em ${month} ${date.getFullYear()}`;
}

function formatActiveSince(lab: LabProfile): string {
  const raw = lab.approvedAt || lab.createdAt;
  if (raw) {
    const date = new Date(raw);
    if (!Number.isNaN(date.getTime())) {
      return `Ativo desde ${PT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
    }
  }
  return 'Ativo na plataforma';
}

function formatWebsiteHref(website?: string): string {
  if (!website) return '#';
  const trimmed = website.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function formatWebsiteLabel(website?: string): string {
  if (!website) return '';
  return website.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

function getLabTags(lab: LabProfile): string[] {
  if (lab.tags && lab.tags.length > 0) return lab.tags;
  if (lab.areas && lab.areas.length > 0) return lab.areas;

  const text = `${lab.name} ${lab.description || ''}`.toLowerCase();
  const inferred: string[] = [];

  if (text.includes('biotecnologia ambiental') || text.includes('fitorremediação')) {
    inferred.push('Biotecnologia Ambiental');
  }
  if (text.includes('p-fuzzy') || text.includes('fuzzy')) {
    inferred.push('Lógica P-Fuzzy');
  }
  if (text.includes('biologia sintética')) {
    inferred.push('Biologia Sintética');
  }
  if (text.includes('engenharia metabólica')) {
    inferred.push('Engenharia Metabólica');
  }
  if (text.includes('genômica')) {
    inferred.push('Genômica');
  }
  if (text.includes('bioengenharia') || text.includes('biossensores')) {
    inferred.push('Bioengenharia');
  }
  if (text.includes('neurobiológic') || text.includes('cerebrais')) {
    inferred.push('Neurociência');
  }
  if (text.includes('inteligência artificial')) {
    inferred.push('Inteligência Artificial');
  }
  if (text.includes('biologia de sistemas') || text.includes('circuitos genéticos')) {
    inferred.push('Biologia de Sistemas');
  }

  return inferred.slice(0, 3);
}

const AdminLabs: React.FC = () => {
  const [labs, setLabs] = useState<LabProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'pending' | 'active'>('pending');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedLab, setSelectedLab] = useState<LabProfile | null>(null);

  const { addToast } = useToastStore();
  const { requestConfirm } = useConfirmStore();

  const fetchLabs = async () => {
    try {
      setLoading(true);
      const data = await adminService.getLabs();
      setLabs(data);
    } catch (err) {
      addToast('Erro ao buscar laboratórios.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLabs();
  }, []);

  useEffect(() => {
    if (!selectedLab) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedLab(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedLab]);

  const handleUpdateStatus = (id: string, status: 'approved' | 'rejected') => {
    const actionText = status === 'approved' ? 'aprovar' : 'rejeitar';
    requestConfirm({
      title: `${status === 'approved' ? 'Aprovar' : 'Rejeitar'} Laboratório`,
      message: `Tem certeza que deseja ${actionText} este laboratório?`,
      confirmText: `Sim, ${actionText}`,
      onConfirm: async () => {
        try {
          await adminService.updateLabStatus(id, status);
          addToast(
            `Laboratório ${actionText === 'aprovar' ? 'aprovado' : 'rejeitado'} com sucesso.`,
            'success'
          );
          fetchLabs();
        } catch (err) {
          addToast('Erro ao atualizar o status.', 'error');
        }
      },
    });
  };

  const pendingLabs = labs.filter((l) => l.status === 'pending');
  const activeLabs = labs.filter(
    (l) => l.status === 'approved' || l.status === undefined || l.status === null
  );

  const searchTerm = search.trim().toLowerCase();
  const displayedLabs = (activeTab === 'pending' ? pendingLabs : activeLabs).filter((l) => {
    if (!searchTerm) return true;
    return (
      (l.name || '').toLowerCase().includes(searchTerm) ||
      (l.institution || '').toLowerCase().includes(searchTerm) ||
      (l.location || '').toLowerCase().includes(searchTerm)
    );
  });

  const selectedLabTags = selectedLab ? getLabTags(selectedLab) : [];

  return (
    <div className="gov-labs-page">
      <div className="gov-labs-inner">
        {/* Header */}
        <header className="gov-labs-header">
          <div className="gov-labs-title-block">
            <h1>Governança de Laboratórios</h1>
            <p>
              Aprove novos laboratórios e gerencie cadastros ativos para garantir a integridade da
              plataforma.
            </p>
          </div>

          <div className="gov-view-toggle" role="group" aria-label="Modo de visualização">
            <button
              type="button"
              className={`gov-view-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              <List size={15} />
              <span>Lista</span>
            </button>
            <button
              type="button"
              className={`gov-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid size={15} />
              <span>Grade</span>
            </button>
          </div>
        </header>

        {/* Tabs & Search Toolbar */}
        <div className="gov-labs-toolbar">
          <div className="gov-tabs-row" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pending'}
              className={`gov-tab-btn ${activeTab === 'pending' ? 'active' : ''}`}
              onClick={() => setActiveTab('pending')}
            >
              <span>Fila de Aprovação</span>
              <span className="gov-tab-count">{pendingLabs.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'active'}
              className={`gov-tab-btn ${activeTab === 'active' ? 'active' : ''}`}
              onClick={() => setActiveTab('active')}
            >
              <span>Laboratórios Ativos</span>
              <span className="gov-tab-count">{activeLabs.length}</span>
            </button>
          </div>

          <div className="gov-search-box">
            <Search size={16} className="gov-search-icon" />
            <input
              type="text"
              placeholder="Buscar por nome, instituição ou cidade."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Cards List / Grid */}
        <div className={`gov-labs-collection ${viewMode === 'grid' ? 'is-grid' : 'is-list'}`}>
          {loading ? (
            <div className="gov-labs-loader-wrap">
              <OmniLoader
                variant="section"
                size="sm"
                message="Carregando laboratórios..."
                submessage="Sincronizando entidades cadastradas..."
                icon="flask"
                showLine={false}
              />
            </div>
          ) : displayedLabs.length === 0 ? (
            <div className="gov-labs-empty">
              Nenhum laboratório encontrado nesta aba.
            </div>
          ) : (
            displayedLabs.map((lab, index) => {
              const avatarTheme = getLabAvatarTheme(lab, index);
              const initials = getLabInitials(lab.name);
              const isPending = lab.status === 'pending';

              return (
                <article key={lab.id} className="gov-lab-card">
                  <div className="gov-lab-card-main">
                    {/* Card Header */}
                    <div className="gov-lab-card-header">
                      <div className="gov-lab-identity">
                        <div
                          className="gov-lab-monogram"
                          style={{
                            backgroundColor: avatarTheme.bg,
                            color: avatarTheme.color,
                            borderColor: avatarTheme.border,
                          }}
                        >
                          {initials}
                        </div>

                        <div className="gov-lab-identity-text">
                          <h3 title={lab.name}>{lab.name}</h3>
                          <span className="gov-lab-institution" title={lab.institution}>
                            <GraduationCap size={14} className="gov-inst-icon" />
                            <span>{lab.institution || 'Instituição não informada'}</span>
                          </span>
                        </div>
                      </div>

                      <span className={`gov-status-pill ${isPending ? 'pending' : 'active'}`}>
                        <span className="gov-status-dot" />
                        {isPending ? 'Em análise' : 'Ativo'}
                      </span>
                    </div>

                    {/* Description */}
                    <p className="gov-lab-description">
                      {lab.description || 'Nenhuma descrição fornecida.'}
                    </p>

                    {/* Contact / Meta */}
                    <div className="gov-lab-meta">
                      <span className="gov-meta-item">
                        <MapPin size={15} />
                        <span>{lab.location || 'Não informado'}</span>
                      </span>

                      {lab.website ? (
                        <a
                          href={formatWebsiteHref(lab.website)}
                          target="_blank"
                          rel="noreferrer"
                          className="gov-meta-item gov-meta-link"
                        >
                          <Globe size={15} />
                          <span>{formatWebsiteLabel(lab.website)}</span>
                        </a>
                      ) : (
                        <span className="gov-meta-item">
                          <Globe size={15} />
                          <span>N/A</span>
                        </span>
                      )}

                      <span className="gov-meta-item">
                        <Mail size={15} />
                        <span>{lab.email || 'N/A'}</span>
                      </span>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="gov-lab-card-footer">
                    <span className="gov-lab-timestamp">
                      <Clock size={14} />
                      <span>{isPending ? formatPendingTime(lab.createdAt) : formatActiveSince(lab)}</span>
                    </span>

                    <div className="gov-lab-actions">
                      {activeTab === 'pending' ? (
                        <>
                          <button
                            type="button"
                            className="gov-btn-reject"
                            onClick={() => handleUpdateStatus(lab.id, 'rejected')}
                          >
                            <X size={15} />
                            <span>Rejeitar</span>
                          </button>
                          <button
                            type="button"
                            className="gov-btn-approve"
                            onClick={() => handleUpdateStatus(lab.id, 'approved')}
                          >
                            <Check size={15} />
                            <span>Aprovar Laboratório</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="gov-btn-profile"
                          onClick={() => setSelectedLab(lab)}
                        >
                          <span>Ver Perfil Público</span>
                          <ChevronRight size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Modal: Ver Perfil Público */}
      {selectedLab && (
        <div
          className="gov-profile-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gov-modal-lab-title"
          onClick={() => setSelectedLab(null)}
        >
          <div className="gov-profile-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gov-modal-top">
              <div className="gov-modal-icon-badge">
                <FlaskConical size={20} />
              </div>
              <button
                type="button"
                className="gov-modal-close"
                aria-label="Fechar modal"
                onClick={() => setSelectedLab(null)}
              >
                <X size={18} />
              </button>
            </div>

            <h2 id="gov-modal-lab-title" className="gov-modal-title">
              {selectedLab.name}
            </h2>
            <p className="gov-modal-subtitle">
              {selectedLab.institution}
              {selectedLab.location ? ` • ${selectedLab.location}` : ''}
            </p>

            <div className="gov-modal-body-box">
              <p>{selectedLab.description || 'Nenhuma descrição fornecida.'}</p>

              {selectedLabTags.length > 0 && (
                <div className="gov-modal-tags">
                  {selectedLabTags.map((tag) => (
                    <span key={tag} className="gov-modal-tag">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="gov-modal-footer">
              <button
                type="button"
                className="gov-modal-close-cta"
                onClick={() => setSelectedLab(null)}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminLabs;
