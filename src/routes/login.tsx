import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ArrowRight, Info } from 'lucide-react'
import { useSDMS, useLookups } from '@/lib/store'
import { ROLE_LABEL } from '@/lib/domain/format'
import type { Role } from '@/lib/domain/types'
import { Skeleton } from '@/components/ui/skeleton'

export const Route = createFileRoute('/login')({
  head: () => ({ meta: [{ title: 'Masuk — SDMS PT Baria Bulk Terminal' }] }),
  component: LoginPage,
})

const ROLE_DESC: Record<Role, string> = {
  marketing: 'Membuat Sales Order & menerbitkan Surat Jalan',
  terminal: 'Menerima SJ & mencatat realisasi muat',
  accounting: 'Menerima dokumen kembali, verifikasi & penutupan',
  supervisor: 'Menyetujui SO & selisih kuantitas',
  admin: 'Mengelola pengguna, master data & penomoran',
}
const ORDER: Role[] = ['marketing', 'terminal', 'accounting', 'supervisor', 'admin']

function LoginPage() {
  const { ready, db, login } = useSDMS()
  const L = useLookups()
  const navigate = useNavigate()

  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
        <div className="relative flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-md bg-sidebar-primary font-doc font-bold text-white">BBT</div>
          <div>
            <div className="font-semibold text-white">PT Baria Bulk Terminal</div>
            <div className="text-xs text-sidebar-foreground/70">Merak · Gresik · Medan</div>
          </div>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold leading-tight text-white">Sales &amp; Delivery Management System</h1>
          <p className="mt-3 text-sm leading-relaxed text-sidebar-foreground/80">
            Satu aplikasi terpusat untuk Sales Order, Surat Jalan, eksekusi muat di terminal, hingga verifikasi dan
            penutupan dokumen oleh Akuntansi — dengan jejak audit lengkap per cabang.
          </p>
          <ol className="mt-8 grid grid-cols-4 gap-2 text-[11px]">
            {['Sales Order', 'Surat Jalan', 'Terminal', 'Akuntansi'].map((s, i) => (
              <li key={s} className="rounded-md border border-sidebar-border bg-sidebar-accent/50 p-2">
                <div className="font-doc text-sidebar-primary">0{i + 1}</div>
                <div className="mt-0.5 text-white">{s}</div>
              </li>
            ))}
          </ol>
        </div>
        <div className="relative text-xs text-sidebar-foreground/60">SDMS MVP · aplikasi mandiri (belum terintegrasi Solomon)</div>
      </div>

      <main className="flex flex-col justify-center px-4 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-2xl">
          <div className="mb-6 lg:hidden">
            <div className="font-doc text-xs font-semibold text-primary">PT BARIA BULK TERMINAL</div>
            <div className="text-lg font-semibold">SDMS</div>
          </div>
          <h2 className="text-2xl font-semibold">Masuk ke SDMS</h2>
          <p className="mt-1 text-sm text-muted-foreground">Pilih akun demo sesuai peran yang ingin Anda coba.</p>

          <div className="mt-4 flex gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              <strong>Mode Demo.</strong> Login disimulasikan tanpa kata sandi dan seluruh data (berlabel DEMO) disimpan di
              browser ini saja. Autentikasi dan basis data produksi dijadwalkan pada tahap berikutnya.
            </p>
          </div>

          {!ready ? (
            <div className="mt-6 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              {ORDER.map((role) => {
                const users = db.users.filter((u) => u.role === role && u.active)
                if (!users.length) return null
                return (
                  <section key={role}>
                    <div className="mb-2 flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold">{ROLE_LABEL[role]}</h3>
                      <span className="text-xs text-muted-foreground">{ROLE_DESC[role]}</span>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {users.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            login(u.id)
                            void navigate({ to: '/' })
                          }}
                          className="group flex items-center justify-between gap-3 rounded-lg border bg-card px-3.5 py-3 text-left shadow-xs transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 motion-reduce:transition-none"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{u.name}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {u.branchIds.length ? u.branchIds.map((b) => L.branch(b)?.name).join(', ') : 'Semua cabang'} ·{' '}
                              {u.email}
                            </span>
                          </span>
                          <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                        </button>
                      ))}
                    </div>
                  </section>
                )
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
