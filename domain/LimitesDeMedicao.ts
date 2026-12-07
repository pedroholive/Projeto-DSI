/** Faixas plausíveis aceitas no registro; valores fora delas são tratados como erro de digitação. */
export const LIMITES_MEDICAO = {
  glicemia: { min: 20, max: 600 },
  sistolica: { min: 60, max: 260 },
  diastolica: { min: 30, max: 160 },
} as const;

/** Retorna a mensagem de erro (ou null) para o texto digitado; vazio não é erro. */
export function erroGlicemia(texto: string): string | null {
  if (!texto.trim()) return null;
  const v = Number(texto.replace(',', '.'));
  const { min, max } = LIMITES_MEDICAO.glicemia;
  if (!Number.isFinite(v) || v < min || v > max) return `Valor improvável. Informe entre ${min} e ${max} mg/dL.`;
  return null;
}

export function erroSistolica(texto: string): string | null {
  if (!texto.trim()) return null;
  const v = Number(texto);
  const { min, max } = LIMITES_MEDICAO.sistolica;
  if (!Number.isInteger(v) || v < min || v > max) return `Sistólica improvável. Informe entre ${min} e ${max} mmHg.`;
  return null;
}

export function erroDiastolica(texto: string, sistolica = ''): string | null {
  if (!texto.trim()) return null;
  const v = Number(texto);
  const { min, max } = LIMITES_MEDICAO.diastolica;
  if (!Number.isInteger(v) || v < min || v > max) return `Diastólica improvável. Informe entre ${min} e ${max} mmHg.`;
  if (sistolica.trim() && Number(sistolica) <= v) return 'A diastólica deve ser menor que a sistólica.';
  return null;
}
