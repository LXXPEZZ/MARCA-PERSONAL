import { doc, onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../../lib/firebase'
import type { SheetLinkDoc } from '../../lib/sheetLink'

type Loadable = { data: SheetLinkDoc | null; loading: boolean }

/** Vínculo con Google Sheets del usuario, en vivo. */
export function useSheetLink(uid: string): Loadable {
  const [state, setState] = useState<Loadable>({ data: null, loading: true })
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'sheetLinks', uid),
        (snap) => setState({ data: snap.exists() ? (snap.data({ serverTimestamps: 'estimate' }) as SheetLinkDoc) : null, loading: false }),
        () => setState({ data: null, loading: false }),
      ),
    [uid],
  )
  return state
}
