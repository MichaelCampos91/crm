const API_URL = '/api'

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: any
  headers?: Record<string, string>
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, headers = {} } = options

  const config: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    credentials: 'include',
  }

  if (body) {
    config.body = JSON.stringify(body)
  }

  const response = await fetch(`${API_URL}${endpoint}`, config)

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Erro desconhecido' }))
    throw new Error(error.error || 'Erro na requisição')
  }

  return response.json()
}

// Leads
export const leadsApi = {
  check: (phone: string) => 
    request<{ exists: boolean; lead?: any }>(`/leads/check/${phone.replace(/\D/g, '')}`),
  
  create: (data: any) => 
    request<{ success: boolean; id: number; recorrente?: boolean; origem_touches?: number }>('/leads', { method: 'POST', body: data }),
  
  list: (params: Record<string, any> = {}) => {
    const query = new URLSearchParams(params).toString()
    return request<{
      data: any[]
      current_page: number
      per_page: number
      total: number
      last_page: number
      from: number
      to: number
    }>(`/leads?${query}`)
  },
}

// Quiz access (público)
export const quizApi = {
  trackAccess: (session_key: string, origem: string | null) =>
    request<{ success: boolean; recorded: boolean }>('/quiz/access', {
      method: 'POST',
      body: { session_key, origem },
    }),
}

// Auth
export const authApi = {
  login: (email: string, password: string) =>
    request<{ success: boolean; user: any; token: string }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    }),
  
  logout: () => request<{ success: boolean }>('/auth/logout', { method: 'POST' }),
  
  me: () => request<{ user: any }>('/auth/me'),
}

function appendDateParams(
  queryParams: URLSearchParams,
  params?: { date?: string; start_date?: string; end_date?: string; group_by?: 'day' | 'week' | 'month' }
) {
  if (params?.date) queryParams.append('date', params.date)
  if (params?.start_date) queryParams.append('start_date', params.start_date)
  if (params?.end_date) queryParams.append('end_date', params.end_date)
  if (params?.group_by) queryParams.append('group_by', params.group_by)
}

// Metrics
export const metricsApi = {
  leads: (params?: { date?: string; start_date?: string; end_date?: string; group_by?: 'day' | 'week' | 'month'; timezone?: string }) => {
    const queryParams = new URLSearchParams()
    appendDateParams(queryParams, params)
    if (params?.timezone) queryParams.append('timezone', params.timezone)
    const query = queryParams.toString()
    return request<{
      total: number
      today: number
      specific_date: number | null
      period_count: number | null
      by_type: { client_type: string; count: number }[]
      evolution: { date: string; count: number }[]
      last_7_days: { date: string; count: number }[]
      by_day_of_week: Array<{ day_of_week: number; day_name: string; day_name_short: string; count: number }>
      with_instagram: number
      with_party_date: number
      by_theme: { party_theme: string; count: number }[]
      by_origem: { origem: string; count: number }[]
      fill_rates: {
        cep: number
        city: number
        with_cep: number
        with_city: number
      }
    }>(`/metrics/leads${query ? `?${query}` : ''}`)
  },
  
  locations: (params?: { start_date?: string; end_date?: string }) => {
    const queryParams = new URLSearchParams()
    appendDateParams(queryParams, params)
    const query = queryParams.toString()
    return request<{
      states: {
        name: string
        count: number
        by_type: { client_type: string; count: number }[]
      }[]
      cities: {
        name: string
        state: string
        count: number
        lat: number | null
        lng: number | null
        by_type: { client_type: string; count: number }[]
      }[]
      unknown: number
    }>(`/metrics/locations${query ? `?${query}` : ''}`)
  },

  acessos: (params?: { start_date?: string; end_date?: string }) => {
    const queryParams = new URLSearchParams()
    appendDateParams(queryParams, params)
    const query = queryParams.toString()
    return request<{
      total: number
      total_cadastros: number
      by_origem_acessos: { origem: string; acessos: number }[]
      by_origem_cadastros: {
        origem: string
        cadastros: number
        by_type: { client_type: string; count: number }[]
      }[]
      by_origem: {
        origem: string
        acessos: number
        cadastros: number
        by_type: { client_type: string; count: number }[]
      }[]
      evolution: { date: string; count: number }[]
    }>(`/metrics/acessos${query ? `?${query}` : ''}`)
  },

  conversao: (params?: { start_date?: string; end_date?: string }) => {
    const queryParams = new URLSearchParams()
    appendDateParams(queryParams, params)
    const query = queryParams.toString()
    return request<{
      available: boolean
      error: string | null
      summary: {
        total_leads: number
        matched_clients: number
        converted_leads: number
        conversion_rate: number
        revenue: number
        paid_orders: number
        average_ticket: number
      }
      by_origem: Array<{ key: string; leads: number; converted: number; revenue: number; rate: number }>
      by_type: Array<{ key: string; leads: number; converted: number; revenue: number; rate: number }>
      by_theme: Array<{ key: string; leads: number; converted: number; revenue: number; rate: number }>
      evolution: Array<{ date: string; leads: number; converted: number; revenue: number }>
      funnel: { leads: number; matched: number; converted: number }
    }>(`/metrics/conversao${query ? `?${query}` : ''}`)
  },
}

export const conversaoApi = {
  leads: (params: Record<string, any> = {}) => {
    const query = new URLSearchParams(params).toString()
    return request<{
      available: boolean
      error?: string
      data: any[]
      total: number
      current_page: number
      per_page: number
      last_page: number
      summary?: any
    }>(`/conversao/leads?${query}`)
  },
}

// System
export const systemApi = {
  status: () =>
    request<{
      status: string
      db_response_time: string
      last_error: any
      errors_last_24h: number
      timestamp: string
    }>('/system/status'),
  
  logs: (params: Record<string, any> = {}) => {
    const query = new URLSearchParams(params).toString()
    return request<{
      data: any[]
      current_page: number
      per_page: number
      total: number
      last_page: number
    }>(`/system/logs/list?${query}`)
  },
}

// CEP - ViaCEP
export const cepApi = {
  search: async (cep: string) => {
    const cleanCep = cep.replace(/\D/g, '')
    if (cleanCep.length !== 8) {
      throw new Error('CEP inválido')
    }
    
    const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`)
    const data = await response.json()
    
    if (data.erro) {
      throw new Error('CEP não encontrado')
    }
    
    return {
      cep: data.cep,
      city: data.localidade,
      state: data.uf,
      neighborhood: data.bairro,
      street: data.logradouro,
    }
  },
}
