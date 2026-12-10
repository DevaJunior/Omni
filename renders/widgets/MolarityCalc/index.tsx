import React, { useState } from 'react';
import { ArrowLeft, Calculator, Info, RefreshCw, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Footer from '../../../renders/menus/Footer';
import {
  formatScientificValue,
  parseScientificNumber,
  sanitizeNumericInput,
  validateNonNegativeQuantity,
} from '../../../src/utils/labValidation';
import './styles.css';

type CalcMode = 'mass' | 'volume' | 'concentration';

const MolarityCalc: React.FC = () => {
  const navigate = useNavigate();

  const [mode, setMode] = useState<CalcMode>('mass');
  const [mass, setMass] = useState('');
  const [volume, setVolume] = useState('');
  const [molarMass, setMolarMass] = useState('');
  const [concentration, setConcentration] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePositiveInput = (setter: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setter(sanitizeNumericInput(e.target.value, { allowNegative: false, allowDecimal: true }));
    if (errorMsg) setErrorMsg(null);
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResult(null);

    const m = parseScientificNumber(mass);
    const v = parseScientificNumber(volume);
    const mm = parseScientificNumber(molarMass);
    const c = parseScientificNumber(concentration);

    const mmCheck = validateNonNegativeQuantity(mm, 'Massa Molar (MM)', { strictPositive: true });
    if (!mmCheck.valid) {
      setErrorMsg(mmCheck.error || 'Massa Molar inválida.');
      return;
    }

    if (mode === 'mass') {
      const cCheck = validateNonNegativeQuantity(c, 'Concentração Molar (C)', { strictPositive: true });
      if (!cCheck.valid) return setErrorMsg(cCheck.error!);
      const vCheck = validateNonNegativeQuantity(v, 'Volume da Solução (V)', { strictPositive: true });
      if (!vCheck.valid) return setErrorMsg(vCheck.error!);

      const calcMass = c! * v! * mm!;
      if (!Number.isFinite(calcMass)) {
        return setErrorMsg('Resultado fora dos limites numéricos suportados.');
      }
      setResult(`${formatScientificValue(calcMass, 4)} g`);
    } else if (mode === 'volume') {
      const mCheck = validateNonNegativeQuantity(m, 'Massa do Soluto (m)', { strictPositive: true });
      if (!mCheck.valid) return setErrorMsg(mCheck.error!);
      const cCheck = validateNonNegativeQuantity(c, 'Concentração Molar (C)', { strictPositive: true });
      if (!cCheck.valid) return setErrorMsg(cCheck.error!);

      const calcVol = m! / (c! * mm!);
      if (!Number.isFinite(calcVol)) {
        return setErrorMsg('Resultado fora dos limites numéricos suportados.');
      }
      setResult(`${formatScientificValue(calcVol, 4)} L`);
    } else {
      const mCheck = validateNonNegativeQuantity(m, 'Massa do Soluto (m)', { strictPositive: true });
      if (!mCheck.valid) return setErrorMsg(mCheck.error!);
      const vCheck = validateNonNegativeQuantity(v, 'Volume da Solução (V)', { strictPositive: true });
      if (!vCheck.valid) return setErrorMsg(vCheck.error!);

      const calcConc = m! / (mm! * v!);
      if (!Number.isFinite(calcConc)) {
        return setErrorMsg('Resultado fora dos limites numéricos suportados.');
      }
      setResult(`${formatScientificValue(calcConc, 4)} mol/L`);
    }
  };

  const handleClear = () => {
    setMass('');
    setVolume('');
    setMolarMass('');
    setConcentration('');
    setResult(null);
    setErrorMsg(null);
  };

  return (
    <>
      <div className="tool-page-wrapper">
        <div className="tool-container">

          <button className="tool-btn-back" onClick={() => navigate(-1)}>
            <ArrowLeft size={18} />
            Voltar
          </button>

          <div className="tool-grid-layout">

            {/* Coluna Principal: Calculadora */}
            <div className="tool-main-panel">
              <div className="tool-header">
                <div className="tool-icon-large">
                  <Calculator size={32} />
                </div>
                <div>
                  <h1>Calculadora de Molaridade</h1>
                  <p>Determine a massa, volume ou concentração para o preparo de soluções químicas.</p>
                </div>
              </div>

              <div className="tool-card-content">
                <div className="tool-mode-selector">
                  <label>O que você deseja calcular?</label>
                  <div className="tool-radio-group">
                    <label className={`tool-radio-label ${mode === 'mass' ? 'active' : ''}`}>
                      <input type="radio" name="mode" checked={mode === 'mass'} onChange={() => { setMode('mass'); handleClear(); }} />
                      Massa (g)
                    </label>
                    <label className={`tool-radio-label ${mode === 'volume' ? 'active' : ''}`}>
                      <input type="radio" name="mode" checked={mode === 'volume'} onChange={() => { setMode('volume'); handleClear(); }} />
                      Volume (L)
                    </label>
                    <label className={`tool-radio-label ${mode === 'concentration' ? 'active' : ''}`}>
                      <input type="radio" name="mode" checked={mode === 'concentration'} onChange={() => { setMode('concentration'); handleClear(); }} />
                      Concentração (mol/L)
                    </label>
                  </div>
                </div>

                <form className="tool-form" onSubmit={handleCalculate} noValidate>

                  {mode !== 'mass' && (
                    <div className="tool-input-group">
                      <label>Massa do Soluto (m)</label>
                      <div className="tool-input-wrapper">
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="Ex: 5.844"
                          value={mass}
                          onChange={handlePositiveInput(setMass)}
                          required
                        />
                        <span className="tool-unit">g</span>
                      </div>
                    </div>
                  )}

                  <div className="tool-input-group">
                    <label>Massa Molar (MM)</label>
                    <div className="tool-input-wrapper">
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="Ex: 58.44"
                        value={molarMass}
                        onChange={handlePositiveInput(setMolarMass)}
                        required
                      />
                      <span className="tool-unit">g/mol</span>
                    </div>
                  </div>

                  {mode !== 'volume' && (
                    <div className="tool-input-group">
                      <label>Volume da Solução (V)</label>
                      <div className="tool-input-wrapper">
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="Ex: 0.5"
                          value={volume}
                          onChange={handlePositiveInput(setVolume)}
                          required
                        />
                        <span className="tool-unit">L</span>
                      </div>
                    </div>
                  )}

                  {mode !== 'concentration' && (
                    <div className="tool-input-group">
                      <label>Concentração Molar (C)</label>
                      <div className="tool-input-wrapper">
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="Ex: 0.2"
                          value={concentration}
                          onChange={handlePositiveInput(setConcentration)}
                          required
                        />
                        <span className="tool-unit">mol/L</span>
                      </div>
                    </div>
                  )}

                  <div className="tool-actions">
                    <button type="button" className="tool-btn-secondary" onClick={handleClear}>
                      <RefreshCw size={18} /> Limpar
                    </button>
                    <button type="submit" className="tool-btn-primary">
                      Calcular Resultado
                    </button>
                  </div>
                </form>

                {errorMsg && (
                  <div className="tool-feedback-banner is-error" role="alert">
                    <AlertCircle size={18} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {result && (
                  <div className="tool-result-box">
                    <span>Resultado Calculado:</span>
                    <strong>{result}</strong>
                  </div>
                )}

              </div>
            </div>

            {/* Coluna Lateral: Informações Adicionais */}
            <aside className="tool-sidebar-panel">
              <div className="tool-info-card">
                <h3><Info size={18} /> Sobre a Fórmula</h3>
                <p>A molaridade (M) ou concentração em quantidade de matéria indica a relação entre a massa do soluto, sua massa molar e o volume final da solução.</p>
                <div className="tool-formula-box">
                  <strong>C = m / (MM × V)</strong>
                </div>
                <ul className="tool-info-list">
                  <li><strong>C:</strong> Concentração (mol/L) — estritamente &gt; 0</li>
                  <li><strong>m:</strong> Massa do soluto (g) — estritamente &gt; 0</li>
                  <li><strong>MM:</strong> Massa molar (g/mol) — estritamente &gt; 0</li>
                  <li><strong>V:</strong> Volume da solução (L) — estritamente &gt; 0</li>
                </ul>
              </div>
            </aside>

          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default MolarityCalc;
