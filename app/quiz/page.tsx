"use client"

import { useState, useEffect } from "react"
import { Progress } from "@/components/ui/progress"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { PhoneInput } from "@/components/quiz/PhoneInput"
import { CepInput } from "@/components/quiz/CepInput"
import { DatePicker } from "@/components/quiz/DatePicker"
import { ArrowLeft, ArrowRight, MessageCircle, Loader2 } from "lucide-react"
import { leadsApi, quizApi } from "@/lib/api"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { sanitizeOrigem } from "@/lib/origem"

interface FormData {
  phone: string
  name: string
  clientType: string
  instagram: string
  cep: string
  city: string
  state: string
  partyTheme: string
  partyDate: Date | undefined
}

const initialFormData: FormData = {
  phone: "",
  name: "",
  clientType: "",
  instagram: "",
  cep: "",
  city: "",
  state: "",
  partyTheme: "",
  partyDate: undefined,
}

const STORAGE_KEY = "crm_quiz_data"
const ORIGEM_STORAGE_KEY = "crm_quiz_origem"
const SESSION_KEY = "crm_quiz_session_key"
const ACCESS_SENT_KEY = "crm_quiz_access_sent"
const WHATSAPP_NUMBER = "5518997264861"

function getOrCreateSessionKey(): string {
  let key = sessionStorage.getItem(SESSION_KEY)
  if (!key) {
    key =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `s_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`
    sessionStorage.setItem(SESSION_KEY, key)
  }
  return key
}

export default function QuizPage() {
  const [step, setStep] = useState(1)
  const [formData, setFormData] = useState<FormData>(initialFormData)
  const [progress, setProgress] = useState(0)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [canProceed, setCanProceed] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isCheckingPhone, setIsCheckingPhone] = useState(false)
  const [existingLead, setExistingLead] = useState<any>(null)
  const [welcomeMessage, setWelcomeMessage] = useState<string | null>(null)
  const [origem, setOrigem] = useState<string | null>(null)

  const totalSteps = 9

  // Captura origem + registra 1 acesso por sessão
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      const fromUrl = sanitizeOrigem(params.get("origem"))
      const stored = sanitizeOrigem(sessionStorage.getItem(ORIGEM_STORAGE_KEY))
      const resolved = fromUrl || stored
      if (resolved) {
        sessionStorage.setItem(ORIGEM_STORAGE_KEY, resolved)
      }
      setOrigem(resolved)

      const sessionKey = getOrCreateSessionKey()
      if (!sessionStorage.getItem(ACCESS_SENT_KEY)) {
        sessionStorage.setItem(ACCESS_SENT_KEY, "1")
        quizApi.trackAccess(sessionKey, resolved).catch((e) => {
          console.error("Erro ao registrar acesso do quiz:", e)
          sessionStorage.removeItem(ACCESS_SENT_KEY)
        })
      }
    } catch (e) {
      console.error("Erro ao capturar origem:", e)
    }
  }, [])

  // Carrega dados do localStorage ao iniciar
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        // Converte a data de string para Date
        if (parsed.partyDate) {
          parsed.partyDate = new Date(parsed.partyDate)
        }
        setFormData(parsed)
      } catch (e) {
        console.error("Erro ao carregar dados salvos:", e)
      }
    }
  }, [])

  // Salva dados no localStorage a cada mudança
  useEffect(() => {
    const toSave = {
      ...formData,
      partyDate: formData.partyDate?.toISOString(),
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave))
  }, [formData])

  // Atualiza progresso
  useEffect(() => {
    setProgress(((step - 1) / (totalSteps - 1)) * 100)
  }, [step])

  // Determina se pode avançar
  useEffect(() => {
    switch (step) {
      case 1:
        // Etapa de boas-vindas, sempre pode avançar
        setCanProceed(true)
        break
      case 2:
        const cleanPhone = formData.phone.replace(/\D/g, "")
        setCanProceed(cleanPhone.length >= 10)
        break
      case 3:
        setCanProceed(formData.name.trim().length > 0)
        break
      case 4:
        setCanProceed(formData.clientType !== "")
        break
      case 5:
        // Instagram é opcional, mas se mostrar essa etapa, pode avançar mesmo vazio
        setCanProceed(true)
        break
      case 6:
        setCanProceed(formData.city !== "" && formData.state !== "")
        break
      case 7:
        setCanProceed(formData.partyTheme.trim().length > 0 && formData.partyDate !== undefined)
        break
      case 8:
        setCanProceed(true)
        break
      case 9:
        setCanProceed(true)
        break
      default:
        setCanProceed(false)
    }
  }, [step, formData])

  // Verifica se telefone já existe ao sair da etapa 1
  const checkExistingLead = async () => {
    const cleanPhone = formData.phone.replace(/\D/g, "")
    if (cleanPhone.length < 10) return false

    setIsCheckingPhone(true)
    try {
      const result = await leadsApi.check(cleanPhone)
      if (result.exists && result.lead) {
        setExistingLead(result.lead)
        setFormData((prev) => ({
          ...prev,
          name: result.lead.name,
          clientType: result.lead.client_type,
          instagram: result.lead.instagram || "",
          cep: result.lead.cep || "",
          city: result.lead.city || "",
          state: result.lead.state || "",
        }))
        setWelcomeMessage(`Olá, ${result.lead.name.split(" ")[0]}! 👋`)
        return true
      }
    } catch (e) {
      console.error("Erro ao verificar telefone:", e)
    } finally {
      setIsCheckingPhone(false)
    }
    return false
  }

  const handleNext = async () => {
    if (!canProceed || isTransitioning) return

    // Etapa 1 (boas-vindas): apenas avança para etapa 2
    if (step === 1) {
      setIsTransitioning(true)
      setTimeout(() => {
        setStep(2)
        setIsTransitioning(false)
      }, 300)
      return
    }

    // Se está na etapa 2 (WhatsApp), verifica se lead já existe
    if (step === 2) {
      const exists = await checkExistingLead()
      if (exists) {
        // Pula para etapa 7 (tema/data da festa)
        setIsTransitioning(true)
        setTimeout(() => {
          setStep(7)
          setIsTransitioning(false)
        }, 300)
        return
      }
    }

    // Verifica se deve pular a etapa do Instagram
    if (step === 4) {
      const needsInstagram = ["decoradora_profissional", "pegue_monte"].includes(formData.clientType)
      if (!needsInstagram) {
        setIsTransitioning(true)
        setTimeout(() => {
          setStep(6) // Pula para CEP
          setIsTransitioning(false)
        }, 300)
        return
      }
    }

    if (step < totalSteps) {
      setIsTransitioning(true)
      setTimeout(() => {
        setStep(step + 1)
        setWelcomeMessage(null)
        setIsTransitioning(false)
      }, 300)
    }
  }

  const handlePrevious = () => {
    if (step > 1 && !isTransitioning) {
      setIsTransitioning(true)
      
      // Se está na etapa 6 e não precisa de Instagram, volta para 4
      if (step === 6) {
        const needsInstagram = ["decoradora_profissional", "pegue_monte"].includes(formData.clientType)
        if (!needsInstagram) {
          setTimeout(() => {
            setStep(4)
            setIsTransitioning(false)
          }, 300)
          return
        }
      }

      // Se está na etapa 7 e veio de lead existente, volta para 2
      if (step === 7 && existingLead) {
        setTimeout(() => {
          setStep(2)
          setExistingLead(null)
          setIsTransitioning(false)
        }, 300)
        return
      }

      setTimeout(() => {
        setStep(step - 1)
        setIsTransitioning(false)
      }, 300)
    }
  }

  const handleInputChange = (field: keyof FormData, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async () => {
    setIsSubmitting(true)
    try {
      // Salva o lead no banco (origem first/last-touch tratado na API)
      await leadsApi.create({
        phone: formData.phone.replace(/\D/g, ""),
        name: formData.name,
        client_type: formData.clientType,
        instagram: formData.instagram || null,
        cep: formData.cep.replace(/\D/g, "") || null,
        city: formData.city || null,
        state: formData.state || null,
        party_theme: formData.partyTheme,
        party_date: formData.partyDate ? format(formData.partyDate, "yyyy-MM-dd") : null,
        origem: origem || sanitizeOrigem(sessionStorage.getItem(ORIGEM_STORAGE_KEY)),
      })

      // Monta o texto do WhatsApp (sem emojis)
      const clientTypeLabels: Record<string, string> = {
        decoradora_profissional: "Decoradora Profissional",
        pegue_monte: "Pegue & Monte",
        propria_decoracao: "Montando própria decoração",
      }

      const formatCep = (cep: string) => {
        const cleanCep = cep.replace(/\D/g, "")
        if (cleanCep.length === 8) {
          return cleanCep.replace(/(\d{5})(\d{3})/, "$1-$2")
        }
        return cleanCep
      }

      const whatsappText = `*Novo Orçamento*

*Nome:* ${formData.name}
*WhatsApp:* ${formData.phone}
*Cidade:* ${formData.city} - ${formData.state} - CEP: ${formatCep(formData.cep)}
*Tipo:* ${clientTypeLabels[formData.clientType] || formData.clientType}
${formData.instagram ? `*Instagram:* @${formData.instagram.replace("@", "")}` : ""}

*Tema da Festa:* ${formData.partyTheme}
*Data:* ${formData.partyDate ? format(formData.partyDate, "dd/MM/yyyy") : "Não informada"}`

      // Abre o WhatsApp
      window.open(
        `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappText.trim())}`,
        "_blank"
      )

      // Avança para etapa 9 (etapa final com botões)
      setIsTransitioning(true)
      setTimeout(() => {
        setStep(9)
        setIsTransitioning(false)
        setIsSubmitting(false)
        // Limpa os dados salvos após enviar
        localStorage.removeItem(STORAGE_KEY)
      }, 300)
    } catch (error) {
      console.error("Erro ao salvar lead:", error)
      alert("Ocorreu um erro. Por favor, tente novamente.")
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-100 p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="rounded-lg bg-card p-8 shadow-lg">
          <div className="relative px-4">
            {/* Logo Cenario */}
            <div className="py-4 mb-4 text-center">
              <img 
                src="/logo.png" 
                alt="Cenario Logo" 
                className="w-[180px] mx-auto" 
              />
            </div>

            {/* Progress Bar */}
            <div className="mb-6">
              <Progress value={progress} className="h-2" />
              <p className="mt-2 text-xs text-muted-foreground text-right">
                Etapa {step} de {totalSteps}
              </p>
            </div>

            {/* Mensagem de boas-vindas para lead existente */}
            {welcomeMessage && step === 7 && (
              <div className="mb-4 p-3 rounded-lg bg-primary/10 text-center">
                <p className="text-lg font-medium text-primary">{welcomeMessage}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Seus dados já estão salvos. Informe apenas o tema e a data da festa.
                </p>
              </div>
            )}

            {/* Formulário */}
            <div className={`transition-opacity duration-300 ${isTransitioning ? "opacity-0" : "opacity-100"}`}>
              
              {/* Etapa 1: Boas-vindas */}
              {step === 1 && (
                <div className="space-y-6">
                  <div className="py-4 text-center">
                    <h2 className="text-xl font-semibold">Bem vinda a Loja Cenario! 🥰</h2>
                    <p className="text-muted-foreground mt-3">
                      Para agilizar o seu atendimento, vamos fazer algumas perguntas rápidas, ok?
                    </p>
                  </div>
                  <Button
                    onClick={handleNext}
                    className="w-full"
                    size="lg"
                  >
                    Vamos Lá!
                  </Button>
                </div>
              )}

              {/* Etapa 2: Telefone */}
              {step === 2 && (
                <div className="space-y-4">
                  <div className="py-2 text-center">
                    <h2 className="text-xl font-semibold">Qual o seu WhatsApp?</h2>
                    <p className="text-muted-foreground mt-2 text-sm">
                      Vamos usar para dar continuidade ao seu atendimento
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone" className="text-xs font-medium">Número de WhatsApp</Label>
                    <PhoneInput
                      value={formData.phone}
                      onChange={(value) => handleInputChange("phone", value)}
                      placeholder="(00) 00000-0000"
                      className="font-[400] text-muted-foreground"
                    />
                  </div>
                </div>
              )}

              {/* Etapa 3: Nome */}
              {step === 3 && (
                <div className="space-y-4">
                  <div className="py-2 text-center">
                    <h2 className="text-xl font-semibold">Como podemos te chamar?</h2>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="name" className="text-xs font-medium">Nome e Sobrenome</Label>
                    <Input
                      id="name"
                      placeholder="Digite seu nome e sobrenome"
                      className="font-[400] text-muted-foreground"
                      value={formData.name}
                      onChange={(e) => handleInputChange("name", e.target.value)}
                    />
                  </div>
                </div>
              )}

              {/* Etapa 4: Tipo de cliente */}
              {step === 4 && (
                <div className="space-y-4">
                  <div className="py-2 text-center">
                    <h2 className="text-xl font-semibold">Qual é o seu perfil? 🎈</h2>
                  </div>
                  <RadioGroup
                    value={formData.clientType}
                    onValueChange={(value) => handleInputChange("clientType", value)}
                    className="space-y-3"
                  >
                    <div className="flex items-center space-x-2 rounded-md border p-3 hover:bg-muted cursor-pointer">
                      <RadioGroupItem value="decoradora_profissional" id="tipo-1" />
                      <Label htmlFor="tipo-1" className="flex-1 cursor-pointer text-muted-foreground font-[400]">
                        Sou Decoradora Profissional
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2 rounded-md border p-3 hover:bg-muted cursor-pointer">
                      <RadioGroupItem value="pegue_monte" id="tipo-2" />
                      <Label htmlFor="tipo-2" className="flex-1 cursor-pointer text-muted-foreground font-[400]">
                        Tenho um Pegue & Monte
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2 rounded-md border p-3 hover:bg-muted cursor-pointer">
                      <RadioGroupItem value="propria_decoracao" id="tipo-3" />
                      <Label htmlFor="tipo-3" className="flex-1 cursor-pointer text-muted-foreground font-[400]">
                        Estou montando minha própria decoração
                      </Label>
                    </div>
                  </RadioGroup>
                </div>
              )}

              {/* Etapa 5: Instagram (condicional) */}
              {step === 5 && (
                <div className="space-y-4">
                  <div className="py-2 text-center">
                    <h2 className="text-xl font-semibold">Qual seu @ no Instagram? 📸</h2>
                    <p className="text-muted-foreground mt-2 text-sm">
                      Pra gente te seguir e conhecer seu trabalho!
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="instagram" className="text-xs font-medium">Instagram (opcional)</Label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
                      <Input
                        id="instagram"
                        placeholder="seu_instagram"
                        className="font-[400] text-muted-foreground pl-8"
                        value={formData.instagram.replace("@", "")}
                        onChange={(e) => handleInputChange("instagram", e.target.value.replace("@", ""))}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Etapa 6: CEP */}
              {step === 6 && (
                <div className="space-y-4">
                  <div className="py-2 text-center">
                    <h2 className="text-xl font-semibold">Qual é o seu CEP? 📍</h2>
                    <p className="text-muted-foreground mt-2 text-sm">
                      Precisamos saber sua cidade para calcular o frete
                    </p>
                  </div>
                  <CepInput
                    cep={formData.cep}
                    city={formData.city}
                    state={formData.state}
                    onCepChange={(value) => handleInputChange("cep", value)}
                    onLocationChange={(city, state) => {
                      setFormData((prev) => ({ ...prev, city, state }))
                    }}
                  />
                </div>
              )}

              {/* Etapa 7: Tema e Data */}
              {step === 7 && (
                <div className="space-y-4">
                  <div className="py-2 text-center">
                    <h2 className="text-xl font-semibold">Sobre a festa 🎉</h2>
                    <p className="text-muted-foreground mt-2 text-sm">
                      Informe o tema e a data da festa para oferecermos a melhor opção de frete
                    </p>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="theme" className="text-xs font-medium">Tema da Festa</Label>
                      <Input
                        id="theme"
                        placeholder="Ex: Frozen, Safari, Minnie..."
                        className="font-[400] text-muted-foreground"
                        value={formData.partyTheme}
                        onChange={(e) => handleInputChange("partyTheme", e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">Data da Festa</Label>
                      <DatePicker
                        date={formData.partyDate}
                        onDateChange={(date) => handleInputChange("partyDate", date)}
                        placeholder="Selecione a data da festa"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Etapa 8: Conclusão */}
              {step === 8 && (
                <div className="space-y-6">
                  <div className="py-4 text-center">
                    <h2 className="text-xl font-semibold">Prontinho! 🥰</h2>
                    <p className="text-muted-foreground mt-3">
                      Você finalizou o quiz! Agora é só clicar no botão abaixo para continuar seu atendimento pelo WhatsApp.
                    </p>
                  </div>
                  
                  <div className="bg-muted/50 rounded-lg p-4 space-y-2 text-sm">
                    <p><strong>Nome:</strong> {formData.name}</p>
                    <p><strong>WhatsApp:</strong> {formData.phone}</p>
                    <p><strong>Cidade:</strong> {formData.city} - {formData.state}</p>
                    <p><strong>Tema:</strong> {formData.partyTheme}</p>
                    <p><strong>Data:</strong> {formData.partyDate ? format(formData.partyDate, "dd/MM/yyyy") : "Não informada"}</p>
                  </div>

                  <Button
                    variant="whatsapp"
                    size="lg"
                    className="w-full"
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    ) : (
                      <MessageCircle className="mr-2 h-5 w-5" />
                    )}
                    Continuar no WhatsApp
                  </Button>
                </div>
              )}

              {/* Etapa 9: Links Finais */}
              {step === 9 && (
                <div className="space-y-6">
                  <div className="py-4 text-center">
                    <h2 className="text-xl font-semibold">Obrigado! 🎉</h2>
                    <p className="text-muted-foreground mt-3">
                      Conheça mais sobre a Cenario e aproveite nossos recursos!
                    </p>
                  </div>
                  
                  <div className="space-y-4">
                    <Button
                      size="lg"
                      className="w-full rounded-full"
                      onClick={() => window.open("https://app.cenariostudio.com.br/", "_blank")}
                    >
                      Crie Projetos Digitais Com o CenarioStudio
                    </Button>
                    
                    <Button
                      size="lg"
                      className="w-full rounded-full"
                      onClick={() => window.open("https://api.whatsapp.com/send?phone=5518997264861&text=Ol%C3%A1,%20Gostaria%20de%20fazer%20parte%20do%20Grupo%20Vip.%20", "_blank")}
                    >
                      Entre no Grupo Vip da Cenario
                    </Button>
                    
                    <Button
                      size="lg"
                      className="w-full rounded-full"
                      onClick={() => window.open("https://www.instagram.com/cenario.ff", "_blank")}
                    >
                      Siga a Cenario no Instagram
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Botões de navegação */}
            {step === 1 && (
              <div className="mt-4">
                {/* Botão já está dentro da etapa 1, não precisa de navegação aqui */}
              </div>
            )}

            {step > 1 && step < 8 && (
              <div className="flex justify-between mt-8">
                {step > 1 ? (
                  <Button type="button" variant="outline" onClick={handlePrevious}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Voltar
                  </Button>
                ) : (
                  <div />
                )}

                <Button
                  type="button"
                  onClick={handleNext}
                  disabled={!canProceed || isCheckingPhone}
                >
                  {isCheckingPhone ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      Avançar
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            )}

            {step === 8 && (
              <div className="mt-4">
                <Button type="button" variant="ghost" onClick={handlePrevious} className="w-full">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Voltar e editar informações
                </Button>
              </div>
            )}

            {step === 9 && (
              <div className="mt-4">
                <Button type="button" variant="ghost" onClick={handlePrevious} className="w-full">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Voltar
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
