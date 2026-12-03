'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { User, Package, Heart, LogOut, RotateCcw, MapPin, Award, Gift, ListChecks, Trophy, Ruler, Users, MessageCircle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import { useLoyaltySummary } from '@/utils/useLoyaltySummary'
import { useReferral } from '@/utils/useReferral'
import { useChat } from '@/context/ChatContext'

/** Red counter beside a tab: pending friend requests, unread messages. */
function Badge({ count }: { count?: number }) {
  if (!count) return null
  return (
    <span className="ms-auto min-w-[1.25rem] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold leading-5 text-center">
      {count > 99 ? '99+' : count}
    </span>
  )
}

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { logout } = useAuth()
  const { t } = useLanguage()
  const { summary: loyaltySummary } = useLoyaltySummary()
  const { referral } = useReferral()
  const { summary: chatSummary } = useChat()

  const sidebarLinks: { href: string; label: string; icon: typeof User; badge?: number }[] = [
    { href: '/account', label: t('account.myData'), icon: User },
    { href: '/account/orders', label: t('account.myOrders'), icon: Package },
    { href: '/account/addresses', label: t('account.myAddresses'), icon: MapPin },
    { href: '/account/measurements', label: t('measurements.navLabel'), icon: Ruler },
    { href: '/account/friends', label: t('chat.friendsNav'), icon: Users, badge: chatSummary.friend_requests },
    { href: '/chat', label: t('chat.chatNav'), icon: MessageCircle, badge: chatSummary.unread_messages },
    { href: '/account/wishlist', label: t('account.wishlist'), icon: Heart },
    { href: '/account/returns', label: t('account.returns'), icon: RotateCcw },
    // Hidden only once we've confirmed the loyalty program is off — shown by
    // default/while loading so it doesn't flicker in after the page settles.
    ...(loyaltySummary?.is_active === false
      ? []
      : [
          { href: '/account/points', label: t('loyalty.navLabel'), icon: Award },
          { href: '/account/tasks', label: t('loyalty.tasksLink'), icon: ListChecks },
          { href: '/competition', label: t('loyalty.competitionLink'), icon: Trophy },
        ]),
    ...(referral?.is_active === false
      ? []
      : [{ href: '/account/referral', label: t('referral.navLabel'), icon: Gift }]),
  ]

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 md:py-10">
      <h1 className="text-xl md:text-2xl font-bold mb-4 md:mb-6">{t('account.title')}</h1>

      {/* Mobile: horizontal scrollable tabs */}
      <div className="md:hidden mb-4 -mx-4 px-4 overflow-x-auto scrollbar-hide">
        <div className="flex items-center gap-2 w-max">
          {sidebarLinks.map((link) => {
            const active = pathname === link.href
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all border ${
                  active
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
                }`}
              >
                <link.icon className="w-3.5 h-3.5" />
                {link.label}
                <Badge count={link.badge} />
              </Link>
            )
          })}
          <button
            onClick={async () => { await logout(); window.location.href = '/' }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap border border-red-200 text-red-600 bg-white hover:bg-red-50 transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t('account.logout')}
          </button>
        </div>
      </div>

      {/* Desktop: sidebar + content */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <aside className="hidden md:block md:col-span-1">
          <nav className="card p-3 space-y-1 sticky top-24">
            {sidebarLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  pathname === link.href
                    ? 'bg-black text-white'
                    : 'text-text hover:bg-surface-2'
                }`}
              >
                <link.icon className="w-4 h-4" />
                {link.label}
                <Badge count={link.badge} />
              </Link>
            ))}
            <button
              onClick={async () => { await logout(); window.location.href = '/' }}
              className="flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-sm font-medium text-error hover:bg-red-50 transition-all"
            >
              <LogOut className="w-4 h-4" />
              {t('account.logoutFull')}
            </button>
          </nav>
        </aside>

        <main className="md:col-span-3">{children}</main>
      </div>
    </div>
  )
}
