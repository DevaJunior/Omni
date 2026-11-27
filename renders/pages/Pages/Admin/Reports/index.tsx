import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  Check,
  Clock,
  Search,
  Copy,
  AlertCircle,
  FileText,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { learnService } from '../../../../../src/services/learnService';
import type { StudyNote } from '../../../../../src/types/learn';
import { useToastStore } from '../../../../../src/stores/toastStore';
import { useConfirmStore } from '../../../../../src/stores/confirmStore';
import { useAuth } from '../../../../../src/contexts/AuthContext';
import OmniLoader from '../../../../components/OmniLoader';
import './styles.css';

interface ModerationReport {
  id: string;
  noteId: string;
  reporterId: string;
  reason: string;
  status: 'pending' | 'resolved';
  createdAt: string;
  category?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  resolutionNote?: string;
}

function inferReportCategory(report: ModerationReport): string {
  if (report.category) return report.category;
  const text = (report.reason || '').toLowerCase();

  if (text.includes('plágio') || text.includes('plagio') || text.includes('direitos') || text.includes('citação')) {
    return 'Plágio / Direitos Autorais';
  }
  if (text.includes('fórmula') || text.includes('formula') || text.includes('bioquím') || text.includes('bancada') || text.includes('técnic')) {
    return 'Risco Técnico / Bioquímica';
  }
  if (text.includes('cpf') || text.includes('sensíve') || text.includes('privac') || text.includes('planilha')) {
    return 'Dados Sensíveis';
  }
  if (text.includes('ofensiv') || text.includes('respeito') || text.includes('conduta') || text.includes('assédio')) {
    return 'Conduta na Comunidade';
  }
  if (text.includes('promocion') || text.includes('spam') || text.includes('fora do escopo') || text.includes('links externos')) {
    return 'Spam / Fora do Escopo';
  }
  if (text.includes('duplicad')) {
    return 'Conteúdo Duplicado';
  }
  if (text.includes('formatação') || text.includes('formatacao') || text.includes('legibilidade')) {
    return 'Qualidade / Formatação';
  }

  return 'Revisão de Conteúdo';
}

function formatDateTimeBR(dateStr?: string): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR');
}

const AdminReports: React.FC = () => {
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [notesMap, setNotesMap] = useState<Record<string, StudyNote>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'pending' | 'resolved'>('pending');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal de prévia do conteúdo denunciado
  const [selectedReport, setSelectedReport] = useState<ModerationReport | null>(null);
  const [previewNote, setPreviewNote] = useState<StudyNote | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const { addToast } = useToastStore();
  const { requestConfirm } = useConfirmStore();
  const { userProfile } = useAuth();
  const navigate = useNavigate();

  const fetchReports = async () => {
    try {
      setLoading(true);
      const [reportsData, allNotes] = await Promise.all([
        learnService.getAllReports(),
        learnService.getAllNotes().catch(() => [] as StudyNote[]),
      ]);

      const sorted = [...reportsData].sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
      setReports(sorted);

      const map: Record<string, StudyNote> = {};
      allNotes.forEach((n) => {
        map[n.id] = n;
      });
      setNotesMap(map);
    } catch (err) {
      addToast('Erro ao carregar denúncias.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  useEffect(() => {
    if (!selectedReport) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedReport(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedReport]);

  const handleOpenPreview = async (report: ModerationReport) => {
    setSelectedReport(report);
    const cached = notesMap[report.noteId];
    if (cached) {
      setPreviewNote(cached);
      setLoadingPreview(false);
      return;
    }

    setPreviewNote(null);
    setLoadingPreview(true);
    try {
      const fetched = await learnService.getNoteById(report.noteId);
      setPreviewNote(fetched);
      if (fetched) {
        setNotesMap((prev) => ({ ...prev, [fetched.id]: fetched }));
      }
    } catch {
      setPreviewNote(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleResolve = (report: ModerationReport) => {
    requestConfirm({
      title: 'Resolver Denúncia',
      message:
        'Tem certeza que deseja marcar esta denúncia como resolvida? Isso indica que o conteúdo já foi avaliado e, se necessário, moderado.',
      confirmText: 'Sim, resolver',
      onConfirm: async () => {
        try {
          await learnService.updateReportStatus(report.id, 'resolved', {
            resolvedBy: userProfile?.name || 'Admin',
            resolvedAt: new Date().toISOString(),
            resolutionNote: 'Revisão concluída pela moderação',
          });
          addToast('Denúncia resolvida com sucesso.', 'success');
          fetchReports();
        } catch (err) {
          addToast('Erro ao atualizar denúncia.', 'error');
        }
      },
    });
  };

  const handleReopen = (report: ModerationReport) => {
    requestConfirm({
      title: 'Reabrir Denúncia',
      message: 'Deseja mover esta denúncia de volta para a fila de pendentes?',
      confirmText: 'Sim, reabrir',
      onConfirm: async () => {
        try {
          await learnService.updateReportStatus(report.id, 'pending');
          addToast('Denúncia reaberta com sucesso.', 'success');
          fetchReports();
        } catch (err) {
          addToast('Erro ao reabrir denúncia.', 'error');
        }
      },
    });
  };

  const handleCopyReporter = async (reportId: string, reporterId: string) => {
    if (!reporterId) return;
    try {
      await navigator.clipboard.writeText(reporterId);
      setCopiedId(reportId);
      addToast('ID do denunciante copiado!', 'success');
      setTimeout(() => {
        setCopiedId((prev) => (prev === reportId ? null : prev));
      }, 1800);
    } catch {
      addToast('Não foi possível copiar o ID.', 'error');
    }
  };

  const pendingReports = reports.filter((r) => r.status === 'pending');
  const resolvedReports = reports.filter((r) => r.status === 'resolved');

  const searchTerm = search.trim().toLowerCase();
  const filteredReports = (activeTab === 'pending' ? pendingReports : resolvedReports).filter((r) => {
    if (!searchTerm) return true;
    const note = notesMap[r.noteId];
    const category = inferReportCategory(r).toLowerCase();
    return (
      (r.reason || '').toLowerCase().includes(searchTerm) ||
      (r.noteId || '').toLowerCase().includes(searchTerm) ||
      `#${r.noteId}`.toLowerCase().includes(searchTerm) ||
      (r.reporterId || '').toLowerCase().includes(searchTerm) ||
      category.includes(searchTerm) ||
      (note?.title || '').toLowerCase().includes(searchTerm) ||
      (note?.author || '').toLowerCase().includes(searchTerm)
    );
  });

  return (
    <div className="gov-rep-page">
      <div className="gov-rep-inner">
        {/* Header */}
        <header className="gov-rep-header">
          <div className="gov-rep-title-block">
            <h1>Central de Moderação</h1>
            <p>Avalie as denúncias de conteúdo submetidas pela comunidade científica.</p>
          </div>

          <div className="gov-rep-summary-pill">
            <span
              className={`gov-rep-summary-dot ${pendingReports.length === 0 ? 'clear' : ''}`}
            />
            <span>
              {pendingReports.length === 0
                ? 'Nenhuma denúncia pendente'
                : `${pendingReports.length} ${
                    pendingReports.length === 1
                      ? 'denúncia aguardando análise'
                      : 'denúncias aguardando análise'
                  }`}
            </span>
          </div>
        </header>

        {/* Tabs & Search Toolbar */}
        <div className="gov-rep-toolbar">
          <div className="gov-rep-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pending'}
              className={`gov-rep-tab ${activeTab === 'pending' ? 'active' : ''}`}
              onClick={() => setActiveTab('pending')}
            >
              <span>Pendentes</span>
              <span className="gov-rep-tab-count">{pendingReports.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'resolved'}
              className={`gov-rep-tab ${activeTab === 'resolved' ? 'active' : ''}`}
              onClick={() => setActiveTab('resolved')}
            >
              <span>Resolvidas</span>
              <span className="gov-rep-tab-count">{resolvedReports.length}</span>
            </button>
          </div>

          <div className="gov-rep-search">
            <Search size={16} className="gov-rep-search-icon" />
            <input
              type="text"
              placeholder="Buscar por motivo, ID do post ou autor.."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Reports List */}
        <div className="gov-rep-list">
          {loading ? (
            <div className="gov-rep-state-card">
              <OmniLoader
                variant="section"
                size="sm"
                message="Carregando denúncias..."
                submessage="Sincronizando moderação da comunidade..."
                icon="atom"
                showLine={false}
              />
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="gov-rep-state-card">
              {activeTab === 'pending'
                ? 'Nenhuma denúncia pendente. A comunidade está em paz!'
                : 'Nenhuma denúncia resolvida encontrada.'}
            </div>
          ) : (
            filteredReports.map((report) => {
              const isPending = report.status === 'pending';
              const category = inferReportCategory(report);

              return (
                <article key={report.id} className="gov-rep-card">
                  <div className="gov-rep-card-main">
                    {/* Top Row: Status + Category + Date */}
                    <div className="gov-rep-card-top">
                      <div className="gov-rep-badges">
                        <span className={`gov-rep-status-pill ${isPending ? 'pending' : 'resolved'}`}>
                          <span className="gov-rep-status-dot" />
                          <span>{isPending ? 'Pendente' : 'Resolvida'}</span>
                        </span>
                        <span className="gov-rep-category-pill">{category}</span>
                      </div>

                      <span className="gov-rep-date">
                        <Clock size={14} />
                        <span>{formatDateTimeBR(report.createdAt)}</span>
                      </span>
                    </div>

                    {/* Reason Callout */}
                    <span className="gov-rep-section-label">MOTIVO DA DENÚNCIA</span>
                    <div className={`gov-rep-reason-box ${isPending ? 'pending' : 'resolved'}`}>
                      “{report.reason}”
                    </div>

                    {/* Meta: Post ID & Reporter ID */}
                    <div className="gov-rep-meta-row">
                      <div className="gov-rep-meta-group">
                        <span className="gov-rep-meta-label">ID do Post</span>
                        <span className="gov-rep-post-badge">#{report.noteId}</span>
                      </div>

                      <span className="gov-rep-meta-divider" aria-hidden="true" />

                      <div className="gov-rep-meta-group">
                        <span className="gov-rep-meta-label">Denunciante</span>
                        <button
                          type="button"
                          className={`gov-rep-copy-pill ${copiedId === report.id ? 'copied' : ''}`}
                          onClick={() => handleCopyReporter(report.id, report.reporterId)}
                          title="Copiar ID do denunciante"
                        >
                          <code>{report.reporterId}</code>
                          {copiedId === report.id ? <Check size={13} /> : <Copy size={13} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="gov-rep-card-footer">
                    <div className="gov-rep-footer-status">
                      {isPending ? (
                        <>
                          <AlertCircle size={14} className="gov-footer-icon muted" />
                          <span>Aguardando decisão da moderação</span>
                        </>
                      ) : (
                        <>
                          <Check size={14} className="gov-footer-icon resolved" />
                          <span>
                            Resolvida por{' '}
                            <strong>{report.resolvedBy || userProfile?.name || 'Moderação'}</strong>
                            {' • '}
                            {report.resolutionNote || 'Revisão concluída pela moderação'}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="gov-rep-footer-actions">
                      <button
                        type="button"
                        className="gov-rep-btn-outline"
                        onClick={() => handleOpenPreview(report)}
                      >
                        <ExternalLink size={14} />
                        <span>Ver Conteúdo</span>
                      </button>

                      {isPending ? (
                        <button
                          type="button"
                          className="gov-rep-btn-primary"
                          onClick={() => handleResolve(report)}
                        >
                          <Check size={15} />
                          <span>Marcar como Resolvida</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="gov-rep-btn-outline"
                          onClick={() => handleReopen(report)}
                        >
                          <span>Reabrir Denúncia</span>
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

      {/* Modal: Conteúdo Denunciado */}
      {selectedReport && (
        <div
          className="gov-rep-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gov-rep-modal-title"
          onClick={() => setSelectedReport(null)}
        >
          <div className="gov-rep-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gov-rep-modal-header">
              <div className="gov-rep-modal-heading">
                <div className="gov-rep-modal-badge">
                  <FileText size={20} />
                </div>
                <div>
                  <h2 id="gov-rep-modal-title">
                    Conteúdo Denunciado — Post #{selectedReport.noteId}
                  </h2>
                  <p>
                    {inferReportCategory(selectedReport)} • Reportado em{' '}
                    {formatDateTimeBR(selectedReport.createdAt)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="gov-rep-modal-close"
                aria-label="Fechar modal"
                onClick={() => setSelectedReport(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="gov-rep-modal-body">
              <span className="gov-rep-section-label">MOTIVO REPORTADO</span>
              <div className="gov-rep-reason-box pending">“{selectedReport.reason}”</div>

              <div className="gov-rep-preview-header">
                <span className="gov-rep-section-label">PRÉVIA DO CONTEÚDO PUBLICADO</span>
                <button
                  type="button"
                  className="gov-rep-goto-link"
                  onClick={() => {
                    const targetId = selectedReport.noteId;
                    setSelectedReport(null);
                    navigate(`/learn/${targetId}`);
                  }}
                >
                  <span>Ir para conteúdo</span>
                  <ExternalLink size={13} />
                </button>
              </div>

              <div className="gov-rep-preview-card">
                {loadingPreview ? (
                  <p className="gov-rep-preview-loading">Carregando prévia da publicação...</p>
                ) : previewNote ? (
                  <>
                    <h3>{previewNote.title}</h3>
                    <p className="gov-rep-preview-excerpt">
                      {previewNote.excerpt || previewNote.content || 'Sem descrição disponível.'}
                    </p>
                    <div className="gov-rep-preview-meta">
                      <span>Publicado por {previewNote.author || '@autor'}</span>
                      <span>
                        {previewNote.date
                          ? `Publicado em ${previewNote.date}`
                          : 'Data não informada'}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <h3>Publicação #{selectedReport.noteId}</h3>
                    <p className="gov-rep-preview-excerpt">
                      Não foi possível carregar a prévia deste conteúdo ou a publicação já foi
                      removida da plataforma.
                    </p>
                    <div className="gov-rep-preview-meta">
                      <span>Post #{selectedReport.noteId}</span>
                      <span>ID do denunciante: {selectedReport.reporterId}</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="gov-rep-modal-footer">
              <button
                type="button"
                className="gov-rep-modal-close-cta"
                onClick={() => setSelectedReport(null)}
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

export default AdminReports;
