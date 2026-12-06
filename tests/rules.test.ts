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
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { EMPTY_EXERCISE, addClientExercise, parseVideoUrl, removeClientExercise, swapOrder, updateClientExercise } from '../src/lib/exercises'
import { ageAt, computeResults, densityJP3, densityJP7, siri } from '../src/lib/bodycomp'
import { EMPTY_SKINFOLDS, addMeasurement, removeMeasurement, updateMeasurement } from '../src/lib/measurements'
import { estimateFps, jumpErrorCm, jumpHeightCm, realFlightMs } from '../src/lib/jump'
import { addJumpTest, addVelocityTest } from '../src/lib/jumpTests'
import { computeVelocity, estimate1RM, linearRegression, matchTemplate, pxPerMeter } from '../src/lib/velocity'
import { countRecords, exportClientData, exportTrainerData } from '../src/lib/exportData'
import { applyRestore, checkBackup, planRestore } from '../src/lib/restore'
import { EMPTY_SCORES, checkinId, checkinScore, markRead, previousWeek, replyCheckin, saveCheckin, sendMessage, unreadCount, weekStart } from '../src/lib/coach'
import { addProgressPhoto, deleteProgressPhoto, loadPhotoImage, updateProgressPhoto } from '../src/lib/photos'
import { EMPTY_LIBRARY_EXERCISE, addLibraryExercise, filterLibrary, missingFromLibrary, updateLibraryExercise } from '../src/lib/library'
import { claimInvite, createInvite, formatCode, generateInviteCode, generateShortCode, parseInviteInput } from '../src/lib/invites'
import { computeDashboard } from '../src/lib/dashboard'
import { activityBuckets, activityHeatmap, bodySeries, consistency, evaluationDates, exerciseHistory, perfSeries, radarScores, sessionVolume, sessionsInPeriod, valueAt, weeklyStats, wellnessAverages } from '../src/lib/progress'
import { addGoal, goalProgress, goalReached, removeGoal, setGoalStatus, updateGoal, type GoalInput } from '../src/lib/goals'
import { createOwnAccount } from '../src/lib/accounts'
import { emptyIntake, saveIntake } from '../src/lib/intake'
import { TESTS, TEST_BY_KEY, addPerformanceTest, change, estimate1RM as e1rm, resultFrom, statsOf, asymmetry } from '../src/lib/performance'
import { buildSessionExercises, emptySet, parseRestSeconds, plannedSetCount } from '../src/lib/sessions'
import { cloneWeek, currentWeekIndex, dayToSessionExercises, deleteProgram, describeChanges, emptyBlock, emptyExercise, emptyProgram, prescription, saveProgram, type ProgramInput } from '../src/lib/programs'
import type { ClientExerciseDoc, InviteDoc } from '../src/lib/types'
import { ageFrom, formFromDocs, giveHealthConsent, saveQuestionnaireStep, validateStep, type NutritionOwner, type QuestionnaireForm } from '../src/lib/nutrition/profile'
import { deleteNutritionData, saveNutritionShare } from '../src/lib/nutrition/sharing'
import { emptyWeek, savePlan } from '../src/lib/nutrition/plan'
import { setAiConsent, takeAiUsage } from '../src/lib/nutrition/aiPlan'
import { newMessage, saveChat } from '../src/lib/nutrition/aiChat'
import { emptyLog, saveLog } from '../src/lib/nutrition/tracking'
import { EMPTY_TEMPLATE, saveCalendar, toISO as toISODate } from '../src/lib/calendar'
import { listFromPlan, saveShoppingList } from '../src/lib/nutrition/shopping'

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

  it('el entrenador crea invitaciones con código corto y el cliente se registra con él', async () => {
    const code = await createInvite(db(TRAINER), TRAINER, { email: 'Marta@Test.com ', displayName: 'Marta' })
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{12}$/)
    const snap = await getDoc(doc(db(TRAINER), 'invites', code))
    const invite = snap.data() as InviteDoc
    expect(invite.email).toBe('marta@test.com')
    await assertSucceeds(register('marta', 'marta@test.com', code, invite))
    const user = await getDoc(doc(db('marta', 'marta@test.com'), 'users', 'marta'))
    expect(user.data()?.privacyAcceptedAt).toBeDefined()
  })

  it('el alta exige registrar la aceptación de la privacidad', async () => {
    const code = generateShortCode()
    await seedInvite(code)
    const d = db('laura', 'laura@test.com')
    const batch = writeBatch(d)
    batch.update(doc(d, 'invites', code), { status: 'used', usedBy: 'laura', usedAt: serverTimestamp() })
    batch.set(doc(d, 'users', 'laura'), { role: 'client', displayName: 'Laura', email: 'laura@test.com', inviteId: code, createdAt: serverTimestamp() })
    batch.set(doc(d, 'clients', 'laura'), {
      trainerId: TRAINER, displayName: 'Laura', email: 'laura@test.com', status: 'active', startDate: serverTimestamp(),
      goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    })
    await assertFails(batch.commit())
  })

  it('el código se reconoce escrito de cualquier forma', () => {
    const code = generateShortCode()
    expect(parseInviteInput(formatCode(code).toLowerCase())).toBe(code)
    expect(parseInviteInput(` ${formatCode(code)} `)).toBe(code)
    expect(parseInviteInput(`https://alm-performance.web.app/registro?codigo=${code}`)).toBe(code)
    const old = generateInviteCode()
    expect(parseInviteInput(`https://alm-performance.web.app/registro?codigo=${old}`)).toBe(old)
    expect(parseInviteInput('hola')).toBe('')
    expect(parseInviteInput('ABCD-EFGH-IJKL')).toBe('')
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

  it('el entrenador completa la ficha ampliada con datos válidos', async () => {
    await registerLaura()
    const ref = doc(db(TRAINER), 'clients', 'laura')
    const ok = { phone: '+34 600 11 22 33', level: 'intermediate', availability: 'L-X-V tarde', sportsHistory: 'Fútbol', injuries: 'Esguince tobillo 2024' }
    await assertSucceeds(updateDoc(ref, { ...ok, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { level: 'experto', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { phone: '<script>', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { injuries: 'x'.repeat(2001), updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(db('laura', 'laura@test.com'), 'clients', 'laura'), { injuries: '', updatedAt: serverTimestamp() }))
  })

  it('las observaciones privadas solo las ve y escribe su entrenador', async () => {
    await registerLaura()
    const notes = { trainerId: TRAINER, notes: 'Le motiva competir', updatedAt: serverTimestamp() }
    await assertSucceeds(getDoc(doc(db(TRAINER), 'clientPrivate', 'laura')))
    await assertSucceeds(setDoc(doc(db(TRAINER), 'clientPrivate', 'laura'), notes))
    await assertSucceeds(getDoc(doc(db(TRAINER), 'clientPrivate', 'laura')))
    await assertFails(getDoc(doc(db('laura', 'laura@test.com'), 'clientPrivate', 'laura')))
    await assertFails(setDoc(doc(db('laura', 'laura@test.com'), 'clientPrivate', 'laura'), { ...notes, trainerId: 'laura' }))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'clientPrivate', 'laura')))
    await assertFails(setDoc(doc(db(OTHER_TRAINER), 'clientPrivate', 'laura'), { ...notes, trainerId: OTHER_TRAINER }))
    await assertFails(getDocs(collection(db(TRAINER), 'clientPrivate')))
  })
})

describe('ejercicios de cada cliente', () => {
  const input = { ...EMPTY_EXERCISE, name: 'Sentadilla goblet', sets: '4', reps: '8-10', rest: '90 s', videoUrl: 'https://youtu.be/abcdefghijk' }

  async function registerClient(uid: string, trainerId = TRAINER) {
    const code = generateInviteCode()
    const invite = await seedInvite(code, { email: `${uid}@test.com`, displayName: uid, trainerId })
    await register(uid, `${uid}@test.com`, code, invite)
  }

  function exerciseData(overrides: Record<string, unknown> = {}) {
    return {
      trainerId: TRAINER,
      clientId: 'laura',
      ...input,
      order: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ...overrides,
    }
  }

  it('el entrenador añade, edita, ordena y quita ejercicios de su cliente', async () => {
    await registerClient('laura')
    const trainerDb = db(TRAINER)
    const a = await addClientExercise(trainerDb, TRAINER, 'laura', input, 1)
    const b = await addClientExercise(trainerDb, TRAINER, 'laura', { ...input, name: 'Press banca', videoUrl: '' }, 2)
    await assertSucceeds(updateClientExercise(trainerDb, a, { ...input, reps: '10-12' }))
    const q = query(collection(trainerDb, 'clientExercises'), where('clientId', '==', 'laura'), where('trainerId', '==', TRAINER))
    const before = await assertSucceeds(getDocs(q))
    const docs = before.docs.map((d) => ({ id: d.id, ...(d.data() as ClientExerciseDoc) }))
    await assertSucceeds(swapOrder(trainerDb, docs[0], docs[1]))
    await assertSucceeds(removeClientExercise(trainerDb, b))
    const after = await getDocs(q)
    expect(after.size).toBe(1)
    expect(after.docs[0].data().reps).toBe('10-12')
  })

  it('el cliente ve sus ejercicios pero no los de otro ni puede cambiarlos', async () => {
    await registerClient('laura')
    await registerClient('pablo')
    const id = await addClientExercise(db(TRAINER), TRAINER, 'laura', input, 1)
    const lauraDb = db('laura', 'laura@test.com')
    const pabloDb = db('pablo', 'pablo@test.com')
    const mine = await assertSucceeds(getDocs(query(collection(lauraDb, 'clientExercises'), where('clientId', '==', 'laura'))))
    expect(mine.size).toBe(1)
    await assertFails(getDoc(doc(pabloDb, 'clientExercises', id)))
    await assertFails(getDocs(query(collection(pabloDb, 'clientExercises'), where('clientId', '==', 'laura'))))
    await assertFails(updateDoc(doc(lauraDb, 'clientExercises', id), { reps: '1', updatedAt: serverTimestamp() }))
    await assertFails(deleteDoc(doc(lauraDb, 'clientExercises', id)))
    await assertFails(setDoc(doc(collection(lauraDb, 'clientExercises')), exerciseData({ trainerId: 'laura' })))
  })

  it('otro entrenador no puede ver ni añadir ejercicios a un cliente que no es suyo', async () => {
    await registerClient('laura')
    const id = await addClientExercise(db(TRAINER), TRAINER, 'laura', input, 1)
    const otherDb = db(OTHER_TRAINER)
    await assertFails(getDoc(doc(otherDb, 'clientExercises', id)))
    await assertFails(updateDoc(doc(otherDb, 'clientExercises', id), { reps: '1', updatedAt: serverTimestamp() }))
    await assertFails(deleteDoc(doc(otherDb, 'clientExercises', id)))
    await assertFails(setDoc(doc(collection(otherDb, 'clientExercises')), exerciseData({ trainerId: OTHER_TRAINER })))
    await assertFails(updateDoc(doc(db(TRAINER), 'clientExercises', id), { clientId: 'pablo', updatedAt: serverTimestamp() }))
  })

  it('rechaza datos inválidos', async () => {
    await registerClient('laura')
    const trainerDb = db(TRAINER)
    const ref = () => doc(collection(trainerDb, 'clientExercises'))
    await assertFails(setDoc(ref(), exerciseData({ name: '' })))
    await assertFails(setDoc(ref(), exerciseData({ videoUrl: 'http://youtu.be/abcdefghijk' })))
    await assertFails(setDoc(ref(), exerciseData({ videoUrl: 'https://ejemplo.com/video' })))
    await assertFails(setDoc(ref(), exerciseData({ clientId: 'no-existe' })))
    await assertFails(setDoc(ref(), exerciseData({ order: 'primero' })))
    await assertFails(setDoc(ref(), exerciseData({ extra: 'campo' })))
    await assertSucceeds(setDoc(ref(), exerciseData({ videoUrl: '' })))
    await assertSucceeds(setDoc(ref(), exerciseData({ videoUrl: 'https://vimeo.com/123456789/abcdef1234' })))
  })
})

describe('entrenamientos realizados', () => {
  async function setup() {
    const code = generateInviteCode()
    const invite = await seedInvite(code)
    await register('laura', 'laura@test.com', code, invite)
    const exId = await addClientExercise(db(TRAINER), TRAINER, 'laura', { ...EMPTY_EXERCISE, name: 'Sentadilla', sets: '3', reps: '8' }, 1)
    const snap = await getDoc(doc(db(TRAINER), 'clientExercises', exId))
    const exercises = buildSessionExercises([{ id: exId, ...(snap.data() as ClientExerciseDoc) }])
    return { lauraDb: db('laura', 'laura@test.com'), exercises }
  }

  function sessionData(exercises: unknown[], overrides: Record<string, unknown> = {}) {
    return {
      trainerId: TRAINER,
      clientId: 'laura',
      status: 'in_progress',
      exercises,
      notes: '',
      startedAt: serverTimestamp(),
      finishedAt: null,
      updatedAt: serverTimestamp(),
      ...overrides,
    }
  }

  it('el cliente empieza, registra con observaciones y termina; luego solo se corrige marcando la fecha', async () => {
    const { lauraDb, exercises } = await setup()
    const ref = doc(collection(lauraDb, 'sessions'))
    await assertSucceeds(setDoc(ref, sessionData(exercises)))
    const logged = exercises.map((e) => ({
      ...e,
      notes: 'Rodilla bien',
      sets: e.sets.map((x) => ({ ...x, weightKg: 40, reps: 8, rpe: 8, done: true, notes: 'Última costó' })),
    }))
    await assertSucceeds(updateDoc(ref, { exercises: logged, notes: 'Dormí poco', updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(ref, { status: 'completed', finishedAt: serverTimestamp(), updatedAt: serverTimestamp(), sessionRpe: 7 }))
    // Sin marcar la corrección no se puede cambiar, ni volver a abrirlo.
    await assertFails(updateDoc(ref, { notes: 'cambio', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { status: 'in_progress', finishedAt: null, updatedAt: serverTimestamp(), editedAt: serverTimestamp() }))

    const trainerView = await assertSucceeds(getDocs(query(collection(db(TRAINER), 'sessions'), where('clientId', '==', 'laura'), where('trainerId', '==', TRAINER))))
    expect(trainerView.docs[0].data().exercises[0].sets[0].notes).toBe('Última costó')
  })

  it('el cliente no puede falsear entrenador, dueño, fechas ni crearla ya terminada', async () => {
    const { lauraDb, exercises } = await setup()
    const ref = () => doc(collection(lauraDb, 'sessions'))
    await assertFails(setDoc(ref(), sessionData(exercises, { trainerId: OTHER_TRAINER })))
    await assertFails(setDoc(ref(), sessionData(exercises, { clientId: 'pablo' })))
    await assertFails(setDoc(ref(), sessionData(exercises, { status: 'completed' })))
    await assertFails(setDoc(ref(), sessionData(exercises, { startedAt: Timestamp.fromMillis(Date.now() - 7 * DAY) })))
    await assertFails(setDoc(ref(), sessionData([])))
    const ok = ref()
    await assertSucceeds(setDoc(ok, sessionData(exercises)))
    await assertFails(updateDoc(ok, { trainerId: OTHER_TRAINER, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ok, { status: 'completed', finishedAt: Timestamp.fromMillis(Date.now() - DAY), updatedAt: serverTimestamp() }))
  })

  it('puede descartar una sesión sin terminar; el entrenador no puede editarla; otros no la ven', async () => {
    const { lauraDb, exercises } = await setup()
    const ref = doc(collection(lauraDb, 'sessions'))
    await setDoc(ref, sessionData(exercises))
    await assertFails(updateDoc(doc(db(TRAINER), 'sessions', ref.id), { notes: 'x', updatedAt: serverTimestamp() }))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'sessions', ref.id)))
    await assertFails(getDoc(doc(db('pablo', 'pablo@test.com'), 'sessions', ref.id)))
    await assertSucceeds(deleteDoc(ref))
  })

  it('un cliente desactivado no puede entrenar', async () => {
    const { lauraDb, exercises } = await setup()
    await updateDoc(doc(db(TRAINER), 'clients', 'laura'), { status: 'disabled', updatedAt: serverTimestamp() })
    await assertFails(setDoc(doc(collection(lauraDb, 'sessions')), sessionData(exercises)))
  })

  it('corregir un entreno terminado: el cliente 7 días, el entrenador siempre, nadie más', async () => {
    const { lauraDb, exercises } = await setup()
    const ref = doc(collection(lauraDb, 'sessions'))
    await setDoc(ref, sessionData(exercises))
    await updateDoc(ref, { status: 'completed', finishedAt: serverTimestamp(), updatedAt: serverTimestamp() })
    const fixed = exercises.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x, weightKg: 100, reps: 5, done: true })) }))
    await assertSucceeds(updateDoc(ref, { exercises: fixed, sessionRpe: 8, updatedAt: serverTimestamp(), editedAt: serverTimestamp() }))
    // Esfuerzo fuera de 1-10, cambiar fechas o dueño: no.
    await assertFails(updateDoc(ref, { sessionRpe: 11, updatedAt: serverTimestamp(), editedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { finishedAt: serverTimestamp(), updatedAt: serverTimestamp(), editedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { trainerId: OTHER_TRAINER, updatedAt: serverTimestamp(), editedAt: serverTimestamp() }))
    // Otro entrenador, no.
    await assertFails(updateDoc(doc(db(OTHER_TRAINER), 'sessions', ref.id), { notes: 'x', updatedAt: serverTimestamp(), editedAt: serverTimestamp() }))
    // Su entrenador, sí.
    await assertSucceeds(updateDoc(doc(db(TRAINER), 'sessions', ref.id), { notes: 'Peso corregido', updatedAt: serverTimestamp(), editedAt: serverTimestamp() }))

    // Pasados 7 días, el cliente ya no; el entrenador sí puede borrarlo.
    const old = doc(collection(lauraDb, 'sessions'))
    await seed(`sessions/${old.id}`, { ...sessionData(exercises), status: 'completed', startedAt: Timestamp.fromMillis(Date.now() - 9 * DAY), finishedAt: Timestamp.fromMillis(Date.now() - 9 * DAY), updatedAt: Timestamp.fromMillis(Date.now() - 9 * DAY) })
    await assertFails(updateDoc(old, { notes: 'tarde', updatedAt: serverTimestamp(), editedAt: serverTimestamp() }))
    await assertFails(deleteDoc(old))
    await assertFails(deleteDoc(doc(db(OTHER_TRAINER), 'sessions', old.id)))
    await assertSucceeds(deleteDoc(doc(db(TRAINER), 'sessions', old.id)))
    // El reciente lo puede borrar el propio cliente.
    await assertSucceeds(deleteDoc(ref))
  })

  it('interpreta series y descansos planificados', () => {
    expect(plannedSetCount('4')).toBe(4)
    expect(plannedSetCount('3-4')).toBe(4)
    expect(plannedSetCount('')).toBe(3)
    expect(parseRestSeconds('90 s')).toBe(90)
    expect(parseRestSeconds('2 min')).toBe(120)
    expect(parseRestSeconds('1:30')).toBe(90)
    expect(parseRestSeconds('1,5 min')).toBe(90)
    expect(parseRestSeconds('')).toBeNull()
  })
})

describe('exportar todo', () => {
  it('el entrenador y el cliente pueden descargar sus datos y no los de otros', async () => {
    const code = generateInviteCode()
    const invite = await seedInvite(code)
    await register('laura', 'laura@test.com', code, invite)
    await addClientExercise(db(TRAINER), TRAINER, 'laura', { ...EMPTY_EXERCISE, name: 'Sentadilla' }, 1)
    await seedInvite(generateInviteCode(), { email: 'pablo@test.com' })

    const trainerFile = await exportTrainerData(db(TRAINER), TRAINER)
    expect(trainerFile.collections.clients).toHaveLength(1)
    expect(trainerFile.collections.invites).toHaveLength(2)
    expect(trainerFile.collections.clientExercises).toHaveLength(1)
    expect(typeof trainerFile.collections.clients[0].createdAt).toBe('string')

    const otherFile = await exportTrainerData(db(OTHER_TRAINER), OTHER_TRAINER)
    expect(countRecords(otherFile)).toBe(0)

    const clientFile = await exportClientData(db('laura', 'laura@test.com'), 'laura')
    expect(clientFile.collections.users).toHaveLength(1)
    expect(clientFile.collections.clientExercises).toHaveLength(1)
    await expect(exportClientData(db('pablo', 'pablo@test.com'), 'laura')).rejects.toThrow()
  })
})

describe('mediciones corporales', () => {
  const base = {
    date: '2026-11-29',
    weightKg: 72.5,
    heightCm: 175,
    waistCm: 80,
    hipCm: 95,
    chestCm: null,
    armCm: null,
    thighCm: null,
    skinfolds: { ...EMPTY_SKINFOLDS, chest: 10, abdomen: 20, thigh: 15 },
    notes: '',
  }

  async function registerLaura() {
    const code = generateInviteCode()
    const invite = await seedInvite(code)
    await register('laura', 'laura@test.com', code, invite)
  }

  function raw(overrides: Record<string, unknown> = {}) {
    return { trainerId: TRAINER, clientId: 'laura', ...base, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...overrides }
  }

  it('el entrenador registra, corrige y borra; el cliente solo lee las suyas', async () => {
    await registerLaura()
    const trainerDb = db(TRAINER)
    const ref = await addMeasurement(trainerDb, TRAINER, 'laura', base)
    await assertSucceeds(updateMeasurement(trainerDb, ref.id, { ...base, weightKg: 72 }))
    const lauraDb = db('laura', 'laura@test.com')
    const mine = await assertSucceeds(getDocs(query(collection(lauraDb, 'bodyMeasurements'), where('clientId', '==', 'laura'))))
    expect(mine.docs[0].data().weightKg).toBe(72)
    await assertFails(updateDoc(doc(lauraDb, 'bodyMeasurements', ref.id), { weightKg: 60, updatedAt: serverTimestamp() }))
    await assertFails(deleteDoc(doc(lauraDb, 'bodyMeasurements', ref.id)))
    await assertFails(setDoc(doc(collection(lauraDb, 'bodyMeasurements')), raw({ trainerId: 'laura' })))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'bodyMeasurements', ref.id)))
    await assertFails(getDoc(doc(db('pablo', 'pablo@test.com'), 'bodyMeasurements', ref.id)))
    await assertSucceeds(removeMeasurement(trainerDb, ref.id))
  })

  it('rechaza datos imposibles o mal formados', async () => {
    await registerLaura()
    const trainerDb = db(TRAINER)
    const ref = () => doc(collection(trainerDb, 'bodyMeasurements'))
    await assertFails(setDoc(ref(), raw({ weightKg: 5 })))
    await assertFails(setDoc(ref(), raw({ heightCm: 400 })))
    await assertFails(setDoc(ref(), raw({ weightKg: '72' })))
    await assertFails(setDoc(ref(), raw({ date: '29/11/2026' })))
    await assertFails(setDoc(ref(), raw({ skinfolds: { ...EMPTY_SKINFOLDS, chest: 200 } })))
    await assertFails(setDoc(ref(), raw({ skinfolds: { chest: 10 } })))
    await assertFails(setDoc(ref(), raw({ clientId: 'no-existe' })))
    await assertFails(setDoc(doc(collection(db(OTHER_TRAINER), 'bodyMeasurements')), raw({ trainerId: OTHER_TRAINER })))
    await assertSucceeds(setDoc(ref(), raw()))
  })

  it('el entrenador guarda sexo y fecha de nacimiento en la ficha, con valores válidos', async () => {
    await registerLaura()
    const trainerDb = db(TRAINER)
    await assertSucceeds(updateDoc(doc(trainerDb, 'clients', 'laura'), { sex: 'female', birthDate: '1995-04-12', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(trainerDb, 'clients', 'laura'), { sex: 'otro', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(trainerDb, 'clients', 'laura'), { birthDate: '12/04/1995', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(db('laura', 'laura@test.com'), 'clients', 'laura'), { sex: 'male', updatedAt: serverTimestamp() }))
  })

  it('calcula la composición corporal con las fórmulas publicadas', () => {
    const folds = { ...EMPTY_SKINFOLDS, chest: 10, abdomen: 20, thigh: 15 }
    // Jackson-Pollock 3 pliegues, hombre de 30 años, suma 45 mm → densidad 1,0677 → 13,6 % (Siri)
    expect(densityJP3('male', 30, folds)).toBeCloseTo(1.0677, 4)
    expect(siri(densityJP3('male', 30, folds)!)).toBeCloseTo(13.6, 1)
    // Mujer: tríceps, suprailíaco y muslo
    const f = { ...EMPTY_SKINFOLDS, triceps: 18, suprailiac: 14, thigh: 25 }
    expect(siri(densityJP3('female', 28, f)!)).toBeCloseTo(23.0, 1)
    // Con los 7 pliegues se usa JP7
    const seven = { chest: 8, abdomen: 15, thigh: 12, triceps: 9, suprailiac: 11, subscapular: 12, midaxillary: 9 }
    const r7 = computeResults({ weightKg: 80, heightCm: 180, waistCm: 82, hipCm: 98, skinfolds: seven }, 'male', 35)
    expect(r7.method).toBe('JP7')
    expect(r7.fatPercent).toBeCloseTo(siri(densityJP7('male', 35, seven)!), 6)
    expect(r7.fatMassKg! + r7.leanMassKg!).toBeCloseTo(80, 6)
    expect(r7.bmi).toBeCloseTo(24.69, 2)
    expect(r7.waistHeight).toBeCloseTo(0.456, 3)
    // Sin sexo o edad no se inventa el %
    const noSex = computeResults({ weightKg: 80, heightCm: 180, waistCm: null, hipCm: null, skinfolds: folds }, null, null)
    expect(noSex.fatPercent).toBeNull()
    expect(noSex.warnings.length).toBe(1)
    // Faltan pliegues para la fórmula
    expect(computeResults({ weightKg: 80, heightCm: null, waistCm: null, hipCm: null, skinfolds: { ...EMPTY_SKINFOLDS, chest: 10 } }, 'male', 30).fatPercent).toBeNull()
    // Fuera de la edad de la fórmula avisa
    expect(computeResults({ weightKg: 70, heightCm: null, waistCm: null, hipCm: null, skinfolds: folds }, 'male', 70).warnings.join()).toMatch(/18 a 61/)
    expect(ageAt('1995-12-01', '2026-11-29')).toBe(30)
    expect(ageAt('1995-11-29', '2026-11-29')).toBe(31)
  })
})

describe('pruebas de salto', () => {
  async function registerLaura() {
    const code = generateInviteCode()
    const invite = await seedInvite(code)
    await register('laura', 'laura@test.com', code, invite)
  }
  const jump = { date: '2026-11-29', type: 'cmj' as const, flightTimeMs: 500, captureFps: 240, notes: '' }

  it('calcula la altura por tiempo de vuelo', () => {
    expect(jumpHeightCm(500)).toBeCloseTo(30.66, 2)
    expect(jumpErrorCm(500, 240)).toBeCloseTo(0.51, 2)
    expect(jumpErrorCm(500, 30)).toBeCloseTo(4.09, 2)
    // Vídeo a cámara lenta: 4 s en el vídeo a 30 fps grabado a 240 fps = 0,5 s reales
    expect(realFlightMs(1, 5, 30, 240)).toBeCloseTo(500, 6)
    expect(realFlightMs(1, 1.5, 60, 60)).toBeCloseTo(500, 6)
    expect(estimateFps(Array.from({ length: 30 }, (_, i) => i / 59.94))).toBe(60)
    expect(estimateFps([0, 0.1])).toBeNull()
  })

  it('entrenador y cliente registran saltos; ambos los leen; solo el entrenador borra', async () => {
    await registerLaura()
    const t = await addJumpTest(db(TRAINER), { ...jump, trainerId: TRAINER, clientId: 'laura', createdBy: TRAINER })
    const lauraDb = db('laura', 'laura@test.com')
    const c = await addJumpTest(lauraDb, { ...jump, flightTimeMs: 480, trainerId: TRAINER, clientId: 'laura', createdBy: 'laura' })
    const seen = await assertSucceeds(getDocs(query(collection(db(TRAINER), 'jumpTests'), where('clientId', '==', 'laura'), where('trainerId', '==', TRAINER))))
    expect(seen.size).toBe(2)
    await assertSucceeds(getDocs(query(collection(lauraDb, 'jumpTests'), where('clientId', '==', 'laura'))))
    await assertFails(deleteDoc(doc(lauraDb, 'jumpTests', c.id)))
    await assertFails(updateDoc(doc(db(TRAINER), 'jumpTests', t.id), { notes: 'x' }))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'jumpTests', t.id)))
    await assertSucceeds(deleteDoc(doc(db(TRAINER), 'jumpTests', c.id)))
  })

  it('no se puede inventar la altura ni registrar saltos de otros', async () => {
    await registerLaura()
    const lauraDb = db('laura', 'laura@test.com')
    const raw = (o: Record<string, unknown>) => ({
      trainerId: TRAINER, clientId: 'laura', createdBy: 'laura', ...jump, heightCm: jumpHeightCm(500), createdAt: serverTimestamp(), ...o,
    })
    const ref = () => doc(collection(lauraDb, 'jumpTests'))
    await assertFails(setDoc(ref(), raw({ heightCm: 60 })))
    await assertFails(setDoc(ref(), raw({ flightTimeMs: 2000, heightCm: jumpHeightCm(2000) })))
    await assertFails(setDoc(ref(), raw({ trainerId: OTHER_TRAINER })))
    await assertFails(setDoc(ref(), raw({ createdBy: TRAINER })))
    await assertFails(setDoc(ref(), raw({ type: 'saltito' })))
    await assertFails(setDoc(doc(collection(db(OTHER_TRAINER), 'jumpTests')), raw({ trainerId: OTHER_TRAINER, createdBy: OTHER_TRAINER })))
    await assertSucceeds(setDoc(ref(), raw({})))
  })
})

describe('velocidad de la carga', () => {
  it('calcula escala, velocidad media y pico', () => {
    expect(pxPerMeter({ x: 0, y: 0 }, { x: 90, y: 0 }, 0.45)).toBeCloseTo(200, 6)
    // Sube 100 px (0,5 m a 200 px/m) en 0,5 s a velocidad constante → 1 m/s
    const pts = Array.from({ length: 31 }, (_, i) => ({ t: i / 60, y: 450 - (i * 100) / 30 }))
    const r = computeVelocity(pts, 200)!
    expect(r.rangeM).toBeCloseTo(0.5, 6)
    expect(r.meanVelocity).toBeCloseTo(1, 6)
    expect(r.peakVelocity).toBeCloseTo(1, 6)
    expect(computeVelocity(pts.slice(0, 2), 200)).toBeNull()
  })

  it('perfil carga-velocidad y 1RM estimado', () => {
    // v = 1,5 − 0,01·carga → a 0,3 m/s la carga es 120 kg
    const loads = [40, 60, 80, 100]
    const reg = linearRegression(loads, loads.map((l) => 1.5 - 0.01 * l))!
    expect(reg.slope).toBeCloseTo(-0.01, 8)
    expect(reg.r2).toBeCloseTo(1, 8)
    expect(estimate1RM(reg, 0.3)).toBeCloseTo(120, 6)
    expect(estimate1RM({ intercept: 1, slope: 0.01, r2: 1 }, 0.3)).toBeNull()
    expect(linearRegression([50, 50], [1, 0.9])).toBeNull()
  })

  it('el seguimiento encuentra el disco desplazado', () => {
    const w = 80, h = 80
    const img = (cx: number, cy: number) => {
      const d = new Array(w * h).fill(20)
      for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) d[(cy + y) * w + cx + x] = x * x + y * y < 20 ? 250 : 120
      return d
    }
    const a = img(40, 50)
    const tpl: number[] = []
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) tpl.push(a[(50 - 8 + y) * w + 40 - 8 + x])
    const found = matchTemplate({ data: img(43, 41), width: w, height: h }, { data: tpl, size: 16 }, { x: 40, y: 50 }, 12)
    expect(found).toEqual({ x: 43, y: 41 })
  })

  it('permisos y rangos', async () => {
    const code = generateInviteCode()
    const invite = await seedInvite(code)
    await register('laura', 'laura@test.com', code, invite)
    const lauraDb = db('laura', 'laura@test.com')
    const base = { date: '2026-11-29', exercise: 'Sentadilla', loadKg: 80, meanVelocity: 0.62, peakVelocity: 0.9, rangeM: 0.55, captureFps: 60, notes: '' }
    const mine = await addVelocityTest(lauraDb, { ...base, trainerId: TRAINER, clientId: 'laura', createdBy: 'laura' })
    await addVelocityTest(db(TRAINER), { ...base, loadKg: 100, meanVelocity: 0.45, peakVelocity: 0.7, trainerId: TRAINER, clientId: 'laura', createdBy: TRAINER })
    const seen = await assertSucceeds(getDocs(query(collection(db(TRAINER), 'velocityTests'), where('clientId', '==', 'laura'), where('trainerId', '==', TRAINER))))
    expect(seen.size).toBe(2)
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'velocityTests', mine.id)))
    await assertFails(deleteDoc(doc(lauraDb, 'velocityTests', mine.id)))
    const raw = (o: Record<string, unknown>) => ({ trainerId: TRAINER, clientId: 'laura', createdBy: 'laura', ...base, createdAt: serverTimestamp(), ...o })
    const ref = () => doc(collection(lauraDb, 'velocityTests'))
    await assertFails(setDoc(ref(), raw({ meanVelocity: 9 })))
    await assertFails(setDoc(ref(), raw({ peakVelocity: 0.3 })))
    await assertFails(setDoc(ref(), raw({ loadKg: null })))
    await assertFails(setDoc(ref(), raw({ trainerId: OTHER_TRAINER })))
    await assertSucceeds(setDoc(ref(), raw({})))
    await assertSucceeds(deleteDoc(doc(db(TRAINER), 'velocityTests', mine.id)))
  })
})

describe('enlaces de vídeo', () => {
  it('reconoce YouTube y Vimeo y rechaza el resto', () => {
    expect(parseVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')?.id).toBe('dQw4w9WgXcQ')
    expect(parseVideoUrl('https://youtu.be/dQw4w9WgXcQ?t=10')?.id).toBe('dQw4w9WgXcQ')
    expect(parseVideoUrl('https://youtube.com/shorts/dQw4w9WgXcQ')?.provider).toBe('youtube')
    expect(parseVideoUrl('https://vimeo.com/123456789/abcdef1234')?.embedUrl).toBe('https://player.vimeo.com/video/123456789?h=abcdef1234')
    expect(parseVideoUrl('http://youtu.be/dQw4w9WgXcQ')).toBeNull()
    expect(parseVideoUrl('https://ejemplo.com/video')).toBeNull()
    expect(parseVideoUrl('no es un enlace')).toBeNull()
  })
})

describe('biblioteca de ejercicios', () => {
  const hip = { ...EMPTY_LIBRARY_EXERCISE, name: 'Hip thrust', region: 'lower' as const, muscleGroups: ['glutes' as const], goals: ['strength' as const], videoUrl: 'https://youtu.be/abc123' }

  it('cada entrenador gestiona solo su biblioteca', async () => {
    const id = await addLibraryExercise(db(TRAINER), TRAINER, hip)
    await assertSucceeds(getDocs(query(collection(db(TRAINER), 'exerciseLibrary'), where('trainerId', '==', TRAINER))))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'exerciseLibrary', id)))
    await assertFails(updateLibraryExercise(db(OTHER_TRAINER), id, { ...hip, name: 'Robado' }))
    await assertFails(deleteDoc(doc(db(OTHER_TRAINER), 'exerciseLibrary', id)))
    await assertSucceeds(updateLibraryExercise(db(TRAINER), id, { ...hip, cues: 'Mentón dentro' }))
    await assertSucceeds(deleteDoc(doc(db(TRAINER), 'exerciseLibrary', id)))
  })

  it('un cliente no puede leer ni escribir la biblioteca', async () => {
    const code = generateInviteCode()
    await register('laura', 'laura@test.com', code, await seedInvite(code))
    const id = await addLibraryExercise(db(TRAINER), TRAINER, hip)
    await assertFails(getDoc(doc(db('laura', 'laura@test.com'), 'exerciseLibrary', id)))
    await assertFails(addLibraryExercise(db('laura', 'laura@test.com'), 'laura', hip))
  })

  it('valida categorías y vídeo', async () => {
    await assertFails(addLibraryExercise(db(TRAINER), TRAINER, { ...hip, region: 'cabeza' as never }))
    await assertFails(addLibraryExercise(db(TRAINER), TRAINER, { ...hip, muscleGroups: ['orejas' as never] }))
    await assertFails(addLibraryExercise(db(TRAINER), TRAINER, { ...hip, goals: ['magia' as never] }))
    await assertFails(addLibraryExercise(db(TRAINER), TRAINER, { ...hip, videoUrl: 'http://malo.com/x' }))
    await assertFails(addLibraryExercise(db(TRAINER), TRAINER, { ...hip, name: '' }))
  })

  it('filtros y paso de ejercicios existentes', () => {
    const list = [
      { ...hip, name: 'Hip thrust' },
      { ...EMPTY_LIBRARY_EXERCISE, name: 'Press banca', region: 'upper' as const, muscleGroups: ['chest' as const], goals: ['strength' as const] },
      { ...EMPTY_LIBRARY_EXERCISE, name: 'Salto al cajón', region: 'lower' as const, goals: ['plyometrics' as const] },
    ]
    expect(filterLibrary(list, { search: '', region: 'lower', muscle: '', goal: '' }).map((e) => e.name)).toEqual(['Hip thrust', 'Salto al cajón'])
    expect(filterLibrary(list, { search: 'cajon', region: '', muscle: '', goal: '' }).map((e) => e.name)).toEqual(['Salto al cajón'])
    expect(filterLibrary(list, { search: '', region: '', muscle: 'chest', goal: 'strength' }).map((e) => e.name)).toEqual(['Press banca'])
    const used = [{ name: 'hip  THRUST' }, { name: 'Remo' }, { name: 'remo' }].map((e, i) => ({ id: String(i), ...e })) as never[]
    expect(missingFromLibrary(used, list).map((e: { name: string }) => e.name)).toEqual(['Remo'])
  })
})

describe('rutinas', () => {
  const LAURA = db.bind(null, 'laura', 'laura@test.com')
  function sample(clientId = ''): ProgramInput {
    const p = emptyProgram(clientId)
    p.name = 'Fuerza base'
    const block = emptyBlock('superset')
    block.rounds = '3'
    block.exercises.push(emptyExercise({ name: 'Press banca', sets: '4', reps: '6', load: '80 kg', rir: '2', rest: '2 min' }))
    block.exercises.push(emptyExercise({ name: 'Remo con barra', sets: '4', reps: '8' }))
    p.weeks[0].days[0].blocks.push(block)
    return p
  }
  async function withClient() {
    const code = generateInviteCode()
    await register('laura', 'laura@test.com', code, await seedInvite(code))
  }

  it('el entrenador crea, edita y borra sus rutinas; guarda historial', async () => {
    await withClient()
    const p = sample('laura')
    const id = await saveProgram(db(TRAINER), TRAINER, null, p, null)
    const next = structuredClone(p)
    next.weeks[0].days[0].blocks[0].exercises[0].load = '82,5 kg'
    await assertSucceeds(saveProgram(db(TRAINER), TRAINER, id, next, p))
    const changes = await getDocs(query(collection(db(TRAINER), 'programChanges'), where('trainerId', '==', TRAINER), where('programId', '==', id)))
    expect(changes.size).toBe(2)
    await assertFails(saveProgram(db(OTHER_TRAINER), OTHER_TRAINER, id, next, p))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'programs', id)))
    await assertSucceeds(deleteProgram(db(TRAINER), TRAINER, id))
  })

  it('el cliente solo ve sus rutinas activas y no puede cambiarlas', async () => {
    await withClient()
    const draftId = await saveProgram(db(TRAINER), TRAINER, null, sample('laura'), null)
    const activeId = await saveProgram(db(TRAINER), TRAINER, null, { ...sample('laura'), status: 'active' }, null)
    const tplId = await saveProgram(db(TRAINER), TRAINER, null, sample(), null)
    await assertFails(getDoc(doc(LAURA(), 'programs', draftId)))
    await assertFails(getDoc(doc(LAURA(), 'programs', tplId)))
    await assertSucceeds(getDoc(doc(LAURA(), 'programs', activeId)))
    const mine = await assertSucceeds(getDocs(query(collection(LAURA(), 'programs'), where('clientId', '==', 'laura'), where('status', '==', 'active'))))
    expect(mine.size).toBe(1)
    await assertFails(getDocs(query(collection(LAURA(), 'programs'), where('clientId', '==', 'laura'))))
    await assertFails(updateDoc(doc(LAURA(), 'programs', activeId), { name: 'Mía' }))
    await assertFails(getDocs(query(collection(LAURA(), 'programChanges'), where('trainerId', '==', TRAINER))))
  })

  it('no se puede asignar a un cliente de otro entrenador ni con datos inválidos', async () => {
    await withClient()
    await assertFails(saveProgram(db(OTHER_TRAINER), OTHER_TRAINER, null, sample('laura'), null))
    await assertFails(saveProgram(db(TRAINER), TRAINER, null, { ...sample(), name: '' }, null))
    await assertFails(saveProgram(db(TRAINER), TRAINER, null, { ...sample(), status: 'publicada' as never }, null))
    await assertFails(saveProgram(db(TRAINER), TRAINER, null, { ...sample(), startDate: 'mañana' }, null))
    await assertFails(saveProgram(db(TRAINER), TRAINER, null, { ...sample(), weeks: [] }, null))
  })

  it('el cliente empieza un día de su rutina con título y el plan copiado', async () => {
    await withClient()
    const p = sample('laura')
    const exercises = dayToSessionExercises(p.weeks[0].days[0], plannedSetCount, emptySet)
    expect(exercises.map((e) => e.name)).toEqual(['A1. Press banca', 'A2. Remo con barra'])
    expect(exercises[0].sets).toHaveLength(4)
    expect(exercises[0].planned.notes).toContain('RIR 2')
    expect(exercises[0].planned.notes).toContain('Superserie · 3 vueltas')
    const ref = doc(collection(LAURA(), 'sessions'))
    const base = { trainerId: TRAINER, clientId: 'laura', status: 'in_progress', exercises, notes: '', startedAt: serverTimestamp(), finishedAt: null, updatedAt: serverTimestamp() }
    // Puede escuchar su sesión antes de que exista en el servidor (no revela nada).
    await assertSucceeds(getDoc(ref))
    await assertSucceeds(setDoc(ref, { ...base, title: 'Fuerza base · Día 1' }))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'sessions', ref.id)))
    await assertFails(setDoc(doc(collection(LAURA(), 'sessions')), { ...base, title: 'x'.repeat(200) }))
  })

  it('describe los cambios y calcula la semana actual', () => {
    const p = sample('laura')
    expect(describeChanges(null, p)).toEqual(['Rutina creada'])
    const next = structuredClone(p)
    next.weeks.push(cloneWeek(p.weeks[0], 'Semana 2'))
    next.weeks[0].days[0].blocks[0].exercises.splice(1, 1)
    const changes = describeChanges(p, next)
    expect(changes).toContain('Añadida Semana 2')
    expect(changes).toContain('Semana 1 · Día 1: quitado Remo con barra')
    expect(currentWeekIndex({ startDate: '2026-11-02', weeks: next.weeks }, new Date(2026, 10, 10))).toBe(1)
    expect(currentWeekIndex({ startDate: '2026-11-02', weeks: next.weeks }, new Date(2027, 0, 10))).toBe(1)
    expect(currentWeekIndex({ startDate: '2026-12-02', weeks: next.weeks }, new Date(2026, 10, 10))).toBe(0)
    expect(prescription(p.weeks[0].days[0].blocks[0].exercises[0])).toBe('4 × 6 · 80 kg · RIR 2 · desc. 2 min')
  })
})

describe('sensaciones y RIR real', () => {
  it('el cliente guarda sensaciones del 1 al 5 y RIR por serie', async () => {
    const code = generateInviteCode()
    await register('laura', 'laura@test.com', code, await seedInvite(code))
    const laura = db('laura', 'laura@test.com')
    const p = emptyProgram('laura')
    p.weeks[0].days[0].blocks.push({ ...emptyBlock(), exercises: [emptyExercise({ name: 'Sentadilla', sets: '3', reps: '5', rir: '2' })] })
    const exercises = dayToSessionExercises(p.weeks[0].days[0], plannedSetCount, emptySet)
    expect(exercises[0].planned.rir).toBe('2')
    const ref = doc(collection(laura, 'sessions'))
    await assertSucceeds(
      setDoc(ref, { trainerId: TRAINER, clientId: 'laura', status: 'in_progress', exercises, notes: '', startedAt: serverTimestamp(), finishedAt: null, updatedAt: serverTimestamp() }),
    )
    exercises[0].sets[0] = { ...exercises[0].sets[0], weightKg: 100, reps: 5, rir: 2, done: true }
    const good = { energy: 4, sleep: 2, soreness: null, stress: 3 }
    await assertSucceeds(updateDoc(ref, { exercises, wellness: good, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { wellness: { ...good, energy: 7 }, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { wellness: { ...good, energy: 3.5 }, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { wellness: { ...good, mood: 3 }, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { wellness: 'bien', updatedAt: serverTimestamp() }))
    const snap = await getDoc(doc(db(TRAINER), 'sessions', ref.id))
    expect(snap.data()?.wellness).toEqual(good)
  })
})

describe('panel del entrenador', () => {
  const ts = (d: Date) => Timestamp.fromDate(d)
  const client = (id: string, name: string, start = new Date(2026, 9, 1)) =>
    ({ id, displayName: name, status: 'active', trainerId: TRAINER, startDate: ts(start) }) as never
  const session = (clientId: string, d: Date, extra: Record<string, unknown> = {}) =>
    ({ id: `${clientId}-${d.getTime()}`, clientId, trainerId: TRAINER, status: 'completed', startedAt: ts(d), exercises: [], notes: '', ...extra }) as never

  it('calcula semana, inactivos, sensaciones y rutinas', () => {
    const now = new Date(2026, 11, 3, 13) // jueves 3/12
    const clients = [client('ana', 'Ana'), client('bea', 'Bea'), client('carla', 'Carla'), client('dani', 'Dani', new Date(2026, 11, 1))]
    const sessions = [
      session('ana', new Date(2026, 11, 1, 10), { wellness: { energy: 2, sleep: 4, soreness: null, stress: null } }),
      session('ana', new Date(2026, 10, 25, 10)),
      session('bea', new Date(2026, 10, 20, 10)),
      session('ana', new Date(2026, 11, 3, 12), { status: 'in_progress' }),
    ]
    const d = computeDashboard(clients, sessions, [{ clientId: 'ana', status: 'active' }, { clientId: 'bea', status: 'draft' }], now)
    expect(d.activeClients).toBe(4)
    expect(d.sessionsThisWeek).toBe(1)
    expect(d.sessionsLastWeek).toBe(1)
    expect(d.activeThisWeek).toBe(1)
    expect(d.activePrograms).toBe(1)
    expect(d.daily.map((x) => x.count)).toEqual([0, 0, 0, 0, 1, 0, 0])
    expect(d.weekly.map((x) => x.count)).toEqual([0, 1, 1, 1])
    expect(d.inProgress).toHaveLength(1)
    const texts = d.attention.map((a) => `${a.client.displayName}: ${a.text}`)
    expect(texts).toContain('Carla: Sin entrenar en más de 4 semanas')
    expect(texts).toContain('Bea: 13 días sin entrenar')
    expect(texts).toContain('Ana: Último entreno: poca energía')
    expect(texts).toContain('Bea: Sin rutina activa')
    // Dani se dio de alta hace 2 días: no se le marca como inactivo.
    expect(texts.some((t) => t.startsWith('Dani:') && t.includes('entrenar'))).toBe(false)
    expect(d.attention[0].client.displayName).toBe('Carla')
  })

  it('el entrenador puede leer las sesiones recientes de sus clientes y nadie más', async () => {
    const since = Timestamp.fromMillis(Date.now() - 28 * DAY)
    await assertSucceeds(getDocs(query(collection(db(TRAINER), 'sessions'), where('trainerId', '==', TRAINER), where('startedAt', '>=', since))))
    await assertFails(getDocs(query(collection(db(OTHER_TRAINER), 'sessions'), where('trainerId', '==', TRAINER), where('startedAt', '>=', since))))
  })
})

describe('modalidades: independiente, entrenador y cliente', () => {
  const IND = 'ind-marta'
  const ind = () => db(IND, 'marta@test.com')

  async function seedClient(uid: string, trainerId = TRAINER) {
    await seed(`users/${uid}`, { role: 'client', displayName: uid, email: `${uid}@test.com`, createdAt: Timestamp.now() })
    await seed(`clients/${uid}`, { trainerId, displayName: uid, email: `${uid}@test.com`, status: 'active', startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
  }

  it('alta como independiente: usuario y ficha propia juntos, y no puede cambiar de modalidad', async () => {
    await assertSucceeds(createOwnAccount(ind(), { uid: IND, email: 'marta@test.com', displayName: 'Marta', role: 'independent' }))
    const snap = await getDoc(doc(ind(), 'clients', IND))
    expect(snap.data()?.trainerId).toBe(IND)
    await assertFails(updateDoc(doc(ind(), 'users', IND), { role: 'trainer' }))
    // Edita sus objetivos, pero no su estado.
    await assertSucceeds(updateDoc(doc(ind(), 'clients', IND), { goals: 'Correr 10 km', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(ind(), 'clients', IND), { status: 'archived', updatedAt: serverTimestamp() }))
  })

  it('no se puede ser independiente sin ficha propia, ni crearse una ficha con otro entrenador', async () => {
    const d = db('x1', 'x1@test.com')
    await assertFails(setDoc(doc(d, 'users', 'x1'), { role: 'independent', displayName: 'X', email: 'x1@test.com', createdAt: serverTimestamp(), privacyAcceptedAt: serverTimestamp() }))
    const b = writeBatch(d)
    b.set(doc(d, 'users', 'x1'), { role: 'independent', displayName: 'X', email: 'x1@test.com', createdAt: serverTimestamp(), privacyAcceptedAt: serverTimestamp() })
    b.set(doc(d, 'clients', 'x1'), { trainerId: TRAINER, displayName: 'X', email: 'x1@test.com', status: 'active', startDate: serverTimestamp(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
    await assertFails(b.commit())
  })

  it('alta como entrenador; nadie puede darse de alta como cliente sin invitación', async () => {
    await assertSucceeds(createOwnAccount(db('nuevo', 'nuevo@test.com'), { uid: 'nuevo', email: 'nuevo@test.com', displayName: 'Nuevo', role: 'trainer' }))
    expect((await getDoc(doc(db('nuevo'), 'settings', 'owner'))).data()?.uid).toBe('nuevo')
    // La app ya tiene dueño: nadie más puede darse de alta como entrenador, ni sin reclamarla ni reclamándola.
    await assertFails(createOwnAccount(db('otro2', 'otro2@test.com'), { uid: 'otro2', email: 'otro2@test.com', displayName: 'Otro', role: 'trainer' }))
    await assertFails(setDoc(doc(db('otro3', 'otro3@test.com'), 'users', 'otro3'), { role: 'trainer', displayName: 'O', email: 'otro3@test.com', createdAt: serverTimestamp(), privacyAcceptedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(db('nuevo'), 'settings', 'owner'), { uid: 'otro2' }))
    await assertFails(deleteDoc(doc(db('nuevo'), 'settings', 'owner')))
    // Independiente sigue abierto.
    await assertSucceeds(createOwnAccount(db('ind2', 'ind2@test.com'), { uid: 'ind2', email: 'ind2@test.com', displayName: 'Ind', role: 'independent' }))
    const d = db('y1', 'y1@test.com')
    await assertFails(setDoc(doc(d, 'users', 'y1'), { role: 'client', displayName: 'Y', email: 'y1@test.com', createdAt: serverTimestamp(), privacyAcceptedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(d, 'users', 'y1'), { role: 'admin', displayName: 'Y', email: 'y1@test.com', createdAt: serverTimestamp(), privacyAcceptedAt: serverTimestamp() }))
    // Un cliente que ya existe no puede volver a elegir modalidad.
    await seedClient('laura')
    await assertFails(createOwnAccount(db('laura', 'laura@test.com'), { uid: 'laura', email: 'laura@test.com', displayName: 'Laura', role: 'trainer' }))
  })

  it('un entrenador con cuenta anterior reclama la app al entrar; otros no pueden', async () => {
    await assertFails(setDoc(doc(db('laura', 'laura@test.com'), 'settings', 'owner'), { uid: 'laura', createdAt: serverTimestamp() }))
    await assertFails(setDoc(doc(db(TRAINER), 'settings', 'owner'), { uid: OTHER_TRAINER, createdAt: serverTimestamp() }))
    await assertSucceeds(setDoc(doc(db(TRAINER), 'settings', 'owner'), { uid: TRAINER, createdAt: serverTimestamp() }))
    await assertFails(setDoc(doc(db(OTHER_TRAINER), 'settings', 'owner'), { uid: OTHER_TRAINER, createdAt: serverTimestamp() }))
    await assertFails(createOwnAccount(db('nuevo', 'nuevo@test.com'), { uid: 'nuevo', email: 'nuevo@test.com', displayName: 'Nuevo', role: 'trainer' }))
  })

  it('el independiente usa rutinas, entrenos y medidas propias; ningún entrenador las ve', async () => {
    await createOwnAccount(ind(), { uid: IND, email: 'marta@test.com', displayName: 'Marta', role: 'independent' })
    const p: ProgramInput = emptyProgram(IND)
    p.name = 'Mi rutina'
    p.status = 'active'
    p.weeks[0].days[0].blocks.push({ ...emptyBlock(), exercises: [emptyExercise({ name: 'Sentadilla', sets: '3', reps: '5' })] })
    const programId = await assertSucceeds(saveProgram(ind(), IND, null, p, null))
    // No puede preparar rutinas para clientes de otro.
    await seedClient('laura')
    await assertFails(saveProgram(ind(), IND, null, { ...p, clientId: 'laura' }, null))
    const session = doc(collection(ind(), 'sessions'))
    await assertSucceeds(
      setDoc(session, { trainerId: IND, clientId: IND, status: 'in_progress', exercises: dayToSessionExercises(p.weeks[0].days[0], plannedSetCount, emptySet), notes: '', startedAt: serverTimestamp(), finishedAt: null, updatedAt: serverTimestamp() }),
    )
    const m = await assertSucceeds(addMeasurement(ind(), IND, IND, { date: '2026-12-01', weightKg: 60, heightCm: 165, waistCm: null, hipCm: null, chestCm: null, armCm: null, thighCm: null, skinfolds: EMPTY_SKINFOLDS, notes: '' }))
    await assertSucceeds(getDocs(query(collection(ind(), 'exerciseLibrary'), where('trainerId', '==', IND))))
    // Ningún entrenador lee nada suyo.
    await assertFails(getDoc(doc(db(TRAINER), 'programs', programId as unknown as string)))
    await assertFails(getDoc(doc(db(TRAINER), 'sessions', session.id)))
    await assertFails(getDoc(doc(db(TRAINER), 'bodyMeasurements', (m as { id: string }).id)))
    await assertFails(getDoc(doc(db(TRAINER), 'clients', IND)))
    await assertFails(getDocs(query(collection(db(TRAINER), 'sessions'), where('trainerId', '==', IND))))
  })

  it('ficha del cliente: la rellena él, la lee su entrenador y nadie más la cambia', async () => {
    await seedClient('laura')
    const laura = db('laura', 'laura@test.com')
    const fields = { ...emptyIntake(null, 'Laura García'), birthDate: '1995-04-02', goals: 'Ganar fuerza', heightCm: 168, weightKg: 61.5, sleepHours: 7.5 }
    // Sin objetivos no se guarda (es obligatorio).
    await assertFails(saveIntake(laura, 'laura', TRAINER, { ...fields, goals: '' }, null))
    // No puede ponerse otro entrenador.
    await assertFails(saveIntake(laura, 'laura', OTHER_TRAINER, fields, null))
    await assertSucceeds(saveIntake(laura, 'laura', TRAINER, fields, null))
    const first = (await getDoc(doc(laura, 'clientProfiles', 'laura'))).data()!.completedAt
    await assertSucceeds(saveIntake(laura, 'laura', TRAINER, { ...fields, currentInjuries: 'Molestia en el hombro' }, first))
    await assertFails(saveIntake(laura, 'laura', TRAINER, fields, Timestamp.fromMillis(Date.now() - DAY)))
    // Su entrenador la lee (y ve el cambio); no puede cambiarla. Otro entrenador no la ve.
    const seen = await assertSucceeds(getDoc(doc(db(TRAINER), 'clientProfiles', 'laura')))
    expect((seen as unknown as { data: () => { currentInjuries: string } }).data().currentInjuries).toBe('Molestia en el hombro')
    await assertFails(updateDoc(doc(db(TRAINER), 'clientProfiles', 'laura'), { goals: 'Otro', updatedAt: serverTimestamp() }))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'clientProfiles', 'laura')))
    // Un independiente no tiene ficha de cliente.
    await createOwnAccount(ind(), { uid: IND, email: 'marta@test.com', displayName: 'Marta', role: 'independent' })
    await assertFails(saveIntake(ind(), IND, IND, fields, null))
  })

  it('medidas: el cliente registra las suyas y solo cambia las suyas', async () => {
    await seedClient('laura')
    const laura = db('laura', 'laura@test.com')
    const m = { date: '2026-12-01', weightKg: 60, heightCm: 165, waistCm: null, hipCm: null, chestCm: null, armCm: null, thighCm: null, skinfolds: EMPTY_SKINFOLDS, notes: '' }
    const mine = await assertSucceeds(addMeasurement(laura, TRAINER, 'laura', m, 'laura'))
    await assertFails(addMeasurement(laura, OTHER_TRAINER, 'laura', m, 'laura'))
    await assertFails(addMeasurement(laura, TRAINER, 'laura', m))
    const byTrainer = await addMeasurement(db(TRAINER), TRAINER, 'laura', m)
    await assertSucceeds(updateMeasurement(laura, (mine as { id: string }).id, { ...m, weightKg: 61 }))
    await assertFails(updateMeasurement(laura, byTrainer.id, { ...m, weightKg: 61 }))
    await assertFails(removeMeasurement(laura, byTrainer.id))
    await assertSucceeds(updateMeasurement(db(TRAINER), (mine as { id: string }).id, { ...m, weightKg: 62 }))
    await assertSucceeds(removeMeasurement(laura, (mine as { id: string }).id))
  })

  it('rendimiento: cada persona tiene sus datos y el entrenador solo ve a sus clientes', async () => {
    await seedClient('laura')
    await createOwnAccount(ind(), { uid: IND, email: 'marta@test.com', displayName: 'Marta', role: 'independent' })
    const laura = db('laura', 'laura@test.com')
    const sprint = TEST_BY_KEY.get('sprint10')!
    const input = { test: sprint, date: '2026-12-01', value: 1.85, extra: {}, label: '', notes: '' }
    // El cliente registra las suyas, siempre con su entrenador.
    const own = await assertSucceeds(addPerformanceTest(laura, { athleteId: 'laura', trainerId: TRAINER, createdBy: 'laura' }, input))
    await assertFails(addPerformanceTest(laura, { athleteId: 'laura', trainerId: OTHER_TRAINER, createdBy: 'laura' }, input))
    await assertFails(addPerformanceTest(laura, { athleteId: 'laura', trainerId: 'laura', createdBy: 'laura' }, input))
    await assertFails(addPerformanceTest(laura, { athleteId: IND, trainerId: TRAINER, createdBy: 'laura' }, input))
    // Su entrenador las ve y registra; otro entrenador no.
    await assertSucceeds(getDocs(query(collection(db(TRAINER), 'performanceTests'), where('athleteId', '==', 'laura'), where('trainerId', '==', TRAINER))))
    await assertFails(getDocs(query(collection(db(OTHER_TRAINER), 'performanceTests'), where('athleteId', '==', 'laura'), where('trainerId', '==', TRAINER))))
    const byTrainer = await assertSucceeds(addPerformanceTest(db(TRAINER), { athleteId: 'laura', trainerId: TRAINER, createdBy: TRAINER }, input))
    await assertFails(addPerformanceTest(db(OTHER_TRAINER), { athleteId: 'laura', trainerId: OTHER_TRAINER, createdBy: OTHER_TRAINER }, input))
    // El cliente no cambia lo que registró su entrenador; sí lo suyo, pero no de quién es.
    await assertFails(updateDoc(doc(laura, 'performanceTests', (byTrainer as { id: string }).id), { value: 1.5, updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(doc(laura, 'performanceTests', (own as { id: string }).id), { value: 1.8, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(laura, 'performanceTests', (own as { id: string }).id), { athleteId: IND, updatedAt: serverTimestamp() }))
    await assertFails(deleteDoc(doc(laura, 'performanceTests', (byTrainer as { id: string }).id)))
    await assertSucceeds(deleteDoc(doc(db(TRAINER), 'performanceTests', (own as { id: string }).id)))
    // Independiente: solo él ve lo suyo.
    const indTest = await assertSucceeds(addPerformanceTest(ind(), { athleteId: IND, trainerId: IND, createdBy: IND }, input))
    await assertFails(addPerformanceTest(ind(), { athleteId: IND, trainerId: TRAINER, createdBy: IND }, input))
    await assertFails(getDoc(doc(db(TRAINER), 'performanceTests', (indTest as { id: string }).id)))
    await assertFails(getDocs(query(collection(db(TRAINER), 'performanceTests'), where('athleteId', '==', IND))))
    // El entrenador también puede registrar las suyas.
    await assertSucceeds(addPerformanceTest(db(TRAINER), { athleteId: TRAINER, trainerId: TRAINER, createdBy: TRAINER }, input))
    // Datos raros se rechazan.
    await assertFails(addPerformanceTest(laura, { athleteId: 'laura', trainerId: TRAINER, createdBy: 'laura' }, { ...input, test: { ...sprint, key: 'mal/clave' } }))
    await assertFails(addPerformanceTest(laura, { athleteId: 'laura', trainerId: TRAINER, createdBy: 'laura' }, { ...input, date: '01/12/2026' }))
  })

  it('catálogo de pruebas: cálculos, mejoras y asimetría', () => {
    expect(new Set(TESTS.map((t) => t.key)).size).toBe(TESTS.length)
    for (const t of TESTS) expect(t.key).toMatch(/^[A-Za-z0-9]{2,30}$/)
    expect(new Set(TESTS.map((t) => t.category))).toEqual(new Set(['strength', 'power', 'speed', 'agility', 'endurance', 'mobility']))
    const rmEst = TEST_BY_KEY.get('rmEst')!
    expect(resultFrom(rmEst, { value: null, extra: { load: 100, reps: 5 } })).toBeCloseTo(e1rm(100, 5), 5)
    expect(resultFrom(rmEst, { value: null, extra: { load: 100, reps: 5 } })).toBeCloseTo(112.5, 1)
    const sprint = TEST_BY_KEY.get('sprint10')!
    expect(change(sprint, 1.9, 1.8).better).toBe(true)
    const grip = TEST_BY_KEY.get('grip')!
    expect(resultFrom(grip, { value: null, extra: { left: 40, right: 50 } })).toBe(45)
    expect(asymmetry(grip, { left: 40, right: 50 })).toBeCloseTo(20, 5)
    const cooper = TEST_BY_KEY.get('cooper')!
    expect(cooper.derived!(2800, {}, cooper)[0].value).toBeCloseTo(51.3, 1)
    const mk = (id: string, date: string, value: number) => ({ id, date, value }) as never
    const s = statsOf(sprint, [mk('a', '2026-11-01', 1.95), mk('b', '2026-12-01', 1.85), mk('c', '2026-11-15', 1.8)])!
    expect(s.last.id).toBe('b')
    expect(s.best.id).toBe('c')
    expect(s.previous!.id).toBe('c')
  })
})

describe('seguimiento y gráficas', () => {
  const ts = (d: Date) => Timestamp.fromDate(d)
  const set = (weightKg: number | null, reps: number | null, done = true) => ({ weightKg, reps, done })
  const s = (id: string, d: Date, exercises: { name: string; sets: unknown[] }[], extra: Record<string, unknown> = {}) =>
    ({ id, status: 'completed', startedAt: ts(d), exercises, ...extra }) as never
  const now = new Date(2026, 11, 3, 13) // jueves 3/12

  it('volumen, semanas y racha', () => {
    const sessions = [
      s('a', new Date(2026, 11, 1, 10), [{ name: 'Sentadilla', sets: [set(100, 5), set(100, 5), set(120, 3, false)] }]),
      s('b', new Date(2026, 10, 26, 10), [{ name: 'Press banca', sets: [set(60, 10), set(null, 10)] }]),
      s('c', new Date(2026, 10, 18, 10), [{ name: 'Remo', sets: [set(50, 8)] }]),
      s('d', new Date(2026, 10, 4, 10), [{ name: 'Remo', sets: [set(50, 8)] }]),
      s('e', new Date(2026, 11, 2, 10), [{ name: 'Remo', sets: [set(80, 8)] }], { status: 'in_progress' }),
    ]
    expect(sessionVolume(sessions[0])).toBe(1000)
    const w = weeklyStats(sessions, 12, now)
    expect(w).toHaveLength(12)
    expect(w[11].start.getDate()).toBe(30) // lunes 30/11
    expect(w.slice(-5).map((x) => x.sessions)).toEqual([1, 0, 1, 1, 1])
    expect(w[11].volume).toBe(1000)
    expect(w[11].sets).toBe(2)
    const c = consistency(sessions, now)
    expect(c.last4).toBe(3)
    expect(c.previous4).toBe(1)
    expect(c.perWeek).toBe(0.75)
    expect(c.streak).toBe(3)
    expect(c.volume4).toBe(1000 + 600 + 400)
    // Si esta semana aún no ha entrenado, la racha cuenta desde la anterior.
    expect(consistency(sessions.slice(1), now).streak).toBe(2)
  })

  it('fuerza por ejercicio: mejor serie del día y nombres agrupados', () => {
    const sessions = [
      s('a', new Date(2026, 10, 10, 10), [{ name: 'Sentadilla', sets: [set(100, 5), set(90, 8)] }]),
      s('b', new Date(2026, 10, 17, 10), [{ name: 'sentadilla ', sets: [set(110, 3), set(200, 20)] }]),
      s('c', new Date(2026, 10, 17, 18), [{ name: 'Press banca', sets: [set(60, 5)] }, { name: 'Sentadilla', sets: [set(105, 5)] }]),
      s('d', new Date(2026, 10, 20, 10), [{ name: 'Curl', sets: [set(20, 15)] }]),
    ]
    const h = exerciseHistory(sessions)
    expect(h.map((x) => x.name)).toEqual(['Sentadilla', 'Press banca'])
    const sq = h[0].points
    expect(sq.map((p) => p.date)).toEqual(['2026-11-10', '2026-11-17'])
    expect(sq[0].e1rm).toBeCloseTo(e1rm(100, 5), 5)
    expect(sq[0].best).toBe('100 kg × 5')
    // El 17/11 hay dos sesiones: gana 105 × 5 frente a 110 × 3; 200 × 20 no cuenta (más de 12 repeticiones).
    expect(sq[1].e1rm).toBeCloseTo(Math.max(e1rm(105, 5), e1rm(110, 3)), 5)
    expect(sq[1].topWeight).toBe(200)
    expect(sq[1].volume).toBe(110 * 3 + 200 * 20 + 105 * 5)
  })

  it('medidas en el tiempo y sensaciones', () => {
    const m = (id: string, date: string, extra: Record<string, unknown>) =>
      ({ id, date, weightKg: null, heightCm: 180, waistCm: null, hipCm: null, neckCm: null, skinfolds: {}, notes: '', ...extra }) as never
    const list = [m('2', '2026-11-20', { weightKg: 79.5 }), m('1', '2026-10-01', { weightKg: 82, waistCm: 90 }), m('3', '2026-11-25', { waistCm: 87 })]
    expect(bodySeries(list, 'weight', 'male', '1995-01-01').map((p) => p.value)).toEqual([82, 79.5])
    expect(bodySeries(list, 'waist', 'male', '1995-01-01').map((p) => p.date)).toEqual(['2026-10-01', '2026-11-25'])
    expect(bodySeries(list, 'fat', 'male', '1995-01-01')).toEqual([])

    const w = (d: Date, energy: number | null, stress: number | null) => s(String(d.getTime()), d, [], { wellness: { energy, sleep: null, soreness: null, stress } })
    const avg = wellnessAverages([w(new Date(2026, 11, 1), 4, 2), w(new Date(2026, 10, 20), 2, null), w(new Date(2026, 9, 20), 3, 4)], now)
    const energy = avg.find((x) => x.key === 'energy')!
    expect(energy.now).toBe(3)
    expect(energy.before).toBe(3)
    const stress = avg.find((x) => x.key === 'stress')!
    expect(stress.now).toBe(2)
    expect(stress.before).toBe(4)
    expect(avg.find((x) => x.key === 'sleep')!.now).toBeNull()
  })
})

describe('mi progreso: objetivos, medidas propias y análisis', () => {
  const IND = 'ind-marta'
  const goal: GoalInput = { title: 'CMJ a 40 cm', source: 'performance', ref: 'cmj', unit: 'cm', better: 'higher', startValue: 34, targetValue: 40, currentValue: null, dueDate: '2027-03-01' }
  async function seedClient(uid: string, trainerId = TRAINER, status = 'active') {
    await seed(`users/${uid}`, { role: 'client', displayName: uid, email: `${uid}@test.com`, createdAt: Timestamp.now() })
    await seed(`clients/${uid}`, { trainerId, displayName: uid, email: `${uid}@test.com`, status, startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
  }

  it('objetivos: el cliente y su entrenador los gestionan; nadie más los ve', async () => {
    await seedClient('laura')
    const ref = await assertSucceeds(addGoal(db('laura'), { athleteId: 'laura', trainerId: TRAINER, createdBy: 'laura' }, goal))
    // El cliente no puede ponerse otro entrenador ni crear objetivos a otra persona.
    await assertFails(addGoal(db('laura'), { athleteId: 'laura', trainerId: OTHER_TRAINER, createdBy: 'laura' }, goal))
    await assertFails(addGoal(db('laura'), { athleteId: 'otra', trainerId: TRAINER, createdBy: 'laura' }, goal))
    // Su entrenador los ve, crea y edita; otro entrenador no.
    const own = await getDocs(query(collection(db(TRAINER), 'goals'), where('athleteId', '==', 'laura'), where('trainerId', '==', TRAINER)))
    expect(own.size).toBe(1)
    await assertFails(getDocs(query(collection(db(OTHER_TRAINER), 'goals'), where('athleteId', '==', 'laura'), where('trainerId', '==', TRAINER))))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'goals', ref.id)))
    await assertSucceeds(addGoal(db(TRAINER), { athleteId: 'laura', trainerId: TRAINER, createdBy: TRAINER }, { ...goal, title: 'Sprint 10 m', ref: 'sprint10', unit: 's', better: 'lower', startValue: 1.95, targetValue: 1.8 }))
    await assertFails(addGoal(db(OTHER_TRAINER), { athleteId: 'laura', trainerId: OTHER_TRAINER, createdBy: OTHER_TRAINER }, goal))
    await assertSucceeds(updateGoal(db(TRAINER), ref.id, { ...goal, targetValue: 42 }))
    await assertFails(updateGoal(db(OTHER_TRAINER), ref.id, goal))
    await assertSucceeds(setGoalStatus(db('laura'), ref.id, 'completed'))
    expect((await getDoc(doc(db('laura'), 'goals', ref.id))).data()?.status).toBe('completed')
    // No se puede cambiar de quién es.
    await assertFails(updateDoc(doc(db('laura'), 'goals', ref.id), { athleteId: 'otra', updatedAt: serverTimestamp() }))
    // Datos no válidos.
    await assertFails(addGoal(db('laura'), { athleteId: 'laura', trainerId: TRAINER, createdBy: 'laura' }, { ...goal, title: '' }))
    await assertFails(addGoal(db('laura'), { athleteId: 'laura', trainerId: TRAINER, createdBy: 'laura' }, { ...goal, better: 'mejor' as never }))
    await assertFails(removeGoal(db(OTHER_TRAINER), ref.id))
    await assertSucceeds(removeGoal(db('laura'), ref.id))
  })

  it('objetivos: un cliente desactivado no crea; el independiente y el entrenador tienen los suyos', async () => {
    await seedClient('pepe', TRAINER, 'disabled')
    await assertFails(addGoal(db('pepe'), { athleteId: 'pepe', trainerId: TRAINER, createdBy: 'pepe' }, goal))
    await createOwnAccount(db(IND, 'marta@test.com'), { uid: IND, email: 'marta@test.com', displayName: 'Marta', role: 'independent' })
    const g = await assertSucceeds(addGoal(db(IND, 'marta@test.com'), { athleteId: IND, trainerId: IND, createdBy: IND }, { ...goal, source: 'manual', ref: '', currentValue: 36 }))
    await assertFails(getDoc(doc(db(TRAINER), 'goals', g.id)))
    await assertSucceeds(addGoal(db(TRAINER), { athleteId: TRAINER, trainerId: TRAINER, createdBy: TRAINER }, { ...goal, source: 'body', ref: 'weight', unit: 'kg', better: 'lower', startValue: 82, targetValue: 78 }))
  })

  it('medidas: el entrenador registra las suyas y los campos de báscula se validan', async () => {
    const m = { ...{ date: '2026-12-01', weightKg: 80, heightCm: 180, waistCm: null, hipCm: null, chestCm: null, armCm: null, thighCm: null }, skinfolds: EMPTY_SKINFOLDS, notes: '' }
    await assertSucceeds(addMeasurement(db(TRAINER), TRAINER, TRAINER, { ...m, scaleFatPercent: 18.5, muscleMassKg: 36 }, TRAINER))
    // Sin createdBy no (tiene que constar que es suya); y nunca para otra persona que no sea cliente suyo.
    await assertFails(addMeasurement(db(TRAINER), TRAINER, TRAINER, m))
    await assertFails(addMeasurement(db(TRAINER), TRAINER, 'nadie', m, TRAINER))
    await assertFails(addMeasurement(db(TRAINER), TRAINER, TRAINER, { ...m, scaleFatPercent: 90 }, TRAINER))
    const mine = await getDocs(query(collection(db(TRAINER), 'bodyMeasurements'), where('clientId', '==', TRAINER), where('trainerId', '==', TRAINER)))
    expect(mine.size).toBe(1)
    expect(mine.docs[0].data().muscleMassKg).toBe(36)
    await assertFails(getDocs(query(collection(db(OTHER_TRAINER), 'bodyMeasurements'), where('clientId', '==', TRAINER))))
  })

  it('progreso de objetivos, periodos, actividad y mapa de días', () => {
    expect(goalProgress(34, 40, 37)).toBe(0.5)
    expect(goalProgress(1.95, 1.8, 1.85)).toBeCloseTo(2 / 3, 5)
    expect(goalProgress(34, 40, 30)).toBe(0)
    expect(goalProgress(34, 40, null)).toBeNull()
    expect(goalReached({ better: 'lower', targetValue: 1.8 }, 1.79)).toBe(true)
    expect(goalReached({ better: 'higher', targetValue: 40 }, 39.9)).toBe(false)

    const now = new Date(2026, 11, 3, 13)
    const ts = (d: Date) => Timestamp.fromDate(d)
    const s = (d: Date, mins: number | null, status = 'completed') =>
      ({ status, startedAt: ts(d), finishedAt: mins == null ? null : ts(new Date(d.getTime() + mins * 60000)), exercises: [{ name: 'A', sets: [{ weightKg: 50, reps: 10, done: true }] }] }) as never
    const list = [s(new Date(2026, 11, 2, 10), 60), s(new Date(2026, 10, 28, 10), 45), s(new Date(2026, 10, 20, 10), null), s(new Date(2026, 9, 1, 10), 50), s(new Date(2026, 11, 3, 9), 30, 'in_progress')]
    expect(sessionsInPeriod(list, '7d', now)).toEqual({ now: 2, before: 1 })
    expect(sessionsInPeriod(list, 'all', now)).toEqual({ now: 4, before: null })
    const weeks = activityBuckets(list, 'week', '30d', now)
    expect(weeks[weeks.length - 1]).toMatchObject({ sessions: 1, sets: 1, volume: 500, minutes: 60 })
    expect(weeks.length).toBeGreaterThanOrEqual(5)
    const months = activityBuckets(list, 'month', '3m', now)
    expect(months.map((m) => m.sessions)).toEqual([0, 1, 2, 1]) // 3 meses desde el 3/9: septiembre a diciembre
    expect(months[2].minutes).toBe(45) // la de sin hora de fin no suma tiempo
    const heat = activityHeatmap(list, 2, now)
    expect(heat.weeks).toHaveLength(2)
    expect(heat.weeks[1][2]).toMatchObject({ date: '2026-12-02', count: 1 })
    expect(heat.weeks[1][3].count).toBe(0) // hoy solo hay una en curso: no cuenta
    expect(heat.weeks[1][4].future).toBe(true)
    expect(heat.trainedDays).toBe(2)
    expect(heat.restDays).toBe(9)
    // Sin entrenos antes, los días previos al primero no son descanso.
    expect(activityHeatmap([list[0]], 2, now).restDays).toBe(1)
  })

  it('rendimiento: series, comparación entre fechas y radar', () => {
    const r = (id: string, test: string, category: string, date: string, value: number, label = '') => ({ id, test, category, date, value, label, extra: {} })
    const results = [
      r('1', 'cmj', 'power', '2026-09-01', 34),
      r('2', 'cmj', 'power', '2026-11-01', 39),
      r('3', 'sprint10', 'speed', '2026-09-01', 1.95),
      r('4', 'sprint10', 'speed', '2026-11-01', 1.85),
      r('5', 'rm1', 'strength', '2026-09-01', 100, 'Sentadilla'),
      r('6', 'rm1', 'strength', '2026-11-01', 70, 'Press banca'),
      r('7', 'sitReach', 'mobility', '2026-11-01', -2),
    ]
    const series = perfSeries(results, (t) => t === 'rm1')
    expect(series.map((x) => x.key).sort()).toEqual(['cmj', 'rm1|press banca', 'rm1|sentadilla', 'sitReach', 'sprint10'])
    expect(evaluationDates(results)).toEqual(['2026-09-01', '2026-11-01'])
    const cmj = series.find((x) => x.key === 'cmj')!
    expect(valueAt(cmj, '2026-10-15')!.value).toBe(34)
    expect(valueAt(cmj, '2026-08-01')).toBeNull()
    const better = (t: string) => (t.startsWith('sprint') ? 'lower' : 'higher') as 'higher' | 'lower'
    const cats = ['strength', 'power', 'speed', 'agility', 'mobility']
    const before = radarScores(series, '2026-09-01', better, cats)
    const after = radarScores(series, '2026-11-01', better, cats)
    expect(before.power.score).toBeCloseTo((34 / 39) * 100, 5)
    expect(after.power.score).toBe(100)
    expect(before.speed.score).toBeCloseTo((1.85 / 1.95) * 100, 5)
    expect(after.speed.score).toBe(100)
    expect(before.strength).toEqual({ score: 100, tests: 1 })
    expect(after.strength.tests).toBe(2)
    expect(after.agility.score).toBeNull()
    expect(after.mobility.score).toBeNull() // valor negativo: no entra
  })
})

describe('exportar: independiente', () => {
  it('la persona independiente puede descargar todos sus datos', async () => {
    const IND = 'ind-exp'
    const d = db(IND, 'exp@test.com')
    await createOwnAccount(d, { uid: IND, email: 'exp@test.com', displayName: 'Exp', role: 'independent' })
    await addGoal(d, { athleteId: IND, trainerId: IND, createdBy: IND }, { title: 'Peso 70', source: 'body', ref: 'weight', unit: 'kg', better: 'lower', startValue: 75, targetValue: 70, currentValue: null, dueDate: '' })
    const file = await exportTrainerData(d, IND, true)
    expect(file.collections.clients).toHaveLength(1)
    expect(file.collections.goals).toHaveLength(1)
  })
})

describe('ALM Nutrition: consentimiento y cuestionario', () => {
  const NOBODY = { weightKg: null, heightCm: null }

  async function seedClient(uid: string, trainerId = TRAINER, status = 'active') {
    await seed(`users/${uid}`, { role: 'client', displayName: uid, email: `${uid}@test.com`, createdAt: Timestamp.now() })
    await seed(`clients/${uid}`, { trainerId, displayName: uid, email: `${uid}@test.com`, status, startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
  }

  async function seedIntake(uid: string, trainerId = TRAINER) {
    await seed(`clientProfiles/${uid}`, { ...emptyIntake(null, uid), birthDate: '1998-04-02', sex: 'male', goals: 'Rendimiento', sport: 'Fútbol', trainerId, completedAt: Timestamp.now(), updatedAt: Timestamp.now() })
  }

  function form(owner: NutritionOwner, patch: Partial<QuestionnaireForm> = {}): QuestionnaireForm {
    return { ...formFromDocs(owner, null, null, null, NOBODY), birthDate: '1998-04-02', heightCm: '180', weightKg: '76,5', goals: ['performance'], ...patch }
  }

  it('sin consentimiento no se guarda nada; con él, solo la propia persona lee y escribe', async () => {
    const owner: NutritionOwner = { uid: TRAINER, role: 'trainer', coachId: TRAINER, intake: null, client: null }
    const me = db(TRAINER, 'aaron@test.com')
    await assertFails(saveQuestionnaireStep(me, owner, 1, form(owner), null, NOBODY, false))
    // No se puede dar el consentimiento por otra persona ni con una fecha inventada.
    await assertFails(giveHealthConsent(db(OTHER_TRAINER), TRAINER, null))
    await assertFails(setDoc(doc(me, 'nutritionConsents', TRAINER), { healthDataAt: Timestamp.fromMillis(Date.now() - DAY), healthDataVersion: 'v', aiAt: null, aiVersion: '', updatedAt: serverTimestamp() }))
    await assertSucceeds(giveHealthConsent(me, TRAINER, null))
    await assertSucceeds(saveQuestionnaireStep(me, owner, 1, form(owner), null, NOBODY, false))
    await assertSucceeds(getDoc(doc(me, 'nutritionProfiles', TRAINER)))
    // Nadie más lo lee: ni otro entrenador.
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'nutritionProfiles', TRAINER)))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'nutritionConsents', TRAINER)))
  })

  it('el entrenador guarda sus datos de base en el cuestionario y su peso como medición propia', async () => {
    const owner: NutritionOwner = { uid: TRAINER, role: 'trainer', coachId: TRAINER, intake: null, client: null }
    const me = db(TRAINER, 'aaron@test.com')
    await giveHealthConsent(me, TRAINER, null)
    await assertSucceeds(saveQuestionnaireStep(me, owner, 0, form(owner), null, NOBODY, false))
    const profile = (await getDoc(doc(me, 'nutritionProfiles', TRAINER))).data()!
    expect(profile.base.birthDate).toBe('1998-04-02')
    const ms = await getDocs(query(collection(me, 'bodyMeasurements'), where('clientId', '==', TRAINER)))
    expect(ms.docs.map((d) => [d.data().weightKg, d.data().heightCm])).toEqual([[76.5, 180]])
    // Si el peso no cambia, no se crea otra medición.
    await assertSucceeds(saveQuestionnaireStep(me, owner, 0, form(owner), profile as never, { weightKg: 76.5, heightCm: 180 }, false))
    expect((await getDocs(query(collection(me, 'bodyMeasurements'), where('clientId', '==', TRAINER)))).size).toBe(1)
  })

  it('el cliente: sus datos de base van a su ficha; su entrenador no ve su nutrición', async () => {
    await seedClient('nico')
    await seedIntake('nico')
    const nico = db('nico', 'nico@test.com')
    const intake = (await getDoc(doc(nico, 'clientProfiles', 'nico'))).data() as never
    const owner: NutritionOwner = { uid: 'nico', role: 'client', coachId: TRAINER, intake, client: null }
    await giveHealthConsent(nico, 'nico', null)
    await assertSucceeds(saveQuestionnaireStep(nico, owner, 2, form(owner, { sport: 'Baloncesto', level: 'advanced' }), null, NOBODY, false))
    expect((await getDoc(doc(nico, 'clientProfiles', 'nico'))).data()!.sport).toBe('Baloncesto')
    expect((await getDoc(doc(nico, 'nutritionProfiles', 'nico'))).data()!.base).toEqual({})
    await assertSucceeds(saveQuestionnaireStep(nico, owner, 3, form(owner, { allergies: [{ code: 'peanut', label: '', severity: 'severe' }] }), null, NOBODY, false))
    // Su entrenador no ve su cuestionario, sus alergias ni su semana sin permiso expreso.
    await assertFails(getDoc(doc(db(TRAINER), 'nutritionProfiles', 'nico')))
    await assertFails(getDoc(doc(db(TRAINER), 'nutritionHealth', 'nico')))
    // El calendario (semana tipo y competiciones) sí lo ve su entrenador, en solo lectura; otro entrenador no.
    await assertSucceeds(getDoc(doc(db(TRAINER), 'activityCalendars', 'nico')))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'activityCalendars', 'nico')))
    await assertFails(setDoc(doc(db(TRAINER), 'activityCalendars', 'nico'), { week: [], competitions: [], updatedAt: serverTimestamp() }))
    // Ni puede escribirlos.
    await assertFails(setDoc(doc(db(TRAINER), 'nutritionHealth', 'nico'), { allergies: [], intolerances: [], restrictions: [], restrictionNotes: '', excluded: [], usesSupplements: null, supplements: [], clinical: null, updatedAt: serverTimestamp() }))
  })

  it('el independiente guarda fecha, sexo y nivel en su ficha y el resto en nutrición', async () => {
    const IND = 'ind-lucia'
    const lucia = db(IND, 'lucia@test.com')
    await createOwnAccount(lucia, { uid: IND, email: 'lucia@test.com', displayName: 'Lucía', role: 'independent' })
    const client = (await getDoc(doc(lucia, 'clients', IND))).data() as never
    const owner: NutritionOwner = { uid: IND, role: 'independent', coachId: IND, intake: null, client }
    await giveHealthConsent(lucia, IND, null)
    await assertSucceeds(saveQuestionnaireStep(lucia, owner, 0, form(owner, { sex: 'female' }), null, NOBODY, false))
    expect((await getDoc(doc(lucia, 'clients', IND))).data()!.sex).toBe('female')
    await assertSucceeds(saveQuestionnaireStep(lucia, owner, 2, form(owner, { sport: 'Running', level: 'intermediate' }), null, NOBODY, false))
    expect((await getDoc(doc(lucia, 'nutritionProfiles', IND))).data()!.base.sport).toBe('Running')
    expect((await getDoc(doc(lucia, 'clients', IND))).data()!.level).toBe('intermediate')
  })

  it('valida los datos: objetivos conocidos, rangos y fecha de terminado fija', async () => {
    const owner: NutritionOwner = { uid: TRAINER, role: 'trainer', coachId: TRAINER, intake: null, client: null }
    const me = db(TRAINER, 'aaron@test.com')
    await giveHealthConsent(me, TRAINER, null)
    await assertFails(saveQuestionnaireStep(me, owner, 1, form(owner, { goals: ['bulk' as never] }), null, NOBODY, false))
    await assertFails(saveQuestionnaireStep(me, owner, 5, form(owner, { waterLiters: '25' }), null, NOBODY, false))
    await assertSucceeds(saveQuestionnaireStep(me, owner, 5, form(owner), null, NOBODY, true))
    const done = (await getDoc(doc(me, 'nutritionProfiles', TRAINER))).data()!
    expect(done.completedAt).not.toBeNull()
    // No se puede borrar la fecha de terminado.
    await assertFails(updateDoc(doc(me, 'nutritionProfiles', TRAINER), { completedAt: null, updatedAt: serverTimestamp() }))
    // Un cliente desactivado no puede escribir.
    await seedClient('baja', TRAINER, 'disabled')
    const baja = db('baja', 'baja@test.com')
    await assertFails(giveHealthConsent(baja, 'baja', null))
  })

  it('cuestionario: validación de cada paso y edad mínima', () => {
    const owner: NutritionOwner = { uid: 'x', role: 'trainer', coachId: 'x', intake: null, client: null }
    expect(validateStep(0, form(owner, { heightCm: '' }))).toHaveProperty('heightCm')
    expect(validateStep(0, form(owner, { birthDate: `${new Date().getFullYear() - 10}-01-01` })).birthDate).toMatch(/mayores de 14/)
    expect(validateStep(1, form(owner, { goals: [] }))).toHaveProperty('goals')
    expect(validateStep(2, form(owner, { competes: true, competitions: [{ date: '', name: '', kind: 'match' }] }))).toHaveProperty('competition0')
    expect(validateStep(3, form(owner, { allergies: [{ code: 'other', label: ' ', severity: '' }] }))).toHaveProperty('allergy0')
    expect(validateStep(0, form(owner))).toEqual({})
    expect(ageFrom('2000-12-31', new Date(2026, 11, 3))).toBe(25)
  })
})

describe('ALM Nutrition: compartir con el entrenador y borrar', () => {
  const NOBODY = { weightKg: null, heightCm: null }

  async function seedClient(uid: string, trainerId = TRAINER, status = 'active') {
    await seed(`users/${uid}`, { role: 'client', displayName: uid, email: `${uid}@test.com`, createdAt: Timestamp.now() })
    await seed(`clients/${uid}`, { trainerId, displayName: uid, email: `${uid}@test.com`, status, startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
  }

  /** Cliente con consentimiento, cuestionario (paso de actividad) y datos de salud guardados. */
  async function clientWithNutrition(uid: string) {
    await seedClient(uid)
    await seed(`clientProfiles/${uid}`, { ...emptyIntake(null, uid), birthDate: '1998-04-02', sex: 'male', goals: 'Rendimiento', sport: 'Fútbol', trainerId: TRAINER, completedAt: Timestamp.now(), updatedAt: Timestamp.now() })
    const me = db(uid, `${uid}@test.com`)
    const intake = (await getDoc(doc(me, 'clientProfiles', uid))).data() as never
    const owner: NutritionOwner = { uid, role: 'client', coachId: TRAINER, intake, client: null }
    const f = { ...formFromDocs(owner, null, null, null, NOBODY), birthDate: '1998-04-02', heightCm: '180', weightKg: '76', goals: ['performance'] } as QuestionnaireForm
    await giveHealthConsent(me, uid, null)
    await saveQuestionnaireStep(me, owner, 2, f, null, NOBODY, false)
    await saveQuestionnaireStep(me, owner, 3, { ...f, allergies: [{ code: 'peanut', label: '', severity: 'severe' }] }, null, NOBODY, false)
    return me
  }

  it('el entrenador solo lee lo que el cliente comparte, y por apartados', async () => {
    const nico = await clientWithNutrition('nico')
    const coach = db(TRAINER, 'aaron@test.com')
    // Puede comprobar si su cliente le comparte algo aunque aún no exista el permiso.
    await assertSucceeds(getDoc(doc(coach, 'nutritionShares', 'nico')))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'nutritionShares', 'nico')))

    await assertSucceeds(saveNutritionShare(nico, 'nico', TRAINER, { profile: true, health: false, plan: false, log: false }))
    await assertSucceeds(getDoc(doc(coach, 'nutritionShares', 'nico')))
    await assertSucceeds(getDoc(doc(coach, 'nutritionProfiles', 'nico')))
    await assertSucceeds(getDoc(doc(coach, 'activityCalendars', 'nico')))
    await assertFails(getDoc(doc(coach, 'nutritionHealth', 'nico')))
    // Otro entrenador no ve nada.
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'nutritionProfiles', 'nico')))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'nutritionShares', 'nico')))

    await assertSucceeds(saveNutritionShare(nico, 'nico', TRAINER, { profile: false, health: true, plan: false, log: false }))
    await assertSucceeds(getDoc(doc(coach, 'nutritionHealth', 'nico')))
    await assertFails(getDoc(doc(coach, 'nutritionProfiles', 'nico')))

    // Solo lectura: no puede cambiar sus datos ni el permiso.
    await assertFails(updateDoc(doc(coach, 'nutritionHealth', 'nico'), { allergies: [], updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(coach, 'nutritionShares', 'nico'), { trainerId: TRAINER, profile: true, health: true, updatedAt: serverTimestamp() }))
    await assertFails(deleteDoc(doc(coach, 'nutritionShares', 'nico')))

    // Si el cliente lo quita todo, el permiso desaparece y deja de verlo al momento.
    await assertSucceeds(saveNutritionShare(nico, 'nico', TRAINER, { profile: false, health: false, plan: false, log: false }))
    expect((await getDoc(doc(nico, 'nutritionShares', 'nico'))).exists()).toBe(false)
    await assertFails(getDoc(doc(coach, 'nutritionHealth', 'nico')))
  })

  it('no se puede compartir con otro entrenador, sin consentimiento ni siendo independiente', async () => {
    const nico = await clientWithNutrition('nico')
    await assertFails(saveNutritionShare(nico, 'nico', OTHER_TRAINER, { profile: true, health: true, plan: false, log: false }))
    await assertFails(setDoc(doc(nico, 'nutritionShares', 'nico'), { trainerId: TRAINER, profile: true, health: true, extra: 1, updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(nico, 'nutritionShares', 'nico'), { trainerId: TRAINER, profile: 'sí', health: true, updatedAt: serverTimestamp() }))
    // Nadie comparte por otra persona.
    await assertFails(saveNutritionShare(db(TRAINER), 'nico', TRAINER, { profile: true, health: true, plan: false, log: false }))

    await seedClient('ana')
    await assertFails(saveNutritionShare(db('ana', 'ana@test.com'), 'ana', TRAINER, { profile: true, health: false, plan: false, log: false }))

    const IND = 'ind-lucia'
    const lucia = db(IND, 'lucia@test.com')
    await createOwnAccount(lucia, { uid: IND, email: 'lucia@test.com', displayName: 'Lucía', role: 'independent' })
    await giveHealthConsent(lucia, IND, null)
    await assertFails(saveNutritionShare(lucia, IND, IND, { profile: true, health: true, plan: false, log: false }))
  })

  it('si el cliente se da de baja o cambia de entrenador, el antiguo pierde el acceso', async () => {
    const nico = await clientWithNutrition('nico')
    await saveNutritionShare(nico, 'nico', TRAINER, { profile: true, health: true, plan: false, log: false })
    await seed('clients/nico', { trainerId: TRAINER, displayName: 'nico', email: 'nico@test.com', status: 'disabled', startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
    await assertFails(getDoc(doc(db(TRAINER), 'nutritionHealth', 'nico')))
    await seedClient('nico', OTHER_TRAINER)
    await assertFails(getDoc(doc(db(TRAINER), 'nutritionProfiles', 'nico')))
    // El permiso antiguo apunta a otro entrenador: el nuevo tampoco ve nada sin uno nuevo.
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'nutritionProfiles', 'nico')))
  })

  it('retirar el consentimiento borra todo lo de nutrición, pero no las medidas ni el calendario', async () => {
    const nico = await clientWithNutrition('nico')
    const owner: NutritionOwner = { uid: 'nico', role: 'client', coachId: TRAINER, intake: (await getDoc(doc(nico, 'clientProfiles', 'nico'))).data() as never, client: null }
    const f = { ...formFromDocs(owner, null, null, null, NOBODY), birthDate: '1998-04-02', heightCm: '180', weightKg: '76', goals: ['performance'] } as QuestionnaireForm
    await saveQuestionnaireStep(nico, owner, 0, f, null, NOBODY, false)
    await saveNutritionShare(nico, 'nico', TRAINER, { profile: true, health: true, plan: false, log: false })
    await assertSucceeds(deleteNutritionData(nico, 'nico'))
    for (const c of ['nutritionProfiles', 'nutritionHealth', 'nutritionShares', 'nutritionConsents'])
      expect((await getDoc(doc(nico, c, 'nico'))).exists()).toBe(false)
    // El calendario es del resto de la app: se queda.
    expect((await getDoc(doc(nico, 'activityCalendars', 'nico'))).exists()).toBe(true)
    expect((await getDocs(query(collection(nico, 'bodyMeasurements'), where('clientId', '==', 'nico')))).size).toBe(1)
    // El entrenador ya no ve nada y sin consentimiento no se puede volver a guardar.
    await assertFails(getDoc(doc(db(TRAINER), 'nutritionProfiles', 'nico')))
    await assertFails(saveQuestionnaireStep(nico, owner, 1, f, null, NOBODY, false))
    // Nadie borra los datos de otra persona.
    await clientWithNutrition('ana')
    await assertFails(deleteNutritionData(db(TRAINER), 'ana'))
  })
})

describe('ALM Nutrition: plan de comidas', () => {
  const NO_RULES = { health: null, dislikes: [] }

  async function client(uid: string, consent = true) {
    await seed(`users/${uid}`, { role: 'client', displayName: uid, email: `${uid}@test.com`, createdAt: Timestamp.now() })
    await seed(`clients/${uid}`, { trainerId: TRAINER, displayName: uid, email: `${uid}@test.com`, status: 'active', startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
    const me = db(uid, `${uid}@test.com`)
    if (consent) await giveHealthConsent(me, uid, null)
    return me
  }

  it('solo su dueño, con consentimiento, guarda un plan de 7 días; la fecha de creación no cambia', async () => {
    const week = emptyWeek(4)
    week[0].meals[0].items = [{ food: 'copos_avena', grams: 60 }]
    const sin = await client('sin', false)
    await assertFails(savePlan(sin, 'sin', week, 'manual', null, NO_RULES))
    const nico = await client('nico')
    await assertSucceeds(savePlan(nico, 'nico', week, 'manual', null, NO_RULES))
    const saved = (await getDoc(doc(nico, 'nutritionPlans', 'nico'))).data() as never as { createdAt: Timestamp; week: unknown[] }
    expect(saved.week).toHaveLength(7)
    await assertSucceeds(savePlan(nico, 'nico', week, 'manual', saved as never, NO_RULES))
    await assertFails(setDoc(doc(nico, 'nutritionPlans', 'nico'), { week, source: 'manual', createdAt: Timestamp.now(), updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(nico, 'nutritionPlans', 'nico'), { week: week.slice(0, 6), source: 'manual', createdAt: saved.createdAt, updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(nico, 'nutritionPlans', 'nico'), { week, source: 'robot', createdAt: saved.createdAt, updatedAt: serverTimestamp() }))
    // Nadie más escribe ni lee el plan.
    await assertFails(savePlan(db(TRAINER), 'nico', week, 'manual', saved as never, NO_RULES))
    await assertFails(getDoc(doc(db(TRAINER), 'nutritionPlans', 'nico')))
  })

  it('la app no guarda un plan con un alimento al que la persona es alérgica', async () => {
    const nico = await client('nico')
    const week = emptyWeek(3)
    week[1].meals[1].items = [{ food: 'gambas', grams: 120 }]
    const rules = { health: { allergies: [{ code: 'crustaceans', label: '', severity: 'severe' as const }], intolerances: [], restrictions: [], excluded: [] }, dislikes: [] }
    await expect(savePlan(nico, 'nico', week, 'manual', null, rules)).rejects.toThrow(/crustáceos/)
    expect((await getDoc(doc(nico, 'nutritionPlans', 'nico'))).exists()).toBe(false)
  })

  it('el entrenador lo ve solo si se comparte el plan, y se borra al retirar el consentimiento', async () => {
    const nico = await client('nico')
    await savePlan(nico, 'nico', emptyWeek(4), 'manual', null, NO_RULES)
    await saveNutritionShare(nico, 'nico', TRAINER, { profile: true, health: false, plan: false, log: false })
    await assertFails(getDoc(doc(db(TRAINER), 'nutritionPlans', 'nico')))
    await assertSucceeds(saveNutritionShare(nico, 'nico', TRAINER, { profile: false, health: false, plan: true, log: false }))
    await assertSucceeds(getDoc(doc(db(TRAINER), 'nutritionPlans', 'nico')))
    await assertFails(getDoc(doc(db(TRAINER), 'nutritionProfiles', 'nico')))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'nutritionPlans', 'nico')))
    await assertSucceeds(deleteNutritionData(nico, 'nico'))
    expect((await getDoc(doc(nico, 'nutritionPlans', 'nico'))).exists()).toBe(false)
  })
})

describe('ALM Nutrition: consentimiento y uso de Nutri AI', () => {
  it('sin consentimiento de Nutri AI no se apunta uso; con él, hay tope diario y no se puede bajar el contador', async () => {
    await seed('users/nico', { role: 'client', displayName: 'nico', email: 'nico@test.com', createdAt: Timestamp.now() })
    await seed('clients/nico', { trainerId: TRAINER, displayName: 'nico', email: 'nico@test.com', status: 'active', startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
    const nico = db('nico', 'nico@test.com')
    await giveHealthConsent(nico, 'nico', null)
    await assertFails(takeAiUsage(nico, 'nico', 'plans', '2026-12-04'))
    const consent = (await getDoc(doc(nico, 'nutritionConsents', 'nico'))).data() as never
    await assertSucceeds(setAiConsent(nico, 'nico', consent, true))
    const withAi = (await getDoc(doc(nico, 'nutritionConsents', 'nico'))).data()!
    expect(withAi.aiVersion).toBe('nutri-ai-v2')
    // El consentimiento de salud se mantiene.
    expect(withAi.healthDataAt).toEqual((consent as { healthDataAt: unknown }).healthDataAt)
    for (let i = 0; i < 3; i++) expect(await takeAiUsage(nico, 'nico', 'plans', '2026-12-04')).toBe(true)
    expect(await takeAiUsage(nico, 'nico', 'plans', '2026-12-04')).toBe(false)
    await assertFails(setDoc(doc(nico, 'aiUsage', 'nico'), { date: '2026-12-04', plans: 0, meals: 0, updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(nico, 'aiUsage', 'nico'), { date: '2026-12-04', plans: 4, meals: 0, updatedAt: serverTimestamp() }))
    // Al día siguiente vuelve a haber cupo.
    expect(await takeAiUsage(nico, 'nico', 'plans', '2026-12-05')).toBe(true)
    await assertFails(getDoc(doc(db(TRAINER), 'aiUsage', 'nico')))
    // Retirar el permiso de Nutri AI bloquea el uso.
    await assertSucceeds(setAiConsent(nico, 'nico', withAi as never, false))
    await assertFails(takeAiUsage(nico, 'nico', 'meals', '2026-12-05'))
  })

  it('el chat: solo su dueño, solo con permiso de Nutri AI, con tope diario, y se borra al retirar el permiso o borrar los datos', async () => {
    await seed('users/nico', { role: 'client', displayName: 'nico', email: 'nico@test.com', createdAt: Timestamp.now() })
    await seed('clients/nico', { trainerId: TRAINER, displayName: 'nico', email: 'nico@test.com', status: 'active', startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
    const nico = db('nico', 'nico@test.com')
    await giveHealthConsent(nico, 'nico', null)
    const talk = [newMessage('user', '¿Qué ceno?'), newMessage('ai', 'Merluza con patata.')]
    await assertFails(saveChat(nico, 'nico', talk))
    const consent = (await getDoc(doc(nico, 'nutritionConsents', 'nico'))).data() as never
    await setAiConsent(nico, 'nico', consent, true)
    await assertSucceeds(saveChat(nico, 'nico', talk))
    await assertFails(getDoc(doc(db(TRAINER), 'nutritionChats', 'nico')))
    await saveNutritionShare(nico, 'nico', TRAINER, { profile: true, health: true, plan: true, log: false })
    await assertFails(getDoc(doc(db(TRAINER), 'nutritionChats', 'nico')))
    await assertFails(setDoc(doc(nico, 'nutritionChats', 'nico'), { messages: Array.from({ length: 41 }, () => talk[0]), updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(nico, 'nutritionChats', 'nico'), { messages: talk, extra: 1, updatedAt: serverTimestamp() }))
    // Un documento de uso anterior al chat (sin «chats») sigue sirviendo.
    await assertSucceeds(setDoc(doc(nico, 'aiUsage', 'nico'), { date: '2026-12-04', plans: 1, meals: 0, updatedAt: serverTimestamp() }))
    for (let i = 0; i < 20; i++) expect(await takeAiUsage(nico, 'nico', 'chats', '2026-12-04')).toBe(true)
    expect(await takeAiUsage(nico, 'nico', 'chats', '2026-12-04')).toBe(false)
    expect((await getDoc(doc(nico, 'aiUsage', 'nico'))).data()).toMatchObject({ plans: 1, chats: 20 })
    await assertFails(setDoc(doc(nico, 'aiUsage', 'nico'), { date: '2026-12-04', plans: 1, meals: 0, chats: 3, updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(nico, 'aiUsage', 'nico'), { date: '2026-12-05', plans: 0, meals: 0, chats: 21, updatedAt: serverTimestamp() }))
    // Retirar el permiso borra la conversación.
    const withAi = (await getDoc(doc(nico, 'nutritionConsents', 'nico'))).data() as never
    await assertSucceeds(setAiConsent(nico, 'nico', withAi, false))
    expect((await getDoc(doc(nico, 'nutritionChats', 'nico'))).exists()).toBe(false)
    await assertFails(saveChat(nico, 'nico', talk))
    // Borrar todos los datos de nutrición también la borra.
    await setAiConsent(nico, 'nico', (await getDoc(doc(nico, 'nutritionConsents', 'nico'))).data() as never, true)
    await saveChat(nico, 'nico', talk)
    await assertSucceeds(deleteNutritionData(nico, 'nico'))
    expect((await getDoc(doc(nico, 'nutritionChats', 'nico'))).exists()).toBe(false)
  })
})

describe('ALM Nutrition: seguimiento y lista de la compra', () => {
  async function client(uid: string, consent = true) {
    await seed(`users/${uid}`, { role: 'client', displayName: uid, email: `${uid}@test.com`, createdAt: Timestamp.now() })
    await seed(`clients/${uid}`, { trainerId: TRAINER, displayName: uid, email: `${uid}@test.com`, status: 'active', startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
    const me = db(uid, `${uid}@test.com`)
    if (consent) await giveHealthConsent(me, uid, null)
    return me
  }
  const NO_RULES = { health: null, dislikes: [] }
  const day = { ...emptyLog('2026-12-04'), adherence: 75, waterLiters: 2.25, hunger: 3, satiety: 4, digestion: 5, notes: 'Bien' }

  it('el registro diario: solo su dueño, con consentimiento y valores válidos; el entrenador lo ve solo si se comparte', async () => {
    const sin = await client('sin', false)
    await assertFails(saveLog(sin, 'sin', day))
    const nico = await client('nico')
    await assertSucceeds(saveLog(nico, 'nico', day))
    const ref = doc(nico, 'nutritionLogs', 'nico', 'days', '2026-12-04')
    const ok = { ...day, updatedAt: serverTimestamp() }
    await assertFails(setDoc(ref, { ...ok, adherence: 60 }))
    await assertFails(setDoc(ref, { ...ok, hunger: 6 }))
    await assertFails(setDoc(ref, { ...ok, waterLiters: 11 }))
    await assertFails(setDoc(ref, { ...ok, date: '2026-12-05' }))
    await assertFails(setDoc(doc(nico, 'nutritionLogs', 'nico', 'days', 'ayer'), { ...ok, date: 'ayer' }))
    await assertFails(setDoc(doc(db('ana', 'ana@test.com'), 'nutritionLogs', 'nico', 'days', '2026-12-04'), ok))
    // El entrenador no lo ve hasta que se comparte «Mi seguimiento».
    const days = (who: ReturnType<typeof db>) => getDocs(collection(who, 'nutritionLogs', 'nico', 'days'))
    await saveNutritionShare(nico, 'nico', TRAINER, { profile: true, health: true, plan: true, log: false })
    await assertFails(days(db(TRAINER)))
    await assertSucceeds(saveNutritionShare(nico, 'nico', TRAINER, { profile: false, health: false, plan: false, log: true }))
    expect((await days(db(TRAINER))).size).toBe(1)
    await assertFails(days(db(OTHER_TRAINER)))
    await assertFails(setDoc(doc(db(TRAINER), 'nutritionLogs', 'nico', 'days', '2026-12-04'), ok))
    // Si lo vacía, el día se borra.
    await assertSucceeds(saveLog(nico, 'nico', emptyLog('2026-12-04')))
    expect((await getDoc(ref)).exists()).toBe(false)
  })

  it('la lista de la compra es solo suya; exportar incluye la nutrición y borrar los datos lo borra todo', async () => {
    const nico = await client('nico')
    const week = emptyWeek(2)
    week[0].meals[0].items = [{ food: 'huevo', grams: 120 }]
    await savePlan(nico, 'nico', week, 'manual', null, NO_RULES)
    await assertSucceeds(saveShoppingList(nico, 'nico', listFromPlan(week, [0, 1]), [0, 1]))
    await saveNutritionShare(nico, 'nico', TRAINER, { profile: true, health: true, plan: true, log: true })
    await assertFails(getDoc(doc(db(TRAINER), 'shoppingLists', 'nico')))
    await assertFails(saveShoppingList(db('ana', 'ana@test.com'), 'nico', [], []))
    await assertFails(setDoc(doc(nico, 'shoppingLists', 'nico'), { items: [], days: [0, 1, 2, 3, 4, 5, 6, 0], updatedAt: serverTimestamp() }))
    await saveLog(nico, 'nico', day)
    await saveLog(nico, 'nico', { ...day, date: '2026-12-03' })

    const file = await exportClientData(nico, 'nico')
    expect(file.collections.nutritionLogs).toHaveLength(2)
    expect(file.collections.shoppingLists).toHaveLength(1)
    expect(file.collections.nutritionPlans).toHaveLength(1)
    expect(file.collections.nutritionChats).toHaveLength(0)

    await assertSucceeds(deleteNutritionData(nico, 'nico'))
    expect((await getDocs(collection(nico, 'nutritionLogs', 'nico', 'days'))).size).toBe(0)
    expect((await getDoc(doc(nico, 'shoppingLists', 'nico'))).exists()).toBe(false)
  })
})

describe('Calendario', () => {
  it('se guarda sin el permiso de Nutrición; lo ve su entrenador (cliente activo) en solo lectura', async () => {
    await seed('users/nico', { role: 'client', displayName: 'nico', email: 'nico@test.com', createdAt: Timestamp.now() })
    await seed('clients/nico', { trainerId: TRAINER, displayName: 'nico', email: 'nico@test.com', status: 'active', startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
    const nico = db('nico', 'nico@test.com')
    const week = EMPTY_TEMPLATE.map((d, i) => (i === 2 ? { type: 'intense' as const, time: 'evening' as const } : d))
    await assertSucceeds(saveCalendar(nico, 'nico', week, [{ date: '2026-12-12', name: 'Liga', kind: 'match' }]))
    await assertSucceeds(getDoc(doc(db(TRAINER), 'activityCalendars', 'nico')))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'activityCalendars', 'nico')))
    await assertFails(saveCalendar(db(TRAINER), 'nico', week, []))
    await assertFails(saveCalendar(db('ana', 'ana@test.com'), 'nico', week, []))
    // Entrenos con el equipo, partidos con hora y hasta 60 competiciones (una temporada de liga entera).
    const teamWeek = week.map((d, i) => (i === 2 ? { ...d, team: true } : d))
    const season = Array.from({ length: 60 }, (_, i) => ({ date: toISODate(new Date(2027, 0, 1 + i * 3)), name: `J${i + 1}`, kind: 'match' as const, time: '17:00' }))
    await assertSucceeds(saveCalendar(nico, 'nico', teamWeek, season))
    await assertFails(setDoc(doc(nico, 'activityCalendars', 'nico'), { week: teamWeek, competitions: [...season, season[0]], updatedAt: serverTimestamp() }))
    // Cliente desactivado: su entrenador deja de verlo y él no puede cambiarlo.
    await seed('clients/nico', { trainerId: TRAINER, displayName: 'nico', email: 'nico@test.com', status: 'disabled', startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
    await assertFails(getDoc(doc(db(TRAINER), 'activityCalendars', 'nico')))
    await assertFails(saveCalendar(nico, 'nico', week, []))
  })
})

describe('Restaurar copia', () => {
  it('añade solo lo que falta, sin pisar lo que hay, y rechaza copias de otra cuenta', async () => {
    await seed('users/nico', { role: 'client', displayName: 'nico', email: 'nico@test.com', createdAt: Timestamp.now() })
    await seed('clients/nico', { trainerId: TRAINER, displayName: 'nico', email: 'nico@test.com', status: 'active', startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
    const t = db(TRAINER)
    const hip = { ...EMPTY_LIBRARY_EXERCISE, name: 'Hip thrust', region: 'lower' as const, muscleGroups: ['glutes' as const], goals: ['strength' as const], videoUrl: '' }
    const keep = await addLibraryExercise(t, TRAINER, hip)
    const gone = await addLibraryExercise(t, TRAINER, { ...hip, name: 'Sentadilla' })
    const m = await addMeasurement(t, TRAINER, 'nico', { date: '2026-11-01', weightKg: 80, heightCm: null, waistCm: null, hipCm: null, chestCm: null, armCm: null, thighCm: null, skinfolds: EMPTY_SKINFOLDS, notes: '' })
    await setDoc(doc(t, 'clientPrivate', 'nico'), { trainerId: TRAINER, notes: 'Nota original', updatedAt: serverTimestamp() })
    const backup = await exportTrainerData(t, TRAINER)

    // Se borra por error la sentadilla y la medida, y se cambia la nota.
    await deleteDoc(doc(t, 'exerciseLibrary', gone))
    await deleteDoc(doc(t, 'bodyMeasurements', m.id))
    await setDoc(doc(t, 'clientPrivate', 'nico'), { trainerId: TRAINER, notes: 'Nota nueva', updatedAt: serverTimestamp() })
    await updateLibraryExercise(t, keep, { ...hip, cues: 'Cambiado después de la copia' })

    const check = checkBackup(JSON.parse(JSON.stringify(backup)), TRAINER, 'trainer')
    if ('error' in check) throw new Error(check.error)
    const current = await exportTrainerData(t, TRAINER)
    const plan = planRestore(check.file, current, new Set(['nico']), TRAINER)
    expect(plan.rows.find((r) => r.key === 'exerciseLibrary')).toMatchObject({ existing: 1 })
    expect(plan.total).toBe(2)
    expect(await applyRestore(t, plan, TRAINER)).toEqual({ added: 2, failed: 0 })

    const lib = await getDoc(doc(t, 'exerciseLibrary', gone))
    expect(lib.data()?.name).toBe('Sentadilla')
    expect((await getDoc(doc(t, 'bodyMeasurements', m.id))).data()).toMatchObject({ date: '2026-11-01', weightKg: 80, clientId: 'nico' })
    expect((await getDoc(doc(t, 'exerciseLibrary', keep))).data()?.cues).toBe('Cambiado después de la copia')
    expect((await getDoc(doc(t, 'clientPrivate', 'nico'))).data()?.notes).toBe('Nota nueva')

    // Segunda vez: no falta nada.
    expect(planRestore(check.file, await exportTrainerData(t, TRAINER), new Set(['nico']), TRAINER).total).toBe(0)
    // Copia de otra cuenta o de otro tipo
    expect(checkBackup({ ...backup, ownerId: OTHER_TRAINER }, TRAINER, 'trainer')).toHaveProperty('error')
    expect(checkBackup({ ...backup, scope: 'independent' }, TRAINER, 'trainer')).toHaveProperty('error')
    expect(checkBackup({ hola: 1 }, TRAINER, 'trainer')).toHaveProperty('error')
    // Otro entrenador no puede usar la copia para escribir en los clientes de Aaron
    const other = planRestore(check.file, { ...current, collections: { ...current.collections, bodyMeasurements: [] } }, new Set(['nico']), OTHER_TRAINER)
    const r = await applyRestore(db(OTHER_TRAINER), other, OTHER_TRAINER)
    expect(r.failed).toBeGreaterThan(0)
  })
})

describe('Fotos de progreso', () => {
  const img = { dataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(2000), width: 600, height: 800 }
  const meta = { date: '2026-12-01', pose: 'front' as const, notes: '', shared: false }

  async function seedClient(status = 'active') {
    await seed('users/nico', { role: 'client', displayName: 'nico', email: 'nico@test.com', createdAt: Timestamp.now() })
    await seed('clients/nico', { trainerId: TRAINER, displayName: 'nico', email: 'nico@test.com', status, startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
  }

  it('solo las sube su dueño; el entrenador ve solo las compartidas de un cliente activo', async () => {
    await seedClient()
    const nico = db('nico', 'nico@test.com')
    const priv = await addProgressPhoto(nico, { athleteId: 'nico', trainerId: TRAINER }, meta, img)
    const pub = await addProgressPhoto(nico, { athleteId: 'nico', trainerId: TRAINER }, { ...meta, pose: 'side', shared: true }, img)
    await assertSucceeds(getDocs(query(collection(nico, 'progressPhotos'), where('athleteId', '==', 'nico'))))
    expect(await loadPhotoImage(nico, priv)).toBe(img.dataUrl)

    const t = db(TRAINER)
    const shared = await assertSucceeds(getDocs(query(collection(t, 'progressPhotos'), where('athleteId', '==', 'nico'), where('trainerId', '==', TRAINER), where('shared', '==', true))))
    expect(shared.docs.map((d) => d.id)).toEqual([pub])
    await assertSucceeds(getDoc(doc(t, 'progressPhotoImages', pub)))
    await assertFails(getDoc(doc(t, 'progressPhotoImages', priv)))
    await assertFails(getDocs(query(collection(t, 'progressPhotos'), where('athleteId', '==', 'nico'))))
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'progressPhotoImages', pub)))
    // El entrenador no puede subir, cambiar ni borrar fotos de su cliente
    await assertFails(addProgressPhoto(t, { athleteId: 'nico', trainerId: TRAINER }, meta, img))
    await assertFails(updateProgressPhoto(t, pub, { shared: false }))
    await assertFails(deleteProgressPhoto(t, pub))

    // Deja de compartir: el entrenador ya no la ve
    await assertSucceeds(updateProgressPhoto(nico, pub, { shared: false }))
    await assertFails(getDoc(doc(t, 'progressPhotoImages', pub)))
    await assertSucceeds(updateProgressPhoto(nico, pub, { shared: true }))
    // Cliente desactivado: el entrenador deja de verla y él no puede subir más
    await seedClient('disabled')
    await assertFails(getDoc(doc(t, 'progressPhotoImages', pub)))
    await assertFails(addProgressPhoto(nico, { athleteId: 'nico', trainerId: TRAINER }, meta, img))
    // Su dueño la borra del todo
    await assertSucceeds(deleteProgressPhoto(nico, pub))
    expect(await loadPhotoImage(nico, pub)).toBeNull()
  })

  it('rechaza fotos sin imagen, de otro, con otro entrenador o demasiado grandes', async () => {
    await seedClient()
    const nico = db('nico', 'nico@test.com')
    await assertFails(addProgressPhoto(nico, { athleteId: 'nico', trainerId: OTHER_TRAINER }, meta, img))
    await assertFails(addProgressPhoto(nico, { athleteId: 'otro', trainerId: TRAINER }, meta, img))
    await assertFails(addProgressPhoto(nico, { athleteId: 'nico', trainerId: TRAINER }, meta, { ...img, dataUrl: 'data:image/png;base64,AAAA' }))
    await assertFails(addProgressPhoto(nico, { athleteId: 'nico', trainerId: TRAINER }, meta, { ...img, dataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(760000) }))
    await assertFails(addProgressPhoto(nico, { athleteId: 'nico', trainerId: TRAINER }, { ...meta, date: 'ayer' }, img))
    // Solo los datos, sin la imagen
    await assertFails(
      setDoc(doc(nico, 'progressPhotos', 'suelta'), { athleteId: 'nico', trainerId: TRAINER, ...meta, width: 1, height: 1, bytes: 10, createdAt: serverTimestamp() }),
    )
    // Una persona independiente es su propia entrenadora
    await seed('users/ana', { role: 'independent', displayName: 'ana', email: 'ana@test.com', createdAt: Timestamp.now() })
    await assertSucceeds(addProgressPhoto(db('ana', 'ana@test.com'), { athleteId: 'ana', trainerId: 'ana' }, meta, img))
  })
})

describe('Mensajes y check-in semanal', () => {
  async function seedClient(status = 'active', trainer = TRAINER) {
    await seed('users/nico', { role: 'client', displayName: 'nico', email: 'nico@test.com', createdAt: Timestamp.now() })
    await seed('clients/nico', { trainerId: trainer, displayName: 'nico', email: 'nico@test.com', status, startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
  }
  const chat = (d: Firestore) => query(collection(d, 'messages'), where('clientId', '==', 'nico'), where('trainerId', '==', TRAINER))

  it('cliente y entrenador se escriben; nadie más lee ni escribe', async () => {
    await seedClient()
    const nico = db('nico', 'nico@test.com')
    const t = db(TRAINER)
    await assertSucceeds(sendMessage(nico, { clientId: 'nico', trainerId: TRAINER, from: 'nico' }, 'Hola, ¿mañana pierna?'))
    await assertSucceeds(sendMessage(t, { clientId: 'nico', trainerId: TRAINER, from: TRAINER }, 'Sí, y baja el peso de la sentadilla.'))
    expect((await getDocs(chat(nico))).size).toBe(2)
    expect((await getDocs(chat(t))).size).toBe(2)
    await assertSucceeds(getDocs(query(collection(t, 'messages'), where('trainerId', '==', TRAINER))))
    // Otro entrenador ni lee ni escribe
    await assertFails(getDocs(chat(db(OTHER_TRAINER))))
    await assertFails(sendMessage(db(OTHER_TRAINER), { clientId: 'nico', trainerId: OTHER_TRAINER, from: OTHER_TRAINER }, 'hola'))
    // No se puede escribir en nombre de otro ni a otro entrenador
    await assertFails(sendMessage(nico, { clientId: 'nico', trainerId: TRAINER, from: TRAINER }, 'suplantación'))
    await assertFails(sendMessage(nico, { clientId: 'nico', trainerId: OTHER_TRAINER, from: 'nico' }, 'hola'))
    await assertFails(setDoc(doc(nico, 'messages', 'largo'), { clientId: 'nico', trainerId: TRAINER, from: 'nico', text: 'x'.repeat(1001), createdAt: serverTimestamp() }))
    // No se cambian; quien lo escribe puede borrarlo
    const [first] = (await getDocs(chat(nico))).docs.filter((d) => d.data().from === 'nico')
    await assertFails(updateDoc(doc(nico, 'messages', first.id), { text: 'cambiado' }))
    await assertFails(deleteDoc(doc(t, 'messages', first.id)))
    await assertSucceeds(deleteDoc(doc(nico, 'messages', first.id)))
    // Acceso en pausa: se lee, pero nadie escribe
    await seedClient('disabled')
    await assertSucceeds(getDocs(chat(nico)))
    await assertFails(sendMessage(nico, { clientId: 'nico', trainerId: TRAINER, from: 'nico' }, 'hola'))
    await assertFails(sendMessage(t, { clientId: 'nico', trainerId: TRAINER, from: TRAINER }, 'hola'))
    // Una persona independiente no tiene a quién escribir
    await seed('users/ana', { role: 'independent', displayName: 'ana', email: 'ana@test.com', createdAt: Timestamp.now() })
    await seed('clients/ana', { trainerId: 'ana', displayName: 'ana', email: 'ana@test.com', status: 'active', startDate: Timestamp.now(), goals: '', equipment: '', timezone: 'Europe/Madrid', createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
    await assertFails(sendMessage(db('ana', 'ana@test.com'), { clientId: 'ana', trainerId: 'ana', from: 'ana' }, 'hola'))
  })

  it('lecturas: cada uno marca las suyas y cuenta lo que no ha leído', async () => {
    await seedClient()
    const nico = db('nico', 'nico@test.com')
    await assertSucceeds(markRead(nico, 'nico', 'nico'))
    await assertSucceeds(getDoc(doc(nico, 'messageReads', 'nico_nico')))
    await assertFails(getDoc(doc(db(TRAINER), 'messageReads', 'nico_nico')))
    await assertFails(markRead(nico, TRAINER, 'nico'))
    await assertFails(setDoc(doc(nico, 'messageReads', 'otro_id'), { readerId: 'nico', clientId: 'nico', readAt: serverTimestamp() }))
    const ts = (ms: number) => Timestamp.fromMillis(ms)
    const msgs = [{ from: TRAINER, createdAt: ts(3000) }, { from: 'nico', createdAt: ts(2500) }, { from: TRAINER, createdAt: ts(1000) }]
    expect(unreadCount(msgs, 'nico', ts(2000))).toBe(1)
    expect(unreadCount(msgs, 'nico', null)).toBe(2)
    expect(unreadCount(msgs, TRAINER, ts(0))).toBe(1)
  })

  it('check-in: lo hace el cliente, lo cambia, y el entrenador solo responde', async () => {
    await seedClient()
    const nico = db('nico', 'nico@test.com')
    const t = db(TRAINER)
    const week = weekStart(new Date(2026, 11, 6)) // domingo → lunes 30/11
    expect(week).toBe('2026-11-30')
    expect(previousWeek(week)).toBe('2026-11-23')
    const who = { clientId: 'nico', trainerId: TRAINER }
    const data = { scores: { ...EMPTY_SCORES, energy: 5, stress: 1 }, weightKg: 72.5, comment: 'Buena semana' }
    await assertSucceeds(saveCheckin(nico, who, week, data, false))
    // Solo uno por semana: crear otra vez el mismo falla, cambiarlo funciona
    await assertFails(saveCheckin(nico, who, week, data, false))
    await assertSucceeds(saveCheckin(nico, who, week, { ...data, comment: 'Mejor de lo esperado' }, true))
    const id = checkinId('nico', week)
    await assertSucceeds(getDocs(query(collection(t, 'checkins'), where('trainerId', '==', TRAINER))))
    // El entrenador responde, pero no cambia lo del cliente
    await assertSucceeds(replyCheckin(t, id, 'Genial, subimos volumen.'))
    await assertFails(updateDoc(doc(t, 'checkins', id), { comment: 'otro' }))
    await assertFails(updateDoc(doc(nico, 'checkins', id), { reply: 'me respondo yo' }))
    expect((await getDoc(doc(nico, 'checkins', id))).data()?.reply).toBe('Genial, subimos volumen.')
    // Otro entrenador no lo ve; valores fuera de rango, id incorrecto o en nombre de otro, rechazados
    await assertFails(getDoc(doc(db(OTHER_TRAINER), 'checkins', id)))
    await assertFails(saveCheckin(nico, who, '2026-11-23', { ...data, scores: { ...EMPTY_SCORES, sleep: 6 } }, false))
    await assertFails(saveCheckin(nico, { clientId: 'nico', trainerId: OTHER_TRAINER }, '2026-11-23', data, false))
    await assertFails(setDoc(doc(nico, 'checkins', 'nico_2026-11-16'), { ...who, week: '2026-11-23', ...data, reply: '', repliedAt: null, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }))
    await assertFails(saveCheckin(t, who, '2026-11-23', data, false))
    expect(checkinScore({ ...EMPTY_SCORES, energy: 5, stress: 1 })).toBe(3.7)
    // Acceso en pausa: no se puede hacer ni responder
    await seedClient('disabled')
    await assertFails(saveCheckin(nico, who, '2026-11-23', data, false))
    await assertFails(replyCheckin(t, id, 'otra'))
    // Se incluyen en las copias
    const file = await exportClientData(nico, 'nico')
    expect(file.collections.checkins).toHaveLength(1)
  })
})
