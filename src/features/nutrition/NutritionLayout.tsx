import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Icon } from '../../components/ui/Icon'
import { NUTRITION_SECTIONS } from './sections'

/**
 * Marco de ALM Nutrition, igual para las tres modalidades: cabecera, pestañas de apartados y aviso orientativo.
 * `theme-nutrition` cambia el acento a verde lima solo dentro del módulo; el resto de la app sigue en cobalto.
 */
export function NutritionLayout() {
  const { pathname } = useLocation()
  const tabs = useRef<HTMLElement>(null)
  // En móvil, la pestaña activa puede quedar fuera de la pantalla: se desplaza hasta ella.
  useEffect(() => {
    tabs.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [pathname])

  return (
    <div className="theme-nutrition flex flex-col gap-6">
      <header>
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
          <Icon name="leaf" size={14} />
          ALM Nutrition
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Nutrición deportiva</h1>
        <p className="mt-2 max-w-prose text-muted">
          Tu alimentación ajustada a tus entrenos, descansos y competiciones.
        </p>
      </header>

      {/* En móvil las pestañas se desplazan en horizontal; en ordenador caben todas. */}
      <nav ref={tabs} aria-label="Apartados de ALM Nutrition" className="-mx-5 overflow-x-auto px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0">
        <ul className="flex w-max gap-2">
          {NUTRITION_SECTIONS.map((s) => (
            <li key={s.path}>
              <NavLink
                to={s.path}
                end
                className={({ isActive }) =>
                  `flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors ${isActive ? 'border-accent/40 bg-accent-soft text-fg' : 'border-line text-muted hover:text-fg'}`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon name={s.icon} size={16} className={isActive ? 'text-accent' : ''} />
                    {s.label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <Outlet />

      <p className="border-t border-line pt-4 text-xs text-faint">
        La información de ALM Nutrition es educativa y orientativa. No diagnostica ni trata enfermedades y no sustituye a
        un dietista-nutricionista. Ante alergias graves, patologías o dudas sobre tu salud, consulta a un profesional.
      </p>
    </div>
  )
}
