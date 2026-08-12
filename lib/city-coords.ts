/**
 * Coordenadas aproximadas (lat/lng) de cidades brasileiras frequentes.
 * Chave: "cidade|UF" em lowercase sem acentos para lookup flexível.
 */

function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

export function cityKey(city: string, state: string): string {
  return `${stripAccents(city).toLowerCase().trim()}|${state.toUpperCase().trim()}`
}

const COORDS: Record<string, { lat: number; lng: number }> = {
  // SP
  'aracatuba|SP': { lat: -21.2089, lng: -50.4328 },
  'birigui|SP': { lat: -21.2886, lng: -50.3400 },
  'lins|SP': { lat: -21.6727, lng: -49.7525 },
  'penapolis|SP': { lat: -21.4197, lng: -50.0769 },
  'sao jose do rio preto|SP': { lat: -20.8118, lng: -49.3762 },
  'bauru|SP': { lat: -22.3145, lng: -49.0606 },
  'marilia|SP': { lat: -22.2139, lng: -49.9458 },
  'presidente prudente|SP': { lat: -22.1256, lng: -51.3883 },
  'sao paulo|SP': { lat: -23.5505, lng: -46.6333 },
  'campinas|SP': { lat: -22.9056, lng: -47.0608 },
  'santos|SP': { lat: -23.9608, lng: -46.3336 },
  'ribeirao preto|SP': { lat: -21.1704, lng: -47.8103 },
  'sorocaba|SP': { lat: -23.5015, lng: -47.4526 },
  'guarulhos|SP': { lat: -23.4538, lng: -46.5333 },
  'osasco|SP': { lat: -23.5329, lng: -46.7919 },
  'sao bernardo do campo|SP': { lat: -23.6914, lng: -46.5646 },
  'santo andre|SP': { lat: -23.6639, lng: -46.5383 },
  'jundiai|SP': { lat: -23.1857, lng: -46.8978 },
  'piracicaba|SP': { lat: -22.7253, lng: -47.6492 },
  'americana|SP': { lat: -22.7378, lng: -47.3311 },
  'limeira|SP': { lat: -22.5647, lng: -47.4017 },
  'taubate|SP': { lat: -23.0265, lng: -45.5550 },
  'jacarei|SP': { lat: -23.3053, lng: -45.9658 },
  'franca|SP': { lat: -20.5386, lng: -47.4008 },
  'araraquara|SP': { lat: -21.7944, lng: -48.1756 },
  'sao carlos|SP': { lat: -22.0175, lng: -47.8911 },
  'andradina|SP': { lat: -20.8961, lng: -51.3794 },
  'guararapes|SP': { lat: -21.2608, lng: -50.6428 },
  'mirandopolis|SP': { lat: -21.1314, lng: -51.1017 },
  'promissao|SP': { lat: -21.5378, lng: -49.8581 },
  'adamantina|SP': { lat: -21.6856, lng: -51.0728 },
  'dracena|SP': { lat: -21.4825, lng: -51.5328 },
  'tupã|SP': { lat: -21.9347, lng: -50.5136 },
  'tupa|SP': { lat: -21.9347, lng: -50.5136 },
  'assis|SP': { lat: -22.6617, lng: -50.4111 },
  'ourinhos|SP': { lat: -22.9792, lng: -49.8697 },
  'botucatu|SP': { lat: -22.8858, lng: -48.4450 },
  'jau|SP': { lat: -22.2964, lng: -48.5575 },
  'catanduva|SP': { lat: -21.1378, lng: -48.9728 },
  'votuporanga|SP': { lat: -20.4233, lng: -49.9728 },
  'fernandopolis|SP': { lat: -20.2839, lng: -50.2464 },
  'barra bonita|SP': { lat: -22.4906, lng: -48.5581 },
  // Outros estados frequentes
  'rio de janeiro|RJ': { lat: -22.9068, lng: -43.1729 },
  'niteroi|RJ': { lat: -22.8833, lng: -43.1036 },
  'belo horizonte|MG': { lat: -19.9167, lng: -43.9345 },
  'uberlandia|MG': { lat: -18.9186, lng: -48.2772 },
  'curitiba|PR': { lat: -25.4284, lng: -49.2733 },
  'londrina|PR': { lat: -23.3045, lng: -51.1696 },
  'maringa|PR': { lat: -23.4205, lng: -51.9333 },
  'porto alegre|RS': { lat: -30.0346, lng: -51.2177 },
  'florianopolis|SC': { lat: -27.5954, lng: -48.5480 },
  'salvador|BA': { lat: -12.9714, lng: -38.5014 },
  'brasilia|DF': { lat: -15.8267, lng: -47.9218 },
  'goiania|GO': { lat: -16.6869, lng: -49.2648 },
  'fortaleza|CE': { lat: -3.7172, lng: -38.5433 },
  'recife|PE': { lat: -8.0476, lng: -34.8770 },
  'manaus|AM': { lat: -3.1190, lng: -60.0217 },
  'belem|PA': { lat: -1.4558, lng: -48.4902 },
  'cuiaba|MT': { lat: -15.6014, lng: -56.0979 },
  'campo grande|MS': { lat: -20.4697, lng: -54.6201 },
  'vitoria|ES': { lat: -20.3155, lng: -40.3128 },
  'natal|RN': { lat: -5.7945, lng: -35.2110 },
  'joao pessoa|PB': { lat: -7.1195, lng: -34.8450 },
  'maceio|AL': { lat: -9.6658, lng: -35.7350 },
  'aracaju|SE': { lat: -10.9472, lng: -37.0731 },
  'teresina|PI': { lat: -5.0892, lng: -42.8019 },
  'sao luis|MA': { lat: -2.5297, lng: -44.3028 },
  'palmas|TO': { lat: -10.1840, lng: -48.3336 },
  'boa vista|RR': { lat: 2.8235, lng: -60.6758 },
  'macapa|AP': { lat: 0.0349, lng: -51.0694 },
  'rio branco|AC': { lat: -9.9754, lng: -67.8249 },
  'porto velho|RO': { lat: -8.7619, lng: -63.9039 },
}

/** Centróides aproximados por UF (fallback para bolhas sem cidade mapeada). */
export const STATE_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  AC: { lat: -9.02, lng: -70.81 },
  AL: { lat: -9.57, lng: -36.78 },
  AP: { lat: 1.41, lng: -51.77 },
  AM: { lat: -3.47, lng: -65.1 },
  BA: { lat: -13.29, lng: -41.71 },
  CE: { lat: -5.2, lng: -39.53 },
  DF: { lat: -15.78, lng: -47.93 },
  ES: { lat: -19.19, lng: -40.34 },
  GO: { lat: -15.98, lng: -49.86 },
  MA: { lat: -5.42, lng: -45.44 },
  MT: { lat: -12.64, lng: -55.42 },
  MS: { lat: -20.51, lng: -54.54 },
  MG: { lat: -18.1, lng: -44.38 },
  PA: { lat: -3.79, lng: -52.48 },
  PB: { lat: -7.28, lng: -36.72 },
  PR: { lat: -24.89, lng: -51.55 },
  PE: { lat: -8.38, lng: -37.86 },
  PI: { lat: -6.6, lng: -42.28 },
  RJ: { lat: -22.25, lng: -42.66 },
  RN: { lat: -5.81, lng: -36.59 },
  RS: { lat: -30.17, lng: -53.5 },
  RO: { lat: -10.83, lng: -63.34 },
  RR: { lat: 1.99, lng: -61.33 },
  SC: { lat: -27.45, lng: -50.95 },
  SP: { lat: -22.19, lng: -48.79 },
  SE: { lat: -10.57, lng: -37.45 },
  TO: { lat: -9.46, lng: -48.26 },
}

export function getCityCoords(
  city: string,
  state: string
): { lat: number; lng: number } | null {
  if (!city || !state) return null
  const key = cityKey(city, state)
  if (COORDS[key]) return COORDS[key]
  // Fallback: centróide do estado com pequeno offset determinístico
  const centroid = STATE_CENTROIDS[state.toUpperCase()]
  if (!centroid) return null
  const hash = stripAccents(city)
    .split('')
    .reduce((acc, c) => acc + c.charCodeAt(0), 0)
  return {
    lat: centroid.lat + ((hash % 20) - 10) * 0.08,
    lng: centroid.lng + ((hash % 17) - 8) * 0.1,
  }
}
