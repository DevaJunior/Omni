import React, { useState, useEffect } from 'react';
import { ArrowLeft, Timer, Play, Pause, RotateCcw, Trash2, Plus, BellRing, Info, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './styles.css';
import Footer from '../../menus/Footer';
import { clamp, sanitizeNumericInput } from '../../../src/utils/labValidation';

type TimerItem = {
  id: string;
  name: string;
  initialSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  isFinished: boolean;
};

const LabTimer: React.FC = () => {
  const navigate = useNavigate();

  const [timers, setTimers] = useState<TimerItem[]>([]);
  const [newName, setNewName] = useState('');
  const [newHours, setNewHours] = useState('');
  const [newMinutes, setNewMinutes] = useState('');
  const [newSeconds, setNewSeconds] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimers(prevTimers =>
        prevTimers.map(timer => {
          if (timer.isRunning && timer.remainingSeconds > 0) {
            const nextRemaining = timer.remainingSeconds - 1;
            if (nextRemaining === 0) {
              return { ...timer, remainingSeconds: 0, isRunning: false, isFinished: true };
            }
            return { ...timer, remainingSeconds: nextRemaining };
          }
          return timer;
        })
      );
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const formatTime = (totalSeconds: number) => {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = safe % 60;

    if (h > 0) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const calculateProgress = (remaining: number, total: number) => {
    if (total <= 0) return 0;
    return clamp(((total - remaining) / total) * 100, 0, 100);
  };

  const handleTimePartChange = (setter: (v: string) => void, max: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = sanitizeNumericInput(e.target.value, { allowNegative: false, allowDecimal: false });
    if (!digits) {
      setter('');
      setErrorMsg(null);
      return;
    }
    const parsed = parseInt(digits, 10);
    if (Number.isNaN(parsed)) return;
    setter(String(clamp(parsed, 0, max)));
    if (errorMsg) setErrorMsg(null);
  };

  const handleAddTimer = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const h = clamp(parseInt(newHours || '0', 10) || 0, 0, 99);
    const m = clamp(parseInt(newMinutes || '0', 10) || 0, 0, 59);
    const s = clamp(parseInt(newSeconds || '0', 10) || 0, 0, 59);

    const totalSeconds = (h * 3600) + (m * 60) + s;

    if (totalSeconds <= 0) {
      setErrorMsg('Defina uma duração maior que 00:00:00 antes de adicionar o cronômetro.');
      return;
    }

    const newTimer: TimerItem = {
      id: Date.now().toString(),
      name: newName.trim().slice(0, 60) || `Timer ${timers.length + 1}`,
      initialSeconds: totalSeconds,
      remainingSeconds: totalSeconds,
      isRunning: false,
      isFinished: false
    };

    setTimers([...timers, newTimer]);
    setNewName('');
    setNewHours('');
    setNewMinutes('');
    setNewSeconds('');
  };

  const toggleTimer = (id: string) => {
    setTimers(timers.map(t => {
      if (t.id === id && !t.isFinished) {
        return { ...t, isRunning: !t.isRunning };
      }
      return t;
    }));
  };

  const resetTimer = (id: string) => {
    setTimers(timers.map(t => {
      if (t.id === id) {
        return { ...t, remainingSeconds: t.initialSeconds, isRunning: false, isFinished: false };
      }
      return t;
    }));
  };

  const deleteTimer = (id: string) => {
    setTimers(timers.filter(t => t.id !== id));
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

            {/* Coluna Principal: Lista de Cronômetros */}
            <div className="tool-main-panel">
              <div className="tool-header">
                <div className="tool-icon-large amber-theme">
                  <Timer size={32} />
                </div>
                <div>
                  <h1>Cronômetro Múltiplo</h1>
                  <p>Acompanhe simultaneamente o tempo de incubações, reações e processos de bancada.</p>
                </div>
              </div>

              <div className="tool-card-content">

                {/* Formulário de Adição */}
                <form className="timer-add-form" onSubmit={handleAddTimer} noValidate>
                  <div className="timer-input-name">
                    <label>Rótulo (Ex: PCR Amostra A)</label>
                    <input
                      type="text"
                      maxLength={60}
                      placeholder="Nome do processo..."
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                    />
                  </div>

                  <div className="timer-input-time-group">
                    <div className="timer-time-box">
                      <label>Horas</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={newHours}
                        onChange={handleTimePartChange(setNewHours, 99)}
                        placeholder="00"
                      />
                    </div>
                    <span className="time-separator">:</span>
                    <div className="timer-time-box">
                      <label>Min</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={newMinutes}
                        onChange={handleTimePartChange(setNewMinutes, 59)}
                        placeholder="00"
                      />
                    </div>
                    <span className="time-separator">:</span>
                    <div className="timer-time-box">
                      <label>Seg</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={newSeconds}
                        onChange={handleTimePartChange(setNewSeconds, 59)}
                        placeholder="00"
                      />
                    </div>
                    <button type="submit" className="tool-btn-primary btn-amber btn-add-timer" title="Adicionar cronômetro">
                      <Plus size={20} />
                    </button>
                  </div>
                </form>

                {errorMsg && (
                  <div className="tool-feedback-banner is-error" role="alert">
                    <AlertCircle size={18} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <hr className="timer-divider" />

                {/* Lista Ativa de Cronômetros */}
                <div className="timers-list-container">
                  {timers.length === 0 ? (
                    <div className="timers-empty-state">
                      <Timer size={40} />
                      <p>Nenhum cronômetro ativo.<br />Adicione um acima para começar.</p>
                    </div>
                  ) : (
                    timers.map(timer => (
                      <div key={timer.id} className={`timer-item-card ${timer.isFinished ? 'timer-finished' : ''}`}>

                        <div className="timer-info">
                          <h4>{timer.name}</h4>
                          <span className="timer-original-time">Original: {formatTime(timer.initialSeconds)}</span>
                        </div>

                        <div className="timer-display-area">
                          <div className={`timer-countdown ${timer.isFinished ? 'blinking' : ''}`}>
                            {timer.isFinished && <BellRing size={24} className="ring-icon" />}
                            {formatTime(timer.remainingSeconds)}
                          </div>

                          <div className="timer-progress-bar-bg">
                            <div
                              className="timer-progress-bar-fill"
                              style={{ width: `${calculateProgress(timer.remainingSeconds, timer.initialSeconds)}%` }}
                            ></div>
                          </div>
                        </div>

                        <div className="timer-controls">
                          {!timer.isFinished && (
                            <button
                              className={`ctrl-btn ${timer.isRunning ? 'btn-pause' : 'btn-play'}`}
                              onClick={() => toggleTimer(timer.id)}
                              title={timer.isRunning ? "Pausar" : "Iniciar"}
                            >
                              {timer.isRunning ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
                            </button>
                          )}
                          <button className="ctrl-btn btn-reset" onClick={() => resetTimer(timer.id)} title="Zerar">
                            <RotateCcw size={18} />
                          </button>
                          <button className="ctrl-btn btn-delete" onClick={() => deleteTimer(timer.id)} title="Excluir">
                            <Trash2 size={18} />
                          </button>
                        </div>

                      </div>
                    ))
                  )}
                </div>

              </div>
            </div>

            {/* Coluna Lateral: Informações */}
            <aside className="tool-sidebar-panel">
              <div className="tool-info-card">
                <h3><Info size={18} /> Como utilizar</h3>
                <p>Configure múltiplos cronômetros para acompanhar processos paralelos na sua bancada sem depender de aparelhos externos.</p>
                <ul className="tool-info-list timer-tips">
                  <li><strong>1. Nomeie:</strong> Dê um nome claro (ex: "Centrífuga 1").</li>
                  <li><strong>2. Configure:</strong> Insira horas (0–99), minutos (0–59) e segundos (0–59).</li>
                  <li><strong>3. Inicie:</strong> Adicione à lista e clique no ícone de Play (<Play size={14} />).</li>
                </ul>
                <div className="info-alert alert-amber">
                  <BellRing size={16} />
                  <small>Quando o tempo zerar, o card piscará indicando que o processo foi concluído.</small>
                </div>
              </div>
            </aside>

          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default LabTimer;
