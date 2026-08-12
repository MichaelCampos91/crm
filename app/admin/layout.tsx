"use client"

import { ProtectedRoute, useAuth } from "@/lib/auth-context"
import { useRouter, usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { LogOut, Users, BarChart3, FileText, ShoppingCart } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, logout } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  const handleLogout = async () => {
    await logout()
    router.push("/login")
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-100">
        {/* Header */}
        <header className="bg-white border-b">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <img 
                src="/logo.png" 
                alt="Cenario Logo" 
                className="h-8 w-auto" 
              />
              <h1 className="text-xl font-bold">CRM - Administração</h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground">{user?.email}</span>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4 mr-2" />
                Sair
              </Button>
            </div>
          </div>
        </header>

        {/* Navigation */}
        <nav className="bg-white border-b">
          <div className="container mx-auto px-4">
            <div className="flex gap-4">
              <Link href="/admin/dashboard">
                <Button
                  variant="ghost"
                  className={cn(
                    "rounded-none border-b-2 hover:border-primary",
                    pathname === "/admin/dashboard" ? "border-primary" : "border-transparent"
                  )}
                >
                  <BarChart3 className="h-4 w-4 mr-2" />
                  Dashboard
                </Button>
              </Link>
              <Link href="/admin/leads">
                <Button
                  variant="ghost"
                  className={cn(
                    "rounded-none border-b-2 hover:border-primary",
                    pathname === "/admin/leads" ? "border-primary" : "border-transparent"
                  )}
                >
                  <Users className="h-4 w-4 mr-2" />
                  Leads
                </Button>
              </Link>
              <Link href="/admin/conversao">
                <Button
                  variant="ghost"
                  className={cn(
                    "rounded-none border-b-2 hover:border-primary",
                    pathname === "/admin/conversao" ? "border-primary" : "border-transparent"
                  )}
                >
                  <ShoppingCart className="h-4 w-4 mr-2" />
                  Conversão
                </Button>
              </Link>
              <Link href="/admin/logs">
                <Button
                  variant="ghost"
                  className={cn(
                    "rounded-none border-b-2 hover:border-primary",
                    pathname === "/admin/logs" ? "border-primary" : "border-transparent"
                  )}
                >
                  <FileText className="h-4 w-4 mr-2" />
                  Logs
                </Button>
              </Link>
            </div>
          </div>
        </nav>

        {/* Content */}
        <main className="container mx-auto px-4 py-8">
          {children}
        </main>
      </div>
    </ProtectedRoute>
  )
}
