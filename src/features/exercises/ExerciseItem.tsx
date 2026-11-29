import { useState, type ReactNode } from 'react'
import { Icon } from '../../components/ui/Icon'
import { parseVideoUrl } from '../../lib/exercises'
import type { ClientExerciseDoc } from '../../lib/types'
import { prescription } from './data'
import { VideoEmbed } from './VideoEmbed'

/** Tarjeta de un ejercicio: nombre, series y reps, notas y vídeo desplegable. */
export function ExerciseItem({ exercise, index, actions }: { exercise: ClientExerciseDoc; index: number; actions?: ReactNode }) {
  const [showVideo, setShowVideo] = useState(false)
  const video = exercise.videoUrl ? parseVideoUrl(exercise.videoUrl) : null
  const detail = prescription(exercise)
  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-card p-4">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-sm font-bold text-accent">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{exercise.name}</h3>
          {detail && <p className="mt-0.5 text-sm text-muted">{detail}</p>}
        </div>
        {actions}
      </div>
      {exercise.notes && <p className="whitespace-pre-line text-sm text-muted">{exercise.notes}</p>}
      {video && (
        <>
          <button
            onClick={() => setShowVideo((v) => !v)}
            aria-expanded={showVideo}
            className="flex h-10 items-center gap-2 self-start rounded-xl border border-line px-3 text-sm font-medium text-fg hover:border-faint"
          >
            <Icon name="play" size={14} className="text-accent" />
            {showVideo ? 'Ocultar vídeo' : 'Ver vídeo'}
          </button>
          {showVideo && <VideoEmbed video={video} title={exercise.name} />}
        </>
      )}
    </div>
  )
}
