import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Icon } from '../../../components/ui/Icon'
import { Notice } from '../../../components/ui/Notice'
import { Spinner } from '../../../components/ui/Spinner'
import { errorMessage } from '../../../lib/errors'
import { db } from '../../../lib/firebase'
import { WEEKDAYS } from '../../../lib/nutrition/options'
import { hasHealthConsent } from '../../../lib/nutrition/profile'
import {
  SHOPPING_LIMITS,
  customItem,
  groupItems,
  listAsText,
  listFromPlan,
  saveShoppingList,
  type ShoppingItem,
  type ShoppingListDoc,
} from '../../../lib/nutrition/shopping'
import { weekdayIndex } from '../../../lib/nutrition/targets'
import { useDocLive, useNutritionData, useNutritionOwner } from '../data'

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]

/** Lista de la compra hecha con el plan. */
export function ShoppingPage() {
  const owner = useNutritionOwner()
  if (!owner) return null
  return <ShoppingContent uid={owner.uid} />
}

function ShoppingContent({ uid }: { uid: string }) {
  const data = useNutritionData(uid)
  const ready = hasHealthConsent(data.consent) && data.profile?.completedAt != null
  const list = useDocLive<ShoppingListDoc>('shoppingLists', uid, ready)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const [notice, setNotice] = useState('')
  const [choosing, setChoosing] = useState(false)

  if (data.loading || list.loading)
    return (
      <div className="grid place-items-center py-16">
        <Spinner />
      </div>
    )
  if (data.error || list.error) return <Notice tone="error">No se ha podido cargar tu lista. Comprueba tu conexión y vuelve a intentarlo.</Notice>
  if (!ready || !data.plan)
    return (
      <Card className="flex flex-col items-start gap-4 sm:p-7">
        <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Icon name="cart" size={22} />
        </span>
        <div>
          <h2 className="text-2xl font-bold">Primero, tu plan</h2>
          <p className="mt-1 text-muted">La lista se hace sola con las cantidades de tu plan de comidas.</p>
        </div>
        <Link
          to={ready ? '../plan' : '../perfil'}
          className="inline-flex h-11 items-center rounded-xl bg-accent-strong px-4 font-display text-sm font-bold text-on-accent hover:bg-accent"
        >
          {ready ? 'Ir a mi plan' : 'Ir a mi perfil'}
        </Link>
      </Card>
    )

  const plan = data.plan
  const items = list.data?.items ?? []
  const days = list.data?.days ?? ALL_DAYS

  async function persist(next: ShoppingItem[], nextDays = days) {
    setBusy(true)
    setFailure('')
    try {
      await saveShoppingList(db, uid, next, nextDays)
    } catch (err) {
      setFailure(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function build(nextDays: number[]) {
    setChoosing(false)
    setNotice('')
    const next = listFromPlan(plan.week, nextDays, items)
    await persist(next, nextDays)
    if (!next.some((i) => i.food)) setNotice('Tu plan no tiene alimentos en esos días. Añádelos en el Plan y vuelve a crear la lista.')
  }

  async function share() {
    const text = `Lista de la compra\n\n${listAsText(items)}`
    try {
      if (navigator.share) await navigator.share({ title: 'Lista de la compra', text })
      else {
        await navigator.clipboard.writeText(text)
        setNotice('Lista copiada. Pégala donde quieras.')
      }
    } catch {
      // La persona canceló el menú de compartir: no es un error.
    }
  }

  const left = items.filter((i) => !i.checked).length

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold">Lista de la compra</h2>
            <p className="text-sm text-muted">
              {items.length
                ? `Con tu plan de ${days.length === 7 ? 'toda la semana' : days.map((d) => WEEKDAYS[d].toLowerCase()).join(', ')}. Te faltan ${left} de ${items.length}.`
                : 'Se hace con las cantidades de tu plan, agrupada por secciones del súper.'}
            </p>
          </div>
          {items.length > 0 && (
            <Button variant="secondary" size="sm" onClick={share} disabled={left === 0}>
              <Icon name="share" size={16} /> Compartir
            </Button>
          )}
        </div>

        {choosing || !items.length ? (
          <DayPicker initial={days} busy={busy} onCancel={items.length ? () => setChoosing(false) : undefined} onConfirm={build} replacing={items.length > 0} />
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => setChoosing(true)}>
              <Icon name="history" size={16} /> Rehacer desde el plan
            </Button>
            <Button variant="ghost" size="sm" disabled={busy || items.every((i) => !i.checked)} onClick={() => persist(items.filter((i) => !i.checked))}>
              <Icon name="trash" size={16} /> Quitar lo comprado
            </Button>
            <Button variant="ghost" size="sm" disabled={busy || items.every((i) => !i.checked)} onClick={() => persist(items.map((i) => ({ ...i, checked: false })))}>
              Desmarcar todo
            </Button>
          </div>
        )}
        {notice && <Notice>{notice}</Notice>}
        {failure && <Notice tone="error">{failure}</Notice>}
      </Card>

      {items.length > 0 && (
        <>
          {groupItems(items).map((g) => (
            <Card key={g.category} className="flex flex-col gap-1 !p-4 sm:!p-5">
              <h3 className="pb-1 text-xs font-semibold uppercase tracking-[0.1em] text-accent">{g.label}</h3>
              <ul className="flex flex-col divide-y divide-line">
                {g.items.map((it) => (
                  <ItemRow
                    key={it.id}
                    item={it}
                    onChange={(next) => persist(items.map((x) => (x.id === it.id ? next : x)))}
                    onRemove={() => persist(items.filter((x) => x.id !== it.id))}
                  />
                ))}
              </ul>
            </Card>
          ))}
        </>
      )}

      {items.length > 0 && items.length < SHOPPING_LIMITS.items && <AddItem busy={busy} onAdd={(it) => persist([...items, it])} />}
      {items.length > 0 && (
        <p className="text-xs text-faint">
          Las cantidades suman los gramos de tu plan (en crudo cuando el alimento lo indica). Redondea según los envases de tu tienda.
        </p>
      )}
    </div>
  )
}

function DayPicker({ initial, busy, replacing, onConfirm, onCancel }: { initial: number[]; busy: boolean; replacing: boolean; onConfirm: (d: number[]) => void; onCancel?: () => void }) {
  const [days, setDays] = useState<number[]>(initial)
  const today = weekdayIndex(new Date())
  const toggle = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort()))
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line p-4">
      <p className="text-sm font-semibold">¿Para qué días compras?</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => setDays(ALL_DAYS)}>
          Toda la semana
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setDays(ALL_DAYS.filter((d) => d >= today))}>
          De hoy al domingo
        </Button>
      </div>
      <div role="group" aria-label="Días" className="flex flex-wrap gap-2">
        {WEEKDAYS.map((name, d) => (
          <button
            key={name}
            type="button"
            aria-pressed={days.includes(d)}
            onClick={() => toggle(d)}
            className={`h-10 min-w-12 rounded-xl border px-3 text-sm ${days.includes(d) ? 'border-accent bg-accent-strong font-semibold text-on-accent' : 'border-line hover:border-faint'}`}
          >
            {name.slice(0, 3)}
          </button>
        ))}
      </div>
      {replacing && <p className="text-xs text-faint">Se rehacen los productos del plan. Lo que añadiste a mano y lo ya marcado se conservan.</p>}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => onConfirm(days)} disabled={!days.length} loading={busy}>
          {replacing ? 'Rehacer la lista' : 'Crear mi lista'}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
        )}
      </div>
    </div>
  )
}

function ItemRow({ item, onChange, onRemove }: { item: ShoppingItem; onChange: (i: ShoppingItem) => void; onRemove: () => void }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(item.name)
  const [qty, setQty] = useState(item.qty)
  if (editing)
    return (
      <li className="py-2">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            onChange({ ...item, name: name.trim(), qty: qty.trim() })
            setEditing(false)
          }}
        >
          <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs text-faint">
            Producto
            <input value={name} maxLength={SHOPPING_LIMITS.name} onChange={(e) => setName(e.target.value)} className="h-10 rounded-lg border border-line bg-surface px-2 text-base text-fg focus:border-accent focus:outline-none" />
          </label>
          <label className="flex w-36 flex-col gap-1 text-xs text-faint">
            Cantidad
            <input value={qty} maxLength={SHOPPING_LIMITS.qty} onChange={(e) => setQty(e.target.value)} className="h-10 rounded-lg border border-line bg-surface px-2 text-base text-fg focus:border-accent focus:outline-none" />
          </label>
          <Button type="submit" size="sm">
            Guardar
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
            Cancelar
          </Button>
        </form>
      </li>
    )
  return (
    <li className="flex items-center gap-2 py-1.5">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-1">
        <input type="checkbox" checked={item.checked} onChange={(e) => onChange({ ...item, checked: e.target.checked })} className="h-5 w-5 shrink-0 accent-[var(--color-accent)]" />
        <span className={`min-w-0 ${item.checked ? 'text-faint line-through' : ''}`}>
          <span className="block text-sm">{item.name}</span>
          {item.qty && <span className="block text-xs text-faint">{item.qty}</span>}
        </span>
      </label>
      <button type="button" onClick={() => setEditing(true)} aria-label={`Editar ${item.name}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-faint hover:bg-raised hover:text-fg">
        <Icon name="edit" size={16} />
      </button>
      <button type="button" onClick={onRemove} aria-label={`Quitar ${item.name}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-faint hover:bg-raised hover:text-danger">
        <Icon name="close" size={16} />
      </button>
    </li>
  )
}

function AddItem({ busy, onAdd }: { busy: boolean; onAdd: (i: ShoppingItem) => void }) {
  const [name, setName] = useState('')
  const [qty, setQty] = useState('')
  return (
    <Card className="!p-4 sm:!p-5">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          onAdd(customItem(name, qty))
          setName('')
          setQty('')
        }}
      >
        <label className="flex min-w-40 flex-1 flex-col gap-1 text-sm font-medium">
          Añadir producto
          <input value={name} maxLength={SHOPPING_LIMITS.name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: papel de cocina" className="h-11 rounded-xl border border-line bg-surface px-3 text-base font-normal placeholder:text-faint focus:border-accent focus:outline-none" />
        </label>
        <label className="flex w-32 flex-col gap-1 text-sm font-medium">
          Cantidad
          <input value={qty} maxLength={SHOPPING_LIMITS.qty} onChange={(e) => setQty(e.target.value)} placeholder="Opcional" className="h-11 rounded-xl border border-line bg-surface px-3 text-base font-normal placeholder:text-faint focus:border-accent focus:outline-none" />
        </label>
        <Button type="submit" variant="secondary" disabled={!name.trim()} loading={busy}>
          <Icon name="plus" size={16} /> Añadir
        </Button>
      </form>
    </Card>
  )
}
