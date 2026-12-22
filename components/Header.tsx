'use client'
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter, usePathname } from 'next/navigation'
import { useCart } from '@/context/CartContext'
import { useWishlist } from '@/context/WishlistContext'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import {
  Search, ShoppingCart, User, Menu, X, Heart,
  ChevronDown, LogOut, Package, UserCircle, Award, MessageCircle, Gift, Clock, Crown
} from 'lucide-react'
import { useChat } from '@/context/ChatContext'
import api from '@/lib/api'
import { formatCurrency, generateSlug, getProductImage, t as tApi } from '@/utils/helpers'
import { useLoyaltySummary } from '@/utils/useLoyaltySummary'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import CategoryBar from './CategoryBar'
import LanguageSwitcher from './LanguageSwitcher'
import VoiceSearchButton from './VoiceSearchButton'

export default function Header() {
  const { lang, t } = useLanguage()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [didYouMean, setDidYouMean] = useState<string | null>(null)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const { state: cartState } = useCart()
  const { items: wishlistItems } = useWishlist()
  const { state: authState, logout } = useAuth()
  const { summary: loyaltySummary } = useLoyaltySummary()
  const { summary: chatSummary, config: chatConfig } = useChat()
  const chatBadge = chatSummary.unread_messages + chatSummary.friend_requests
  const router = useRouter()
  const pathname = usePathname()
  const searchRef = useRef<HTMLDivElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSearchResults(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Debounced search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([])
      setDidYouMean(null)
      return
    }
    const timer = setTimeout(async () => {
      try {
        const response = await api.get(`/search`, { params: { q: searchQuery, per_page: 8 } })
        if (response.data.status) {
          setSearchResults(response.data.data || [])
          setDidYouMean(response.data.did_you_mean || null)
          setShowSearchResults(true)
        }
      } catch {
        setSearchResults([])
        setDidYouMean(null)
      }
    }, 350)
    return () => clearTimeout(timer)
  }, [searchQuery])

  const handleSearchSelect = (id: number | string, name?: any) => {
    setSearchQuery('')
    setSearchResults([])
    setShowSearchResults(false)
    const slug = generateSlug(tApi(name, lang))
    router.push(slug ? `/product/${id}/${slug}` : `/product/${id}`)
  }

  const handleSearchAll = (override?: string) => {
    const q = (typeof override === 'string' ? override : searchQuery).trim()
    if (!q) return
    setShowSearchResults(false)
    router.push(`/products?q=${encodeURIComponent(q)}`)
  }

  // Spoken words fill the box as they come; the search runs when the speaker stops.
  const voice = (
    <VoiceSearchButton
      className="absolute start-0 top-0 h-full px-3"
      onText={(text) => setSearchQuery(text)}
      onFinal={(text) => {
        setSearchQuery(text)
        handleSearchAll(text)
      }}
    />
  )

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSearchAll()
  }

  const handleLogout = async () => {
    await logout()
    setUserMenuOpen(false)
    router.push('/')
  }

  const navLinks = [
    { href: '/', label: t('header.home') },
    { href: '/products', label: t('header.products') },
    { href: '/offers', label: t('header.offers') },
  ]

  const isAuthPage = pathname === '/login' || pathname === '/register' || pathname === '/forgot-password'
  if (isAuthPage) return null

  return (
    <header className="bg-white text-black border-b border-gray-200">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between py-4 gap-4">
          {/* Logo on the left */}
          <Link href="/" className="flex items-center gap-2 flex-shrink-0" aria-label="Tix">
            <Image src="/logo-256.png" alt="Tix" width={36} height={36} priority />
            <span className="text-2xl font-bold text-black hidden sm:inline">Tix</span>
          </Link>

          {/* Search Bar in the middle */}
          <div ref={searchRef} className="hidden md:flex flex-1 max-w-xl relative">
            <div className="relative w-full">
              <Input
                type="search"
                placeholder={t('header.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="w-full bg-white border border-gray-400 text-black placeholder:text-gray-500 ps-10 pe-10 focus-visible:border-black focus-visible:ring-0"
              />
              {voice}
              <button
                onClick={() => handleSearchAll()}
                aria-label={t('common.search')}
                className="absolute end-0 top-0 h-full px-3 flex items-center hover:text-black text-gray-600 transition-colors"
              >
                <Search className="h-4 w-4" />
              </button>
            </div>
            {/* Search Results Dropdown */}
            {showSearchResults && searchQuery && (
              <div className="absolute top-full mt-2 w-full z-50 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
                {didYouMean && (
                  <button
                    onClick={() => setSearchQuery(didYouMean)}
                    className="w-full text-start px-4 py-2 text-xs text-gray-600 bg-amber-50 border-b border-amber-100 hover:bg-amber-100"
                  >
                    {t('extras.didYouMean')}: <span className="font-bold text-black">{didYouMean}</span>؟
                  </button>
                )}
                <div className="max-h-96 overflow-y-auto">
                  {searchResults.length > 0 ? (
                    searchResults.map((item: any) => (
                      <button
                        key={item.id}
                        onClick={() => handleSearchSelect(item.id, item.name)}
                        className="w-full text-start px-3 py-2 flex items-center gap-3 hover:bg-gray-100 transition-colors border-b border-gray-100 last:border-0"
                      >
                        <span className="relative w-11 h-11 shrink-0 rounded-md bg-gray-50 overflow-hidden border border-gray-100">
                          <Image src={getProductImage(item)} alt="" fill sizes="44px" className="object-contain p-0.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm text-gray-900 truncate">{tApi(item.name, lang)}</span>
                          {(item.subcategory?.name || item.category?.name) && (
                            <span className="block text-[11px] text-gray-500 truncate">
                              {t('extras.searchIn')} {tApi(item.subcategory?.name || item.category?.name, lang)}
                            </span>
                          )}
                        </span>
                        {Number(item.price_after ?? item.price) > 0 && (
                          <span className="text-xs font-bold text-gray-900 shrink-0">{formatCurrency(Number(item.price_after ?? item.price))}</span>
                        )}
                      </button>
                    ))
                  ) : (
                    <div className="px-4 py-4 text-center text-sm text-gray-500">
                      {t('common.noResults')}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => handleSearchAll()}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-black hover:bg-gray-900 transition-colors border-t border-gray-200"
                >
                  <Search className="w-4 h-4" />
                  {t('header.viewAllResults', { query: searchQuery })}
                </button>
              </div>
            )}
          </div>

          {/* Right side icons */}
          <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
            {authState.isAuthenticated ? (
              <div ref={userMenuRef} className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  aria-label={t('header.myAccount')}
                  aria-expanded={userMenuOpen}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  {authState.user?.image_url || authState.user?.image ? (
                    <img
                      src={authState.user.image_url ?? authState.user.image ?? undefined}
                      alt={authState.user.name}
                      className="h-8 w-8 rounded-full object-cover border border-gray-200 flex-shrink-0"
                    />
                  ) : (
                    <User className="h-5 w-5" />
                  )}
                  <span className="text-sm font-semibold hidden sm:inline">
                    {authState.user?.username || authState.user?.name}
                  </span>
                  <ChevronDown className="h-4 w-4 hidden md:block" />
                </button>
                {userMenuOpen && (
                  <div className="absolute top-full start-0 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg z-50 min-w-48 overflow-hidden">
                    <div className="px-4 py-3 border-b border-gray-100">
                      <div className="flex items-center gap-2 mb-1">
                        {authState.user?.image_url || authState.user?.image ? (
                          <img
                            src={authState.user.image_url ?? authState.user.image ?? undefined}
                            alt={authState.user.name}
                            className="h-8 w-8 rounded-full object-cover border border-gray-200 flex-shrink-0"
                          />
                        ) : null}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">
                            {authState.user?.username || authState.user?.name}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-gray-500 truncate" dir="ltr">{authState.user?.email}</p>
                    </div>
                    <Link href="/account" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-100">
                      <UserCircle className="h-4 w-4" />
                      {t('header.myAccount')}
                    </Link>
                    <Link href="/account/orders" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-100">
                      <Package className="h-4 w-4" />
                      {t('header.myOrders')}
                    </Link>
                    {loyaltySummary?.is_active !== false && (
                      <Link href="/account/points" onClick={() => setUserMenuOpen(false)} className="flex items-center justify-between gap-2 px-4 py-2 text-sm hover:bg-gray-100">
                        <span className="flex items-center gap-2">
                          <Award className="h-4 w-4" />
                          {t('loyalty.navLabel')}
                        </span>
                        {loyaltySummary && (
                          <span className="text-xs font-semibold text-gray-500">
                            {loyaltySummary.available_balance ?? loyaltySummary.balance}
                            {(loyaltySummary.pending_points ?? 0) > 0 && (
                              <span className="text-amber-600"> (+{loyaltySummary.pending_points})</span>
                            )}
                          </span>
                        )}
                      </Link>
                    )}
                    <Link href="/prime" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-100">
                      <Crown className="h-4 w-4 text-amber-500" />
                      {t('extras.primeNav')}
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="w-full text-start px-4 py-2 text-sm hover:bg-gray-100 flex items-center gap-2 text-red-600 border-top border-gray-100"
                    >
                      <LogOut className="h-4 w-4" />
                      {t('header.logout')}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Button asChild variant="ghost" size="icon" className="text-black hover:bg-gray-100">
                <Link href="/login" aria-label={t('header.login')} title={t('header.login')}>
                  <User className="h-5 w-5" />
                </Link>
              </Button>
            )}
            {authState.isAuthenticated && loyaltySummary?.is_active !== false && (
              <Link
                href="/account/points"
                aria-label={t('loyalty.navLabel')}
                title={t('loyalty.navLabel')}
                className="flex items-center gap-1.5 rounded-full border border-gray-200 px-2.5 py-1.5 text-sm font-semibold text-gray-700 hover:border-black hover:text-black transition-colors"
              >
                <Award className="h-5 w-5 shrink-0 text-red-600" />
                <span className="hidden sm:inline whitespace-nowrap">{t('loyalty.navLabel')}</span>
                {loyaltySummary && (
                  <span className="hidden sm:inline rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold leading-none text-gray-600">
                    {loyaltySummary.available_balance ?? loyaltySummary.balance}
                  </span>
                )}
                {/* Earned but still in the return window: without this the
                    chip read 0 right after a delivery and looked like nothing came. */}
                {(loyaltySummary?.pending_points ?? 0) > 0 && (
                  <span
                    className="hidden sm:inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-700"
                    title={t('loyalty.pendingLabel', { points: loyaltySummary!.pending_points })}
                  >
                    <Clock className="h-2.5 w-2.5" />+{loyaltySummary!.pending_points}
                  </span>
                )}
              </Link>
            )}
            {/* Customer chat: only once /chat/config answered (customers, not vendors). */}
            {authState.isAuthenticated && chatConfig && (
              <Button asChild variant="ghost" size="icon" className="text-black hover:bg-gray-100 relative">
                <Link href="/chat" aria-label={t('chat.chatNav')} title={t('chat.chatNav')}>
                  <MessageCircle className="h-5 w-5" />
                  {chatBadge > 0 && (
                    <span className="absolute -top-1 -end-1 bg-red-600 text-white text-[10px] font-bold rounded-full h-4 min-w-4 px-1 flex items-center justify-center">
                      {chatBadge > 99 ? '99+' : chatBadge}
                    </span>
                  )}
                </Link>
              </Button>
            )}
            <Button asChild variant="ghost" size="icon" className="text-black hover:bg-gray-100 relative">
              <Link href="/wishlist" aria-label={t('account.wishlist')} title={t('account.wishlist')}>
                <Heart className="h-5 w-5" />
                {wishlistItems.length > 0 && (
                  <span className="absolute -top-1 -end-1 bg-red-600 text-white text-[10px] font-bold rounded-full h-4 w-4 flex items-center justify-center">
                    {wishlistItems.length > 99 ? '99+' : wishlistItems.length}
                  </span>
                )}
              </Link>
            </Button>
            <Button asChild variant="ghost" size="icon" className="text-black hover:bg-gray-100 relative">
              <Link href="/cart" aria-label={t('checkout.stepCart')} title={t('checkout.stepCart')}>
                <ShoppingCart className="h-5 w-5" />
                {cartState.count > 0 && (
                  <span className="absolute -top-1 -end-1 bg-red-600 text-white text-[10px] font-bold rounded-full h-4 w-4 flex items-center justify-center">
                    {cartState.count > 99 ? '99+' : cartState.count}
                  </span>
                )}
                {/* A friend sent a cart to pay: a gift dot on the other corner. */}
                {(chatSummary.shared_carts ?? 0) > 0 && (
                  <span
                    className="absolute -top-1 -start-1 bg-amber-500 text-white rounded-full h-4 w-4 flex items-center justify-center"
                    title={t('sharedCart.incomingTitle')}
                  >
                    <Gift className="h-2.5 w-2.5" />
                  </span>
                )}
              </Link>
            </Button>
            <LanguageSwitcher />
          </div>
        </div>

        {/* Mobile Search */}
        <div className="md:hidden pb-4">
          <div className="relative">
            <Input
              type="search"
              placeholder={t('header.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              className="w-full bg-white border border-gray-300 ps-10 pe-10 focus-visible:border-black focus-visible:ring-0"
            />
            {voice}
            <button
              onClick={() => handleSearchAll()}
              aria-label={t('common.search')}
              className="absolute end-0 top-0 h-full px-3 flex items-center text-gray-500 hover:text-black transition-colors"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
      <CategoryBar />
    </header>
  )
}



