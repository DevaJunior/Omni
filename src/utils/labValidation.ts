export interface ValidationResult {
  valid: boolean;
  error?: string;
  warning?: string;
}

/**
 * Converte texto numérico aceitando ponto ou vírgula como separador decimal.
 * Retorna null se vazio, inválido ou não finito (NaN / Infinity).
 */
export function parseScientificNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned || cleaned === '-' || cleaned === '+' || cleaned === '.' || cleaned === '-.') {
    return null;
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return num;
}

/**
 * Mantém a digitação fluida (permite "", "-", "-0.", vírgula ou ponto)
 * bloqueando caracteres alfabéticos indevidos (exceto notação científica e/E se habilitada).
 */
export function sanitizeNumericInput(
  raw: string,
  options: { allowNegative?: boolean; allowDecimal?: boolean } = {}
): string {
  const { allowNegative = true, allowDecimal = true } = options;
  let value = raw.replace(/\s+/g, '');

  // Permite apenas dígitos, sinal negativo (opcional) e separador decimal (opcional)
  const allowedPattern = allowNegative
    ? allowDecimal
      ? /[^0-9.,-]/g
      : /[^0-9-]/g
    : allowDecimal
      ? /[^0-9.,]/g
      : /[^0-9]/g;

  value = value.replace(allowedPattern, '');

  // Garante sinal negativo apenas no início
  if (allowNegative) {
    const isNeg = value.startsWith('-');
    value = value.replace(/-/g, '');
    if (isNeg) value = '-' + value;
  }

  // Garante no máximo um separador decimal (. ou ,)
  if (allowDecimal) {
    let seenSep = false;
    let out = '';
    for (const ch of value) {
      if (ch === '.' || ch === ',') {
        if (!seenSep) {
          out += ch;
          seenSep = true;
        }
      } else {
        out += ch;
      }
    }
    value = out;
  }

  return value;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function formatScientificValue(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return '—';
  const normalized = Object.is(value, -0) ? 0 : value;
  const abs = Math.abs(normalized);

  if (abs > 0 && (abs < Math.pow(10, -maxDecimals) || abs >= 1e9)) {
    return normalized.toExponential(4);
  }
  return normalized.toFixed(maxDecimals).replace(/\.?0+$/, '') || '0';
}

/**
 * Valida grandezas estritamente positivas ou não-negativas (massa, volume, concentração, etc.).
 */
export function validateNonNegativeQuantity(
  value: number | null,
  label: string,
  options: { strictPositive?: boolean } = {}
): ValidationResult {
  const { strictPositive = true } = options;

  if (value === null) {
    return { valid: false, error: `Informe um valor numérico válido para ${label}.` };
  }
  if (value < 0) {
    return { valid: false, error: `${label} não pode ser negativo.` };
  }
  if (strictPositive && value === 0) {
    return { valid: false, error: `${label} deve ser maior que zero.` };
  }
  return { valid: true };
}

/**
 * Valida temperatura respeitando o zero absoluto em °C, °F e K.
 * Valores negativos são totalmente permitidos em °C (≥ -273,15) e °F (≥ -459,67).
 */
export function validateTemperature(value: number, unit: 'c' | 'f' | 'k'): ValidationResult {
  if (!Number.isFinite(value)) {
    return { valid: false, error: 'Insira uma temperatura numérica válida.' };
  }

  const limits: Record<'c' | 'f' | 'k', { min: number; label: string }> = {
    c: { min: -273.15, label: '-273,15 °C (zero absoluto)' },
    f: { min: -459.67, label: '-459,67 °F (zero absoluto)' },
    k: { min: 0, label: '0 K (zero absoluto)' },
  };

  const { min, label } = limits[unit];
  if (value < min - 1e-9) {
    return {
      valid: false,
      error: `Temperatura fisicamente impossível: o limite mínimo é ${label}.`,
    };
  }

  return { valid: true };
}

/**
 * Valida pressão: aceita valores negativos como pressão manométrica/vácuo relativo,
 * emitindo um aviso científico informativo.
 */
export function validatePressure(value: number): ValidationResult {
  if (!Number.isFinite(value)) {
    return { valid: false, error: 'Insira um valor numérico válido para pressão.' };
  }
  if (value < 0) {
    return {
      valid: true,
      warning:
        'Valor negativo detectado: interpretado como pressão manométrica (vácuo relativo). Na escala de pressão absoluta, o mínimo é 0.',
    };
  }
  return { valid: true };
}

/**
 * Valida universo de variável fuzzy (permite negativos livremente, exige min < max).
 */
export function validateFuzzyUniverse(min: number, max: number): ValidationResult {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { valid: false, error: 'Defina valores numéricos finitos para Mínimo e Máximo.' };
  }
  if (min >= max) {
    return { valid: false, error: 'O valor Mínimo deve ser estritamente menor que o Máximo.' };
  }
  return { valid: true };
}

/**
 * Valida pontos trapezoidais [a, b, c, d] permitindo negativos.
 * Exige ordem monotônica a ≤ b ≤ c ≤ d e alerta se sair do universo [min, max].
 */
export function validateTrapezoidPoints(
  points: [number, number, number, number],
  min: number,
  max: number
): ValidationResult {
  const [a, b, c, d] = points;
  if (![a, b, c, d].every(Number.isFinite)) {
    return { valid: false, error: 'Todos os pontos [a, b, c, d] devem ser números válidos.' };
  }
  if (!(a <= b && b <= c && c <= d)) {
    return {
      valid: false,
      error: 'Os pontos do trapézio devem seguir a ordem a ≤ b ≤ c ≤ d.',
    };
  }
  if (Number.isFinite(min) && Number.isFinite(max) && (a < min || d > max)) {
    return {
      valid: true,
      warning: `Pontos fora do universo definido [${min}, ${max}].`,
    };
  }
  return { valid: true };
}
