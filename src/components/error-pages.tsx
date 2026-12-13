import {
  Link,
  useRouter,
  type ErrorComponentProps,
} from '@tanstack/react-router'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <main className="grid min-h-svh place-items-center px-6 py-16">
      <div className="max-w-md space-y-6 text-center">
        <p className="text-sm font-medium text-muted-foreground">404</p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Halaman tidak ditemukan
        </h1>
        <p className="text-muted-foreground">
          Halaman ini tidak ada. Periksa alamat atau kembali ke dasbor.
        </p>
        <Button asChild>
          <Link to="/">Ke Dasbor</Link>
        </Button>
      </div>
    </main>
  )
}

export function RouteErrorPage({ reset }: ErrorComponentProps) {
  const router = useRouter()

  return (
    <main className="grid min-h-svh place-items-center px-6 py-16">
      <div className="max-w-md space-y-6 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">
          Halaman gagal dimuat
        </h1>
        <p role="alert" className="text-muted-foreground">
          Silakan coba lagi, atau kembali ke dasbor.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            onClick={() => {
              void router.invalidate()
              reset()
            }}
          >
            Coba lagi
          </Button>
          <Button variant="outline" asChild>
            <a href="/">Ke Dasbor</a>
          </Button>
        </div>
      </div>
    </main>
  )
}
