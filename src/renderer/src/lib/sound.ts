/**
 * The completion sound (plan E50e): a short two-note chime of ReaDo's own,
 * made with Web Audio (no sound file of the original is used).
 */
let context: AudioContext | null = null

export function playCompleteSound(): void {
  try {
    context ??= new AudioContext()
    const start = context.currentTime
    for (const [index, frequency] of [784, 1175].entries()) {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      const at = start + index * 0.09
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(0.12, at + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(at)
      oscillator.stop(at + 0.2)
    }
  } catch {
    // No audio device: completing stays silent.
  }
}
