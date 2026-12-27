'use client'
import { useState } from 'react'
import {
  Box,
  CheckSquare,
  Crown,
  Flame,
  Gem,
  Loader2,
  Package,
  Puzzle,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useCartStore } from '@/store/useCartStore'

interface PackageData {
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

interface PackageCatalogProps {
  slug?: string
  packages: PackageData[]
  loadingPackages: boolean
  onRequestCheckout: () => void
  onRequireValidation: () => void
  checkoutLoading: boolean
}

type ModalCategory = 'FRAGMENTOS' | 'CAJAS' | 'MEMBRESÍAS' | 'PASES' | null

function getPackageImage(pkg: PackageData, slug?: string): string | null {
  const context = `${slug || ''} ${pkg.code} ${pkg.name}`.toLowerCase()

  // 1. Roblox
  if (context.includes('roblox') || context.includes('robux')) {
    return '/robux.webp'
  }

  // 2. Mobile Legends
  if (
    context.includes('mobile-legends') ||
    context.includes('mobile legends') ||
    context.includes('mlbb')
  ) {
    return '/diamond-mbl.webp'
  }

  // 3. Free Fire (mantiene tus 6 niveles)
  if (context.includes('free-fire') || context.includes('free fire')) {
    const match = pkg.name.replace(/\./g, '').match(/\d+/)
    const qty = match ? Number(match[0]) : 0
    if (!qty) return null
    if (qty <= 150) return '/diamonds/pack-1.png'
    if (qty <= 400) return '/diamonds/pack-2.png'
    if (qty <= 700) return '/diamonds/pack-3.png'
    if (qty <= 1500) return '/diamonds/pack-4.png'
    if (qty <= 3000) return '/diamonds/pack-5.png'
    return '/diamonds/pack-6.png'
  }

  // 4. Otros juegos (ej. Blood Strike) -> cae al ícono <Gem /> por defecto
  return null
}

function formatDiamondLabel(
  rawName: string,
  slug?: string
): { main: string; bonus: string | null } {
  const isFreeFire =
    slug?.toLowerCase().includes('free-fire') ||
    slug?.toLowerCase().includes('freefire') ||
    /free\s*fire/i.test(rawName)

  if (!isFreeFire) {
    return {
      main: rawName.trim(),
      bonus: null,
    }
  }

  const cleaned = rawName.replace(/free\s*fire/gi, '').trim()
  const parts = cleaned.split('+')
  const main = parts[0].replace(/diamantes?/gi, '').trim()
  const bonusRaw = parts[1]?.replace(/bono|bonus/gi, '').trim()

  return {
    main: main ? `${main} Diamantes` : cleaned,
    bonus: bonusRaw ? `+${bonusRaw} bono` : null,
  }
}

export default function PackageCatalog({
  slug,
  packages,
  loadingPackages,
  onRequestCheckout,
  onRequireValidation,
  checkoutLoading,
}: PackageCatalogProps) {
  const [activeTab, setActiveTab] = useState<'diamonds' | 'extras'>('diamonds')
  const [modalCategory, setModalCategory] = useState<ModalCategory>(null)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({})

  const {
    nickname,
    playerId,
    productCode,
    price,
    twoStepConfirmed,
    setProduct,
    setTwoStepConfirmed,
  } = useCartStore()

  const isPass = (code: string, name: string = '') =>
    code.toLowerCase().includes('pass') ||
    name.toLowerCase().includes('pase') ||
    name.toLowerCase().includes('booyah')

  const isFragment = (code: string, name: string = '') =>
    code.toLowerCase().includes('fragment') || name.toLowerCase().includes('fragment')

  const isBox = (code: string, name: string = '') =>
    code.toLowerCase().includes('caja') ||
    code.toLowerCase().includes('token') ||
    code.toLowerCase().includes('box')

  const isMembership = (code: string, name: string = '') =>
    code.toLowerCase().includes('weekly') ||
    code.toLowerCase().includes('monthly') ||
    name.toLowerCase().includes('semanal') ||
    name.toLowerCase().includes('mensual')

  const isExtra = (code: string, name: string) =>
    isPass(code, name) || isFragment(code, name) || isBox(code, name) || isMembership(code, name)

  const diamonds = packages.filter((pkg) => !isExtra(pkg.code, pkg.name))
  const passes = packages.filter((pkg) => isPass(pkg.code, pkg.name))
  const fragments = packages.filter((pkg) => isFragment(pkg.code, pkg.name))
  const boxes = packages.filter((pkg) => isBox(pkg.code, pkg.name))
  const memberships = packages.filter((pkg) => isMembership(pkg.code, pkg.name))

  const handleSelectPackage = (pkg: PackageData) => {
    setProduct(pkg.code, pkg.price)
    if (!nickname) {
      onRequireValidation()
    }
  }

  const currentModalPackages =
    modalCategory === 'FRAGMENTOS'
      ? fragments
      : modalCategory === 'CAJAS'
        ? boxes
        : modalCategory === 'MEMBRESÍAS'
          ? memberships
          : modalCategory === 'PASES'
            ? passes
            : []

  const selectedPackage = packages.find((pkg) => pkg.code === productCode)

  const requiresWarning = productCode
    ? isFragment(productCode, selectedPackage?.name || '') ||
      isBox(productCode, selectedPackage?.name || '') ||
      isPass(productCode, selectedPackage?.name || '')
    : false

  const hasRobloxConfirmations = Boolean(selectedPackage?.confirmations?.length)

  const isCheckoutDisabled =
    !productCode ||
    checkoutLoading ||
    (requiresWarning && !termsAccepted) ||
    (hasRobloxConfirmations && !twoStepConfirmed)

  const handleMainButton = () => {
    if (!nickname) {
      onRequireValidation()
      return
    }
    onRequestCheckout()
  }

  return (
    <div className="h-full bg-[#110f16] border-2 border-white/20 p-4 sm:p-6 md:p-8 flex flex-col shadow-[6px_6px_0px_#1f1a29] relative overflow-hidden">
      <div className="absolute top-0 right-0 w-3 h-3 bg-[#00e5ff]" />

      {modalCategory && (
        <div className="absolute inset-0 z-40 bg-[#0c0a10]/95 backdrop-blur-md flex flex-col p-5 sm:p-6 animate-in fade-in zoom-in-95">
          <div className="flex justify-between items-center mb-5">
            <div>
              <h3 className="text-xl font-black text-[#ffb703] uppercase tracking-tighter">
                {modalCategory}
              </h3>
              <p className="text-zinc-400 text-xs font-medium mt-1">
                Selecciona una opción para continuar.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalCategory(null)}
              className="p-2 border-2 border-white/15 hover:border-white text-zinc-400 hover:text-white transition-colors bg-[#070609] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 space-y-3">
            {currentModalPackages.map((pkg) => {
              const isSelected = productCode === pkg.code
              return (
                <button
                  key={pkg.code}
                  type="button"
                  onClick={() => {
                    handleSelectPackage(pkg)
                    setModalCategory(null)
                  }}
                  className={`w-full flex items-center justify-between gap-3 p-4 border-2 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-primary bg-primary/10 shadow-[4px_4px_0px_#ff2a1f]'
                      : 'border-white/15 bg-[#110f16] hover:border-primary/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 bg-[#00e5ff]/10 flex items-center justify-center border border-[#00e5ff]/30 shrink-0">
                      {modalCategory === 'FRAGMENTOS' && (
                        <Puzzle className="w-5 h-5 text-[#00e5ff]" />
                      )}
                      {modalCategory === 'CAJAS' && <Box className="w-5 h-5 text-[#00e5ff]" />}
                      {modalCategory === 'MEMBRESÍAS' && (
                        <Crown className="w-5 h-5 text-[#00e5ff]" />
                      )}
                      {modalCategory === 'PASES' && <Crown className="w-5 h-5 text-[#ffb703]" />}
                    </div>
                    <span className="font-black text-white text-xs md:text-sm uppercase tracking-wide text-left leading-snug">
                      {pkg.name}
                    </span>
                  </div>
                  <span className="text-primary font-black font-mono text-base md:text-lg whitespace-nowrap shrink-0">
                    S/ {pkg.price.toFixed(2)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <h2 className="text-xl font-black text-white uppercase tracking-tighter mb-6 flex items-center gap-4 relative z-10">
        <div className="w-9 h-9 bg-primary text-black border-2 border-black shadow-[3px_3px_0px_#ff2a1f] -skew-x-6 flex items-center justify-center text-sm font-black shrink-0">
          <span className="skew-x-6">1</span>
        </div>
        Elige tu Paquete
      </h2>

      <div className="flex gap-2 bg-[#070609] border-2 border-white/15 p-1.5 mb-6 relative z-10">
        <button
          type="button"
          onClick={() => setActiveTab('diamonds')}
          className={`flex-1 py-3 text-[11px] md:text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'diamonds'
              ? 'bg-[#ff2a1f] text-white shadow-[2px_2px_0px_#ffb703]'
              : 'text-zinc-500 hover:text-white'
          }`}
        >
          <Gem className="w-4 h-4" /> Diamantes
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('extras')}
          className={`flex-1 py-3 text-[11px] md:text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'extras'
              ? 'bg-[#ff2a1f] text-white shadow-[2px_2px_0px_#ffb703]'
              : 'text-zinc-500 hover:text-white'
          }`}
        >
          <Package className="w-4 h-4" /> Extras
        </button>
      </div>

      <div className="relative z-10 flex-1">
        {loadingPackages ? (
          <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed border-white/10 bg-[#0a080d]">
            <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
            <p className="text-primary text-xs font-black uppercase tracking-[0.3em] animate-pulse">
              Sincronizando...
            </p>
          </div>
        ) : (
          <div className="h-full max-h-[520px] overflow-y-auto p-1 pr-1.5 custom-scrollbar">
            {/* VISTA DIAMANTES: Horizontales en columna en móvil, cuadradas 3 cols en desktop */}
            {activeTab === 'diamonds' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pb-4">
                {diamonds.length === 0 && (
                  <p className="col-span-full text-center text-xs font-black uppercase tracking-[0.25em] text-zinc-500 py-10">
                    No hay diamantes disponibles.
                  </p>
                )}
                {diamonds.map((pkg) => {
                  const selected = productCode === pkg.code
                  const imgSrc = getPackageImage(pkg, slug)
                  const showImg = imgSrc && !brokenImages[pkg.code]
                  const label = formatDiamondLabel(pkg.name, slug)

                  const renderIcon = (sizeClass: string) =>
                    showImg ? (
                      <img
                        src={imgSrc}
                        alt={label.main}
                        loading="lazy"
                        onError={() => setBrokenImages((prev) => ({ ...prev, [pkg.code]: true }))}
                        className={`${sizeClass} object-contain`}
                      />
                    ) : (
                      <div
                        className={`${sizeClass} flex items-center justify-center border transition-colors ${
                          selected
                            ? 'bg-primary/15 border-primary/50'
                            : 'bg-[#00e5ff]/10 border-[#00e5ff]/30 group-hover:bg-primary/10 group-hover:border-primary/50'
                        }`}
                      >
                        <Gem
                          className={`w-6 h-6 sm:w-7 sm:h-7 transition-colors ${
                            selected
                              ? 'text-primary drop-shadow-[0_0_8px_rgba(255,183,3,0.5)]'
                              : 'text-[#00e5ff] drop-shadow-[0_0_8px_rgba(0,229,255,0.45)] group-hover:text-primary'
                          }`}
                        />
                      </div>
                    )

                  return (
                    <button
                      key={pkg.code}
                      type="button"
                      onClick={() => handleSelectPackage(pkg)}
                      className={`relative w-full p-3.5 sm:p-5 border-2 transition-all duration-150 group cursor-pointer ${
                        selected
                          ? 'border-primary bg-primary/10 shadow-[4px_4px_0px_#ff2a1f]'
                          : 'border-white/20 bg-[#0a080d] shadow-[3px_3px_0px_#1f1a29] hover:border-primary'
                      }`}
                    >
                      {selected && (
                        <div className="absolute top-0 right-0 w-2.5 h-2.5 bg-primary" />
                      )}

                      {/* MÓVIL: Card horizontal en fila vertical */}
                      <div className="flex sm:hidden items-center justify-between gap-3 w-full">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-12 h-12 flex items-center justify-center shrink-0">
                            {renderIcon('w-12 h-12')}
                          </div>

                          <div className="flex flex-col items-start min-w-0 text-left">
                            <p className="font-black text-xs text-white uppercase tracking-wide leading-tight">
                              {label.main}
                            </p>
                            {label.bonus && (
                              <span className="mt-1 inline-block whitespace-nowrap text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30">
                                {label.bonus}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center justify-center bg-black/70 border border-white/10 px-3 py-2">
                          <p
                            className={`text-sm font-black tracking-tight font-mono whitespace-nowrap ${
                              selected ? 'text-primary' : 'text-[#00e5ff]'
                            }`}
                          >
                            S/ {pkg.price.toFixed(2)}
                          </p>
                        </div>
                      </div>

                      {/* DESKTOP: Card cuadrada vertical centrada */}
                      <div className="hidden sm:flex flex-col items-center justify-between text-center gap-3 w-full h-full">
                        <div className="w-16 h-16 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                          {renderIcon('w-16 h-16')}
                        </div>

                        <div className="flex flex-col items-center justify-center gap-1.5 min-w-0 w-full">
                          <p className="font-black text-sm text-white uppercase tracking-wide leading-tight">
                            {label.main}
                          </p>
                          {label.bonus ? (
                            <span className="inline-block whitespace-nowrap text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30">
                              {label.bonus}
                            </span>
                          ) : (
                            <span className="h-[18px]" aria-hidden="true" />
                          )}
                        </div>

                        <div className="w-full flex items-center justify-center bg-black/70 border border-white/10 px-2 py-2 mt-auto">
                          <p
                            className={`text-lg font-black tracking-tight font-mono whitespace-nowrap ${
                              selected ? 'text-primary' : 'text-[#00e5ff]'
                            }`}
                          >
                            S/ {pkg.price.toFixed(2)}
                          </p>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}

            {/* VISTA EXTRAS */}
            {activeTab === 'extras' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4">
                {passes.map((pkg) => {
                  const selected = productCode === pkg.code
                  return (
                    <button
                      key={pkg.code}
                      type="button"
                      onClick={() => handleSelectPackage(pkg)}
                      className={`col-span-full sm:col-span-1 p-5 border-2 flex flex-col transition-all text-left cursor-pointer ${
                        selected
                          ? 'border-[#ffb703] bg-[#ffb703]/10 shadow-[4px_4px_0px_#ffb703]'
                          : 'border-[#ffb703]/30 bg-[#110f16] hover:border-[#ffb703]/80 shadow-[4px_4px_0px_#1f1a29]'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-2">
                        <div className="bg-[#ffb703] text-black px-2 py-0.5 text-[9px] font-black uppercase tracking-widest skew-x-12">
                          <span className="-skew-x-12 block">Destacado</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between w-full gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <Crown
                            className={`w-8 h-8 shrink-0 ${selected ? 'text-[#ffb703]' : 'text-white'}`}
                          />
                          <span className="font-black text-white uppercase tracking-wide text-sm leading-snug">
                            {pkg.name}
                          </span>
                        </div>
                        <span className="text-[#ffb703] font-black font-mono text-lg whitespace-nowrap shrink-0">
                          S/ {pkg.price.toFixed(2)}
                        </span>
                      </div>
                    </button>
                  )
                })}

                {fragments.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setModalCategory('FRAGMENTOS')}
                    className="p-5 border-2 border-white/10 bg-[#110f16] shadow-[4px_4px_0px_#1f1a29] flex items-center gap-4 hover:border-white/40 transition-all text-left group cursor-pointer"
                  >
                    <div className="w-14 h-14 bg-[#00e5ff]/10 flex items-center justify-center shrink-0 border border-[#00e5ff]/20 group-hover:border-[#00e5ff]/50 transition-colors">
                      <Puzzle className="w-7 h-7 text-[#00e5ff]" />
                    </div>
                    <div>
                      <p className="font-black text-white uppercase tracking-wide">Fragmentos</p>
                      <p className="text-[10px] text-zinc-500 font-medium">
                        {fragments.length} cantidades disponibles
                      </p>
                      <p className="text-[#ffb703] text-[11px] font-black uppercase tracking-widest mt-1 group-hover:text-primary transition-colors">
                        Seleccionar &gt;
                      </p>
                    </div>
                  </button>
                )}

                {boxes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setModalCategory('CAJAS')}
                    className="p-5 border-2 border-white/10 bg-[#110f16] shadow-[4px_4px_0px_#1f1a29] flex items-center gap-4 hover:border-white/40 transition-all text-left group cursor-pointer"
                  >
                    <div className="w-14 h-14 bg-[#00e5ff]/10 flex items-center justify-center shrink-0 border border-[#00e5ff]/20 group-hover:border-[#00e5ff]/50 transition-colors">
                      <Box className="w-7 h-7 text-[#00e5ff]" />
                    </div>
                    <div>
                      <p className="font-black text-white uppercase tracking-wide">Cajas</p>
                      <p className="text-[10px] text-zinc-500 font-medium">
                        {boxes.length} cantidades disponibles
                      </p>
                      <p className="text-[#ffb703] text-[11px] font-black uppercase tracking-widest mt-1 group-hover:text-primary transition-colors">
                        Seleccionar &gt;
                      </p>
                    </div>
                  </button>
                )}

                {memberships.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setModalCategory('MEMBRESÍAS')}
                    className="p-5 border-2 border-white/10 bg-[#110f16] shadow-[4px_4px_0px_#1f1a29] flex items-center gap-4 hover:border-white/40 transition-all text-left group cursor-pointer"
                  >
                    <div className="w-14 h-14 bg-[#00e5ff]/10 flex items-center justify-center shrink-0 border border-[#00e5ff]/20 group-hover:border-[#00e5ff]/50 transition-colors">
                      <Crown className="w-7 h-7 text-[#00e5ff]" />
                    </div>
                    <div>
                      <p className="font-black text-white uppercase tracking-wide">Membresías</p>
                      <p className="text-[10px] text-zinc-500 font-medium">
                        {memberships.length} cantidades disponibles
                      </p>
                      <p className="text-[#ffb703] text-[11px] font-black uppercase tracking-widest mt-1 group-hover:text-primary transition-colors">
                        Seleccionar &gt;
                      </p>
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* RESUMEN Y BARRA DE PAGO */}
      <div className="pt-5 border-t-2 border-white/10 mt-auto relative z-10">
        {selectedPackage && (
          <div className="mb-4 bg-[#070609] border-2 border-white/15 p-4 relative">
            <div className="absolute top-0 right-0 w-2 h-2 bg-[#ffb703]" />
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                Total:
              </span>
              <span className="text-primary font-mono text-base font-black">
                S/ {selectedPackage.price.toFixed(2)}
              </span>
            </div>
            <p className="text-white text-xs md:text-sm font-black uppercase tracking-wide">
              {selectedPackage.name}
            </p>

            {nickname && (
              <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[#00e5ff] text-xs font-black uppercase truncate">{nickname}</p>
                  <p className="text-[10px] text-zinc-400 font-mono">ID: {playerId}</p>
                </div>
                <button
                  type="button"
                  onClick={onRequireValidation}
                  className="bg-[#ff2a1f] hover:bg-[#ff4238] text-white text-[10px] font-black uppercase tracking-widest px-3 py-1.5 border border-black cursor-pointer shrink-0"
                >
                  Cambiar
                </button>
              </div>
            )}

            {requiresWarning && (
              <div className="mt-3 pt-3 border-t border-white/10">
                <p className="text-[#ffb703] text-[10px] md:text-xs leading-relaxed mb-2.5 font-medium">
                  La entrega de este producto podría demorar dependiendo de la disponibilidad.
                  <br />
                  <strong className="font-black mt-0.5 block text-white">
                    Requisito: la cuenta de Free Fire debe ser como mínimo nivel 15. El buzón de
                    mensajería del juego debe estar en cero.
                  </strong>
                </p>
                <label className="flex items-center gap-3 cursor-pointer group w-fit">
                  <input
                    type="checkbox"
                    className="hidden"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                  />
                  <div
                    className={`w-4 h-4 border-2 flex items-center justify-center transition-colors ${
                      termsAccepted
                        ? 'bg-[#ffb703] border-[#ffb703]'
                        : 'border-white/30 bg-black group-hover:border-white/60'
                    }`}
                  >
                    {termsAccepted && <CheckSquare className="w-3.5 h-3.5 text-black" />}
                  </div>
                  <span className="text-white text-[11px] font-bold group-hover:text-[#ffb703] transition-colors">
                    He leído y acepto este aviso.
                  </span>
                </label>
              </div>
            )}

            {selectedPackage.confirmations && selectedPackage.confirmations.length > 0 && (
              <div className="mt-3 pt-3 border-t border-white/10 space-y-2.5">
                {selectedPackage.confirmations.map((c) => (
                  <div key={c.key}>
                    <p className="text-[#ffb703] text-[11px] font-black uppercase tracking-wide mb-1.5">
                      {c.title?.es || c.title?.en}
                    </p>
                    {Array.isArray(c.steps?.es) && (
                      <ul className="list-disc pl-4 text-zinc-300 text-[10px] space-y-1 mb-2.5">
                        {c.steps.es.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    )}
                    <label className="flex items-center gap-3 cursor-pointer group w-fit">
                      <input
                        type="checkbox"
                        className="hidden"
                        checked={twoStepConfirmed}
                        onChange={(e) => setTwoStepConfirmed(e.target.checked)}
                      />
                      <div
                        className={`w-4 h-4 border-2 flex items-center justify-center transition-colors ${
                          twoStepConfirmed
                            ? 'bg-[#ffb703] border-[#ffb703]'
                            : 'border-white/30 bg-black group-hover:border-white/60'
                        }`}
                      >
                        {twoStepConfirmed && <CheckSquare className="w-3.5 h-3.5 text-black" />}
                      </div>
                      <span className="text-white text-[11px] font-bold group-hover:text-[#ffb703] transition-colors">
                        {c.label?.es || c.label?.en}
                      </span>
                    </label>
                  </div>
                ))}
              </div>
            )}

            {selectedPackage.stockByRegion && (
              <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap gap-3 text-[10px] font-mono text-zinc-400">
                {Object.entries(selectedPackage.stockByRegion).map(([reg, info]) =>
                  info ? (
                    <span key={reg} className={info.in_stock ? 'text-[#00e5ff]' : 'text-[#ffb703]'}>
                      {reg}: {info.in_stock ? `${info.available_stock} disp.` : 'En cola'}
                    </span>
                  ) : null
                )}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={handleMainButton}
          className={`w-full py-4 lg:py-5 font-black text-sm md:text-base uppercase tracking-[0.18em] border-2 shadow-[6px_6px_0px_#ff2a1f] transition-all flex items-center justify-center gap-3 disabled:opacity-80 disabled:cursor-not-allowed ${
            checkoutLoading
              ? 'bg-[#ffc42e] text-black border-black translate-x-1 translate-y-1 shadow-none'
              : 'bg-primary hover:bg-[#ffc42e] text-black border-black hover:shadow-[2px_2px_0px_#ff2a1f] hover:translate-x-1 hover:translate-y-1 cursor-pointer'
          }`}
          disabled={isCheckoutDisabled}
        >
          {checkoutLoading ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin" />
              <span>PROCESANDO...</span>
            </>
          ) : !nickname && productCode ? (
            <>
              <Flame className="w-5 h-5 fill-black" />
              VALIDAR ID PARA CONTINUAR
            </>
          ) : (
            <>
              <Flame className="w-5 h-5 fill-black" />
              PAGAR CON SALDO VIRTUAL
              {price > 0 && (
                <span className="bg-black/30 text-white border border-black/20 px-2 py-0.5 font-mono">
                  S/ {price.toFixed(2)}
                </span>
              )}
            </>
          )}
        </button>

        <div className="flex items-center justify-center gap-2 mt-5 text-zinc-500 text-[10px] font-black uppercase tracking-[0.2em]">
          <ShieldCheck className="w-4 h-4 text-[#00e5ff]" /> Pago inmediato desde tu Billetera
        </div>
      </div>
    </div>
  )
}
