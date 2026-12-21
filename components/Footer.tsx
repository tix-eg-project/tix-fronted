'use client'
import Link from 'next/link'
import { Facebook, Instagram, Youtube, Linkedin, Phone, Mail, MapPin } from "lucide-react"
import { useLanguage } from '@/context/LanguageContext'

// أيقونة تيك توك (مش موجودة في lucide)
function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    </svg>
  )
}

// حسابات تيكس الرسمية (نفس اللينكات موجودة في sameAs في app/layout.tsx)
const SOCIAL_LINKS = [
  { name: "Facebook", href: "https://www.facebook.com/tix.eg.co", Icon: Facebook, hover: "hover:text-[#1877f2]" },
  { name: "Instagram", href: "https://www.instagram.com/tix.egypt", Icon: Instagram, hover: "hover:text-[#e1306c]" },
  { name: "TikTok", href: "https://www.tiktok.com/@tix.egypt.com", Icon: TikTokIcon, hover: "hover:text-[#25f4ee]" },
  { name: "YouTube", href: "https://www.youtube.com/@Tix-eg", Icon: Youtube, hover: "hover:text-[#ff0000]" },
  { name: "LinkedIn", href: "https://www.linkedin.com/company/tix-eg/", Icon: Linkedin, hover: "hover:text-[#0a66c2]" },
]

export default function Footer() {
  const { t } = useLanguage()

  return (
    <footer className="bg-black text-white py-12">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <h3 className="font-bold text-xl mb-4 text-white">TIX</h3>
            <p className="text-sm text-gray-400 mb-4 leading-relaxed">
              {t('footer.tagline')}
            </p>
            <div className="flex items-center gap-2 text-sm text-gray-400 mb-2">
              <Mail className="h-4 w-4" />
              <span dir="ltr">support.tix.eg.com@gmail.com</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <Phone className="h-4 w-4" />
              <span dir="ltr">01070691673</span>
            </div>
          </div>

          <div>
            <h4 className="font-semibold mb-4">{t('footer.quickLinks')}</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>
                <Link href="/" className="hover:text-white transition-colors">
                  {t('footer.home')}
                </Link>
              </li>
              <li>
                <Link href="/products" className="hover:text-white transition-colors">
                  {t('footer.products')}
                </Link>
              </li>
              <li>
                <Link href="/offers" className="hover:text-white transition-colors">
                  {t('footer.offers')}
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  {t('footer.about')}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  {t('footer.contact')}
                </Link>
              </li>
              <li>
                <Link href="/return-policy" className="hover:text-white transition-colors">
                  {t('footer.returnPolicy')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold mb-4">{t('footer.account')}</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>
                <Link href="/login" className="hover:text-white transition-colors">
                  {t('footer.loginOrAccount')}
                </Link>
              </li>
              <li>
                <Link href="/account/orders" className="hover:text-white transition-colors">
                  {t('footer.myOrders')}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">
                  {t('footer.privacyPolicy')}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">
                  {t('footer.termsAndConditions')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold mb-4">{t('footer.followUs')}</h4>
            <div className="flex flex-wrap gap-4">
              {SOCIAL_LINKS.map(({ name, href, Icon, hover }) => (
                <a
                  key={name}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer me"
                  aria-label={name}
                  title={name}
                  className={`${hover} transition-colors`}
                >
                  <Icon className="h-5 w-5" />
                </a>
              ))}
            </div>

          </div>
        </div>

        <div className="border-t border-white/10 mt-12 pt-8 text-center text-sm text-gray-400">
          <p>© {Math.max(new Date().getFullYear(), 2027)} Tix — {t('footer.allRightsReserved')}</p>
        </div>
      </div>
    </footer>
  )
}
