/** Barras de una sola serie: el título dice qué es, así que no lleva leyenda. Valor encima de cada barra con datos. */
export function BarChart({
  title,
  data,
  label,
  format = (v: number) => String(v),
  sparseLabels = false,
}: {
  title: string
  data: { key: string; label: string; full: string; count: number }[]
  label: string
  format?: (v: number) => string
  /** Solo algunas barras llevan etiqueta: pueden ocupar más que su barra en vez de cortarse. */
  sparseLabels?: boolean
}) {
  const max = Math.max(1, ...data.map((d) => d.count))
  const H = 120
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="text-sm font-medium text-muted">{title}</figcaption>
      <div className="grid items-end gap-[2px]" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`, height: H + 22 }} aria-hidden="true">
        {data.map((d) => {
          const h = d.count ? Math.max(6, (d.count / max) * H) : 2
          return (
            <div key={d.key} className="group flex flex-col items-center justify-end gap-1" title={`${d.full}: ${format(d.count)} ${label}`}>
              <span className="whitespace-nowrap text-xs tabular-nums text-muted">{d.count ? format(d.count) : ''}</span>
              <div
                className={`w-full max-w-10 rounded-t-[4px] transition-colors ${d.count ? 'bg-accent group-hover:bg-accent-strong' : 'bg-line'}`}
                style={{ height: h }}
              />
            </div>
          )
        })}
      </div>
      <div className="grid gap-[2px] text-center text-[11px] text-faint" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {data.map((d) => (
          <span key={d.key} className={`first-letter:uppercase ${sparseLabels ? 'overflow-visible whitespace-nowrap' : 'truncate'}`}>
            {d.label}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.full}</th>
              <td>
                {format(d.count)} {label}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

