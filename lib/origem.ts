const MAX_ORIGEM_LENGTH = 120

/** Sanitiza origem da URL/query. Retorna null se vazia. */
export function sanitizeOrigem(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null
  const value = String(raw).trim().toLowerCase().slice(0, MAX_ORIGEM_LENGTH)
  if (!value) return null
  // Remove caracteres de controle e espaços excessivos
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, '-')
  return cleaned || null
}

export function origemOrDefault(raw: unknown): string {
  return sanitizeOrigem(raw) || 'sem_origem'
}
