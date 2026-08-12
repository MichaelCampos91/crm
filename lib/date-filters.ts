import {
  startOfMonth,
  startOfYear,
  endOfMonth,
  startOfWeek,
  subMonths,
  subYears,
  startOfDay,
  endOfDay,
} from 'date-fns'

export type PeriodFilterType =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'last_quarter'
  | 'last_semester'
  | 'this_year'
  | 'last_12_months'
  | 'period'

export function getDatesFromPeriodFilter(filterType: PeriodFilterType): {
  startDate: Date
  endDate: Date
} {
  const today = new Date()
  const endDate = endOfDay(today)

  switch (filterType) {
    case 'today':
      return { startDate: startOfDay(today), endDate }
    case 'this_week':
      return {
        startDate: startOfWeek(today, { weekStartsOn: 1 }),
        endDate,
      }
    case 'this_month':
      return { startDate: startOfMonth(today), endDate }
    case 'last_month': {
      const ref = subMonths(today, 1)
      return {
        startDate: startOfMonth(ref),
        endDate: endOfMonth(ref),
      }
    }
    case 'last_quarter':
      return {
        startDate: startOfDay(subMonths(today, 3)),
        endDate,
      }
    case 'last_semester':
      return {
        startDate: startOfDay(subMonths(today, 6)),
        endDate,
      }
    case 'this_year':
      return { startDate: startOfYear(today), endDate }
    case 'last_12_months':
      return {
        startDate: startOfDay(subYears(today, 1)),
        endDate,
      }
    case 'period':
    default:
      return { startDate: startOfMonth(today), endDate }
  }
}

export function getPeriodFilterLabel(filterType: PeriodFilterType): string {
  const labels: Record<PeriodFilterType, string> = {
    today: 'Hoje',
    this_week: 'Esta Semana',
    this_month: 'Este Mês',
    last_month: 'Mês Passado',
    last_quarter: 'Último Trimestre',
    last_semester: 'Último Semestre',
    this_year: 'Este Ano',
    last_12_months: 'Últimos 12 Meses',
    period: 'Período Personalizado',
  }
  return labels[filterType] || 'Selecione um período'
}

export const PERIOD_FILTER_OPTIONS: { value: PeriodFilterType; label: string }[] = [
  { value: 'today', label: 'Hoje' },
  { value: 'this_week', label: 'Esta Semana' },
  { value: 'this_month', label: 'Este Mês' },
  { value: 'last_month', label: 'Mês Passado' },
  { value: 'last_quarter', label: 'Último Trimestre' },
  { value: 'last_semester', label: 'Último Semestre' },
  { value: 'this_year', label: 'Este Ano' },
  { value: 'last_12_months', label: 'Últimos 12 Meses' },
  { value: 'period', label: 'Período Personalizado' },
]
