import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Loja Cenario - Pré Atendimento',
  description: 'Para agilizar o seu atendimento, vamos fazer algumas perguntas rápidas',
}

export default function QuizLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
