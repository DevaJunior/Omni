import React, { useState } from 'react';
import {
  Settings2,
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  ChevronRight,
  ChevronLeft,
  GitMerge,
  Activity,
  SlidersHorizontal,
  FileText,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './styles.css';
import Footer from '../../menus/Footer';
import { useToastStore } from '../../../src/stores/toastStore';
import {
  clamp,
  parseScientificNumber,
  sanitizeNumericInput,
  validateFuzzyUniverse,
  validateTrapezoidPoints,
} from '../../../src/utils/labValidation';

// --- TIPAGENS DA ENGINE ---
type FuzzyTerm = {
  id: string;
  name: string;
  points: [number, number, number, number]; // a, b, c, d (Trapézio - aceita negativos)
};

type FuzzyVariable = {
  id: string;
  name: string;
  type: 'input' | 'output';
  unit: string;
  min: number;
  max: number;
  terms: FuzzyTerm[];
};

type FuzzyRule = {
  id: string;
  conditions: { varId: string; termId: string }[];
  conclusion: { varId: string; termId: string };
  weight: number; // 0.0 a 1.0
};

type PFuzzyModel = {
  name: string;
  description: string;
  variables: FuzzyVariable[];
  rules: FuzzyRule[];
};

const generateId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).substring(2, 15);
};

const PFuzzyEngine: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useToastStore();
  const [activeStep, setActiveStep] = useState<number>(1);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const [model, setModel] = useState<PFuzzyModel>({
    name: '',
    description: '',
    variables: [],
    rules: [],
  });

  const getDraftValue = (key: string, fallback: number): string =>
    key in drafts ? drafts[key] : String(fallback);

  const clearDraft = (key: string) => {
    setDrafts((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  // --- MANIPULAÇÃO DE VARIÁVEIS ---
  const handleAddVariable = (type: 'input' | 'output') => {
    const newVar: FuzzyVariable = {
      id: generateId(),
      name: `Nova Variável (${type === 'input' ? 'Entrada' : 'Saída'})`,
      type,
      unit: '',
      min: 0,
      max: 100,
      terms: [],
    };
    setModel((prev) => ({ ...prev, variables: [...prev.variables, newVar] }));
  };

  const handleUpdateVariable = <K extends keyof FuzzyVariable>(
    id: string,
    field: K,
    value: FuzzyVariable[K]
  ) => {
    setModel((prev) => ({
      ...prev,
      variables: prev.variables.map((v) => (v.id === id ? { ...v, [field]: value } : v)),
    }));
  };

  const handleVariableNumberChange = (id: string, field: 'min' | 'max', raw: string) => {
    const key = `var:${id}:${field}`;
    const sanitized = sanitizeNumericInput(raw, { allowNegative: true, allowDecimal: true });
    setDrafts((prev) => ({ ...prev, [key]: sanitized }));

    const parsed = parseScientificNumber(sanitized);
    if (parsed !== null) {
      handleUpdateVariable(id, field, parsed);
    }
  };

  const handleRemoveVariable = (id: string) => {
    setModel((prev) => ({
      ...prev,
      variables: prev.variables.filter((v) => v.id !== id),
      rules: prev.rules.map((r) => ({
        ...r,
        conditions: r.conditions.filter((c) => c.varId !== id),
        conclusion: r.conclusion.varId === id ? { varId: '', termId: '' } : r.conclusion,
      })),
    }));
  };

  // --- MANIPULAÇÃO DE CONJUNTOS (MFs) ---
  const handleAddTerm = (varId: string) => {
    const targetVar = model.variables.find((v) => v.id === varId);
    const min = targetVar && Number.isFinite(targetVar.min) ? targetVar.min : 0;
    const max = targetVar && Number.isFinite(targetVar.max) && targetVar.max > min ? targetVar.max : min + 100;
    const span = max - min;

    const newTerm: FuzzyTerm = {
      id: generateId(),
      name: 'Novo Conjunto',
      points: [
        Number(min.toFixed(2)),
        Number((min + span * 0.25).toFixed(2)),
        Number((min + span * 0.75).toFixed(2)),
        Number(max.toFixed(2)),
      ],
    };
    setModel((prev) => ({
      ...prev,
      variables: prev.variables.map((v) =>
        v.id === varId ? { ...v, terms: [...v.terms, newTerm] } : v
      ),
    }));
  };

  const handleUpdateTerm = <K extends keyof FuzzyTerm>(
    varId: string,
    termId: string,
    field: K,
    value: FuzzyTerm[K]
  ) => {
    setModel((prev) => ({
      ...prev,
      variables: prev.variables.map((v) => {
        if (v.id === varId) {
          return {
            ...v,
            terms: v.terms.map((t) => (t.id === termId ? { ...t, [field]: value } : t)),
          };
        }
        return v;
      }),
    }));
  };

  const handleTermPointChange = (
    varId: string,
    term: FuzzyTerm,
    pointIndex: 0 | 1 | 2 | 3,
    raw: string
  ) => {
    const key = `term:${term.id}:${pointIndex}`;
    const sanitized = sanitizeNumericInput(raw, { allowNegative: true, allowDecimal: true });
    setDrafts((prev) => ({ ...prev, [key]: sanitized }));

    const parsed = parseScientificNumber(sanitized);
    if (parsed !== null) {
      const nextPts: [number, number, number, number] = [...term.points];
      nextPts[pointIndex] = parsed;
      handleUpdateTerm(varId, term.id, 'points', nextPts);
    }
  };

  const handleRemoveTerm = (varId: string, termId: string) => {
    setModel((prev) => ({
      ...prev,
      variables: prev.variables.map((v) =>
        v.id === varId ? { ...v, terms: v.terms.filter((t) => t.id !== termId) } : v
      ),
    }));
  };

  // --- MANIPULAÇÃO DE REGRAS ---
  const handleAddRule = () => {
    const newRule: FuzzyRule = {
      id: generateId(),
      conditions: [],
      conclusion: { varId: '', termId: '' },
      weight: 1.0,
    };
    setModel((prev) => ({ ...prev, rules: [...prev.rules, newRule] }));
  };

  const handleRemoveRule = (ruleId: string) => {
    setModel((prev) => ({ ...prev, rules: prev.rules.filter((r) => r.id !== ruleId) }));
  };

  const handleUpdateRuleCondition = (ruleId: string, varId: string, termId: string) => {
    setModel((prev) => ({
      ...prev,
      rules: prev.rules.map((r) => {
        if (r.id !== ruleId) return r;
        const withoutVar = r.conditions.filter((c) => c.varId !== varId);
        return {
          ...r,
          conditions: termId ? [...withoutVar, { varId, termId }] : withoutVar,
        };
      }),
    }));
  };

  const handleUpdateRuleConclusion = (ruleId: string, varId: string, termId: string) => {
    setModel((prev) => ({
      ...prev,
      rules: prev.rules.map((r) =>
        r.id === ruleId ? { ...r, conclusion: termId ? { varId, termId } : { varId: '', termId: '' } } : r
      ),
    }));
  };

  const handleRuleWeightChange = (ruleId: string, raw: string) => {
    const key = `rule:${ruleId}:weight`;
    const sanitized = sanitizeNumericInput(raw, { allowNegative: false, allowDecimal: true });
    setDrafts((prev) => ({ ...prev, [key]: sanitized }));

    const parsed = parseScientificNumber(sanitized);
    if (parsed !== null) {
      const bounded = clamp(parsed, 0, 1);
      setModel((prev) => ({
        ...prev,
        rules: prev.rules.map((r) => (r.id === ruleId ? { ...r, weight: bounded } : r)),
      }));
    }
  };

  // --- VALIDAÇÃO COMPLETA DO MODELO ---
  const validateModel = (): string | null => {
    if (!model.name.trim()) return 'Informe o nome do modelo no Passo 1 (Metadados).';
    if (inputs.length === 0) return 'Adicione pelo menos uma variável de Entrada no Passo 2.';
    if (outputs.length === 0) return 'Adicione pelo menos uma variável de Saída no Passo 2.';

    for (const v of model.variables) {
      if (!v.name.trim()) return 'Todas as variáveis precisam ter um nome preenchido.';
      const uCheck = validateFuzzyUniverse(v.min, v.max);
      if (!uCheck.valid) return `Variável "${v.name}": ${uCheck.error}`;
      if (v.terms.length === 0) {
        return `A variável "${v.name}" precisa ter pelo menos um conjunto linguístico no Passo 3.`;
      }
      for (const term of v.terms) {
        if (!term.name.trim()) return `Defina o nome de todos os conjuntos da variável "${v.name}".`;
        const tCheck = validateTrapezoidPoints(term.points, v.min, v.max);
        if (!tCheck.valid) return `Conjunto "${term.name}" (${v.name}): ${tCheck.error}`;
      }
    }

    if (model.rules.length === 0) {
      return 'Defina pelo menos uma regra lógica na Base de Regras (Passo 4).';
    }

    for (let i = 0; i < model.rules.length; i++) {
      const r = model.rules[i];
      if (r.conditions.length === 0) {
        return `Regra ${i + 1}: selecione pelo menos uma condição de entrada (SE).`;
      }
      if (!r.conclusion.varId || !r.conclusion.termId) {
        return `Regra ${i + 1}: selecione uma conclusão de saída (ENTÃO).`;
      }
      if (!Number.isFinite(r.weight) || r.weight < 0 || r.weight > 1) {
        return `Regra ${i + 1}: o peso de confiança deve estar entre 0 e 1.`;
      }
    }

    return null;
  };

  const handleSaveModel = () => {
    const validationError = validateModel();
    if (validationError) {
      addToast(validationError, 'error');
      return;
    }
    addToast(`Modelo "${model.name.trim()}" validado com sucesso!`, 'success');
  };

  const inputs = model.variables.filter((v) => v.type === 'input');
  const outputs = model.variables.filter((v) => v.type === 'output');

  const renderVariableCard = (v: FuzzyVariable, isOutput = false) => {
    const universeCheck = validateFuzzyUniverse(v.min, v.max);
    return (
      <div key={v.id} className={`variable-card ${isOutput ? 'output-card' : ''}`}>
        <div className="var-card-header">
          <input
            type="text"
            value={v.name}
            onChange={(e) => handleUpdateVariable(v.id, 'name', e.target.value)}
            className="var-name-input"
          />
          <button type="button" className="btn-icon-danger" onClick={() => handleRemoveVariable(v.id)}>
            <Trash2 size={16} />
          </button>
        </div>
        <div className="var-config-row">
          <div className="var-config-item">
            <label>Unidade</label>
            <input
              type="text"
              placeholder={isOutput ? 'Ex: %' : 'Ex: °C, mV, mg/L'}
              value={v.unit}
              onChange={(e) => handleUpdateVariable(v.id, 'unit', e.target.value)}
            />
          </div>
          <div className="var-config-item">
            <label>Mínimo (aceita negativos)</label>
            <input
              type="text"
              inputMode="decimal"
              value={getDraftValue(`var:${v.id}:min`, v.min)}
              onChange={(e) => handleVariableNumberChange(v.id, 'min', e.target.value)}
              onBlur={() => clearDraft(`var:${v.id}:min`)}
            />
          </div>
          <div className="var-config-item">
            <label>Máximo</label>
            <input
              type="text"
              inputMode="decimal"
              value={getDraftValue(`var:${v.id}:max`, v.max)}
              onChange={(e) => handleVariableNumberChange(v.id, 'max', e.target.value)}
              onBlur={() => clearDraft(`var:${v.id}:max`)}
            />
          </div>
        </div>
        {!universeCheck.valid && (
          <div className="tool-feedback-banner is-error" style={{ marginTop: '0.75rem', padding: '0.6rem 0.85rem', fontSize: '0.8rem' }}>
            <AlertCircle size={15} />
            <span>{universeCheck.error}</span>
          </div>
        )}
      </div>
    );
  };

  // --- RENDERIZADORES DE PASSOS ---
  const renderStep1 = () => (
    <div className="engine-step-content anim-fade-in">
      <h2>Metadados do Modelo</h2>
      <p className="engine-subtitle">Defina a identidade do seu novo sistema especialista.</p>

      <div className="engine-form-group">
        <label>Nome do Modelo</label>
        <input
          type="text"
          placeholder="Ex: Predição de Viabilidade de Biogás"
          value={model.name}
          onChange={(e) => setModel({ ...model, name: e.target.value })}
        />
      </div>

      <div className="engine-form-group">
        <label>Descrição / Objetivo</label>
        <textarea
          rows={4}
          placeholder="Descreva o problema que este sistema P-Fuzzy irá resolver..."
          value={model.description}
          onChange={(e) => setModel({ ...model, description: e.target.value })}
        />
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="engine-step-content anim-fade-in">
      <h2>Variáveis do Sistema (Universos)</h2>
      <p className="engine-subtitle">
        Defina as variáveis de entrada e saída. Universos aceitam valores negativos (ex.: temperatura, potencial redox, ΔH) desde que Mínimo &lt; Máximo.
      </p>

      <div className="variables-section">
        <div className="variables-header">
          <h3>Entradas (Inputs)</h3>
          <button type="button" className="btn-engine-outline small" onClick={() => handleAddVariable('input')}>
            <Plus size={16} /> Adicionar Entrada
          </button>
        </div>

        {inputs.length === 0 && <div className="empty-box">Nenhuma entrada definida.</div>}
        {inputs.map((v) => renderVariableCard(v, false))}

        <div className="variables-header mt-4">
          <h3>Saídas (Outputs)</h3>
          <button type="button" className="btn-engine-outline small" onClick={() => handleAddVariable('output')}>
            <Plus size={16} /> Adicionar Saída
          </button>
        </div>

        {outputs.length === 0 && <div className="empty-box">Nenhuma saída definida.</div>}
        {outputs.map((v) => renderVariableCard(v, true))}
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="engine-step-content anim-fade-in">
      <h2>Funções de Pertinência (Conjuntos)</h2>
      <p className="engine-subtitle">
        Para cada variável, crie os conjuntos linguísticos e defina os 4 pontos trapezoidais [a, b, c, d] em ordem crescente (a ≤ b ≤ c ≤ d).
      </p>

      {model.variables.length === 0 ? (
        <div className="empty-box">Volte ao passo anterior e crie variáveis primeiro.</div>
      ) : (
        <div className="membership-accordion">
          {model.variables.map((v) => (
            <div key={v.id} className="membership-section">
              <div className="membership-header">
                <h3>
                  {v.name} <span className="badge-type">{v.type === 'input' ? 'Entrada' : 'Saída'}</span>
                </h3>
                <button type="button" className="btn-engine-solid small" onClick={() => handleAddTerm(v.id)}>
                  <Plus size={16} /> Add Conjunto
                </button>
              </div>

              <div className="terms-list">
                {v.terms.length === 0 && <span className="text-muted">Sem conjuntos definidos.</span>}
                {v.terms.map((term, index) => {
                  const trapCheck = validateTrapezoidPoints(term.points, v.min, v.max);
                  return (
                    <div key={term.id} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div className="term-card">
                        <div className="term-name-box">
                          <div className="color-indicator" style={{ backgroundColor: `hsl(${index * 60}, 70%, 50%)` }}></div>
                          <input
                            type="text"
                            value={term.name}
                            onChange={(e) => handleUpdateTerm(v.id, term.id, 'name', e.target.value)}
                            placeholder="Ex: Baixo, Ideal..."
                          />
                        </div>

                        <div className="trap-points">
                          {(['a', 'b', 'c', 'd'] as const).map((letter, ptIdx) => {
                            const idx = ptIdx as 0 | 1 | 2 | 3;
                            const draftKey = `term:${term.id}:${idx}`;
                            return (
                              <div key={letter} className="trap-input">
                                <label>{letter}</label>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={getDraftValue(draftKey, term.points[idx])}
                                  onChange={(e) => handleTermPointChange(v.id, term, idx, e.target.value)}
                                  onBlur={() => clearDraft(draftKey)}
                                />
                              </div>
                            );
                          })}
                          <button type="button" className="btn-icon-danger ml-2" onClick={() => handleRemoveTerm(v.id, term.id)}>
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>

                      {!trapCheck.valid && (
                        <div className="tool-feedback-banner is-error" style={{ marginTop: 0, padding: '0.5rem 0.85rem', fontSize: '0.78rem' }}>
                          <AlertCircle size={14} />
                          <span>{trapCheck.error}</span>
                        </div>
                      )}
                      {trapCheck.valid && trapCheck.warning && (
                        <div className="tool-feedback-banner is-warning" style={{ marginTop: 0, padding: '0.5rem 0.85rem', fontSize: '0.78rem' }}>
                          <AlertTriangle size={14} />
                          <span>{trapCheck.warning}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderStep4 = () => (
    <div className="engine-step-content anim-fade-in">
      <h2>Base de Regras (Mamdani)</h2>
      <p className="engine-subtitle">Crie o cérebro do modelo vinculando as variáveis de entrada com as saídas usando operadores lógicos.</p>

      <button type="button" className="btn-engine-solid mb-4" onClick={handleAddRule}>
        <Plus size={18} /> Nova Regra Lógica
      </button>

      <div className="rules-list">
        {model.rules.length === 0 && <div className="empty-box">Nenhuma regra definida. A matriz de inferência está vazia.</div>}

        {model.rules.map((rule, idx) => (
          <div key={rule.id} className="rule-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="rule-badge">Regra {idx + 1}</div>
              <button type="button" className="btn-icon-danger" onClick={() => handleRemoveRule(rule.id)} title="Excluir regra">
                <Trash2 size={15} />
              </button>
            </div>

            <div className="rule-logic-row">
              <span className="logic-operator">SE</span>

              <div className="rule-conditions">
                {inputs.map((inp, i) => {
                  const selectedTerm = rule.conditions.find((c) => c.varId === inp.id)?.termId || '';
                  return (
                    <div key={inp.id} className="condition-item">
                      <span className="var-label">{inp.name}</span>
                      <span className="logic-is">É</span>
                      <select
                        className="term-select"
                        value={selectedTerm}
                        onChange={(e) => handleUpdateRuleCondition(rule.id, inp.id, e.target.value)}
                      >
                        <option value="">Selecione...</option>
                        {inp.terms.map((t) => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                      {i < inputs.length - 1 && <span className="logic-and">E</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rule-logic-row mt-2">
              <span className="logic-operator then">ENTÃO</span>
              <div className="rule-conclusions">
                {outputs.map((out) => {
                  const selectedOutTerm = rule.conclusion.varId === out.id ? rule.conclusion.termId : '';
                  return (
                    <div key={out.id} className="condition-item">
                      <span className="var-label">{out.name}</span>
                      <span className="logic-is">SERÁ</span>
                      <select
                        className="term-select"
                        value={selectedOutTerm}
                        onChange={(e) => handleUpdateRuleConclusion(rule.id, out.id, e.target.value)}
                      >
                        <option value="">Selecione...</option>
                        {out.terms.map((t) => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rule-weight-row">
              <label>Peso da Regra (0 a 1):</label>
              <input
                type="text"
                inputMode="decimal"
                value={getDraftValue(`rule:${rule.id}:weight`, rule.weight)}
                onChange={(e) => handleRuleWeightChange(rule.id, e.target.value)}
                onBlur={() => clearDraft(`rule:${rule.id}:weight`)}
              />
            </div>

          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <div className="engine-wrapper">
        <div className="engine-container">

          <div className="engine-top-bar">
            <button type="button" className="btn-back-engine" onClick={() => navigate(-1)}>
              <ArrowLeft size={18} /> Voltar
            </button>
            <button type="button" className="btn-save-engine" onClick={handleSaveModel}>
              <Save size={18} /> Salvar Modelo
            </button>
          </div>

          <div className="engine-header-hero">
            <div className="engine-icon-wrapper"><Settings2 size={40} /></div>
            <div className="engine-hero-text">
              <h1>Engine P-Fuzzy</h1>
              <p>Construtor Dinâmico de Sistemas Especialistas e Lógica Nebulosa</p>
            </div>
          </div>

          <div className="engine-layout">

            {/* SIDEBAR WIZARD NAVIGATION */}
            <aside className="engine-sidebar">
              <ul className="wizard-steps">
                <li className={`wizard-step ${activeStep === 1 ? 'active' : ''} ${activeStep > 1 ? 'completed' : ''}`} onClick={() => setActiveStep(1)}>
                  <div className="step-icon"><FileText size={18} /></div>
                  <span>1. Metadados</span>
                </li>
                <li className={`wizard-step ${activeStep === 2 ? 'active' : ''} ${activeStep > 2 ? 'completed' : ''}`} onClick={() => setActiveStep(2)}>
                  <div className="step-icon"><SlidersHorizontal size={18} /></div>
                  <span>2. Variáveis</span>
                </li>
                <li className={`wizard-step ${activeStep === 3 ? 'active' : ''} ${activeStep > 3 ? 'completed' : ''}`} onClick={() => setActiveStep(3)}>
                  <div className="step-icon"><Activity size={18} /></div>
                  <span>3. Conjuntos (MFs)</span>
                </li>
                <li className={`wizard-step ${activeStep === 4 ? 'active' : ''} ${activeStep > 4 ? 'completed' : ''}`} onClick={() => setActiveStep(4)}>
                  <div className="step-icon"><GitMerge size={18} /></div>
                  <span>4. Base de Regras</span>
                </li>
              </ul>
            </aside>

            {/* MAIN CONTENT WIZARD */}
            <main className="engine-main-content">

              <div className="engine-step-container">
                {activeStep === 1 && renderStep1()}
                {activeStep === 2 && renderStep2()}
                {activeStep === 3 && renderStep3()}
                {activeStep === 4 && renderStep4()}
              </div>

              {/* FOOTER WIZARD CONTROLS */}
              <div className="wizard-controls">
                <button
                  type="button"
                  className="btn-wizard prev"
                  disabled={activeStep === 1}
                  onClick={() => setActiveStep((prev) => prev - 1)}
                >
                  <ChevronLeft size={18} /> Anterior
                </button>

                {activeStep < 4 ? (
                  <button
                    type="button"
                    className="btn-wizard next"
                    onClick={() => setActiveStep((prev) => prev + 1)}
                  >
                    Próximo Passo <ChevronRight size={18} />
                  </button>
                ) : (
                  <button type="button" className="btn-wizard finish" onClick={handleSaveModel}>
                    <Save size={18} /> Finalizar Modelo
                  </button>
                )}
              </div>

            </main>

          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default PFuzzyEngine;
