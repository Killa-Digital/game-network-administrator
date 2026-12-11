'use client'

import { usePathname } from 'next/navigation'

function SnowflakeOne({ className }: { className?: string }) {
  const angles = [0, 60, 120, 180, 240, 300]
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" className={className}>
      {angles.map((angle) => (
        <g key={angle} transform={`rotate(${angle} 50 50)`}>
          {/* Punta triangular entre brazos */}
          <polygon points="50,27 56,36 44,36" transform="rotate(30 50 50)" />
          {/* Eje principal */}
          <rect x="47.8" y="8" width="4.4" height="28" />
          {/* Punta de diamante */}
          <polygon points="50,3 55.5,9.5 50,16 44.5,9.5" />
          {/* Rama superior */}
          <polygon points="50,15 62,22 60,25.5 50,19.5 40,25.5 38,22" />
          {/* Rama inferior */}
          <polygon points="50,23 64,31 62,34.5 50,27.5 38,34.5 36,31" />
        </g>
      ))}
      {/* Anillo central hueco */}
      <circle cx="50" cy="50" r="14" />
      <circle cx="50" cy="50" r="8.5" fill="#050505" />
    </svg>
  )
}

function SnowflakeTwo({ className }: { className?: string }) {
  const angles = [0, 60, 120, 180, 240, 300]
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" className={className}>
      {angles.map((angle) => (
        <g key={angle} transform={`rotate(${angle} 50 50)`}>
          {/* Rombo interior entre brazos */}
          <polygon points="50,26 55.5,33.5 50,41 44.5,33.5" transform="rotate(30 50 50)" />
          {/* Eje principal */}
          <rect x="47.8" y="9" width="4.4" height="41" rx="2" />
          {/* Punta superior de diamante */}
          <polygon points="50,3.5 56.5,11 50,18.5 43.5,11" />
          {/* Ramas laterales redondeadas */}
          <rect x="48" y="16" width="4" height="17" rx="2" transform="rotate(42 50 28)" />
          <rect x="48" y="16" width="4" height="17" rx="2" transform="rotate(-42 50 28)" />
        </g>
      ))}
      <circle cx="50" cy="50" r="5" />
    </svg>
  )
}

const FLAKES = [
  { id: 1, left: '4%', size: 28, duration: 13, delay: 0, type: 1, opacity: 0.75 },
  { id: 2, left: '12%', size: 36, duration: 16, delay: -4, type: 2, opacity: 0.85 },
  { id: 3, left: '21%', size: 24, duration: 12, delay: -8, type: 1, opacity: 0.65 },
  { id: 4, left: '30%', size: 34, duration: 15, delay: -2, type: 2, opacity: 0.8 },
  { id: 5, left: '39%', size: 26, duration: 14, delay: -10, type: 1, opacity: 0.7 },
  { id: 6, left: '48%', size: 38, duration: 17, delay: -6, type: 2, opacity: 0.85 },
  { id: 7, left: '57%', size: 26, duration: 13, delay: -1, type: 1, opacity: 0.7 },
  { id: 8, left: '66%', size: 34, duration: 16, delay: -9, type: 2, opacity: 0.8 },
  { id: 9, left: '75%', size: 24, duration: 12, delay: -5, type: 1, opacity: 0.65 },
  { id: 10, left: '84%', size: 36, duration: 15, delay: -11, type: 2, opacity: 0.85 },
  { id: 11, left: '92%', size: 28, duration: 14, delay: -3, type: 1, opacity: 0.75 },
]

export default function Snowfall() {
  const pathname = usePathname()

  if (pathname !== '/') return null

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <style>{`
        @keyframes imshop-snow-fall {
          0% {
            transform: translate3d(0, -60px, 0) rotate(0deg);
          }
          50% {
            transform: translate3d(18px, 50vh, 0) rotate(180deg);
          }
          100% {
            transform: translate3d(-12px, 105vh, 0) rotate(360deg);
          }
        }
      `}</style>

      {FLAKES.map((flake) => (
        <div
          key={flake.id}
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            opacity: flake.opacity,
            animation: `imshop-snow-fall ${flake.duration}s linear ${flake.delay}s infinite`,
          }}
          className="absolute top-0 text-sky-300 drop-shadow-[0_0_6px_rgba(125,211,252,0.35)]"
        >
          {flake.type === 1 ? (
            <SnowflakeOne className="w-full h-full" />
          ) : (
            <SnowflakeTwo className="w-full h-full" />
          )}
        </div>
      ))}
    </div>
  )
}
