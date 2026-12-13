'use client'

import { Suspense, useTransition, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { AtSign, Eye, EyeOff, Loader2, ArrowLeft } from 'lucide-react'
import { login } from '../actions'
import { PilarLoader } from '@/components/PilarLoader'

function LoginForm() {
  const searchParams = useSearchParams()
  const error = searchParams.get('error')
  const [isPending, startTransition] = useTransition()
  const [localError, setLocalError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLocalError(null)
    const formData = new FormData(e.currentTarget)
    startTransition(async () => {
      try {
        await login(formData)
      } catch (err: unknown) {
        const errorObj = err as { digest?: string; message?: string }
        if (errorObj?.digest?.includes('NEXT_REDIRECT') || errorObj?.message?.includes('NEXT_REDIRECT')) {
          throw err
        }
        console.error('Login error:', err)
        setLocalError('Terjadi kesalahan saat masuk. Silakan coba lagi.')
      }
    })
  }

  const displayError = localError || error

  return (
    <div className="w-full max-w-[960px] bg-white rounded-[32px] shadow-[0_24px_80px_rgba(15,23,42,0.08)] border border-slate-100 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
      {/* Kolom Kiri: Formulir Login */}
      <div className="lg:col-span-6 p-7 sm:p-12 lg:p-14 flex flex-col justify-center">
        {/* Identitas ringkas pada layar seluler agar fokus langsung ke input */}
        <div className="lg:hidden flex items-center gap-2.5 mb-6">
          <span className="w-7 h-7 rounded-full bg-slate-50 border border-slate-200/80 p-0.5 flex items-center justify-center shrink-0">
            <Image
              src="/logo_pilar.svg"
              alt=""
              width={22}
              height={22}
              priority
              className="w-full h-full object-contain rounded-full"
            />
          </span>
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            Pilar Bangsa
          </span>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
            Selamat datang
          </h1>
          <p className="text-sm text-slate-500">
            Silakan masukkan akun pengurus UKM Pilar Bangsa.
          </p>
        </div>

        {displayError && (
          <div
            role="alert"
            className="mt-5 px-4 py-3 rounded-2xl bg-red-50 border border-red-200/80 text-red-700 text-xs sm:text-sm font-medium"
          >
            {displayError}
          </div>
        )}

        <form className="space-y-4 mt-7" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="email" className="sr-only">
              Email Pengurus
            </label>
            <div className="relative">
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                required
                disabled={isPending}
                placeholder="email@pilarbangsa.org"
                className="w-full h-12 pl-5 pr-12 rounded-full bg-[#EEF3FF]/90 hover:bg-[#E7EEFF] focus:bg-white border border-transparent focus:border-[#4F8DF5] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all text-sm text-slate-900 placeholder:text-slate-400 disabled:opacity-60 disabled:cursor-not-allowed"
              />
              <AtSign
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="sr-only">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                enterKeyHint="done"
                required
                disabled={isPending}
                placeholder="Masukkan password"
                className="w-full h-12 pl-5 pr-12 rounded-full bg-[#EEF3FF]/90 hover:bg-[#E7EEFF] focus:bg-white border border-transparent focus:border-[#4F8DF5] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all text-sm text-slate-900 placeholder:text-slate-400 disabled:opacity-60 disabled:cursor-not-allowed"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isPending}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                aria-pressed={showPassword}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-white/70 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                {showPassword ? (
                  <EyeOff size={16} aria-hidden="true" />
                ) : (
                  <Eye size={16} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full h-12 rounded-full bg-gradient-to-r from-[#5EA0FF] to-[#2F7AF8] hover:from-[#4C91FA] hover:to-[#226BE6] disabled:opacity-70 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-[0_12px_26px_rgba(47,122,248,0.28)] transition-all flex items-center justify-center gap-2 cursor-pointer mt-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Memproses...</span>
              </>
            ) : (
              <span>Masuk</span>
            )}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
          <span>UKM Pilar Bangsa &copy; 2026</span>
        </div>
      </div>

      {/* Kolom Kanan: Visual 3D Maskot Digital Pilar Bangsa */}
      <div className="hidden lg:flex lg:col-span-6 relative flex-col justify-between bg-gradient-to-br from-[#FCFDFF] via-[#F4F8FF] to-[#EAF1FF] p-8 border-l border-slate-100/80 overflow-hidden">
        <div className="flex items-center gap-2.5 z-10">
          <span className="w-7 h-7 rounded-full bg-white p-0.5 shadow-xs ring-1 ring-slate-200/80 flex items-center justify-center shrink-0">
            <Image
              src="/logo_pilar.svg"
              alt=""
              width={22}
              height={22}
              priority
              className="w-full h-full object-contain rounded-full"
            />
          </span>
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            Pilar Bangsa
          </span>
        </div>

        <div className="relative flex-1 flex items-center justify-center py-4">
          <Image
            src="/login-mascot-3d.jpg"
            alt="Ilustrasi 3D Maskot Digital UKM Pilar Bangsa"
            width={520}
            height={520}
            priority
            className="w-full max-w-[390px] h-auto object-contain rounded-3xl drop-shadow-[0_24px_38px_rgba(37,99,235,0.12)]"
          />
        </div>

        <div className="flex justify-center z-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/85 backdrop-blur-md border border-slate-200/70 px-3.5 py-1.5 text-[11px] font-medium text-slate-600 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" aria-hidden="true" />
            <span>Digital Office · Portal Pengurus Terpadu</span>
          </span>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F8FC] p-4 sm:p-6">
      <Suspense
        fallback={
          <div className="w-full max-w-[960px] bg-white rounded-[32px] shadow-[0_24px_80px_rgba(15,23,42,0.08)] border border-slate-100 p-10 flex flex-col items-center justify-center min-h-[480px] gap-3">
            <PilarLoader size="sm" label="Memuat formulir login" />
            <p className="text-sm text-slate-500">Memuat formulir...</p>
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  )
}
