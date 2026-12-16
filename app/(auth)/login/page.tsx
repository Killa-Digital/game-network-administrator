'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, Crosshair, Eye, EyeOff, Loader2, Mail, UserPlus, XCircle } from 'lucide-react'
import { IconGoogle } from '@/components/IconGoogle'
import Notification from '@/components/Notification'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notify, setNotify] = useState({
    isVisible: false,
    message: '',
    type: 'info' as 'success' | 'error' | 'info',
  })
  const router = useRouter()

  useEffect(() => {
    const checkSuspendedSession = async () => {
      const params = new URLSearchParams(window.location.search)
      if (params.get('error') === 'suspended') {
        await supabase.auth.signOut()
        setNotify({
          isVisible: true,
          message: 'Tu cuenta ha sido suspendida. Contacta con soporte.',
          type: 'error',
        })
        window.history.replaceState({}, '', '/login')
        return
      }

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('status')
          .eq('id', user.id)
          .single()

        if (profile?.status === 'suspended') {
          await supabase.auth.signOut()
          setNotify({
            isVisible: true,
            message: 'Tu cuenta ha sido suspendida. Contacta con soporte.',
            type: 'error',
          })
        }
      }
    }

    checkSuspendedSession()
  }, [])

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error

      if (data.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('status')
          .eq('id', data.user.id)
          .single()

        if (profile?.status === 'suspended') {
          await supabase.auth.signOut()
          setNotify({
            isVisible: true,
            message: 'Tu cuenta ha sido suspendida. Contacta con soporte.',
            type: 'error',
          })
          return
        }
      }

      router.push('/')
    } catch (err: any) {
      setError(err.message || 'Ocurrió un error. Verifica tus credenciales.')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'

    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${baseUrl}/auth/callback`,
      },
    })
  }

  const inputClass =
    'w-full pl-4 pr-12 py-2.5 sm:py-3 bg-[#070609] border-2 border-white/15 outline-none focus:border-primary focus:shadow-[4px_4px_0px_#ff2a1f] text-white font-black text-sm tracking-wide transition-all placeholder:text-zinc-700'

  return (
    <>
      <div className="mb-4 sm:mb-5">
        <div className="inline-flex items-center gap-3 bg-[#120e17] border-2 border-[#ff2a1f] px-3.5 py-1 mb-2.5 sm:mb-3 -skew-x-12 shadow-[4px_4px_0px_#ff2a1f]">
          <span className="skew-x-12 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.25em] text-white">
            <Crosshair
              className="w-3.5 h-3.5 text-primary animate-spin"
              style={{ animationDuration: '8s' }}
            />
            ACCESO — <span className="text-primary">RESTRINGIDO</span>
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-white text-center uppercase tracking-tighter leading-[0.9] drop-shadow-[4px_4px_0px_#000000]">
          INICIO DE
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#ff2a1f] via-[#ff6b00] to-[#ffb703]">
            {' '}
            SESIÓN
          </span>
        </h1>
      </div>

      <button
        onClick={handleGoogleLogin}
        className="w-full mb-4 sm:mb-5 py-2.5 sm:py-3 bg-[#070609] border-2 border-white/20 text-white font-black text-xs uppercase tracking-[0.18em] shadow-[4px_4px_0px_#1f1a29] hover:bg-white hover:text-black hover:border-black hover:shadow-[4px_4px_0px_#ff2a1f] hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center gap-3 group cursor-pointer"
      >
        <IconGoogle /> AUTENTICAR CON GOOGLE
      </button>

      <div className="flex items-center gap-4 mb-4 sm:mb-5">
        <div className="flex-1 h-0.5 bg-white/10" />
        <span className="text-[9px] text-zinc-500 font-black uppercase tracking-[0.3em]">
          Credenciales
        </span>
        <div className="flex-1 h-0.5 bg-white/10" />
      </div>

      <form onSubmit={handleEmailAuth} className="space-y-3 sm:space-y-3.5">
        <div>
          <label className="block text-[10px] font-black text-zinc-400 mb-1.5 uppercase tracking-[0.25em]">
            CORREO ELECTRÓNICO
          </label>
          <div className="relative">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@ejemplo.com"
              className={inputClass}
            />
            <Mail className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 w-4 h-4 pointer-events-none" />
          </div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label className="block text-[10px] font-black text-zinc-400 uppercase tracking-[0.25em]">
              CONTRASEÑA DE ACCESO
            </label>
            <Link
              href="/recuperar-contrasena"
              className="text-[9px] font-black text-zinc-500 hover:text-primary transition-colors uppercase tracking-widest"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-primary transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-2.5 border-2 border-[#ff2a1f] bg-[#ff2a1f]/10 shadow-[4px_4px_0px_#ff2a1f] flex items-start gap-3">
            <XCircle className="w-4 h-4 text-[#ff2a1f] shrink-0 mt-0.5" />
            <p className="text-[10px] font-black text-[#ff6b60] uppercase tracking-widest leading-relaxed">
              {error}
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="group w-full mt-1 py-3 sm:py-3.5 bg-primary hover:bg-[#ffc42e] text-black font-black text-sm uppercase tracking-[0.18em] border-2 border-black shadow-[6px_6px_0px_#ff2a1f] hover:shadow-[2px_2px_0px_#ff2a1f] hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:hover:shadow-[6px_6px_0px_#ff2a1f] disabled:hover:translate-x-0 disabled:hover:translate-y-0 cursor-pointer disabled:cursor-not-allowed"
        >
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              ACCEDER A LA TIENDA
              <ArrowRight className="w-4 h-4 stroke-[3] group-hover:translate-x-1 transition-transform" />
            </>
          )}
        </button>
      </form>

      <div className="-mx-5 -mb-5 sm:-mx-6 sm:-mb-6 md:-mx-7 md:-mb-7 mt-5 bg-[#0a080d] p-3.5 border-t-2 border-white/10 flex flex-col items-center justify-center">
        <Link
          href="/register"
          className="text-[10px] font-black text-zinc-400 hover:text-primary transition-colors uppercase tracking-[0.22em] flex items-center gap-2 cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5 text-[#ff2a1f]" />[ ¿NO TIENES CUENTA?{' '}
          <span className="text-[#ffb703]">REGÍSTRATE</span> ]
        </Link>
      </div>

      <Notification
        isVisible={notify.isVisible}
        message={notify.message}
        type={notify.type}
        onClose={() => setNotify((prev) => ({ ...prev, isVisible: false }))}
      />
    </>
  )
}
