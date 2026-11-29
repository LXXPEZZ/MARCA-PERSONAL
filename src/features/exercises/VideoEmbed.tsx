import type { VideoInfo } from '../../lib/exercises'

/** Reproductor de YouTube (modo sin cookies) o Vimeo. Solo se carga cuando se muestra. */
export function VideoEmbed({ video, title }: { video: VideoInfo; title: string }) {
  return (
    <div className="aspect-video w-full overflow-hidden rounded-xl border border-line bg-black">
      <iframe
        src={video.embedUrl}
        title={title}
        loading="lazy"
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className="h-full w-full"
      />
    </div>
  )
}
