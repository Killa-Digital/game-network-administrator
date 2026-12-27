export function playSuccessSound() {
  try {
    const audio = new Audio('/sounds/success.mp3')
    audio.volume = 0.6
    audio.play().catch(() => {})
  } catch {}
}
