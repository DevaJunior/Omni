import React, { useEffect, useState } from 'react';
import { Building2, Plus, Search, SquarePen, Trash2, Copy, Check, X } from 'lucide-react';
import './styles.css';
import { useConfirmStore } from '../../../../../src/stores/confirmStore';
import type { IInstitution } from '../../../../../src/types';
import { useToastStore } from '../../../../../src/stores/toastStore';
import { adminService } from '../../../../../src/services/adminService';
import OmniLoader from '../../../../components/OmniLoader';

type PlanFilter = 'all' | 'enterprise' | 'pro' | 'free';
type SelectablePlan = 'free' | 'pro' | 'enterprise';

function normalizePlan(plan?: string): SelectablePlan {
  if (plan === 'enterprise') return 'enterprise';
  if (plan === 'pro' || plan === 'premium') return 'pro';
  return 'free';
}

function getPlanLabel(plan?: string): string {
  const normalized = normalizePlan(plan);
  if (normalized === 'enterprise') return 'Enterprise';
  if (normalized === 'pro') return 'Pro';
  return 'Free';
}

function formatDateBR(dateStr?: string): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('pt-BR');
}

const PLAN_OPTIONS: { value: SelectablePlan; title: string; subtitle: string }[] = [
  { value: 'free', title: 'Free', subtitle: 'Básico' },
  { value: 'pro', title: 'Pro', subtitle: 'Pesquisa' },
  { value: 'enterprise', title: 'Enterprise', subtitle: 'Ilimitado' },
];

const AdminInstitutions: React.FC = () => {
  const [institutions, setInstitutions] = useState<IInstitution[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activePlan, setActivePlan] = useState<PlanFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingInst, setEditingInst] = useState<IInstitution | null>(null);

  const [formData, setFormData] = useState<{
    name: string;
    acronym: string;
    campus: string;
    location: string;
    domain: string;
    plan: SelectablePlan;
  }>({
    name: '',
    acronym: '',
    campus: '',
    location: '',
    domain: '',
    plan: 'free',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { addToast } = useToastStore();
  const { requestConfirm } = useConfirmStore();

  const fetchInstitutions = async () => {
    try {
      setLoading(true);
      const data = await adminService.getInstitutions();
      const sorted = [...data].sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
      setInstitutions(sorted);
    } catch (err) {
      addToast('Erro ao buscar instituições.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInstitutions();
  }, []);

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCloseModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen]);

  const handleOpenModal = (inst?: IInstitution) => {
    if (inst) {
      setEditingInst(inst);
      setFormData({
        name: inst.name || '',
        acronym: inst.acronym || '',
        campus: inst.campus || '',
        location: inst.location || '',
        domain: (inst.domain || '').replace(/^@/, ''),
        plan: normalizePlan(inst.plan),
      });
    } else {
      setEditingInst(null);
      setFormData({
        name: '',
        acronym: '',
        campus: '',
        location: '',
        domain: '',
        plan: 'free',
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingInst(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = formData.name.trim();
    const cleanedDomain = formData.domain.trim().replace(/^@/, '');

    if (!cleanedName || !cleanedDomain) {
      addToast('Preencha os campos obrigatórios.', 'error');
      return;
    }

    const payload = {
      name: cleanedName,
      acronym: formData.acronym.trim(),
      campus: formData.campus.trim(),
      location: formData.location.trim(),
      domain: cleanedDomain,
      plan: formData.plan,
    };

    setIsSubmitting(true);
    try {
      if (editingInst) {
        await adminService.updateInstitution(editingInst.id, payload);
        addToast('Instituição atualizada!', 'success');
      } else {
        await adminService.createInstitution(payload);
        addToast('Instituição criada!', 'success');
      }
      handleCloseModal();
      fetchInstitutions();
    } catch (err) {
      addToast('Erro ao salvar instituição.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = (id: string) => {
    requestConfirm({
      title: 'Excluir Instituição',
      message: 'Tem certeza que deseja excluir esta instituição? Ação irreversível.',
      confirmText: 'Sim, excluir',
      onConfirm: async () => {
        try {
          await adminService.deleteInstitution(id);
          addToast('Instituição excluída.', 'success');
          fetchInstitutions();
        } catch (err) {
          addToast('Erro ao excluir.', 'error');
        }
      },
    });
  };

  const handleCopyDomain = async (id: string, domain: string) => {
    const formatted = `@${domain.replace(/^@/, '')}`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(id);
      addToast(`Domínio ${formatted} copiado!`, 'success');
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      addToast('Não foi possível copiar o domínio.', 'error');
    }
  };

  const enterpriseCount = institutions.filter((i) => normalizePlan(i.plan) === 'enterprise').length;
  const proCount = institutions.filter((i) => normalizePlan(i.plan) === 'pro').length;
  const freeCount = institutions.filter((i) => normalizePlan(i.plan) === 'free').length;

  const planFiltered = institutions.filter((i) => {
    if (activePlan === 'all') return true;
    return normalizePlan(i.plan) === activePlan;
  });

  const searchTerm = search.trim().toLowerCase();
  const filtered = planFiltered.filter((i) => {
    if (!searchTerm) return true;
    return (
      (i.name || '').toLowerCase().includes(searchTerm) ||
      (i.domain || '').toLowerCase().includes(searchTerm) ||
      (i.acronym || '').toLowerCase().includes(searchTerm) ||
      (i.campus || '').toLowerCase().includes(searchTerm) ||
      (i.location || '').toLowerCase().includes(searchTerm)
    );
  });

  return (
    <div className="gov-inst-page">
      <div className="gov-inst-inner">
        {/* Header */}
        <header className="gov-inst-header">
          <div className="gov-inst-title-block">
            <h1>Gestão de Instituições</h1>
            <p>Cadastre e gerencie universidades, empresas e polos de pesquisa.</p>
          </div>

          <button type="button" className="gov-inst-new-btn" onClick={() => handleOpenModal()}>
            <Plus size={16} />
            <span>Nova Instituição</span>
          </button>
        </header>

        {/* Filter Tabs + Search Toolbar */}
        <div className="gov-inst-toolbar">
          <div className="gov-inst-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activePlan === 'all'}
              className={`gov-inst-tab ${activePlan === 'all' ? 'active' : ''}`}
              onClick={() => setActivePlan('all')}
            >
              <span>Todas</span>
              <span className="gov-inst-tab-count">{institutions.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePlan === 'enterprise'}
              className={`gov-inst-tab ${activePlan === 'enterprise' ? 'active' : ''}`}
              onClick={() => setActivePlan('enterprise')}
            >
              <span>Enterprise</span>
              <span className="gov-inst-tab-count">{enterpriseCount}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePlan === 'pro'}
              className={`gov-inst-tab ${activePlan === 'pro' ? 'active' : ''}`}
              onClick={() => setActivePlan('pro')}
            >
              <span>Pro</span>
              <span className="gov-inst-tab-count">{proCount}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePlan === 'free'}
              className={`gov-inst-tab ${activePlan === 'free' ? 'active' : ''}`}
              onClick={() => setActivePlan('free')}
            >
              <span>Free</span>
              <span className="gov-inst-tab-count">{freeCount}</span>
            </button>
          </div>

          <div className="gov-inst-search">
            <Search size={16} className="gov-inst-search-icon" />
            <input
              type="text"
              placeholder="Buscar por nome, sigla ou domínio..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Table Card */}
        <div className="gov-inst-table-card">
          {loading ? (
            <div className="gov-inst-loader">
              <OmniLoader
                variant="section"
                size="sm"
                message="Carregando instituições..."
                submessage="Sincronizando universidades e polos de pesquisa..."
                icon="atom"
                showLine={false}
              />
            </div>
          ) : (
            <>
              <div className="gov-inst-table-scroll">
                <table className="gov-inst-table">
                  <thead>
                    <tr>
                      <th>INSTITUIÇÃO</th>
                      <th>CAMPUS</th>
                      <th>DOMÍNIO</th>
                      <th>PLANO</th>
                      <th>CADASTRO</th>
                      <th className="gov-inst-th-actions">AÇÕES</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="gov-inst-empty-cell">
                          Nenhuma instituição encontrada.
                        </td>
                      </tr>
                    ) : (
                      filtered.map((inst) => {
                        const normalized = normalizePlan(inst.plan);
                        const subtitleParts = [inst.acronym, inst.location].filter(Boolean);
                        const cleanDomain = (inst.domain || '').replace(/^@/, '');

                        return (
                          <tr key={inst.id}>
                            <td>
                              <div className="gov-inst-identity">
                                <div className="gov-inst-icon-box">
                                  <Building2 size={18} />
                                </div>
                                <div className="gov-inst-identity-text">
                                  <span className="gov-inst-name" title={inst.name}>
                                    {inst.name}
                                  </span>
                                  {subtitleParts.length > 0 && (
                                    <span
                                      className="gov-inst-sub"
                                      title={subtitleParts.join(' • ')}
                                    >
                                      {subtitleParts.join(' • ')}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td>
                              <span className="gov-inst-campus">{inst.campus || '—'}</span>
                            </td>

                            <td>
                              <button
                                type="button"
                                className={`gov-domain-pill ${copiedId === inst.id ? 'copied' : ''}`}
                                onClick={() => handleCopyDomain(inst.id, cleanDomain)}
                                title={`Copiar @${cleanDomain}`}
                              >
                                <span className="gov-domain-text">@{cleanDomain}</span>
                                {copiedId === inst.id ? (
                                  <Check size={13} className="gov-domain-copy-icon" />
                                ) : (
                                  <Copy size={13} className="gov-domain-copy-icon" />
                                )}
                              </button>
                            </td>

                            <td>
                              <span className={`gov-plan-pill ${normalized}`}>
                                <span className="gov-plan-dot" />
                                <span>{getPlanLabel(inst.plan)}</span>
                              </span>
                            </td>

                            <td>
                              <span className="gov-inst-date">{formatDateBR(inst.createdAt)}</span>
                            </td>

                            <td className="gov-inst-td-actions">
                              <div className="gov-inst-row-actions">
                                <button
                                  type="button"
                                  className="gov-inst-action-icon"
                                  onClick={() => handleOpenModal(inst)}
                                  title="Editar instituição"
                                  aria-label={`Editar ${inst.name}`}
                                >
                                  <SquarePen size={16} />
                                </button>
                                <button
                                  type="button"
                                  className="gov-inst-action-icon danger"
                                  onClick={() => handleDelete(inst.id)}
                                  title="Excluir instituição"
                                  aria-label={`Excluir ${inst.name}`}
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer Bar */}
              <div className="gov-inst-table-footer">
                <span>
                  Exibindo {filtered.length} de {institutions.length}{' '}
                  {institutions.length === 1 ? 'instituição' : 'instituições'}
                </span>
                <span className="gov-inst-footer-hint">
                  Clique no domínio para copiar rapidamente
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modal: Nova / Editar Instituição */}
      {isModalOpen && (
        <div
          className="gov-inst-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gov-inst-modal-title"
          onClick={handleCloseModal}
        >
          <div className="gov-inst-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gov-inst-modal-header">
              <div className="gov-inst-modal-heading">
                <div className="gov-inst-modal-badge">
                  <Building2 size={20} />
                </div>
                <div>
                  <h2 id="gov-inst-modal-title">
                    {editingInst ? 'Editar Instituição' : 'Nova Instituição'}
                  </h2>
                  <p>Preencha os dados institucionais e o domínio autorizado.</p>
                </div>
              </div>

              <button
                type="button"
                className="gov-inst-modal-close"
                onClick={handleCloseModal}
                aria-label="Fechar modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="gov-inst-modal-form">
              <div className="gov-inst-field">
                <label htmlFor="inst-name">
                  Nome da Instituição <span className="gov-req">*</span>
                </label>
                <input
                  id="inst-name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Universidade Federal de Alfenas (UNIFAL-MG)"
                  autoFocus
                />
              </div>

              <div className="gov-inst-field-grid">
                <div className="gov-inst-field">
                  <label htmlFor="inst-acronym">Sigla</label>
                  <input
                    id="inst-acronym"
                    type="text"
                    value={formData.acronym}
                    onChange={(e) => setFormData({ ...formData, acronym: e.target.value })}
                    placeholder="Ex: UNIFAL-MG"
                  />
                </div>

                <div className="gov-inst-field">
                  <label htmlFor="inst-campus">Campus</label>
                  <input
                    id="inst-campus"
                    type="text"
                    value={formData.campus}
                    onChange={(e) => setFormData({ ...formData, campus: e.target.value })}
                    placeholder="Ex: Sede"
                  />
                </div>
              </div>

              <div className="gov-inst-field-grid">
                <div className="gov-inst-field">
                  <label htmlFor="inst-location">Localização</label>
                  <input
                    id="inst-location"
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder="Ex: Alfenas, MG - Brasil"
                  />
                </div>

                <div className="gov-inst-field">
                  <label htmlFor="inst-domain">
                    Domínio de E-mail <span className="gov-req">*</span>
                  </label>
                  <div className="gov-domain-input-group">
                    <span className="gov-domain-at">@</span>
                    <input
                      id="inst-domain"
                      type="text"
                      value={formData.domain}
                      onChange={(e) =>
                        setFormData({ ...formData, domain: e.target.value.replace(/^@/, '') })
                      }
                      placeholder="unifal-mg.edu.br"
                    />
                  </div>
                </div>
              </div>

              <div className="gov-inst-field">
                <label>
                  Plano de Acesso <span className="gov-req">*</span>
                </label>
                <div className="gov-plan-cards-grid" role="radiogroup" aria-label="Plano de Acesso">
                  {PLAN_OPTIONS.map((option) => {
                    const isSelected = formData.plan === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`gov-plan-select-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => setFormData({ ...formData, plan: option.value })}
                      >
                        <span className="gov-plan-card-title">{option.title}</span>
                        <span className="gov-plan-card-sub">{option.subtitle}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="gov-inst-modal-footer">
                <button
                  type="button"
                  className="gov-inst-btn-cancel"
                  onClick={handleCloseModal}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="gov-inst-btn-save"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Salvando...' : 'Salvar Instituição'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminInstitutions;
