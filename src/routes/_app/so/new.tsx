import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useSDMS } from '@/lib/store'
import { createSO } from '@/lib/domain/workflow'
import { PageHeader } from '@/components/sdms/page'
import { SOForm } from '@/components/sdms/so-form'
import { RequirePermission } from '@/components/sdms/guard'

export const Route = createFileRoute('/_app/so/new')({
  component: () => (
    <RequirePermission p="so.create">
      <NewSO />
    </RequirePermission>
  ),
})

function NewSO() {
  const { create } = useSDMS()
  const navigate = useNavigate()
  return (
    <>
      <PageHeader
        eyebrow="Sales Order"
        title="Buat Sales Order"
        description="Nomor SO diterbitkan otomatis saat disimpan. SO yang diajukan akan direview Supervisor."
      />
      <SOForm
        onSubmit={(input, submit) => {
          const id = create(
            (db, u, now) => createSO(db, u, input, now, submit),
            submit ? 'SO dibuat dan diajukan untuk persetujuan.' : 'Draf SO disimpan.',
          )
          if (id) void navigate({ to: '/so/$soId', params: { soId: id } })
        }}
      />
    </>
  )
}
