'use client'

import { useEffect, useState } from 'react'
import { ChevronRight, Crosshair, Flame } from 'lucide-react'
import { supabase } from '@/lib/supabase'

export interface HeroSlide {
  id: string
  image_url: string
  codename: string
  style_name: string
  title_top: string
  title_highlight: string
  description: string
  cta_text: string
  cta_link: string
  bg_watermark: string
  theme_preset: 'crimson' | 'gold' | 'cyber' | string
  sort_order: number
  is_active: boolean
}

const THEME_STYLES: Record<string, { accentColor: string; glowGradient: string }> = {
  crimson: {
    accentColor: 'from-[#ff2a1f] via-[#ff6b00] to-[#ffb703]',
    glowGradient: 'from-[#ff2a1f]/35 via-[#ffb703]/25 to-[#00e5ff]/10',
  },
  gold: {
    accentColor: 'from-[#ffb703] via-[#ff7b00] to-[#ff2a1f]',
    glowGradient: 'from-[#ffb703]/35 via-[#ff2a1f]/25 to-[#00e5ff]/10',
  },
  cyber: {
    accentColor: 'from-[#00e5ff] via-[#38bdf8] to-[#ffb703]',
    glowGradient: 'from-[#00e5ff]/30 via-[#ff2a1f]/20 to-[#ffb703]/15',
  },
}

const FALLBACK_SLIDES: HeroSlide[] = [
  {
    id: 'default-1',
    image_url: '/hero.png',
    codename: 'SYNDICATE // 01',
    style_name: 'ESPECTRO CARMESÍ',
    title_top: 'DOMINA',
    title_highlight: 'EL FUEGO',
    description:
      'Recargas oficiales al instante. Ingresa tu ID de jugador, desbloquea diamantes sin esperas y haz arder la partida.',
    cta_text: 'Recargar Ahora',
    cta_link: '#catalogo',
    bg_watermark: 'CRIMINAL',
    theme_preset: 'crimson',
    sort_order: 1,
    is_active: true,
  },
  {
    id: 'default-2',
    image_url: '/hero2.png',
    codename: 'SYNDICATE // 02',
    style_name: 'ORO FUNDIDO',
    title_top: 'DOMINA',
    title_highlight: 'EL FUEGO',
    description:
      'Recargas oficiales al instante. Ingresa tu ID de jugador, desbloquea diamantes sin esperas y haz arder la partida.',
    cta_text: 'Recargar Ahora',
    cta_link: '#catalogo',
    bg_watermark: 'CRIMINAL',
    theme_preset: 'gold',
    sort_order: 2,
    is_active: true,
  },
]

export default function HeroSection() {
  const [slides, setSlides] = useState<HeroSlide[]>(FALLBACK_SLIDES)
  const [currentSlide, setCurrentSlide] = useState(0)

  useEffect(() => {
    const fetchSlides = async () => {
      const { data } = await supabase
        .from('hero_slides')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })

      if (data && data.length > 0) {
        setSlides(data)
        setCurrentSlide(0)
      }
    }
    fetchSlides()
  }, [])

  useEffect(() => {
    if (slides.length <= 1) return
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [slides.length])

  const activeSlide = slides[currentSlide] || slides[0]
  const theme = THEME_STYLES[activeSlide.theme_preset] || THEME_STYLES.crimson

  return (
    <section className="relative w-full min-h-[92vh] lg:min-h-[88vh] flex items-center overflow-hidden border-b-4 border-[#ff2a1f] bg-[#070609] bg-halftone">
      <div className="absolute inset-0 bg-speedlines pointer-events-none z-0" />

      <div className="absolute -top-6 left-4 lg:left-10 z-0 pointer-events-none select-none overflow-hidden">
        <span className="text-[7rem] sm:text-[11rem] lg:text-[15rem] font-black uppercase tracking-tighter leading-none text-stroke-subtle block">
          {activeSlide.bg_watermark || 'CRIMINAL'}
        </span>
      </div>

      <div
        className={`absolute right-[5%] lg:right-[12%] bottom-[10%] w-[380px] sm:w-[520px] h-[380px] sm:h-[520px] rounded-full blur-[130px] pointer-events-none z-0 transition-colors duration-1000 bg-gradient-to-tr ${theme.glowGradient}`}
      />

      <div className="max-w-7xl mx-auto px-4 w-full relative z-20 pt-10 pb-64 lg:py-16">
        <div className="w-full lg:w-[52%] flex flex-col items-start text-left">
          <div className="inline-flex items-center gap-3 bg-[#120e17] border-2 border-[#ff2a1f] px-4 py-1.5 mb-6 -skew-x-12 shadow-[4px_4px_0px_#ff2a1f]">
            <span className="skew-x-12 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.25em] text-white">
              <Crosshair
                className="w-3.5 h-3.5 text-primary animate-spin"
                style={{ animationDuration: '8s' }}
              />
              {activeSlide.codename} —{' '}
              <span className="text-primary">{activeSlide.style_name}</span>
            </span>
          </div>

          <h1 className="text-[4.2rem] sm:text-[5.5rem] lg:text-[6.8rem] font-black text-white uppercase tracking-tighter leading-[0.86] mb-6 drop-shadow-[6px_6px_0px_#000000]">
            {activeSlide.title_top} <br />
            <span className={`text-transparent bg-clip-text bg-gradient-to-r ${theme.accentColor}`}>
              {activeSlide.title_highlight}
            </span>
          </h1>

          <div className="pl-5 border-l-4 border-primary mb-10 max-w-lg bg-black/40 py-2 pr-4 backdrop-blur-xs">
            <p className="text-zinc-300 text-base md:text-lg font-medium leading-relaxed">
              {activeSlide.description}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-5 w-full sm:w-auto">
            <a
              href={activeSlide.cta_link || '#catalogo'}
              className="group relative inline-flex items-center justify-center gap-3 bg-primary hover:bg-[#ffc42e] text-black font-black text-base md:text-lg px-9 py-4 uppercase tracking-[0.18em] border-2 border-black shadow-[6px_6px_0px_#ff2a1f] hover:shadow-[2px_2px_0px_#ff2a1f] hover:translate-x-1 hover:translate-y-1 transition-all"
            >
              <Flame className="w-5 h-5 fill-black group-hover:scale-110 transition-transform" />
              <span>{activeSlide.cta_text || 'Recargar Ahora'}</span>
              <ChevronRight className="w-5 h-5 stroke-[3]" />
            </a>

            {slides.length > 1 && (
              <div className="flex items-center gap-2 bg-[#110f16] border-2 border-white/15 p-1.5 self-start sm:self-auto">
                {slides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    onClick={() => setCurrentSlide(idx)}
                    className={`px-3 py-2 text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                      currentSlide === idx
                        ? 'bg-[#ff2a1f] text-white shadow-[2px_2px_0px_#ffb703]'
                        : 'text-zinc-500 hover:text-white'
                    }`}
                  >
                    0{idx + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Contenedor blindado de imagen: mantiene el encuadre exacto sin importar qué imagen subas */}
      <div className="absolute bottom-[-10%] sm:bottom-0 right-[-10%] lg:right-[5%] w-[110%] sm:w-full lg:w-[48%] h-[50%] sm:h-[68%] lg:h-[96%] z-10 pointer-events-none flex justify-center lg:justify-end items-end">
        {slides.map((slide, index) => (
          <img
            key={slide.id}
            src={slide.image_url}
            alt={slide.style_name}
            className={`absolute bottom-0 w-auto max-w-[100%] h-full object-contain object-bottom origin-bottom transition-all duration-700 ease-out drop-shadow-[0_15px_35px_rgba(0,0,0,0.95)] ${
              currentSlide === index
                ? 'opacity-100 scale-100 translate-y-0 rotate-0'
                : 'opacity-0 scale-90 translate-y-6 rotate-1'
            }`}
          />
        ))}

        <div className="absolute bottom-0 left-0 w-full h-20 bg-gradient-to-t from-[#070609] via-[#070609]/90 to-transparent z-20" />
      </div>
    </section>
  )
}
