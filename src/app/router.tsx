import type { ReactNode } from 'react'
import { Navigate, createBrowserRouter } from 'react-router-dom'
import { ErrorScreen } from './ErrorScreen'
import { FullScreenLoader } from '../components/ui/Spinner'
import { useAuth } from '../features/auth/AuthProvider'
import { LoginPage } from '../features/auth/LoginPage'
import { RegisterPage } from '../features/auth/RegisterPage'
import { WelcomePage } from '../features/auth/WelcomePage'
import { PrivacyPage } from '../features/legal/PrivacyPage'
import { NoAccessScreen, NoProfileScreen, NotFoundScreen } from '../features/auth/StatusScreens'
import { ClientHome } from '../features/client/ClientHome'
import { ClientProfile } from '../features/client/ClientProfile'
import { ClientDetailPage } from '../features/clients/ClientDetailPage'
import { ClientsPage } from '../features/clients/ClientsPage'
import { LibraryPage } from '../features/library/LibraryPage'
import { ProgramEditRoute, ProgramsPage } from '../features/programs/ProgramsPage'
import { WorkoutPage } from '../features/workout/WorkoutPage'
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
      return <NoProfileScreen />
    case 'trainer':
      return <Navigate to="/entrenador" replace />
    case 'client':
      return <Navigate to="/cliente" replace />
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
  return children
}

export const router = createBrowserRouter([
  { errorElement: <ErrorScreen />, children: [
  { path: '/', element: <Home /> },
  { path: '/login', element: <PublicOnly><LoginPage /></PublicOnly> },
  { path: '/registro', element: <RegisterPage /> },
  { path: '/privacidad', element: <PrivacyPage /> },
  {
    path: '/entrenador',
    element: <TrainerOnly><TrainerLayout /></TrainerOnly>,
    children: [
      { index: true, element: <TrainerHome /> },
      { path: 'clientes', element: <ClientsPage /> },
      { path: 'clientes/:clientId', element: <ClientDetailPage /> },
      { path: 'ejercicios', element: <LibraryPage /> },
      { path: 'rutinas', element: <ProgramsPage /> },
      { path: 'rutinas/:programId', element: <ProgramEditRoute /> },
    ],
  },
  {
    path: '/cliente',
    element: <ClientOnly><ClientLayout /></ClientOnly>,
    children: [
      { index: true, element: <ClientHome /> },
      { path: 'perfil', element: <ClientProfile /> },
      { path: 'entrenar/:sessionId', element: <WorkoutPage /> },
    ],
  },
  { path: '*', element: <NotFoundScreen /> },
  ] },
])
