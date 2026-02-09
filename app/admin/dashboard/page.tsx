"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DatePicker } from "@/components/ui/DatePicker"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { CalendarIcon, Users, MapPin, Activity, AlertCircle, CheckCircle2, Loader2, BarChart3, Calculator, Instagram, Calendar, TrendingUp, Percent } from "lucide-react"
import { metricsApi, systemApi } from "@/lib/api"
import { format, parseISO, startOfMonth, startOfYear, subMonths, endOfMonth } from "date-fns"
import { ptBR } from "date-fns/locale"
import { LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts"

const CLIENT_TYPE_LABELS: Record<string, string> = {
  decoradora_profissional: "Decoradora Profissional",
  pegue_monte: "Pegue & Monte",
  propria_decoracao: "Própria Decoração",
}

const CLIENT_TYPE_COLORS: Record<string, string> = {
  decoradora_profissional: "#3b82f6",
  pegue_monte: "#10b981",
  propria_decoracao: "#f59e0b",
}

type FilterType = 'period' | 'this_year' | 'this_month' | 'last_month' | 'last_n'

// Função para calcular datas baseadas no filtro
function getDatesFromFilter(filterType: FilterType, lastN?: number, unit?: 'days' | 'months'): { startDate: Date, endDate: Date } {
  const today = new Date()
  const endDate = new Date(today)
  
  switch (filterType) {
    case 'this_month':
      return {
        startDate: startOfMonth(today),
        endDate: today
      }
    case 'this_year':
      return {
        startDate: startOfYear(today),
        endDate: today
      }
    case 'last_month':
      const lastMonthStart = startOfMonth(subMonths(today, 1))
      const lastMonthEnd = endOfMonth(subMonths(today, 1))
      return {
        startDate: lastMonthStart,
        endDate: lastMonthEnd
      }
    case 'last_n':
      const start = new Date(today)
      if (unit === 'days') {
        start.setDate(start.getDate() - (lastN || 7))
      } else {
        start.setMonth(start.getMonth() - (lastN || 1))
      }
      return { startDate: start, endDate: today }
    default:
      return { startDate: today, endDate: today }
  }
}

// Função para obter texto do botão de filtro
function getFilterButtonText(filterType: FilterType, lastN?: number, unit?: 'days' | 'months'): string {
  switch (filterType) {
    case 'period': return 'Período Personalizado'
    case 'this_year': return 'Este Ano'
    case 'this_month': return 'Este Mês'
    case 'last_month': return 'Mês Passado'
    case 'last_n': return `Últimos ${lastN} ${unit === 'days' ? 'Dias' : 'Meses'}`
    default: return 'Selecione um período'
  }
}

// Função para calcular agrupamento automático baseado no período
function getAutoGroupBy(startDate: Date, endDate: Date): 'day' | 'week' | 'month' {
  const diffTime = Math.abs(endDate.getTime() - startDate.getTime())
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  
  if (diffDays <= 7) return 'day'
  if (diffDays <= 90) return 'week'
  return 'month'
}

// Função para formatar data conforme agrupamento
function formatDateByGroup(date: string, groupBy: string): string {
  try {
    const parsed = parseISO(date)
    switch (groupBy) {
      case 'day':
        return format(parsed, "dd/MM", { locale: ptBR })
      case 'week':
        return format(parsed, "dd/MM", { locale: ptBR })
      case 'month':
        return format(parsed, "MMM", { locale: ptBR })
      default:
        return format(parsed, "dd/MM", { locale: ptBR })
    }
  } catch {
    return date
  }
}

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<any>(null)
  const [locations, setLocations] = useState<any>(null)
  const [systemStatus, setSystemStatus] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filterType, setFilterType] = useState<FilterType>('this_month')
  const [lastNValue, setLastNValue] = useState<number>(7)
  const [lastNUnit, setLastNUnit] = useState<'days' | 'months'>('days')
  const [startDate, setStartDate] = useState<Date | undefined>(() => {
    const dates = getDatesFromFilter('this_month')
    return dates.startDate
  })
  const [endDate, setEndDate] = useState<Date | undefined>(() => {
    const dates = getDatesFromFilter('this_month')
    return dates.endDate
  })

  // Atualizar datas quando o filtro muda
  useEffect(() => {
    if (filterType !== 'period') {
      const dates = getDatesFromFilter(filterType, lastNValue, lastNUnit)
      setStartDate(dates.startDate)
      setEndDate(dates.endDate)
    }
  }, [filterType, lastNValue, lastNUnit])

  const loadMetrics = async () => {
    setLoading(true)
    setError(null)
    try {
      const params: any = {}
      if (startDate && endDate) {
        params.start_date = format(startDate, "yyyy-MM-dd")
        params.end_date = format(endDate, "yyyy-MM-dd")
        params.group_by = getAutoGroupBy(startDate, endDate)
      }
      const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined
      if (tz) params.timezone = tz
      
      const [metricsData, locationsData, statusData] = await Promise.all([
        metricsApi.leads(params),
        metricsApi.locations(),
        systemApi.status(),
      ])
      setMetrics(metricsData)
      setLocations(locationsData)
      setSystemStatus(statusData)
    } catch (err) {
      console.error("Erro ao carregar métricas:", err)
      setError("Falha ao carregar métricas. Verifique se está logado e tente novamente.")
      setMetrics(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMetrics()
  }, [startDate, endDate])

  if (loading && !metrics && !error) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {error && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <p className="text-sm font-medium text-destructive">{error}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadMetrics()}
              className="shrink-0"
            >
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Dashboard</h2>
          <p className="text-muted-foreground">Visão geral do sistema e métricas</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={filterType} onValueChange={(value: FilterType) => setFilterType(value)}>
            <SelectTrigger className="w-[200px]">
              <SelectValue>
                {getFilterButtonText(filterType, lastNValue, lastNUnit)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="this_month">Este Mês</SelectItem>
              <SelectItem value="this_year">Este Ano</SelectItem>
              <SelectItem value="last_month">Mês Passado</SelectItem>
              <SelectItem value="last_n">Últimos N dias/meses</SelectItem>
              <SelectItem value="period">Período Personalizado</SelectItem>
            </SelectContent>
          </Select>
          
          {filterType === 'last_n' && (
            <>
              <Input
                type="number"
                min="1"
                value={lastNValue}
                onChange={(e) => setLastNValue(parseInt(e.target.value) || 7)}
                className="w-20"
              />
              <Select value={lastNUnit} onValueChange={(value: 'days' | 'months') => setLastNUnit(value)}>
                <SelectTrigger className="w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="days">Dias</SelectItem>
                  <SelectItem value="months">Meses</SelectItem>
                </SelectContent>
              </Select>
            </>
          )}
          
          {filterType === 'period' && (
            <>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "dd/MM/yyyy") : "Data inicial"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <DatePicker
                    date={startDate}
                    onDateChange={setStartDate}
                    disablePastDates={false}
                  />
                </PopoverContent>
              </Popover>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate ? format(endDate, "dd/MM/yyyy") : "Data final"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <DatePicker
                    date={endDate}
                    onDateChange={setEndDate}
                    disablePastDates={false}
                  />
                </PopoverContent>
              </Popover>
            </>
          )}
        </div>
      </div>

      <Tabs defaultValue="charts" className="w-full">
        <TabsList>
          <TabsTrigger value="charts" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Gráficos
          </TabsTrigger>
          <TabsTrigger value="metrics" className="flex items-center gap-2">
            <Calculator className="h-4 w-4" />
            Métricas
          </TabsTrigger>
        </TabsList>

        <TabsContent value="charts" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Distribuição por Dia da Semana */}
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>Distribuição por Dia da Semana</CardTitle>
                <CardDescription>Leads cadastrados por dia da semana</CardDescription>
              </CardHeader>
              <CardContent>
                {metrics?.by_day_of_week && metrics.by_day_of_week.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={metrics.by_day_of_week}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis 
                        dataKey="day_name_short" 
                        className="text-xs"
                        tick={{ fill: 'currentColor' }}
                      />
                      <YAxis 
                        className="text-xs"
                        tick={{ fill: 'currentColor' }}
                        domain={[0, 'auto']}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--background))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '6px'
                        }}
                        formatter={(value?: number) => [
                          typeof value === 'number' ? value : 0,
                          'Leads'
                        ]}
                        labelFormatter={(label, payload) => `Dia: ${typeof label === "string" ? label : ""}`}
                      />
                      <Bar 
                        dataKey="count" 
                        fill="#3b82f6" 
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground py-8 text-center">
                    Nenhum dado disponível.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Distribuição por Tipo de Cliente */}
            <Card>
              <CardHeader>
                <CardTitle>Distribuição por Tipo</CardTitle>
                <CardDescription>Leads por tipo de cliente</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {metrics?.by_type && metrics.by_type.length > 0 ? (
                  <div className="w-full h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                        <Pie
                          data={metrics.by_type.map((item: any) => ({
                            name: CLIENT_TYPE_LABELS[item.client_type] || item.client_type,
                            value: item.count
                          }))}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) => {
                            if (!percent || percent < 0.05) return null
                            const percentValue = (percent * 100).toFixed(0)
                            return `${name}: ${percentValue}%`
                          }}
                          outerRadius={110}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {metrics.by_type.map((item: any, index: number) => (
                            <Cell key={`cell-${index}`} fill={CLIENT_TYPE_COLORS[item.client_type] || "#6b7280"} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: 'hsl(var(--background))',
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '6px'
                          }}
                        />
                        <Legend 
                          wrapperStyle={{ fontSize: '10px', paddingBottom: '16px' }} 
                          iconType="square"
                          formatter={(value) => <span style={{ fontSize: '11px', fontWeight: '500' }}>{value}</span>}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground py-8 text-center">
                    Nenhum dado disponível.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Leads por Estado */}
            <Card>
              <CardHeader>
                <CardTitle>Leads por Estado</CardTitle>
                <CardDescription>Top 10 estados com mais leads</CardDescription>
              </CardHeader>
              <CardContent className="pl-0 pr-16">
                {locations?.states && locations.states.length > 0 ? (
                  <ResponsiveContainer width="100%" height={350}>
                    <BarChart data={locations.states.slice(0, 10)} layout="vertical" margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis type="number" className="text-xs" tick={{ fill: 'currentColor' }} />
                      <YAxis 
                        type="category" 
                        dataKey="name" 
                        className="text-xs"
                        tick={{ fill: 'currentColor' }}
                        width={80}
                        interval={0}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--background))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '6px'
                        }}
                      />
                      <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground py-8 text-center">
                    Nenhum dado disponível.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Leads por Tema de Festa */}
            {metrics?.by_theme && metrics.by_theme.length > 0 && (
              <Card className="lg:col-span-3">
                <CardHeader>
                  <CardTitle>Leads por Tema de Festa</CardTitle>
                  <CardDescription>Top temas de festa mais populares</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={metrics.by_theme}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis 
                        dataKey="party_theme" 
                        className="text-xs"
                        tick={{ fill: 'currentColor' }}
                        angle={-45}
                        textAnchor="end"
                        height={100}
                      />
                      <YAxis 
                        className="text-xs"
                        tick={{ fill: 'currentColor' }}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--background))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '6px'
                        }}
                      />
                      <Bar dataKey="count" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="metrics" className="space-y-6">
          {/* Cards de métricas - 2 colunas mobile, 4 desktop */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total de Leads</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.total || 0}</div>
                <p className="text-xs text-muted-foreground">Total cadastrado</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Leads no Período</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.period_count || metrics?.today || 0}</div>
                <p className="text-xs text-muted-foreground">
                  {startDate && endDate ? "No período selecionado" : "Hoje"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Leads Hoje</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.today || 0}</div>
                <p className="text-xs text-muted-foreground">Cadastrados hoje</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Tipos de Cliente</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.by_type?.length || 0}</div>
                <p className="text-xs text-muted-foreground">Categorias diferentes</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Com Instagram</CardTitle>
                <Instagram className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.with_instagram || 0}</div>
                <p className="text-xs text-muted-foreground">
                  {metrics?.total ? `${((metrics.with_instagram / metrics.total) * 100).toFixed(1)}% do total` : "Leads"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Com Data de Festa</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.with_party_date || 0}</div>
                <p className="text-xs text-muted-foreground">
                  {metrics?.total ? `${((metrics.with_party_date / metrics.total) * 100).toFixed(1)}% do total` : "Leads"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Taxa CEP</CardTitle>
                <Percent className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.fill_rates?.cep?.toFixed(1) || 0}%</div>
                <p className="text-xs text-muted-foreground">
                  {metrics?.fill_rates?.with_cep || 0} de {metrics?.total || 0} leads
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Taxa Cidade</CardTitle>
                <MapPin className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.fill_rates?.city?.toFixed(1) || 0}%</div>
                <p className="text-xs text-muted-foreground">
                  {metrics?.fill_rates?.with_city || 0} de {metrics?.total || 0} leads
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Status do Sistema</CardTitle>
                {systemStatus?.status === "operational" ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-red-500" />
                )}
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold capitalize">
                  {systemStatus?.status === "operational" ? "Operante" : "Com Erros"}
                </div>
                <p className="text-xs text-muted-foreground">
                  {systemStatus?.db_response_time || "—"}
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
