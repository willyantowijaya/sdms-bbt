import { Navigate, Outlet, createFileRoute } from '@tanstack/react-router'
import { AppShell } from '@/components/sdms/app-shell'
import { LoadingState } from '@/components/sdms/page'
import { useSDMS } from '@/lib/store'

export const Route = createFileRoute('/_app')({
  component: AppLayout,
})

function AppLayout() {
  const { ready, user } = useSDMS()
  if (ready && !user) return <Navigate to="/login" />
  return <AppShell>{ready ? <Outlet /> : <LoadingState />}</AppShell>
}
