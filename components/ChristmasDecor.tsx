'use client'

import { usePathname } from 'next/navigation'

/* --- COPO DE NIEVE 1 --- */
function SnowflakeOne({ className }: { className?: string }) {
  const angles = [0, 60, 120, 180, 240, 300]
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" className={className}>
      {angles.map((angle) => (
        <g key={angle} transform={`rotate(${angle} 50 50)`}>
          <polygon points="50,27 56,36 44,36" transform="rotate(30 50 50)" />
          <rect x="47.8" y="8" width="4.4" height="28" />
          <polygon points="50,3 55.5,9.5 50,16 44.5,9.5" />
          <polygon points="50,15 62,22 60,25.5 50,19.5 40,25.5 38,22" />
          <polygon points="50,23 64,31 62,34.5 50,27.5 38,34.5 36,31" />
        </g>
      ))}
      <circle cx="50" cy="50" r="14" />
      <circle cx="50" cy="50" r="8.5" fill="#050505" />
    </svg>
  )
}

/* --- COPO DE NIEVE 2 --- */
function SnowflakeTwo({ className }: { className?: string }) {
  const angles = [0, 60, 120, 180, 240, 300]
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" className={className}>
      {angles.map((angle) => (
        <g key={angle} transform={`rotate(${angle} 50 50)`}>
          <polygon points="50,26 55.5,33.5 50,41 44.5,33.5" transform="rotate(30 50 50)" />
          <rect x="47.8" y="9" width="4.4" height="41" rx="2" />
          <polygon points="50,3.5 56.5,11 50,18.5 43.5,11" />
          <rect x="48" y="16" width="4" height="17" rx="2" transform="rotate(42 50 28)" />
          <rect x="48" y="16" width="4" height="17" rx="2" transform="rotate(-42 50 28)" />
        </g>
      ))}
      <circle cx="50" cy="50" r="5" />
    </svg>
  )
}

/* --- GORRITO DE NAVIDAD --- */
export function SantaHat({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 100" className={className} fill="none">
      {/* Copa roja */}
      <path
        d="M22 66 C32 34, 54 18, 68 20 C82 22, 92 44, 102 54 L92 64 C85 57, 79 52, 74 50 C76 58, 77 65, 76 70 Z"
        fill="#EF1A1A"
        stroke="#0A0A0A"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* Sombra interior del doblez */}
      <path d="M67 38 C75 43, 84 52, 93 61 L99 54 C90 45, 80 35, 67 38 Z" fill="#B91C1C" />
      {/* Pompón blanco */}
      <path
        d="M99 47 C106 43, 115 47, 115 55 C115 63, 108 69, 100 68 C93 67, 89 60, 91 53 C92 49, 95 47, 99 47 Z"
        fill="#FFFFFF"
        stroke="#0A0A0A"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* Borde peludo blanco */}
      <path
        d="M17 65 C28 61, 40 61, 52 62 C64 63, 75 66, 81 70 C83 74, 81 81, 76 82 C64 77, 44 75, 20 78 C15 78, 14 68, 17 65 Z"
        fill="#FFFFFF"
        stroke="#0A0A0A"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/* --- ARBOLITO DE NAVIDAD --- */
export function ChristmasTree({ className = 'w-10 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 145" className={className} fill="none">
      {/* Tronco */}
      <rect x="53" y="116" width="14" height="20" rx="2" fill="#991B1B" />
      <rect x="60" y="116" width="7" height="20" fill="#7F1D1D" />

      {/* Capa inferior */}
      <path d="M60 66 L18 118 Q60 125 102 118 Z" fill="#15803D" />
      {/* Capa media */}
      <path d="M60 42 L26 88 Q60 95 94 88 Z" fill="#16A34A" />
      {/* Capa superior */}
      <path d="M60 22 L36 58 Q60 64 84 58 Z" fill="#22C55E" />

      {/* Guirnaldas */}
      <path
        d="M44 46 Q60 54 76 48"
        stroke="#FACC15"
        strokeWidth="2.5"
        strokeDasharray="3 3"
        strokeLinecap="round"
      />
      <path
        d="M34 74 Q60 84 86 72"
        stroke="#38BDF8"
        strokeWidth="2.5"
        strokeDasharray="3 3"
        strokeLinecap="round"
      />
      <path
        d="M25 103 Q60 114 95 101"
        stroke="#F87171"
        strokeWidth="2.5"
        strokeDasharray="3 3"
        strokeLinecap="round"
      />

      {/* Esferas */}
      <circle cx="58" cy="39" r="5" fill="#FACC15" />
      <circle cx="47" cy="63" r="5.5" fill="#EF4444" />
      <circle cx="71" cy="66" r="5" fill="#84CC16" />
      <circle cx="41" cy="91" r="6" fill="#FACC15" />
      <circle cx="64" cy="95" r="5.5" fill="#EF4444" />
      <circle cx="81" cy="90" r="5.5" fill="#EF4444" />
      <circle cx="33" cy="112" r="6" fill="#EF4444" />
      <circle cx="51" cy="114" r="5.5" fill="#FACC15" />
      <circle cx="70" cy="115" r="5" fill="#84CC16" />
      <circle cx="87" cy="111" r="6" fill="#EF4444" />

      {/* Estrella */}
      <polygon
        points="60,4 64,14 75,14 66,20 69,30 60,24 51,30 54,20 45,14 56,14"
        fill="#FBBF24"
        stroke="#F59E0B"
        strokeWidth="1"
      />
    </svg>
  )
}

type FallingKind = 'snow1' | 'snow2' | 'hat' | 'tree'

const FALLING_ITEMS: {
  id: number
  left: string
  size: number
  duration: number
  delay: number
  kind: FallingKind
  opacity: number
}[] = [
  { id: 1, left: '3%', size: 28, duration: 13, delay: 0, kind: 'snow1', opacity: 0.8 },
  { id: 2, left: '10%', size: 36, duration: 16, delay: -5, kind: 'hat', opacity: 0.9 },
  { id: 3, left: '17%', size: 32, duration: 14, delay: -9, kind: 'snow2', opacity: 0.8 },
  { id: 4, left: '24%', size: 40, duration: 17, delay: -2, kind: 'tree', opacity: 0.9 },
  { id: 5, left: '31%', size: 26, duration: 12, delay: -11, kind: 'snow1', opacity: 0.75 },
  { id: 6, left: '39%', size: 36, duration: 15, delay: -6, kind: 'hat', opacity: 0.9 },
  { id: 7, left: '47%', size: 36, duration: 16, delay: -1, kind: 'snow2', opacity: 0.85 },
  { id: 8, left: '55%', size: 42, duration: 18, delay: -10, kind: 'tree', opacity: 0.9 },
  { id: 9, left: '63%', size: 28, duration: 13, delay: -4, kind: 'snow1', opacity: 0.75 },
  { id: 10, left: '71%', size: 36, duration: 15, delay: -12, kind: 'hat', opacity: 0.9 },
  { id: 11, left: '79%', size: 34, duration: 16, delay: -7, kind: 'snow2', opacity: 0.85 },
  { id: 12, left: '86%', size: 40, duration: 17, delay: -3, kind: 'tree', opacity: 0.9 },
  { id: 13, left: '93%', size: 28, duration: 14, delay: -8, kind: 'snow1', opacity: 0.8 },
]

export default function ChristmasDecor() {
  const pathname = usePathname()

  // Solo en el Home
  if (pathname !== '/') return null

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <style>{`
        @keyframes imshop-snow-spin {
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

        @keyframes imshop-festive-sway {
          0% {
            transform: translate3d(0, -65px, 0) rotate(-14deg);
          }
          25% {
            transform: translate3d(16px, 26vh, 0) rotate(10deg);
          }
          50% {
            transform: translate3d(-10px, 52vh, 0) rotate(-12deg);
          }
          75% {
            transform: translate3d(14px, 78vh, 0) rotate(12deg);
          }
          100% {
            transform: translate3d(-8px, 106vh, 0) rotate(-10deg);
          }
        }
      `}</style>

      {FALLING_ITEMS.map((item) => {
        const isSnow = item.kind === 'snow1' || item.kind === 'snow2'
        const animName = isSnow ? 'imshop-snow-spin' : 'imshop-festive-sway'

        return (
          <div
            key={item.id}
            style={{
              left: item.left,
              width: `${item.size}px`,
              height: `${item.size}px`,
              opacity: item.opacity,
              animation: `${animName} ${item.duration}s linear ${item.delay}s infinite`,
            }}
            className="absolute top-0 text-sky-300 drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]"
          >
            {item.kind === 'snow1' && <SnowflakeOne className="w-full h-full" />}
            {item.kind === 'snow2' && <SnowflakeTwo className="w-full h-full" />}
            {item.kind === 'hat' && <SantaHat className="w-full h-full" />}
            {item.kind === 'tree' && <ChristmasTree className="w-full h-full" />}
          </div>
        )
      })}
    </div>
  )
}
