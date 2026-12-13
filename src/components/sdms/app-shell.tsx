import * as React from 'react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import {
  BarChart3,
  CheckCheck,
  ClipboardList,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  ScanSearch,
  Settings2,
  Truck,
  Warehouse,
} from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useLookups, useSDMS } from '@/lib/store'
import { can, scopeByBranch, type Permission } from '@/lib/domain/permissions'
import { ROLE_LABEL } from '@/lib/domain/format'

type NavPath = '/' | '/so' | '/sj' | '/persetujuan' | '/terminal' | '/akuntansi' | '/lacak' | '/laporan' | '/admin'

interface NavItem {
  to: NavPath
  label: string
  icon: React.ComponentType<{ className?: string }>
  perm?: Permission[]
  badge?: number
}

function useNav(): { group: string; items: NavItem[] }[] {
  const { db, user } = useSDMS()
  const sjs = scopeByBranch(user, db.suratJalan)
  const sos = scopeByBranch(user, db.salesOrders)
  const terminalQ = sjs.filter((s) => s.status === 'issued' || s.status === 'acknowledged').length
  const accQ = sjs.filter((s) => ['loaded', 'returned', 'verified'].includes(s.status)).length
  const apprQ =
    (can(user, 'so.approve') ? sos.filter((s) => s.status === 'submitted').length : 0) +
    (can(user, 'variance.review') ? sjs.filter((s) => s.varianceStatus === 'pending').length : 0)
  const groups: { group: string; items: NavItem[] }[] = [
    {
      group: 'Utama',
      items: [
        { to: '/', label: 'Dasbor', icon: LayoutDashboard },
        { to: '/so', label: 'Sales Order', icon: ClipboardList, perm: ['so.view'] },
        { to: '/sj', label: 'Surat Jalan', icon: Truck, perm: ['sj.view'] },
      ],
    },
    {
      group: 'Operasional',
      items: [
        { to: '/persetujuan', label: 'Persetujuan', icon: CheckCheck, perm: ['so.approve', 'variance.review'], badge: apprQ },
        { to: '/terminal', label: 'Eksekusi Terminal', icon: Warehouse, perm: ['sj.execute'], badge: terminalQ },
        { to: '/akuntansi', label: 'Dokumen Kembali', icon: FileCheck2, perm: ['sj.accounting'], badge: accQ },
        { to: '/lacak', label: 'Lacak Dokumen', icon: ScanSearch },
      ],
    },
    {
      group: 'Analisis & Pengaturan',
      items: [
        { to: '/laporan', label: 'Laporan', icon: BarChart3, perm: ['reports.view'] },
        { to: '/admin', label: 'Master Data & Admin', icon: Settings2, perm: ['admin.manage'] },
      ],
    },
  ]
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.perm || i.perm.some((p) => can(user, p))) }))
    .filter((g) => g.items.length)
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-4 py-4">
      <div className="grid size-9 place-items-center rounded-md bg-sidebar-primary font-doc text-sm font-bold text-white">BBT</div>
      <div className="leading-tight">
        <div className="text-sm font-semibold text-white">SDMS</div>
        <div className="text-[11px] text-sidebar-foreground/70">PT Baria Bulk Terminal</div>
      </div>
    </div>
  )
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const groups = useNav()
  const path = useRouterState({ select: (s) => s.location.pathname })
  return (
    <nav aria-label="Navigasi utama" className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
      {groups.map((g) => (
        <div key={g.group}>
          <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/50">{g.group}</div>
          <ul className="space-y-0.5">
            {g.items.map((item) => {
              const active = item.to === '/' ? path === '/' : path === item.to || path.startsWith(item.to + '/')
              const Icon = item.icon
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent hover:text-white motion-reduce:transition-none',
                      active && 'bg-sidebar-accent font-medium text-white shadow-[inset_3px_0_0_var(--sidebar-primary)]',
                    )}
                  >
                    <Icon className="size-4 shrink-0 opacity-90" />
                    <span className="flex-1 truncate">{item.label}</span>
                    {!!item.badge && (
                      <span className="rounded-full bg-sidebar-primary px-1.5 py-px text-[10px] font-semibold text-white tabular">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function UserCard() {
  const { user, logout } = useSDMS()
  const L = useLookups()
  const navigate = useNavigate()
  if (!user) return null
  const scope = user.branchIds.length ? user.branchIds.map((b) => L.branch(b)?.name).join(', ') : 'Semua cabang'
  return (
    <div className="border-t border-sidebar-border p-3">
      <div className="rounded-md bg-sidebar-accent/60 p-2.5">
        <div className="truncate text-sm font-medium text-white">{user.name}</div>
        <div className="truncate text-[11px] text-sidebar-foreground/70">
          {ROLE_LABEL[user.role]} · {scope}
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="mt-2 h-7 w-full justify-start gap-2 px-2 text-xs text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
          onClick={() => {
            logout()
            void navigate({ to: '/login' })
          }}
        >
          <LogOut className="size-3.5" /> Keluar / ganti pengguna
        </Button>
      </div>
    </div>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  const { user } = useSDMS()
  return (
    <div className="min-h-svh bg-background">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-sidebar lg:flex">
        <Brand />
        <NavList />
        <UserCard />
      </aside>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground">
          <SheetHeader className="sr-only">
            <SheetTitle>Menu SDMS</SheetTitle>
            <SheetDescription>Navigasi modul SDMS</SheetDescription>
          </SheetHeader>
          <Brand />
          <NavList onNavigate={() => setOpen(false)} />
          <UserCard />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Buka menu" onClick={() => setOpen(true)}>
            <Menu className="size-5" />
          </Button>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 ring-1 ring-amber-300">
              Mode Demo
            </span>
            <span className="hidden truncate text-xs text-muted-foreground sm:inline">
              Data contoh disimpan di browser ini saja — bukan data produksi.
            </span>
          </div>
          {user && (
            <div className="hidden text-right text-xs leading-tight md:block">
              <div className="font-medium">{user.name}</div>
              <div className="text-muted-foreground">{ROLE_LABEL[user.role]}</div>
            </div>
          )}
        </header>
        <main className="mx-auto w-full max-w-content px-4 py-5 sm:px-6 sm:py-6">{children}</main>
      </div>
    </div>
  )
}
