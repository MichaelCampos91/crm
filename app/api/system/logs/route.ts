import { NextRequest } from 'next/server'
import { cookies } from 'next/headers'
import { query } from '@/lib/database'
import { requireAuth, authErrorResponse } from '@/lib/auth'
import { addSSEClient, removeSSEClient } from '@/lib/logger'


export const dynamic = 'force-dynamic'
export async function GET(request: NextRequest) {
  try {
    const cookieStore = cookies()
    const cookieToken = cookieStore.get('auth_token')?.value
    await requireAuth(request, cookieToken)

    // Criar stream SSE
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder()

        // Função helper para enviar dados
        const send = (data: string) => {
          controller.enqueue(encoder.encode(data))
        }

        // Envia logs recentes primeiro
        try {
          const recentLogsResult = await query(`
            SELECT level, message, metadata, created_at
            FROM system_logs
            ORDER BY created_at DESC
            LIMIT 50
          `)

          // Envia logs recentes em ordem cronológica
          const recentLogs = recentLogsResult.rows.reverse()
          recentLogs.forEach((log: any) => {
            send(`data: ${JSON.stringify(log)}\n\n`)
          })
        } catch (error) {
          console.error('Erro ao buscar logs recentes:', error)
        }

        // Adiciona cliente à lista de SSE
        const client = { write: send }
        addSSEClient(client)

        // Mantém conexão viva
        const keepAlive = setInterval(() => {
          send(': keepalive\n\n')
        }, 30000)

        // Cleanup quando conexão fecha
        request.signal.addEventListener('abort', () => {
          clearInterval(keepAlive)
          removeSSEClient(client)
          controller.close()
        })
      }
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    })
  } catch (error: any) {
    if (error.message === 'Token não fornecido' || error.message === 'Token inválido ou expirado') {
      return authErrorResponse(error.message, 401)
    }
    return new Response(JSON.stringify({ error: 'Erro ao conectar logs' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
}
