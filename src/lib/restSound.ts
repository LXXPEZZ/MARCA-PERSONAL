/** Pitidos del temporizador de descanso (Web Audio, sin archivos). */
let audio: AudioContext | null = null

/** Se llama al tocar «serie hecha»: los móviles solo dejan sonar audio creado tras un toque. */
export function unlockRestSound() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    audio ??= new Ctx()
    if (audio.state === 'suspended') void audio.resume()
  } catch {
    audio = null
  }
}

export function beep(times: number, freq = 880) {
  if (!audio) return
  const t0 = audio.currentTime
  for (let k = 0; k < times; k++) {
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.frequency.value = freq
    osc.connect(gain).connect(audio.destination)
    const t = t0 + k * 0.3
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.4, t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
    osc.start(t)
    osc.stop(t + 0.25)
  }
}

