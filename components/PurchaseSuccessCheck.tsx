'use client'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

interface PurchaseSuccessCheckProps {
  visible: boolean
}

export default function PurchaseSuccessCheck({ visible }: PurchaseSuccessCheckProps) {
  const [mounted, setMounted] = useState(false)
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    if (visible) {
      setMounted(true)
      setClosing(false)
      return
    }
    if (!visible && mounted) {
      setClosing(true)
      const timer = setTimeout(() => {
        setMounted(false)
        setClosing(false)
      }, 360)
      return () => clearTimeout(timer)
    }
  }, [visible, mounted])

  if (!mounted || typeof window === 'undefined') return null

  return createPortal(
    <>
      <style>{`
        @keyframes imBankCardDropIn {
          0% {
            opacity: 0;
            transform: translateY(-110px) scaleX(0.72) scaleY(0.18);
          }
          55% {
            opacity: 1;
            transform: translateY(10px) scaleX(1.03) scaleY(1.03);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scaleX(1) scaleY(1);
          }
        }

        @keyframes imBankCardPullOut {
          0% {
            opacity: 1;
            transform: translateY(0) scaleX(1) scaleY(1);
          }
          100% {
            opacity: 0;
            transform: translateY(-110px) scaleX(0.72) scaleY(0.18);
          }
        }

        @keyframes imBankRingSpinSettle {
          0% {
            opacity: 0;
            transform: rotate3d(1, 1, 0, 160deg) scale(0.72);
          }
          45% {
            opacity: 1;
            transform: rotate3d(1, 0.6, 0.2, 65deg) scale(1.06);
          }
          75% {
            transform: rotate3d(0.4, 1, 0, -22deg) scale(1);
          }
          100% {
            opacity: 1;
            transform: rotate3d(0, 0, 0, 0deg) scale(1);
          }
        }

        @keyframes imBankDrawCheck {
          to {
            stroke-dashoffset: 0;
          }
        }
      `}</style>

      <div
        aria-live="polite"
        aria-label="Compra completada con éxito"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          paddingTop: 'clamp(44px, 8vh, 72px)',
          zIndex: 999999,
          display: 'flex',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            width: 'clamp(96px, 24vw, 116px)',
            height: 'clamp(96px, 24vw, 116px)',
            borderRadius: '28px',
            backgroundColor: '#16c75a',
            boxShadow: '0 20px 44px rgba(22, 199, 90, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transformOrigin: 'top center',
            willChange: 'transform, opacity',
            animation: closing
              ? 'imBankCardPullOut 0.34s cubic-bezier(0.55, 0, 1, 0.45) forwards'
              : 'imBankCardDropIn 0.42s cubic-bezier(0.22, 1, 0.36, 1) forwards',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '58%',
              height: '58%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              perspective: '400px',
            }}
          >
            <svg
              viewBox="0 0 64 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              style={{ width: '100%', height: '100%', overflow: 'visible' }}
            >
              <circle
                cx="32"
                cy="32"
                r="26"
                stroke="#0a2916"
                strokeWidth="4.4"
                style={{
                  transformOrigin: 'center',
                  animation: 'imBankRingSpinSettle 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.12s both',
                }}
              />
              <path
                d="M21 33L28.5 40.5L43.5 24.5"
                stroke="#0a2916"
                strokeWidth="4.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  strokeDasharray: 42,
                  strokeDashoffset: 42,
                  animation: 'imBankDrawCheck 0.34s cubic-bezier(0.22, 1, 0.36, 1) 0.62s forwards',
                }}
              />
            </svg>
          </div>
        </div>
      </div>
    </>,
    document.body
  )
}
