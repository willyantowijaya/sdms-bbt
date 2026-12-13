/**
 * DEMO MODE data store.
 *
 * Data lives in this browser's localStorage only — it is NOT production
 * persistence and is not shared between devices or users. Every screen talks
 * to this store through `useSDMS()`, so replacing it with a server-backed
 * repository (Netlify Database or Supabase) is an isolated change. See PLAN.md.
 */
import * as React from 'react'
import { toast } from 'sonner'
import type { DemoDB, User } from './domain/types'
import { buildSeed, DB_VERSION } from './domain/seed'
import { DomainError } from './domain/workflow'

const DB_KEY = 'sdms-demo-db'
const SESSION_KEY = 'sdms-demo-session'

type Mutation = (db: DemoDB, user: User, now: string) => DemoDB
type Creation = (db: DemoDB, user: User, now: string) => { db: DemoDB; id: string }

interface SDMSContext {
  ready: boolean
  db: DemoDB
  user: User | null
  login: (userId: string) => void
  logout: () => void
  /** Runs a workflow mutation; shows toast on success/failure. Returns true on success. */
  act: (fn: Mutation, success?: string) => boolean
  create: (fn: Creation, success?: string) => string | null
  resetDemo: () => void
}

const Ctx = React.createContext<SDMSContext | null>(null)

function loadDb(): DemoDB {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DemoDB
      if (parsed.version === DB_VERSION) return parsed
    }
  } catch {
    /* fall through to seed */
  }
  const seed = buildSeed()
  saveDb(seed)
  return seed
}

function saveDb(db: DemoDB) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
    return true
  } catch {
    toast.error('Penyimpanan browser penuh. Kurangi ukuran lampiran atau reset data demo.')
    return false
  }
}

const EMPTY: DemoDB = {
  version: DB_VERSION,
  branches: [],
  users: [],
  customers: [],
  products: [],
  salesOrders: [],
  suratJalan: [],
  audit: [],
  config: { soPattern: '', sjPattern: '', seqPadding: 4, varianceTolerancePct: 0, counters: {} },
}

export function SDMSProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = React.useState(false)
  const [db, setDb] = React.useState<DemoDB>(EMPTY)
  const [userId, setUserId] = React.useState<string | null>(null)
  const dbRef = React.useRef(db)
  React.useEffect(() => {
    dbRef.current = db
  }, [db])

  React.useEffect(() => {
    const initial = loadDb()
    dbRef.current = initial
    setDb(initial)
    setUserId(localStorage.getItem(SESSION_KEY))
    setReady(true)
    const onStorage = (e: StorageEvent) => {
      if (e.key === DB_KEY && e.newValue) setDb(JSON.parse(e.newValue))
      if (e.key === SESSION_KEY) setUserId(e.newValue)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const user = React.useMemo(
    () => db.users.find((u) => u.id === userId && u.active) ?? null,
    [db.users, userId],
  )
  const userRef = React.useRef(user)
  React.useEffect(() => {
    userRef.current = user
  }, [user])

  const commit = (next: DemoDB) => {
    if (!saveDb(next)) return false
    dbRef.current = next
    setDb(next)
    return true
  }

  const handleError = (e: unknown) => {
    if (e instanceof DomainError) toast.error(e.message)
    else {
      console.error(e)
      toast.error('Terjadi kesalahan tak terduga. Silakan coba lagi.')
    }
  }

  const value: SDMSContext = {
    ready,
    db,
    user,
    login: (id) => {
      localStorage.setItem(SESSION_KEY, id)
      setUserId(id)
    },
    logout: () => {
      localStorage.removeItem(SESSION_KEY)
      setUserId(null)
    },
    act: (fn, success) => {
      const u = userRef.current
      if (!u) return false
      try {
        const ok = commit(fn(dbRef.current, u, new Date().toISOString()))
        if (ok && success) toast.success(success)
        return ok
      } catch (e) {
        handleError(e)
        return false
      }
    },
    create: (fn, success) => {
      const u = userRef.current
      if (!u) return null
      try {
        const r = fn(dbRef.current, u, new Date().toISOString())
        if (!commit(r.db)) return null
        if (success) toast.success(success)
        return r.id
      } catch (e) {
        handleError(e)
        return null
      }
    },
    resetDemo: () => {
      const seed = buildSeed()
      commit(seed)
      toast.success('Data demo telah direset.')
    },
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSDMS() {
  const ctx = React.useContext(Ctx)
  if (!ctx) throw new Error('useSDMS must be used inside SDMSProvider')
  return ctx
}

/** Lookup helpers bound to the current snapshot. */
export function useLookups() {
  const { db } = useSDMS()
  return React.useMemo(() => {
    const m = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]))
    const branches = m(db.branches)
    const customers = m(db.customers)
    const products = m(db.products)
    const users = m(db.users)
    const sos = m(db.salesOrders)
    return {
      branch: (id?: string) => (id ? branches.get(id) : undefined),
      customer: (id?: string) => (id ? customers.get(id) : undefined),
      product: (id?: string) => (id ? products.get(id) : undefined),
      user: (id?: string) => (id ? users.get(id) : undefined),
      so: (id?: string) => (id ? sos.get(id) : undefined),
      userName: (id?: string) => (id ? (users.get(id)?.name ?? id) : '—'),
    }
  }, [db])
}
