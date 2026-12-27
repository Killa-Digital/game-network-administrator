'use client'
import { Check, Loader2 } from 'lucide-react'

interface StatusToastProps {
  state: 'idle' | 'loading' | 'success'
  label?: string
}

export default function StatusToast({ state, label }: StatusToastProps) {
  if (state === 'idle') return null

  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[10000] pointer-events-none animate-in fade-in zoom-in-95 duration-200">
      <div
        className={`flex flex-col items-center justify-center w-24 h-24 rounded-2xl shadow-2xl border-2 transition-all duration-300 ${
          state === 'success'
            ? 'bg-[#16c95b] border-[#0f8a3e] text-[#052e16]'
            : 'bg-[#110f16]/95 border-primary text-primary'
        }`}
      >
        {state === 'loading' ? (
          <Loader2 className="w-11 h-11 animate-spin stroke-[2.5]" />
        ) : (
          <div className="w-12 h-12 rounded-full border-[3px] border-[#052e16] flex items-center justify-center">
            <Check className="w-7 h-7 stroke-[3.5]" />
          </div>
        )}
      </div>
      {label && (
        <p className="mt-2 text-center text-[10px] font-black uppercase tracking-widest text-white bg-black/80 px-3 py-1 border border-white/10">
          {label}
        </p>
      )}
    </div>
  )
}
