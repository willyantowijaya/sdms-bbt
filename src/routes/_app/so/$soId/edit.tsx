import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { useSDMS } from '@/lib/store'
import { canEditSO } from '@/lib/domain/permissions'
import { submitSO, updateSO } from '@/lib/domain/workflow'
import { ErrorState, PageHeader } from '@/components/sdms/page'
import { SOForm } from '@/components/sdms/so-form'

export const Route = createFileRoute('/_app/so/$soId/edit')({
  component: EditSO,
})

function EditSO() {
  const { soId } = Route.useParams()
  const { db, user, act } = useSDMS()
  const navigate = useNavigate()
  const so = db.salesOrders.find((s) => s.id === soId)
  if (!so) return <ErrorState title="Sales Order tidak ditemukan" action={<Button asChild variant="outline"><Link to="/so">Kembali ke daftar</Link></Button>} />
  if (!canEditSO(user, so))
    return (
      <ErrorState
        title="SO tidak dapat diubah"
        description="Hanya SO berstatus Draf atau Ditolak di cabang Anda yang dapat diubah oleh Marketing."
        action={<Button asChild variant="outline"><Link to="/so/$soId" params={{ soId }}>Kembali ke SO</Link></Button>}
      />
    )
  return (
    <>
      <PageHeader eyebrow={so.number} title="Ubah Sales Order" description="Perubahan mengembalikan SO ke status Draf hingga diajukan kembali." />
      <SOForm
        initial={so}
        submitLabels={{ draft: 'Simpan perubahan', submit: 'Simpan & ajukan ulang' }}
        onSubmit={(input, submit) => {
          const ok = act(
            (d, u, now) => {
              const next = updateSO(d, u, soId, input, now)
              return submit ? submitSO(next, u, soId, now) : next
            },
            submit ? 'SO diperbarui dan diajukan ulang.' : 'Perubahan SO disimpan.',
          )
          if (ok) void navigate({ to: '/so/$soId', params: { soId } })
        }}
      />
    </>
  )
}
