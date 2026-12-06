import { ClientCoachPage, CoachPage } from '../features/coach/CoachPages'
import type { ReactNode } from 'react'
import { Navigate, createBrowserRouter, useParams } from 'react-router-dom'
import { ErrorScreen } from './ErrorScreen'
import { FullScreenLoader } from '../components/ui/Spinner'
import { useAuth } from '../features/auth/AuthProvider'
import { LoginPage } from '../features/auth/LoginPage'
import { RegisterPage } from '../features/auth/RegisterPage'
import { WelcomePage } from '../features/auth/WelcomePage'
import { PrivacyPage } from '../features/legal/PrivacyPage'
import { NoAccessScreen, NotFoundScreen } from '../features/auth/StatusScreens'
import { ChooseModePage } from '../features/auth/ChooseModePage'
import { EnterInviteCode } from '../features/auth/RegisterPage'
import { IntakeOnboarding } from '../features/client/IntakeOnboarding'
import { IndependentProfile } from '../features/independent/IndependentProfile'
import { PerformancePage } from '../features/performance/PerformancePage'
import { CalendarPage, ClientCalendarPage } from '../features/calendar/CalendarPage'
import { ProgressPage } from '../features/progress/ProgressPage'
import { IndependentLayout } from './IndependentLayout'
import { ClientHome } from '../features/client/ClientHome'
import { ClientProfile } from '../features/client/ClientProfile'
import { ClientDetailPage } from '../features/clients/ClientDetailPage'
import { ClientsPage } from '../features/clients/ClientsPage'
import { LibraryPage } from '../features/library/LibraryPage'
import { ProgramEditRoute, ProgramsPage } from '../features/programs/ProgramsPage'
import { WorkoutPage } from '../features/workout/WorkoutPage'
import { NutritionHome } from '../features/nutrition/NutritionHome'
import { NutritionLayout } from '../features/nutrition/NutritionLayout'
import { NutritionSectionPage } from '../features/nutrition/NutritionSectionPage'
import { NUTRITION_SECTIONS } from '../features/nutrition/sections'
import { FEATURES } from '../lib/features'
import { NutritionProfilePage } from '../features/nutrition/profile/NutritionProfilePage'
import { PlanPage } from '../features/nutrition/plan/PlanPage'
import { ChatPage } from '../features/nutrition/chat/ChatPage'
import { TrackingPage } from '../features/nutrition/tracking/TrackingPage'
import { ShoppingPage } from '../features/nutrition/shopping/ShoppingPage'
import { TrainerHome } from '../features/trainer/TrainerHome'
import { ClientLayout } from './ClientLayout'
import { TrainerLayout } from './TrainerLayout'

/** Lleva a cada persona a su panel según su rol. */
function Home() {
  const state = useAuth()
  switch (state.status) {
    case 'loading':
      return <FullScreenLoader />
    case 'signedOut':
      return <WelcomePage />
    case 'noProfile':
      // Primera vez: elige modalidad (independiente, entrenador o cliente). No se vuelve a preguntar.
      return <ChooseModePage />
    case 'trainer':
      return <Navigate to="/entrenador" replace />
    case 'client':
      return <Navigate to="/cliente" replace />
    case 'independent':
      return <Navigate to="/independiente" replace />
  }
}

function PublicOnly({ children }: { children: ReactNode }) {
  const state = useAuth()
  if (state.status === 'loading') return <FullScreenLoader />
  if (state.status !== 'signedOut') return <Navigate to="/" replace />
  return children
}

/** Protege las rutas del entrenador. La protección real de los datos está en las reglas de Firestore. */
function TrainerOnly({ children }: { children: ReactNode }) {
  const state = useAuth()
  if (state.status === 'loading') return <FullScreenLoader />
  if (state.status !== 'trainer') return <Navigate to="/" replace />
  return children
}

function ClientOnly({ children }: { children: ReactNode }) {
  const state = useAuth()
  if (state.status === 'loading') return <FullScreenLoader />
  if (state.status !== 'client') return <Navigate to="/" replace />
  if (!state.client || state.client.status !== 'active') return <NoAccessScreen />
  // La primera vez, el cliente rellena su ficha antes de entrar en su panel.
  if (!state.intake) return <IntakeOnboarding />
  return children
}

function IndependentOnly({ children }: { children: ReactNode }) {
  const state = useAuth()
  if (state.status === 'loading') return <FullScreenLoader />
  if (state.status !== 'independent') return <Navigate to="/" replace />
  return children
}

/** Enlace antiguo al progreso de un cliente: ahora está en Progreso, eligiendo al cliente. */
function ClientProgressRedirect() {
  const { clientId = '' } = useParams()
  return <Navigate to={`/entrenador/progreso?cliente=${clientId}`} replace />
}

/** ALM Nutrition: mismas rutas en las tres modalidades (`<base>/nutricion/...`). */
const nutritionRoute = {
  path: 'nutricion',
  element: <NutritionLayout />,
  children: [
    { index: true, element: <NutritionHome /> },
    { path: 'perfil', element: <NutritionProfilePage /> },
    { path: 'plan', element: <PlanPage /> },
    // Apagados en lib/features.ts: el enlace lleva al inicio de Nutrición (los datos siguen guardados).
    { path: 'nutri-ai', element: FEATURES.nutriAi ? <ChatPage /> : <Navigate to=".." replace /> },
    { path: 'seguimiento', element: <TrackingPage /> },
    { path: 'compra', element: FEATURES.shopping ? <ShoppingPage /> : <Navigate to=".." replace /> },
    ...NUTRITION_SECTIONS.filter((s) => !s.ready && s.path !== '').map((s) => ({ path: s.path, element: <NutritionSectionPage path={s.path} /> })),
  ],
}

export const router = createBrowserRouter([
  { errorElement: <ErrorScreen />, children: [
  { path: '/', element: <Home /> },
  { path: '/login', element: <PublicOnly><LoginPage /></PublicOnly> },
  { path: '/registro', element: <RegisterPage /> },
  { path: '/codigo', element: <PublicOnly><EnterInviteCode /></PublicOnly> },
  { path: '/privacidad', element: <PrivacyPage /> },
  {
    path: '/entrenador',
    element: <TrainerOnly><TrainerLayout /></TrainerOnly>,
    children: [
      { index: true, element: <TrainerHome /> },
      { path: 'clientes', element: <ClientsPage /> },
      { path: 'clientes/:clientId', element: <ClientDetailPage /> },
      { path: 'clientes/:clientId/progreso', element: <ClientProgressRedirect /> },
      { path: 'clientes/:clientId/calendario', element: <ClientCalendarPage /> },
      { path: 'clientes/:clientId/mensajes', element: <ClientCoachPage /> },
      { path: 'progreso', element: <ProgressPage /> },
      { path: 'ejercicios', element: <LibraryPage /> },
      { path: 'rutinas', element: <ProgramsPage /> },
      { path: 'rutinas/:programId', element: <ProgramEditRoute /> },
      { path: 'rendimiento', element: <PerformancePage /> },
      nutritionRoute,
    ],
  },
  {
    path: '/cliente',
    element: <ClientOnly><ClientLayout /></ClientOnly>,
    children: [
      { index: true, element: <ClientHome /> },
      { path: 'perfil', element: <ClientProfile /> },
      { path: 'progreso', element: <ProgressPage /> },
      { path: 'calendario', element: <CalendarPage /> },
      { path: 'entrenador', element: <CoachPage /> },
      { path: 'rendimiento', element: <PerformancePage /> },
      nutritionRoute,
      { path: 'entrenar/:sessionId', element: <WorkoutPage /> },
    ],
  },
  {
    path: '/independiente',
    element: <IndependentOnly><IndependentLayout /></IndependentOnly>,
    children: [
      { index: true, element: <ClientHome /> },
      { path: 'rutinas', element: <ProgramsPage /> },
      { path: 'rutinas/:programId', element: <ProgramEditRoute /> },
      { path: 'ejercicios', element: <LibraryPage /> },
      { path: 'progreso', element: <ProgressPage /> },
      { path: 'calendario', element: <CalendarPage /> },
      { path: 'rendimiento', element: <PerformancePage /> },
      nutritionRoute,
      { path: 'perfil', element: <IndependentProfile /> },
      { path: 'entrenar/:sessionId', element: <WorkoutPage /> },
    ],
  },
  { path: '*', element: <NotFoundScreen /> },
  ] },
])
