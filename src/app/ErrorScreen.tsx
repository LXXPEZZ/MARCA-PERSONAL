import { useRouteError } from 'react-router-dom'

/** Pantalla amable cuando algo falla, en lugar del error técnico en inglés. */
export function ErrorScreen() {
  const error = useRouteError()
  const detail = error instanceof Error ? error.message : String(error ?? '')
  console.error(error)
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6 text-center">
      <h1 className="font-display text-2xl font-bold">Algo ha fallado</h1>
      <p className="text-muted">Recarga la página. Si vuelve a pasar, envía una captura de esta pantalla a tu entrenador.</p>
      <button onClick={() => window.location.assign('/')} className="mx-auto h-11 rounded-lg bg-accent px-5 font-medium text-white">
        Volver al inicio
      </button>
      {detail && <p className="break-words text-xs text-faint">Detalle: {detail}</p>}
    </main>
  )
}
