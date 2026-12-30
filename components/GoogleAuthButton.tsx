'use client'
import { GoogleLogin } from '@react-oauth/google'
import GoogleAuthProvider from '@/components/GoogleAuthProvider'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import { toast } from 'react-toastify'
import { useEffect, useRef, useState } from 'react'

interface Props {
  onSuccess?: () => void
}

export default function GoogleAuthButton({ onSuccess }: Props) {
  const { loginWithGoogle } = useAuth()
  const { t } = useLanguage()
  const [loading, setLoading] = useState(false)
  // Google draws the button at a fixed pixel width (200 to 400) and adds about
  // 10px on each side. A fixed 400 made a 420px frame on a 390px phone, and the
  // whole login page slid sideways. Measure the box and fit the button inside it.
  const boxRef = useRef<HTMLDivElement>(null)
  const [boxWidth, setBoxWidth] = useState(0)

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const measure = () => setBoxWidth(Math.floor(box.clientWidth))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [loading])

  const buttonWidth = Math.max(200, Math.min(400, boxWidth - 20))

  const handleSuccess = async (credential: string) => {
    setLoading(true)
    try {
      await loginWithGoogle(credential)
      toast.success(t('auth.loginSuccess'))
      if (onSuccess) {
        // full reload ensures cookie is sent with the next request (fixes Mac/Safari)
        setTimeout(() => { onSuccess() }, 100)
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : t('auth.googleLoginFailed')
      toast.error(message)
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="w-full h-11 rounded-lg border border-border bg-white flex items-center justify-center">
        <div className="animate-spin w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <div ref={boxRef} className="w-full min-h-11 flex justify-center overflow-hidden">
      {boxWidth > 0 && (
      <GoogleAuthProvider>
      <GoogleLogin
        onSuccess={(credentialResponse) => {
          if (credentialResponse.credential) {
            handleSuccess(credentialResponse.credential)
          }
        }}
        onError={() => toast.error(t('auth.googleLoginFailed'))}
        text="signin_with"
        shape="rectangular"
        size="large"
        width={String(buttonWidth)}
      />
      </GoogleAuthProvider>
      )}
    </div>
  )
}
