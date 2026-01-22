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
    request<{ success: boolean; id: number }>('/leads', { method: 'POST', body: data }),
  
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

// Metrics
export const metricsApi = {
  leads: (date?: string) => {
    const query = date ? `?date=${date}` : ''
    return request<{
      total: number
      today: number
      specific_date: number | null
      by_type: { client_type: string; count: number }[]
      last_7_days: { date: string; count: number }[]
    }>(`/metrics/leads${query}`)
  },
  
  locations: () =>
    request<{
      states: { name: string; count: number }[]
      cities: { name: string; state: string; count: number }[]
      unknown: number
    }>('/metrics/locations'),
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
