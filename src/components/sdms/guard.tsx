import { Link } from '@tanstack/react-router'
import { ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { can, type Permission } from '@/lib/domain/permissions'
import { useSDMS } from '@/lib/store'

export function RequirePermission({ p, children }: { p: Permission | Permission[]; children: React.ReactNode }) {
  const { user } = useSDMS()
  const list = Array.isArray(p) ? p : [p]
  if (list.some((x) => can(user, x))) return <>{children}</>
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 py-20 text-center">
      <div className="grid size-11 place-items-center rounded-full bg-amber-50 text-amber-700">
        <ShieldAlert className="size-5" aria-hidden />
      </div>
      <h1 className="text-lg font-semibold">Akses dibatasi</h1>
      <p className="text-sm text-muted-foreground">Peran Anda tidak memiliki izin untuk membuka halaman ini.</p>
      <Button asChild variant="outline">
        <Link to="/">Kembali ke Dasbor</Link>
      </Button>
    </div>
  )
}
