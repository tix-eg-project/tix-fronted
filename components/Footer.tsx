'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Phone, Mail, Store, ArrowLeft, Crown } from 'lucide-react'
import api from '@/lib/api'
import { useLanguage } from '@/context/LanguageContext'
import SocialIcon, { SOCIAL_COLORS, SOCIAL_LABELS } from '@/components/SocialIcon'

type SocialLink = { platform: string; url: string }

// Tix's own accounts (the same links are in sameAs in app/layout.tsx). Shown
// until the dashboard's list arrives, and kept if the dashboard has none.
const OFFICIAL_SOCIAL: SocialLink[] = [
  { platform: 'facebook', url: 'https://www.facebook.com/tix.eg.co' },
  { platform: 'instagram', url: 'https://www.instagram.com/tix.egypt' },
  { platform: 'tiktok', url: 'https://www.tiktok.com/@tix.egypt.com' },
  { platform: 'youtube', url: 'https://www.youtube.com/@Tix-eg' },
  { platform: 'linkedin', url: 'https://www.linkedin.com/company/tix-eg/' },
]

// The links change rarely: one request per visit, shared by every page.
let socialCache: SocialLink[] | null = null

function safeUrl(url: string): string | null {
  const u = url.trim()
  if (/^https?:\/\//i.test(u)) return u
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(u)) return `https://${u}`
  return null
}

export default function Footer() {
  const { t, dir } = useLanguage()
  const [social, setSocial] = useState<SocialLink[]>(socialCache ?? OFFICIAL_SOCIAL)

  useEffect(() => {
    if (socialCache) return
    api
      .get('/social-links')
      .then((res) => {
        const list: SocialLink[] = Array.isArray(res.data?.data) ? res.data.data : []
        const fromDashboard = list.filter((l) => l?.platform && safeUrl(String(l.url || '')))
        socialCache = fromDashboard.length > 0 ? fromDashboard : OFFICIAL_SOCIAL
        setSocial(socialCache)
      })
      .catch(() => {})
  }, [])

  return (
    <footer className="bg-black text-white pt-12">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <Link href="/" className="inline-flex items-center gap-2 mb-4">
              <Image src="/logo-256.png" alt="Tix" width={36} height={36} className="invert" />
              <span className="font-bold text-xl text-white">Tix</span>
            </Link>
            <p className="text-sm text-gray-400 mb-4 leading-relaxed">{t('footer.tagline')}</p>
            <div className="flex items-center gap-2 text-sm text-gray-400 mb-2">
              <Mail className="h-4 w-4" />
              <a href="mailto:support.tix.eg.com@gmail.com" dir="ltr" className="hover:text-white">
                support.tix.eg.com@gmail.com
              </a>
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <Phone className="h-4 w-4" />
              <a href="tel:01070691673" dir="ltr" className="hover:text-white">
                01070691673
              </a>
            </div>
          </div>

          <div>
            <h4 className="font-semibold mb-4">{t('footer.quickLinks')}</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>
                <Link href="/" className="hover:text-white transition-colors">{t('footer.home')}</Link>
              </li>
              <li>
                <Link href="/products" className="hover:text-white transition-colors">{t('footer.products')}</Link>
              </li>
              <li>
                <Link href="/offers" className="hover:text-white transition-colors">{t('footer.offers')}</Link>
              </li>
              <li>
                <Link href="/prime" className="hover:text-white transition-colors inline-flex items-center gap-1.5">
                  <Crown className="h-3.5 w-3.5 text-amber-400" />
                  {t('extras.primeNav')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold mb-4">{t('extras.customerService')}</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>
                <Link href="/login" className="hover:text-white transition-colors">{t('footer.loginOrAccount')}</Link>
              </li>
              <li>
                <Link href="/account/orders" className="hover:text-white transition-colors">{t('footer.myOrders')}</Link>
              </li>
              <li>
                <Link href="/return-policy" className="hover:text-white transition-colors">{t('extras.returnPolicy')}</Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">{t('footer.privacyPolicy')}</Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">{t('footer.termsAndConditions')}</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold mb-4">{t('footer.followUs')}</h4>
            {social.length > 0 && (
              <div className="flex flex-wrap gap-2.5">
                {social.map((s) => (
                  <a
                    key={s.platform}
                    href={safeUrl(s.url) ?? '#'}
                    target="_blank"
                    rel="noopener noreferrer me"
                    aria-label={SOCIAL_LABELS[s.platform] ?? s.platform}
                    title={SOCIAL_LABELS[s.platform] ?? s.platform}
                    className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white transition-colors hover:bg-white/20"
                    onMouseEnter={(e) => (e.currentTarget.style.color = SOCIAL_COLORS[s.platform] ?? '#fff')}
                    onMouseLeave={(e) => (e.currentTarget.style.color = '')}
                  >
                    <SocialIcon platform={s.platform} className="h-[18px] w-[18px]" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sell on Tix: at the very bottom, where everyone sees it */}
      <div className="mt-12 border-t border-white/10 bg-gradient-to-l from-zinc-900 via-black to-zinc-900">
        <div className="container mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-center sm:text-start">
            <div className="hidden sm:flex w-11 h-11 rounded-full bg-white text-black items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-lg">{t('extras.sellOnTix')}</p>
              <p className="text-sm text-gray-400">{t('extras.sellOnTixHint')}</p>
            </div>
          </div>
          <Link
            href="/vendor/register"
            className="inline-flex items-center gap-2 bg-white text-black font-bold px-6 h-11 rounded-full hover:bg-gray-200 transition-colors"
          >
            {t('extras.startSelling')}
            <ArrowLeft className={`w-4 h-4 ${dir === 'rtl' ? '' : 'rotate-180'}`} />
          </Link>
        </div>
      </div>

      <div className="border-t border-white/10 py-5 text-center text-sm text-gray-400">
        <p>© {Math.max(new Date().getFullYear(), 2027)} Tix — {t('footer.allRightsReserved')}</p>
      </div>
    </footer>
  )
}
