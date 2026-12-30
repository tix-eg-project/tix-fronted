'use client'
import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Phone, Lock, Eye, EyeOff, LogIn, UserPlus } from 'lucide-react'
import { toast } from 'react-toastify'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import GoogleAuthButton from '@/components/GoogleAuthButton'
import EmailVerificationStep from '@/components/EmailVerificationStep'
import { EmailNotVerifiedError, type PendingVerification } from '@/utils/Types/auth'
import { safeRedirect } from '@/utils/helpers'

function LoginForm() {
  const { t, dir } = useLanguage()
  const isRtl = dir === 'rtl'
  // Icon side follows the UI language, not each field's own ltr text
  // direction (email/password stay ltr for readable typing either way).
  const iconSide = isRtl ? 'right-3' : 'left-3'
  const toggleSide = isRtl ? 'left-3' : 'right-3'
  const fieldPadding = isRtl ? 'pr-10 pl-4' : 'pl-10 pr-4'
  const [showPassword, setShowPassword] = useState(false)
  // An account whose email was never confirmed: the API just emailed a fresh
  // code, so the card shows the code screen instead of a dead-end error.
  const [pendingVerification, setPendingVerification] = useState<PendingVerification | null>(null)
  const { login, state: authState } = useAuth()
  const searchParams = useSearchParams()
  const redirectPath = safeRedirect(searchParams.get('redirect'))
  const registerHref = redirectPath === '/' ? '/register' : `/register?redirect=${encodeURIComponent(redirectPath)}`

  // Already signed in (the saved login came back after the page loaded):
  // go straight on to the page that asked, instead of asking again.
  useEffect(() => {
    if (!authState.isLoading && authState.isAuthenticated && !pendingVerification) {
      window.location.replace(redirectPath)
    }
  }, [authState.isLoading, authState.isAuthenticated, pendingVerification, redirectPath])

  // The phone number (Arabic digits too), or the email of an old account.
  const loginSchema = z.object({
    identifier: z
      .string()
      .trim()
      .min(1, t('extras.phoneRequired'))
      .refine((v) => {
        if (v.includes('@')) return z.string().email().safeParse(v).success
        const digits = v.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[^0-9]/g, '')
        return digits.length >= 10 && digits.length <= 15
      }, t('extras.phoneInvalid')),
    password: z.string().min(6, t('auth.passwordMinLength')),
  })
  type LoginForm = z.infer<typeof loginSchema>

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginForm) => {
    try {
      await login(data.identifier, data.password)
      toast.success(t('auth.loginSuccess'))
      window.location.href = redirectPath
    } catch (error: any) {
      if (error instanceof EmailNotVerifiedError) {
        toast.info(t('auth.verifyBeforeLogin'))
        setPendingVerification(error.pending)
        return
      }
      toast.error(error.message || t('auth.loginFailed'))
    }
  }

  if (pendingVerification) {
    return (
      <div className="bg-white rounded-lg border border-border p-8">
        <EmailVerificationStep
          pending={pendingVerification}
          onVerified={() => {
            toast.success(t('auth.welcomeAboard'))
            window.location.href = redirectPath
          }}
          onBack={() => setPendingVerification(null)}
        />
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg border border-border p-8">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold mb-2">{t('extras.phoneNumber')}</label>
          <div className="relative">
            <input
              type="text"
              inputMode="tel"
              autoComplete="username"
              {...register('identifier')}
              placeholder="01xxxxxxxxx"
              className={`input-field text-sm ${fieldPadding} focus:border-dark focus:shadow-none`}
              dir="ltr"
            />
            <Phone className={`absolute ${iconSide} top-1/2 -translate-y-1/2 w-5 h-5 text-text-faint`} />
          </div>
          {errors.identifier ? (
            <p className="text-error text-xs mt-1">{errors.identifier.message}</p>
          ) : (
            <p className="text-text-muted text-[11px] mt-1">{t('extras.loginWithEmailHint')}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">{t('auth.password')}</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              {...register('password')}
              placeholder="••••••••"
              className="input-field text-sm pl-10 pr-10 focus:border-dark focus:shadow-none"
              dir="ltr"
            />
            <Lock className={`absolute ${iconSide} top-1/2 -translate-y-1/2 w-5 h-5 text-text-faint`} />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className={`absolute ${toggleSide} top-1/2 -translate-y-1/2 text-text-faint hover:text-text transition-colors`}
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {errors.password && <p className="text-error text-xs mt-1">{errors.password.message}</p>}
        </div>

        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-text-muted cursor-pointer">
            <input type="checkbox" className="w-4 h-4 rounded accent-dark" />
            {t('auth.rememberMe')}
          </label>
          <Link href="/forgot-password" className="text-sm text-dark hover:underline">
            {t('auth.forgotPassword')}
          </Link>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-11 rounded-lg bg-dark text-white hover:bg-dark-light transition-colors font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? (
            <div className="animate-spin w-5 h-5 border-2 border-white border-t-transparent rounded-full" />
          ) : (
            <>
              <LogIn className="w-5 h-5" />
              {t('auth.loginButton')}
            </>
          )}
        </button>
      </form>

      <div className="flex items-center gap-4 my-6">
        <div className="flex-1 h-px bg-divider" />
        <span className="text-xs text-text-muted">{t('auth.or')}</span>
        <div className="flex-1 h-px bg-divider" />
      </div>

      <GoogleAuthButton onSuccess={() => { window.location.href = redirectPath }} />

      <p className="text-center text-text-muted mt-8">
        {t('auth.noAccount')}{' '}
        <Link href={registerHref} className="text-dark hover:underline font-semibold inline-flex items-center gap-2">
          <UserPlus className="w-4 h-4" />
          {t('auth.createAccount')}
        </Link>
      </p>
    </div>
  )
}

export default function LoginPage() {
  const { t } = useLanguage()

  return (
    <div className="flex flex-col min-h-screen bg-bg">
      <main className="flex-1 flex items-center justify-center py-16 px-4">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="flex justify-center mb-8">
            <Image src="/logo-256.png" alt="Tix" width={64} height={64} priority />
          </div>

          <h1 className="text-3xl font-bold text-center mb-2">{t('auth.loginTitle')}</h1>
          <p className="text-center text-text-muted mb-6">{t('auth.loginSubtitle')}</p>

          <Suspense fallback={<div className="skeleton h-96 rounded-xl" />}>
            <LoginForm />
          </Suspense>
        </div>
      </main>
    </div>
  )
}
