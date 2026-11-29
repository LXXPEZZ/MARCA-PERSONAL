// Pruebas de las reglas de seguridad de Firestore.
// Se ejecutan contra el emulador local: npm run test:rules
import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { claimInvite, generateInviteCode } from '../src/lib/invites'
import type { InviteDoc } from '../src/lib/types'

let env: RulesTestEnvironment

const TRAINER = 'trainer-aaron'
const OTHER_TRAINER = 'trainer-otro'
const DAY = 24 * 60 * 60 * 1000

function db(uid?: string, email?: string): Firestore {
  const ctx = uid ? env.authenticatedContext(uid, { email: email ?? `${uid}@test.com` }) : env.unauthenticatedContext()
  return ctx.firestore() as unknown as Firestore
}

async function seed(path: string, data: Record<string, unknown>) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore() as unknown as Firestore, path), data)
  })
}

function inviteData(overrides: Partial<Record<keyof InviteDoc, unknown>> = {}) {
  return {
    trainerId: TRAINER,
    email: 'laura@test.com',
    displayName: 'Laura',
    status: 'pending',
    createdAt: Timestamp.now(),
    expiresAt: Timestamp.fromMillis(Date.now() + 7 * DAY),
    ...overrides,
  }
}

async function seedInvite(code: string, overrides: Partial<Record<keyof InviteDoc, unknown>> = {}) {
  const data = inviteData(overrides)
  await seed(`invites/${code}`, data)
  return data as unknown as InviteDoc
}

async function register(uid: string, email: string, code: string, invite: InviteDoc) {
  return claimInvite(db(uid, email), { code, uid, email, invite, timezone: 'Europe/Madrid' })
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-alm-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})

afterAll(async () => {
  await env.cleanup()
})

beforeEach(async () => {
  await env.clearFirestore()
  await seed(`users/${TRAINER}`, { role: 'trainer', displayName: 'Aaron', email: 'aaron@test.com', createdAt: Timestamp.now() })
  await seed(`users/${OTHER_TRAINER}`, { role: 'trainer', displayName: 'Otro', email: 'otro@test.com', createdAt: Timestamp.now() })
})

describe('invitaciones', () => {
  it('el entrenador crea una invitación válida', async () => {
    const code = generateInviteCode()
    await assertSucceeds(
      setDoc(doc(db(TRAINER), 'invites', code), { ...inviteData(), createdAt: serverTimestamp() }),
    )
  })

  it('rechaza códigos cortos, caducidades largas y emails en mayúsculas', async () => {
    const trainerDb = db(TRAINER)
    await assertFails(setDoc(doc(trainerDb, 'invites', 'corto'), { ...inviteData(), createdAt: serverTimestamp() }))
    await assertFails(
      setDoc(doc(trainerDb, 'invites', generateInviteCode()), {
        ...inviteData({ expiresAt: Timestamp.fromMillis(Date.now() + 30 * DAY) }),
        createdAt: serverTimestamp(),
      }),
    )
    await assertFails(
      setDoc(doc(trainerDb, 'invites', generateInviteCode()), {
        ...inviteData({ email: 'Laura@Test.com' }),
        createdAt: serverTimestamp(),
      }),
    )
  })

  it('un cliente o un visitante no pueden crear invitaciones', async () => {
    await assertFails(
      setDoc(doc(db('cualquiera'), 'invites', generateInviteCode()), {
        ...inviteData({ trainerId: 'cualquiera' }),
        createdAt: serverTimestamp(),
      }),
    )
    await assertFails(
      setDoc(doc(db(), 'invites', generateInviteCode()), { ...inviteData(), createdAt: serverTimestamp() }),
    )
  })

  it('cualquiera puede leer una invitación si conoce el código, pero nadie sin ser su entrenador puede listarlas', async () => {
    const code = generateInviteCode()
    await seedInvite(code)
    await assertSucceeds(getDoc(doc(db(), 'invites', code)))
    await assertFails(getDocs(collection(db(), 'invites')))
    await assertFails(getDocs(query(collection(db(OTHER_TRAINER), 'invites'), where('trainerId', '==', TRAINER))))
    await assertSucceeds(getDocs(query(collection(db(TRAINER), 'invites'), where('trainerId', '==', TRAINER))))
  })

  it('el entrenador puede anular su invitación, otro entrenador no', async () => {
    const code = generateInviteCode()
    await seedInvite(code)
    await assertFails(updateDoc(doc(db(OTHER_TRAINER), 'invites', code), { status: 'revoked' }))
    await assertSucceeds(updateDoc(doc(db(TRAINER), 'invites', code), { status: 'revoked' }))
  })
})

describe('alta de cliente', () => {
  it('un cliente invitado se registra y crea su usuario y su ficha', async () => {
    const code = generateInviteCode()
    const invite = await seedInvite(code)
    await assertSucceeds(register('laura', 'laura@test.com', code, invite))

    const client = await getDoc(doc(db('laura', 'laura@test.com'), 'clients', 'laura'))
    expect(client.data()?.trainerId).toBe(TRAINER)
    expect(client.data()?.status).toBe('active')
    const user = await getDoc(doc(db('laura', 'laura@test.com'), 'users', 'laura'))
    expect(user.data()?.role).toBe('client')
  })

  it('no se puede canjear con otro email', async () => {
    const code = generateInviteCode()
    const invite = await seedInvite(code)
    await assertFails(register('intruso', 'intruso@test.com', code, invite))
  })

  it('una invitación no se puede usar dos veces', async () => {
    const code = generateInviteCode()
    const invite = await seedInvite(code)
    await assertSucceeds(register('laura', 'laura@test.com', code, invite))
    await assertFails(register('laura2', 'laura@test.com', code, invite))
  })

  it('no se puede canjear una invitación caducada o anulada', async () => {
    const expired = generateInviteCode()
    const expiredInvite = await seedInvite(expired, { expiresAt: Timestamp.fromMillis(Date.now() - DAY) })
    await assertFails(register('laura', 'laura@test.com', expired, expiredInvite))

    const revoked = generateInviteCode()
    const revokedInvite = await seedInvite(revoked, { status: 'revoked' })
    await assertFails(register('laura', 'laura@test.com', revoked, revokedInvite))
  })

  it('nadie puede darse el rol de entrenador ni registrarse sin invitación', async () => {
    await assertFails(
      setDoc(doc(db('pirata'), 'users', 'pirata'), {
        role: 'trainer',
        displayName: 'Pirata',
        email: 'pirata@test.com',
        inviteId: generateInviteCode(),
        createdAt: serverTimestamp(),
      }),
    )
    await assertFails(
      setDoc(doc(db('pirata'), 'users', 'pirata'), {
        role: 'client',
        displayName: 'Pirata',
        email: 'pirata@test.com',
        inviteId: generateInviteCode(),
        createdAt: serverTimestamp(),
      }),
    )
  })

  it('el cliente no puede elegir otro entrenador al registrarse', async () => {
    const code = generateInviteCode()
    const invite = await seedInvite(code)
    await assertFails(register('laura', 'laura@test.com', code, { ...invite, trainerId: OTHER_TRAINER }))
  })
})

describe('fichas de cliente', () => {
  async function registerLaura() {
    const code = generateInviteCode()
    const invite = await seedInvite(code)
    await register('laura', 'laura@test.com', code, invite)
  }

  it('cada cliente solo ve su ficha', async () => {
    await registerLaura()
    const code = generateInviteCode()
    const invite = await seedInvite(code, { email: 'pablo@test.com', displayName: 'Pablo' })
    await register('pablo', 'pablo@test.com', code, invite)

    await assertSucceeds(getDoc(doc(db('laura', 'laura@test.com'), 'clients', 'laura')))
    await assertFails(getDoc(doc(db('pablo', 'pablo@test.com'), 'clients', 'laura')))
    await assertFails(getDoc(doc(db('pablo', 'pablo@test.com'), 'users', 'laura')))
  })

  it('el entrenador ve y lista solo sus clientes', async () => {
    await registerLaura()
    await assertSucceeds(getDoc(doc(db(TRAINER), 'clients', 'laura')))
    await assertSucceeds(getDoc(doc(db(TRAINER), 'users', 'laura')))
    await assertSucceeds(getDocs(query(collection(db(TRAINER), 'clients'), where('trainerId', '==', TRAINER))))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'clients', 'laura')))
    await assertFails(getDocs(collection(db(TRAINER), 'clients')))
  })

  it('el entrenador desactiva o archiva, pero no puede cambiar el propietario ni borrar', async () => {
    await registerLaura()
    const trainerDb = db(TRAINER)
    await assertSucceeds(updateDoc(doc(trainerDb, 'clients', 'laura'), { status: 'disabled', updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(doc(trainerDb, 'clients', 'laura'), { status: 'archived', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(trainerDb, 'clients', 'laura'), { status: 'borrado', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(trainerDb, 'clients', 'laura'), { trainerId: OTHER_TRAINER, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(db(OTHER_TRAINER), 'clients', 'laura'), { status: 'disabled', updatedAt: serverTimestamp() }))
  })

  it('el cliente no puede reactivarse ni cambiar sus objetivos', async () => {
    await registerLaura()
    await updateDoc(doc(db(TRAINER), 'clients', 'laura'), { status: 'disabled', updatedAt: serverTimestamp() })
    const lauraDb = db('laura', 'laura@test.com')
    await assertFails(updateDoc(doc(lauraDb, 'clients', 'laura'), { status: 'active', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(lauraDb, 'clients', 'laura'), { goals: 'Ser campeona', updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(doc(lauraDb, 'clients', 'laura'), { timezone: 'Atlantic/Canary', updatedAt: serverTimestamp() }))
  })
})
