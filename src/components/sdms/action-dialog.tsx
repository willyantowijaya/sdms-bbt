import * as React from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field, TextArea } from './page'

/**
 * Button that opens a confirmation dialog with an optional note field.
 * `onConfirm` returns true when the action succeeded (dialog closes).
 */
export function ActionDialog({
  trigger,
  title,
  description,
  confirmLabel,
  noteLabel,
  noteRequired,
  destructive,
  onConfirm,
}: {
  trigger: React.ReactNode
  title: string
  description?: string
  confirmLabel: string
  noteLabel?: string
  noteRequired?: boolean
  destructive?: boolean
  onConfirm: (note: string) => boolean
}) {
  const [open, setOpen] = React.useState(false)
  const [note, setNote] = React.useState('')
  const [error, setError] = React.useState('')
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) {
          setNote('')
          setError('')
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description ?? 'Tindakan ini dicatat di riwayat audit.'}</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (noteRequired && !note.trim()) return setError('Wajib diisi.')
            if (onConfirm(note)) setOpen(false)
          }}
          className="space-y-4"
        >
          {noteLabel && (
            <Field label={noteLabel} htmlFor="action-note" required={noteRequired} error={error}>
              <TextArea id="action-note" value={note} invalid={!!error} onChange={(e) => setNote(e.target.value)} autoFocus />
            </Field>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant={destructive ? 'destructive' : 'default'}>
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
