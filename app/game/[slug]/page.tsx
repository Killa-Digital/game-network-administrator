'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Crosshair, Gamepad2, ShieldCheck, X } from 'lucide-react'
import PurchaseSuccessCheck from '@/components/PurchaseSuccessCheck'
import { useCartStore } from '@/store/useCartStore'
import { supabase } from '@/lib/supabase'
import { createPortal } from 'react-dom'
import { playSuccessSound } from '@/lib/sound'

import Notification from '@/components/Notification'
import ConfirmModal from '@/components/ConfirmModal'
import PlayerValidation from './components/PlayerValidation'
import PackageCatalog from './components/PackageCatalog'
import StatusToast from '@/components/StatusToast'

interface PackageItem {
  code: string
  name: string
  price: number
  section?: string
  inStock?: boolean
  availableStock?: number | null
  stockByRegion?: Record<string, { available_stock: number; in_stock: boolean } | null> | null
  confirmations?: Array<{
    key: string
    required: boolean
    title: Record<string, string>
    steps: Record<string, string[]>
    label: Record<string, string>
  }> | null
}

interface TargetField {
  key: string
  label: string
  type: 'text' | 'select'
  format?: string
  min_length?: number
  max_length?: number
  options?: Array<{ value: string; label: string } | string>
}

export default function GamePage() {
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string

  const [packages, setPackages] = useState<PackageItem[]>([])
  const [loadingPackages, setLoadingPackages] = useState(true)
  const [gameExists, setGameExists] = useState(true)
  const [userBalance, setUserBalance] = useState<number | null>(null)
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [checkoutSuccess, setCheckoutSuccess] = useState(false)
  const [targetSchema, setTargetSchema] = useState<TargetField[]>([])
  const [showValidateModal, setShowValidateModal] = useState(false)
  const [toast, setToast] = useState<{ state: 'idle' | 'loading' | 'success'; label?: string }>({
    state: 'idle',
  })

  const [notify, setNotify] = useState({
    isVisible: false,
    message: '',
    type: 'info' as 'success' | 'error' | 'info',
  })
  const [modal, setModal] = useState<{ isOpen: boolean }>({ isOpen: false })

  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const validationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { nickname, productCode, price } = useCartStore()

  const clearSuccessTimer = useCallback(() => {
    if (successTimerRef.current) {
      clearTimeout(successTimerRef.current)
      successTimerRef.current = null
    }
  }, [])

  const clearValidationTimer = useCallback(() => {
    if (validationTimerRef.current) {
      clearTimeout(validationTimerRef.current)
      validationTimerRef.current = null
    }
  }, [])

  const fetchBalance = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession()
    if (session?.user) {
      const { data } = await supabase
        .from('profiles')
        .select('balance')
        .eq('id', session.user.id)
        .single()
      if (data) setUserBalance(Number(data.balance))
    }
  }, [])

  // 1. Carga en paralelo de paquetes + saldo
  useEffect(() => {
    let active = true

    const loadAll = async () => {
      try {
        const [pkgRes] = await Promise.all([
          fetch(`/api/packages?slug=${slug}`).then((r) => r.json()),
          fetchBalance(),
        ])

        if (!active) return
        if (pkgRes.success) {
          setPackages(pkgRes.packages)
          setTargetSchema(pkgRes.game?.target_schema || [])
        } else {
          setGameExists(false)
        }
      } catch {
        if (active) setGameExists(false)
      } finally {
        if (active) setLoadingPackages(false)
      }
    }

    loadAll()
    return () => {
      active = false
      clearSuccessTimer()
      clearValidationTimer()
      useCartStore.getState().clearCart()
    }
  }, [slug, fetchBalance, clearSuccessTimer, clearValidationTimer])

  const requestCheckout = () => {
    if (userBalance === null) {
      setNotify({ isVisible: true, message: 'Inicia sesión para poder comprar.', type: 'info' })
      return
    }
    if (userBalance < price) {
      setNotify({
        isVisible: true,
        message: 'Saldo insuficiente. Recarga en tu billetera.',
        type: 'error',
      })
      return
    }
    setModal({ isOpen: true })
  }

  const executeCheckout = async () => {
    clearSuccessTimer()
    setModal({ isOpen: false })
    setCheckoutLoading(true)
    setCheckoutSuccess(false)

    try {
      const cart = useCartStore.getState()
      const response = await fetch('/api/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: cart.playerId,
          zoneId: cart.zoneId,
          targetPayload: cart.targetPayload,
          nickname,
          productCode,
          twoStepConfirmed: cart.twoStepConfirmed,
        }),
      })
      const data = await response.json()

      if (data.success) {
        playSuccessSound()
        setCheckoutLoading(false)
        setCheckoutSuccess(true)
        setUserBalance((prev) =>
          prev !== null ? Math.max(0, Number((prev - price).toFixed(2))) : prev
        )
        useCartStore.getState().setProduct('', 0)
        fetchBalance()

        successTimerRef.current = setTimeout(() => {
          setCheckoutSuccess(false)
          setNotify({
            isVisible: true,
            message: data.message || '¡Recarga exitosa! Diamantes enviados.',
            type: 'success',
          })
          successTimerRef.current = null
        }, 1900)
      } else {
        setCheckoutLoading(false)
        setCheckoutSuccess(false)
        setNotify({
          isVisible: true,
          message:
            data.error === 'INSUFFICIENT_FUNDS'
              ? 'Saldo insuficiente. Recarga tu billetera.'
              : data.message || data.error || 'Intenta de nuevo',
          type: 'error',
        })
      }
    } catch {
      setCheckoutLoading(false)
      setCheckoutSuccess(false)
      setNotify({ isVisible: true, message: 'Error de conexión con el servidor', type: 'error' })
    }
  }

  if (!gameExists) {
    return (
      <div className="w-full flex-1 flex flex-col items-center justify-center py-32 px-4 bg-[#070609] selection:bg-[#ff2a1f] min-h-[80vh] relative overflow-hidden bg-halftone">
        <div className="relative z-10 bg-[#110f16] border-2 border-[#ff2a1f] p-10 flex flex-col items-center max-w-xl text-center shadow-[8px_8px_0px_#ff2a1f]">
          <Gamepad2 className="w-14 h-14 text-[#ff2a1f] mb-6" />
          <h1 className="text-4xl font-black text-white uppercase tracking-tighter mb-5">
            Juego en <span className="text-primary">Desarrollo</span>
          </h1>
          <button
            onClick={() => router.push('/')}
            className="bg-primary hover:bg-[#ffc42e] text-black font-black text-sm px-8 py-3.5 uppercase transition-all"
          >
            VOLVER AL INICIO
          </button>
        </div>
      </div>
    )
  }

  const selectedPackageName = packages.find((p) => p.code === productCode)?.name || 'Paquete'
  const modalMessage = `Vas a recargar ${selectedPackageName} a la cuenta de ${nickname}. Saldo Actual: S/ ${(userBalance || 0).toFixed(2)} | Costo: S/ ${price.toFixed(2)} | Nuevo Saldo: S/ ${((userBalance || 0) - price).toFixed(2)}`

  return (
    <div className="w-full pb-32 bg-[#070609] selection:bg-[#ff2a1f] min-h-screen relative overflow-hidden font-sans bg-halftone">
      <PurchaseSuccessCheck visible={checkoutSuccess} />

      <Notification
        isVisible={notify.isVisible}
        message={notify.message}
        type={notify.type}
        onClose={() => setNotify((prev) => ({ ...prev, isVisible: false }))}
      />
      <ConfirmModal
        isOpen={modal.isOpen}
        title="Confirmar Recarga"
        message={modalMessage}
        confirmText="SÍ, PAGAR AHORA"
        cancelText="CANCELAR"
        type="warning"
        onConfirm={executeCheckout}
        onCancel={() => setModal({ isOpen: false })}
      />

      <div className="absolute inset-0 bg-speedlines pointer-events-none z-0" />

      <div className="w-full bg-[#0c0a10] border-b-2 border-[#1f1a29] py-3 relative z-20">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between">
          <Link
            href="/#catalogo"
            className="flex items-center text-[11px] font-black uppercase text-zinc-300 hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mr-3 text-[#ff2a1f]" /> VOLVER AL CATÁLOGO
          </Link>
          <span className="hidden md:flex items-center gap-2 text-[11px] font-black uppercase text-zinc-300">
            <ShieldCheck className="w-3.5 h-3.5 text-[#00e5ff]" /> SISTEMA ANTI-BAN{' '}
            <strong className="text-[#00e5ff]">VERIFICADO</strong>
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 mt-10 md:mt-14 relative z-10">
        <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6 border-b-2 border-white/10 pb-6">
          <div>
            <div className="inline-flex items-center gap-3 bg-[#120e17] border-2 border-[#ff2a1f] px-4 py-1.5 mb-5 -skew-x-12 shadow-[4px_4px_0px_#ff2a1f]">
              <span className="skew-x-12 flex items-center gap-2 text-[11px] font-black uppercase text-white">
                <Crosshair className="w-3.5 h-3.5 text-primary" /> RECARGA DIRECTA —{' '}
                <span className="text-primary">AL ID</span>
              </span>
            </div>
            <h1 className="text-4xl md:text-6xl font-black text-white uppercase tracking-tighter leading-[0.9]">
              {slug.replace(/-/g, ' ')} <span className="text-primary">ID</span>
            </h1>
          </div>
        </div>

        <StatusToast state={toast.state} label={toast.label} />

        <div>
          <PackageCatalog
            slug={slug}
            packages={packages}
            loadingPackages={loadingPackages}
            onRequestCheckout={requestCheckout}
            onRequireValidation={() => setShowValidateModal(true)}
            checkoutLoading={checkoutLoading}
          />
        </div>
      </div>

      {showValidateModal &&
        typeof window !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
            style={{ zIndex: 99999 }}
            onClick={() => setShowValidateModal(false)}
          >
            <div className="relative w-full max-w-md" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setShowValidateModal(false)}
                className="absolute -top-3 -right-3 z-20 p-2 bg-[#ff2a1f] text-white border-2 border-black cursor-pointer hover:bg-[#ff4238]"
              >
                <X className="w-4 h-4 stroke-[3]" />
              </button>

              <PlayerValidation
                slug={slug}
                targetSchema={targetSchema}
                onValidated={() => {
                  clearValidationTimer()
                  playSuccessSound()
                  setToast({ state: 'success', label: 'Cuenta validada' })
                  validationTimerRef.current = setTimeout(() => {
                    setToast({ state: 'idle' })
                    setShowValidateModal(false)
                    validationTimerRef.current = null
                  }, 900)
                }}
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
