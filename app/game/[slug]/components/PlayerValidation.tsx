'use client'
import { useEffect, useState } from 'react'
import { CheckCircle2, ChevronRight, Flame, Loader2, Search, XCircle } from 'lucide-react'
import { useCartStore } from '@/store/useCartStore'

interface TargetField {
  key: string
  label: string
  type: 'text' | 'select'
  format?: string
  min_length?: number
  max_length?: number
  options?: Array<{ value: string; label: string } | string>
}

export default function PlayerValidation({
  slug,
  targetSchema,
  onValidated,
}: {
  slug: string
  targetSchema?: TargetField[]
  onValidated?: () => void
}) {
  const fields: TargetField[] =
    targetSchema && targetSchema.length > 0
      ? targetSchema
      : [{ key: 'player_id', label: 'ID del Jugador', type: 'text' }]

  const [values, setValues] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [error, setError] = useState('')
  const { nickname, playerMeta, setPlayer } = useCartStore()

  useEffect(() => {
    setValues({})
    setError('')
    setStatusMessage('')
  }, [slug])

  const handleFieldChange = (key: string, val: string, format?: string) => {
    const cleanVal = format === 'digits' ? val.replace(/\D/g, '') : val
    setValues((prev) => ({ ...prev, [key]: cleanVal }))
  }

  const allFilled = fields.every((f) => (values[f.key] || '').trim().length > 0)

  const callValidate = async (payload: Record<string, string>, attempt = 1): Promise<void> => {
    const response = await fetch('/api/validate-id', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug,
        targetPayload: payload,
        playerId: payload.player_id || Object.values(payload)[0],
        zoneId: payload.zone_id || '',
      }),
    })
    const data = await response.json()

    // Si Hexz responde status: "checking", esperar retryAfter segundos y reintentar
    if (data.status === 'checking' && attempt <= 5) {
      const waitSec = Math.max(2, Number(data.retryAfter) || 3)
      setStatusMessage(`Verificando cuenta... (${waitSec}s)`)
      await new Promise((r) => setTimeout(r, waitSec * 1000))
      return callValidate(payload, attempt + 1)
    }

    if (response.ok && data.success) {
      const primaryId = payload.player_id || Object.values(payload)[0] || ''
      setPlayer(primaryId, data.nickname, payload.zone_id || '', payload, data.player || null)
      setStatusMessage(data.warning || '')
      onValidated?.()
    } else {
      setError(data.error || 'No se pudo validar el ID')
    }
  }

  const validateId = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!allFilled) return
    setLoading(true)
    setError('')
    setStatusMessage('')
    useCartStore.getState().setPlayer('', '', '', {})

    try {
      await callValidate(values)
    } catch (e) {
      console.error('Error en validación:', e)
      setError('Error de conexión con el servidor')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="h-full bg-[#110f16] border-2 border-white/20 p-6 md:p-8 flex flex-col shadow-[6px_6px_0px_#1f1a29] relative overflow-hidden">
      <div className="absolute top-0 right-0 w-3 h-3 bg-primary" />
      <h2 className="text-xl font-black text-white uppercase tracking-tighter mb-8 flex items-center gap-4">
        <div className="w-9 h-9 bg-primary text-black border-2 border-black shadow-[3px_3px_0px_#ff2a1f] -skew-x-6 flex items-center justify-center text-sm font-black">
          <span className="skew-x-6">1</span>
        </div>
        Verificación de ID
      </h2>
      <form onSubmit={validateId} className="space-y-6">
        <div className="space-y-4">
          {fields.map((field, idx) => (
            <div key={field.key}>
              <label className="block text-[10px] font-black text-zinc-400 mb-3 uppercase tracking-[0.25em]">
                {field.label}
              </label>
              {field.type === 'select' && Array.isArray(field.options) ? (
                <select
                  value={values[field.key] || ''}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  disabled={loading}
                  className="w-full px-5 py-4 bg-[#070609] border-2 border-white/15 outline-none focus:border-primary focus:shadow-[4px_4px_0px_#ff2a1f] transition-all text-white font-black text-base tracking-wider cursor-pointer"
                >
                  <option value="">-- Selecciona {field.label} --</option>
                  {field.options.map((opt) => {
                    const optVal = typeof opt === 'string' ? opt : opt.value
                    const optLabel = typeof opt === 'string' ? opt : opt.label
                    return (
                      <option key={optVal} value={optVal}>
                        {optLabel}
                      </option>
                    )
                  })}
                </select>
              ) : (
                <div className="relative">
                  <input
                    type="text"
                    inputMode={field.format === 'digits' ? 'numeric' : 'text'}
                    value={values[field.key] || ''}
                    onChange={(e) => handleFieldChange(field.key, e.target.value, field.format)}
                    placeholder={
                      field.format === 'digits' ? 'Ej: 123456789' : `Ingresa ${field.label}`
                    }
                    className="w-full pl-5 pr-12 py-4 bg-[#070609] border-2 border-white/15 outline-none focus:border-primary focus:shadow-[4px_4px_0px_#ff2a1f] transition-all text-white font-black text-lg tracking-wider placeholder:text-zinc-700"
                    disabled={loading}
                  />
                  {idx === 0 && (
                    <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 w-5 h-5" />
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <button
          type="submit"
          className="group w-full inline-flex items-center justify-center gap-3 py-4 bg-primary hover:bg-[#ffc42e] text-black font-black text-sm uppercase tracking-[0.18em] border-2 border-black shadow-[6px_6px_0px_#ff2a1f] hover:shadow-[2px_2px_0px_#ff2a1f] hover:translate-x-1 hover:translate-y-1 transition-all disabled:opacity-50 disabled:hover:shadow-[6px_6px_0px_#ff2a1f] disabled:hover:translate-x-0 disabled:hover:translate-y-0 cursor-pointer disabled:cursor-not-allowed"
          disabled={!allFilled || loading}
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              {statusMessage && <span className="text-xs">{statusMessage}</span>}
            </>
          ) : (
            <>
              <Flame className="w-5 h-5 fill-black group-hover:scale-110 transition-transform" />{' '}
              Buscar Cuenta <ChevronRight className="w-5 h-5 stroke-[3]" />
            </>
          )}
        </button>
      </form>

      {error && (
        <div className="mt-8 p-4 border-2 border-[#ff2a1f] bg-[#ff2a1f]/10 flex items-start gap-4 shadow-[4px_4px_0px_#ff2a1f] animate-in fade-in">
          <XCircle className="w-5 h-5 text-[#ff2a1f] shrink-0 mt-0.5" />
          <p className="text-[11px] font-black text-[#ff6b60] uppercase tracking-widest mt-0.5 leading-relaxed">
            {error}
          </p>
        </div>
      )}

      {nickname && (
        <div className="mt-8 p-5 bg-[#00e5ff]/10 border-2 border-[#00e5ff] shadow-[4px_4px_0px_#00e5ff]/40 flex items-center gap-4 animate-in fade-in slide-in-from-bottom-2">
          {playerMeta?.avatar_url ? (
            <img
              src={playerMeta.avatar_url}
              alt={nickname}
              className="w-12 h-12 object-cover border-2 border-[#00e5ff] shrink-0"
            />
          ) : (
            <div className="bg-[#00e5ff]/15 border border-[#00e5ff]/40 p-2.5 shrink-0">
              <CheckCircle2 className="w-6 h-6 text-[#00e5ff]" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[10px] text-[#00e5ff] font-black uppercase tracking-[0.25em] mb-1">
              Cuenta Validada
            </p>
            <p className="text-xl font-black text-white tracking-tight uppercase truncate">
              {nickname}
            </p>
            {(playerMeta?.level || playerMeta?.region || playerMeta?.clan) && (
              <p className="text-[10px] text-zinc-300 font-mono mt-1">
                {playerMeta.level ? `Nivel ${playerMeta.level}` : ''}
                {playerMeta.region ? ` · Región ${playerMeta.region}` : ''}
                {playerMeta.clan ? ` · Clan ${playerMeta.clan}` : ''}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
