'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Plus, Save, Trash2, Upload } from 'lucide-react'
import type { HeroSlide } from '@/components/HeroSection'

export default function HeroTab() {
  const [slides, setSlides] = useState<HeroSlide[]>([])
  const [loading, setLoading] = useState(true)
  const [uploadingId, setUploadingId] = useState<string | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)

  const fetchSlides = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('hero_slides')
      .select('*')
      .order('sort_order', { ascending: true })

    if (data) setSlides(data)
    setLoading(false)
  }

  useEffect(() => {
    fetchSlides()
  }, [])

  const handleFieldChange = (index: number, field: keyof HeroSlide, value: any) => {
    const updated = [...slides]
    updated[index] = { ...updated[index], [field]: value }
    setSlides(updated)
  }

  const MAX_FILE_SIZE_MB = 5
  const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024

  const handleImageUpload = async (index: number, file?: File) => {
    if (!file) return

    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeInMb = (file.size / (1024 * 1024)).toFixed(2)
      alert(
        `La imagen pesa ${sizeInMb} MB y supera el límite permitido de ${MAX_FILE_SIZE_MB} MB. Comprímela (ej. en TinyPNG o Squoosh) o sube una más ligera.`
      )
      return
    }

    const slide = slides[index]
    setUploadingId(slide.id)

    try {
      const ext = file.name.split('.').pop() || 'png'
      const fileName = `hero-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`

      const { error: uploadError } = await supabase.storage
        .from('hero-banners')
        .upload(fileName, file, { upsert: true })

      if (uploadError) throw uploadError

      const { data: publicUrlData } = supabase.storage.from('hero-banners').getPublicUrl(fileName)

      handleFieldChange(index, 'image_url', publicUrlData.publicUrl)
    } catch (err: any) {
      alert('Error al subir imagen: ' + err.message)
    } finally {
      setUploadingId(null)
    }
  }

  const addNewSlide = () => {
    const nextNumber = slides.length + 1
    setSlides([
      ...slides,
      {
        id: `temp-${Date.now()}`,
        image_url: '/hero.png',
        codename: `SYNDICATE // 0${nextNumber}`,
        style_name: 'NUEVA TEMPORADA',
        title_top: 'DOMINA',
        title_highlight: 'EL FUEGO',
        description:
          'Recargas oficiales al instante. Ingresa tu ID de jugador, desbloquea diamantes sin esperas y haz arder la partida.',
        cta_text: 'Recargar Ahora',
        cta_link: '#catalogo',
        bg_watermark: 'CRIMINAL',
        theme_preset: 'crimson',
        sort_order: nextNumber,
        is_active: true,
      },
    ])
  }

  const saveSlide = async (slide: HeroSlide) => {
    if (!slide.image_url) return alert('Debes subir una imagen primero.')
    setSavingId(slide.id)

    const payload = {
      image_url: slide.image_url,
      codename: slide.codename,
      style_name: slide.style_name,
      title_top: slide.title_top,
      title_highlight: slide.title_highlight,
      description: slide.description,
      cta_text: slide.cta_text,
      cta_link: slide.cta_link,
      bg_watermark: slide.bg_watermark,
      theme_preset: slide.theme_preset,
      sort_order: Number(slide.sort_order) || 1,
      is_active: slide.is_active,
    }

    const isTemp = slide.id.startsWith('temp-')
    const { error } = isTemp
      ? await supabase.from('hero_slides').insert(payload)
      : await supabase.from('hero_slides').update(payload).eq('id', slide.id)

    setSavingId(null)

    if (error) {
      alert('Error al guardar slide: ' + error.message)
    } else {
      alert('Slide guardado correctamente en el Hero')
      fetchSlides()
    }
  }

  const deleteSlide = async (slide: HeroSlide) => {
    if (!confirm(`¿Eliminar el slide "${slide.style_name}"?`)) return

    if (slide.id.startsWith('temp-')) {
      setSlides(slides.filter((s) => s.id !== slide.id))
      return
    }

    const { error } = await supabase.from('hero_slides').delete().eq('id', slide.id)
    if (error) alert('Error al eliminar: ' + error.message)
    else fetchSlides()
  }

  if (loading) {
    return (
      <div className="py-16 text-center border-2 border-dashed border-white/15 bg-[#110f16]">
        <p className="text-primary text-xs font-black uppercase tracking-[0.3em] animate-pulse">
          CARGANDO SLIDES DEL HERO...
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Cabecera de acción */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#110f16] border-2 border-white/15 p-6">
        <div>
          <h2 className="text-xl font-black text-white uppercase tracking-tight">
            GESTIÓN DEL BANNER PRINCIPAL (HERO)
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Recomendado: sube imágenes en formato{' '}
            <strong className="text-primary">PNG o WebP sin fondo</strong> (vertical o cuadrada) con
            un peso máximo de <strong className="text-[#00e5ff]">{MAX_FILE_SIZE_MB} MB</strong> para
            mantener la silueta encuadrada y carga rápida.
          </p>
        </div>

        <button
          onClick={addNewSlide}
          className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-[#ffc42e] text-black font-black text-xs uppercase tracking-widest px-5 py-3 border-2 border-black shadow-[4px_4px_0px_#ff2a1f] cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[3]" /> Nuevo Slide
        </button>
      </div>

      {/* Lista de Slides */}
      <div className="grid grid-cols-1 gap-8">
        {slides.map((slide, index) => (
          <div
            key={slide.id}
            className="bg-[#110f16] border-2 border-white/20 p-6 shadow-[6px_6px_0px_#1f1a29] grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            {/* Vista previa y subida de imagen */}
            <div className="lg:col-span-4 flex flex-col gap-3">
              <div className="relative h-72 bg-[#070609] border-2 border-white/15 bg-halftone flex items-end justify-center overflow-hidden p-4">
                <img
                  src={slide.image_url}
                  alt={slide.style_name}
                  className="max-h-full w-auto object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.9)]"
                />
                <span className="absolute top-3 left-3 bg-black/90 border border-primary text-primary text-[10px] font-black px-2.5 py-1 uppercase tracking-widest">
                  SLIDE #0{index + 1}
                </span>
              </div>

              <label className="w-full flex items-center justify-center gap-2 bg-[#1a1622] hover:bg-[#231d2e] border-2 border-dashed border-[#ff2a1f]/60 text-white text-xs font-black uppercase tracking-widest py-3 px-4 cursor-pointer transition-colors">
                {uploadingId === slide.id ? (
                  <span className="text-primary animate-pulse">SUBIENDO IMAGEN...</span>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-[#ff2a1f]" />
                    <span>Subir Personaje (PNG/WebP)</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={uploadingId === slide.id}
                  onChange={(e) => {
                    handleImageUpload(index, e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>

              <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 text-center">
                Formatos: PNG, WebP, JPG ·{' '}
                <span className="text-primary font-bold">Peso máx: {MAX_FILE_SIZE_MB} MB</span>
              </p>

              <input
                type="text"
                value={slide.image_url}
                onChange={(e) => handleFieldChange(index, 'image_url', e.target.value)}
                placeholder="URL de imagen..."
                className="w-full bg-[#070609] border border-white/15 px-3 py-2 text-[11px] font-mono text-zinc-400 focus:outline-none focus:border-primary"
              />
            </div>

            {/* Formulario de textos y estilo */}
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
                  Código Superior (Ej: SYNDICATE // 01)
                </label>
                <input
                  type="text"
                  value={slide.codename}
                  onChange={(e) => handleFieldChange(index, 'codename', e.target.value)}
                  className="w-full bg-[#070609] border-2 border-white/15 px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
                  Nombre de Estilo (Ej: ORO FUNDIDO)
                </label>
                <input
                  type="text"
                  value={slide.style_name}
                  onChange={(e) => handleFieldChange(index, 'style_name', e.target.value)}
                  className="w-full bg-[#070609] border-2 border-white/15 px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
                  Título Línea 1 (Blanco)
                </label>
                <input
                  type="text"
                  value={slide.title_top}
                  onChange={(e) => handleFieldChange(index, 'title_top', e.target.value)}
                  className="w-full bg-[#070609] border-2 border-white/15 px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
                  Título Línea 2 (Degradado)
                </label>
                <input
                  type="text"
                  value={slide.title_highlight}
                  onChange={(e) => handleFieldChange(index, 'title_highlight', e.target.value)}
                  className="w-full bg-[#070609] border-2 border-white/15 px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
                  Descripción
                </label>
                <textarea
                  rows={2}
                  value={slide.description}
                  onChange={(e) => handleFieldChange(index, 'description', e.target.value)}
                  className="w-full bg-[#070609] border-2 border-white/15 px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
                  Paleta de Color
                </label>
                <select
                  value={slide.theme_preset}
                  onChange={(e) => handleFieldChange(index, 'theme_preset', e.target.value)}
                  className="w-full bg-[#070609] border-2 border-white/15 px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-primary"
                >
                  <option value="crimson">Carmesí Fuego (Rojo → Amarillo)</option>
                  <option value="gold">Oro Fundido (Amarillo → Rojo)</option>
                  <option value="cyber">Cyber Ice / Navidad (Celeste → Amarillo)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
                  Texto Gigante de Fondo
                </label>
                <input
                  type="text"
                  value={slide.bg_watermark}
                  onChange={(e) => handleFieldChange(index, 'bg_watermark', e.target.value)}
                  className="w-full bg-[#070609] border-2 border-white/15 px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
                  Texto del Botón
                </label>
                <input
                  type="text"
                  value={slide.cta_text}
                  onChange={(e) => handleFieldChange(index, 'cta_text', e.target.value)}
                  className="w-full bg-[#070609] border-2 border-white/15 px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
                    Orden
                  </label>
                  <input
                    type="number"
                    value={slide.sort_order}
                    onChange={(e) => handleFieldChange(index, 'sort_order', e.target.value)}
                    className="w-full bg-[#070609] border-2 border-white/15 px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="flex flex-col justify-end">
                  <label className="flex items-center gap-2 bg-[#070609] border-2 border-white/15 px-3 py-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={slide.is_active}
                      onChange={(e) => handleFieldChange(index, 'is_active', e.target.checked)}
                      className="accent-[#ff2a1f] w-4 h-4"
                    />
                    <span className="text-xs font-black uppercase text-white">Activo</span>
                  </label>
                </div>
              </div>

              {/* Botones Guardar y Eliminar */}
              <div className="sm:col-span-2 flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  onClick={() => deleteSlide(slide)}
                  className="inline-flex items-center gap-2 bg-red-950/50 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/40 px-4 py-2.5 text-xs font-black uppercase tracking-widest transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" /> Eliminar
                </button>

                <button
                  onClick={() => saveSlide(slide)}
                  disabled={savingId === slide.id}
                  className="inline-flex items-center gap-2 bg-[#ff2a1f] hover:bg-[#ff4238] text-white border-2 border-black shadow-[3px_3px_0px_#ffb703] px-6 py-2.5 text-xs font-black uppercase tracking-widest transition-all cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {savingId === slide.id ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
