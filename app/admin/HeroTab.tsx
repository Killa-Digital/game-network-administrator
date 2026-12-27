'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { ImageIcon, Plus, Save, Trash2, Upload } from 'lucide-react'
import type { HeroSlide } from '@/components/HeroSection'

export default function HeroTab() {
  const [slides, setSlides] = useState<HeroSlide[]>([])
  const [loading, setLoading] = useState(true)
  const [uploadingId, setUploadingId] = useState<string | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [pendingScrollId, setPendingScrollId] = useState<string | null>(null)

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

  // Hace scroll automático hacia el nuevo slide una vez que se renderiza
  useEffect(() => {
    if (!pendingScrollId) return
    const el = document.getElementById(`hero-slide-${pendingScrollId}`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setPendingScrollId(null)
    }
  }, [slides, pendingScrollId])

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
    const newId = `temp-${Date.now()}`

    setSlides((prev) => [
      ...prev,
      {
        id: newId,
        image_url: '',
        codename: '',
        style_name: '',
        title_top: '',
        title_highlight: '',
        description: '',
        cta_text: '',
        cta_link: '',
        bg_watermark: '',
        theme_preset: 'crimson',
        sort_order: nextNumber,
        is_active: true,
      },
    ])
    setPendingScrollId(newId)
  }

  const saveSlide = async (slide: HeroSlide) => {
    if (!slide.image_url.trim()) return alert('Debes subir una imagen primero.')
    setSavingId(slide.id)

    const payload = {
      image_url: slide.image_url.trim(),
      codename: slide.codename.trim(),
      style_name: slide.style_name.trim(),
      title_top: slide.title_top.trim(),
      title_highlight: slide.title_highlight.trim(),
      description: slide.description.trim(),
      cta_text: slide.cta_text.trim(),
      cta_link: slide.cta_link.trim() || '#catalogo',
      bg_watermark: slide.bg_watermark.trim(),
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
    const label = slide.style_name || 'nuevo slide'
    if (!confirm(`¿Eliminar el slide "${label}"?`)) return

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
    <div className="space-y-8 w-full">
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
          type="button"
          onClick={addNewSlide}
          className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-[#ffc42e] text-black font-black text-xs uppercase tracking-widest px-5 py-3 border-2 border-black shadow-[4px_4px_0px_#ff2a1f] cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[3]" /> Nuevo Slide
        </button>
      </div>

      {/* Lista de Slides */}
      <div className="flex flex-col gap-8">
        {slides.map((slide, index) => {
          const isTemp = slide.id.startsWith('temp-')
          return (
            <div
              key={slide.id}
              id={`hero-slide-${slide.id}`}
              className="w-full scroll-mt-24 bg-[#110f16] border-2 border-white/20 p-5 sm:p-6 shadow-[6px_6px_0px_#1f1a29] flex flex-col lg:flex-row gap-6 items-stretch"
            >
              {/* Columna izquierda: Vista previa y subida de imagen */}
              <div className="w-full lg:w-[320px] shrink-0 flex flex-col gap-3">
                <div
                  className="relative bg-[#070609] border-2 border-white/15 bg-halftone flex items-center justify-center overflow-hidden p-4"
                  style={{ height: '320px' }}
                >
                  {slide.image_url ? (
                    <img
                      src={slide.image_url}
                      alt={slide.style_name || `Slide ${index + 1}`}
                      className="drop-shadow-[0_10px_20px_rgba(0,0,0,0.9)]"
                      style={{
                        maxWidth: '100%',
                        maxHeight: '100%',
                        width: 'auto',
                        height: 'auto',
                        objectFit: 'contain',
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-zinc-500 gap-2">
                      <ImageIcon className="w-10 h-10 opacity-40" />
                      <span className="text-[11px] font-bold uppercase tracking-widest">
                        Sin imagen
                      </span>
                    </div>
                  )}

                  <span className="absolute top-3 left-3 bg-black/90 border border-primary text-primary text-[10px] font-black px-2.5 py-1 uppercase tracking-widest whitespace-nowrap">
                    {isTemp ? 'NUEVO SLIDE' : `SLIDE #0${index + 1}`}
                  </span>
                </div>

                <label className="w-full flex items-center justify-center gap-2 bg-[#1a1622] hover:bg-[#231d2e] border-2 border-dashed border-[#ff2a1f]/60 text-white text-xs font-black uppercase tracking-widest py-3 px-4 cursor-pointer transition-colors text-center">
                  {uploadingId === slide.id ? (
                    <span className="text-primary animate-pulse">SUBIENDO IMAGEN...</span>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 text-[#ff2a1f] shrink-0" />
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
                  placeholder="O pega la URL de la imagen..."
                  className="w-full bg-[#070609] border border-white/15 px-3 py-2 text-[11px] font-mono text-zinc-300 placeholder:text-zinc-600 focus:outline-none focus:border-primary"
                />
              </div>

              {/* Columna derecha: Formulario de textos y estilo */}
              <div className="flex-1 min-w-0 flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1.5">
                      Código Superior
                    </label>
                    <input
                      type="text"
                      value={slide.codename}
                      onChange={(e) => handleFieldChange(index, 'codename', e.target.value)}
                      placeholder="Ej: SYNDICATE // 01"
                      className="w-full bg-[#070609] border-2 border-white/15 px-3.5 py-2.5 text-xs font-bold text-white placeholder:text-zinc-600 focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1.5">
                      Nombre de Estilo
                    </label>
                    <input
                      type="text"
                      value={slide.style_name}
                      onChange={(e) => handleFieldChange(index, 'style_name', e.target.value)}
                      placeholder="Ej: ORO FUNDIDO"
                      className="w-full bg-[#070609] border-2 border-white/15 px-3.5 py-2.5 text-xs font-bold text-white placeholder:text-zinc-600 focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1.5">
                      Título Línea 1 (Blanco)
                    </label>
                    <input
                      type="text"
                      value={slide.title_top}
                      onChange={(e) => handleFieldChange(index, 'title_top', e.target.value)}
                      placeholder="Ej: DOMINA"
                      className="w-full bg-[#070609] border-2 border-white/15 px-3.5 py-2.5 text-xs font-bold text-white placeholder:text-zinc-600 focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1.5">
                      Título Línea 2 (Degradado)
                    </label>
                    <input
                      type="text"
                      value={slide.title_highlight}
                      onChange={(e) => handleFieldChange(index, 'title_highlight', e.target.value)}
                      placeholder="Ej: EL FUEGO"
                      className="w-full bg-[#070609] border-2 border-white/15 px-3.5 py-2.5 text-xs font-bold text-white placeholder:text-zinc-600 focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="min-w-0">
                  <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1.5">
                    Descripción
                  </label>
                  <textarea
                    rows={3}
                    value={slide.description}
                    onChange={(e) => handleFieldChange(index, 'description', e.target.value)}
                    placeholder="Ej: Recargas oficiales al instante. Ingresa tu ID de jugador y recibe tus diamantes sin esperas."
                    className="w-full bg-[#070609] border-2 border-white/15 px-3.5 py-2.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-primary resize-y"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1.5">
                      Paleta de Color
                    </label>
                    <select
                      value={slide.theme_preset}
                      onChange={(e) => handleFieldChange(index, 'theme_preset', e.target.value)}
                      className="w-full bg-[#070609] border-2 border-white/15 px-3.5 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-primary"
                    >
                      <option value="crimson">Carmesí Fuego (Rojo → Amarillo)</option>
                      <option value="gold">Oro Fundido (Amarillo → Rojo)</option>
                      <option value="cyber">Cyber Ice / Navidad (Celeste → Amarillo)</option>
                    </select>
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1.5">
                      Texto Gigante de Fondo
                    </label>
                    <input
                      type="text"
                      value={slide.bg_watermark}
                      onChange={(e) => handleFieldChange(index, 'bg_watermark', e.target.value)}
                      placeholder="Ej: CRIMINAL"
                      className="w-full bg-[#070609] border-2 border-white/15 px-3.5 py-2.5 text-xs font-bold text-white placeholder:text-zinc-600 focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1.5">
                      Texto del Botón
                    </label>
                    <input
                      type="text"
                      value={slide.cta_text}
                      onChange={(e) => handleFieldChange(index, 'cta_text', e.target.value)}
                      placeholder="Ej: Recargar Ahora"
                      className="w-full bg-[#070609] border-2 border-white/15 px-3.5 py-2.5 text-xs font-bold text-white placeholder:text-zinc-600 focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 min-w-0">
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1.5">
                        Orden
                      </label>
                      <input
                        type="number"
                        value={slide.sort_order}
                        onChange={(e) => handleFieldChange(index, 'sort_order', e.target.value)}
                        className="w-full bg-[#070609] border-2 border-white/15 px-3.5 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-primary"
                      />
                    </div>

                    <div className="flex flex-col justify-end">
                      <label className="flex items-center justify-center gap-2 bg-[#070609] border-2 border-white/15 px-3 py-2.5 cursor-pointer h-[38px]">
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
                </div>

                <div className="mt-auto flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => deleteSlide(slide)}
                    className="inline-flex items-center gap-2 bg-red-950/50 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/40 px-4 py-2.5 text-xs font-black uppercase tracking-widest transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" /> Eliminar
                  </button>

                  <button
                    type="button"
                    onClick={() => saveSlide(slide)}
                    disabled={savingId === slide.id}
                    className="inline-flex items-center gap-2 bg-[#ff2a1f] hover:bg-[#ff4238] disabled:opacity-60 text-white border-2 border-black shadow-[3px_3px_0px_#ffb703] px-6 py-2.5 text-xs font-black uppercase tracking-widest transition-all cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {savingId === slide.id ? 'Guardando...' : 'Guardar Cambios'}
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
