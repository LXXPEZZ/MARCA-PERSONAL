import { BAR_KG, platesPerSide, platesText, warmupSets } from '../../lib/plates'

const kg = (n: number) => `${String(n).replace('.', ',')} kg`

function Plates({ total }: { total: number }) {
  const { plates, rest } = platesPerSide(total)
  return (
    <span className="text-muted">
      {platesText(plates)}
      {rest > 0 && <span className="text-faint"> (faltan {kg(rest)})</span>}
    </span>
  )
}

/** Series de aproximación y discos por lado (barra olímpica de 20 kg). */
export function PlatesPanel({ workKg }: { workKg: number }) {
  const warm = warmupSets(workKg)
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line px-3 py-2 text-sm">
      <p className="text-xs text-faint">Con barra de {BAR_KG} kg · discos por lado</p>
      <ul className="flex flex-col gap-1 tabular-nums">
        {warm.map((w, i) => (
          <li key={i} className="flex flex-wrap gap-x-2">
            <span className="w-32 shrink-0">
              {kg(w.kg)} × {w.reps}
            </span>
            {w.kg === BAR_KG ? <span className="text-muted">solo la barra</span> : <Plates total={w.kg} />}
          </li>
        ))}
        <li className="flex flex-wrap gap-x-2 font-semibold">
          <span className="w-32 shrink-0">{kg(workKg)} trabajo</span>
          <Plates total={workKg} />
        </li>
      </ul>
    </div>
  )
}
