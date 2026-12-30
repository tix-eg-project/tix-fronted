"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  CreditCard,
  Truck,
  ShoppingBag,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Search,
  Plus,
  Home,
  Briefcase,
  Star,
  Pencil,
  Gift,
  AlertCircle,
  Phone,
} from "lucide-react";
import { toast } from "react-toastify";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useLanguage } from "@/context/LanguageContext";
import { useLoyaltySummary } from "@/utils/useLoyaltySummary";
import { useReferral } from "@/utils/useReferral";
import CheckoutMeasurementsCard from "@/components/CheckoutMeasurementsCard";
import ChatAvatar from "@/components/chat/ChatAvatar";
import { formatCurrency, t as tApi } from "@/utils/helpers";
import type { ShippingCity, PaymentMethod, CartSummary } from "@/utils/Types/common";
import type { LoyaltyCheckoutPreview } from "@/utils/Types/loyalty";
import type { ReferralCheckResult } from "@/utils/Types/referral";
import { SHARED_CART_HEADER, SHARED_CART_UNAVAILABLE, type SharedCart } from "@/utils/Types/sharedCart";

interface SavedAddress {
  id: number;
  label: string;
  name: string;
  phone: string;
  city_id?: number | null;
  city_name?: string | null;
  address: string;
  is_default: boolean;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { state: authState } = useAuth();
  const { refreshCart } = useCart();
  const { t, lang } = useLanguage();
  const { summary: loyaltySummary } = useLoyaltySummary();
  const [loyaltyPreview, setLoyaltyPreview] = useState<LoyaltyCheckoutPreview | null>(null);
  const { referral } = useReferral();
  const [referralCode, setReferralCode] = useState("");
  const [referralCheck, setReferralCheck] = useState<(ReferralCheckResult & { message?: string }) | null>(null);
  const [checkingReferral, setCheckingReferral] = useState(false);
  // What a valid friend code takes off the shipping; the order total does the same.
  const referralSaving = referralCheck?.valid ? Math.max(0, Number(referralCheck.shipping_discount) || 0) : 0;
  const [paymentMethod, setPaymentMethod] = useState<string | number>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({ address: "", phone: "", order_note: "" });

  // Saved addresses
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);

  // City dropdown
  const [cities, setCities] = useState<ShippingCity[]>([]);
  const [selectedCity, setSelectedCity] = useState<ShippingCity | null>(null);
  const [cityOpen, setCityOpen] = useState(false);
  const [citySearch, setCitySearch] = useState("");
  const cityRef = useRef<HTMLDivElement>(null);

  // Summary & payment methods
  const [summary, setSummary] = useState<CartSummary | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);

  // /checkout?shared=ID: paying a cart a friend sent. Every cart call carries
  // the X-Shared-Cart header so the backend works on that cart, not mine.
  // Read from the URL after mount (useSearchParams would need a Suspense
  // boundary around the whole page).
  const [sharedId, setSharedId] = useState<number | null>(null);
  const [modeReady, setModeReady] = useState(false);
  const [sharedCart, setSharedCart] = useState<SharedCart | null>(null);
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("shared");
    const id = raw && /^\d+$/.test(raw) ? Number(raw) : null;
    setSharedId(id);
    setModeReady(true);
  }, []);
  const cartCfg = useMemo(
    () => (sharedId ? { headers: { [SHARED_CART_HEADER]: String(sharedId) } } : {}),
    [sharedId],
  );
  // Ships to the friend who sent it: their address, fixed when they shared.
  const shipsToSender = sharedCart?.ship_to === "sender";

  const leaveSharedCart = (message?: string) => {
    toast.error(message || t("sharedCart.notAvailable"));
    router.replace("/cart");
  };

  // Auth redirect
  useEffect(() => {
    if (!authState.isLoading && !authState.isAuthenticated) {
      window.location.href = "/login?redirect=/checkout";
    }
  }, [authState.isLoading, authState.isAuthenticated]);

  // Fetch initial data
  useEffect(() => {
    if (!authState.isAuthenticated || !modeReady) return;

    const fetchData = async () => {
      let shared: SharedCart | null = null;
      if (sharedId) {
        try {
          const res = await api.get(`/shared-carts/${sharedId}`);
          shared = res.data?.data ?? null;
        } catch {
          shared = null;
        }
        if (!shared || shared.status !== "pending" || shared.direction !== "incoming") {
          leaveSharedCart();
          return;
        }
        setSharedCart(shared);
      }

      try {
        const [summaryRes, pmRes, citiesRes, addressesRes, contactRes] = await Promise.all([
          api.get("/summary", cartCfg),
          api.get("/payment-methods"),
          api.get("/cities/1").catch(() => null),
          api.get("/addresses").catch(() => null),
          api.get("/contact").catch(() => null),
        ]);

        if (summaryRes.data.status) setSummary(summaryRes.data.data);

        if (pmRes.data.status && Array.isArray(pmRes.data.data)) {
          setPaymentMethods(pmRes.data.data);
          if (pmRes.data.data.length > 0) setPaymentMethod(pmRes.data.data[0].id);
        }

        const citiesList: ShippingCity[] = citiesRes?.data?.status
          ? (Array.isArray(citiesRes.data.data) ? citiesRes.data.data : [])
          : [];
        setCities(citiesList);
        if (!citiesRes) toast.error(t("checkout.citiesLoadError"));

        const addrs: SavedAddress[] = Array.isArray(addressesRes?.data?.data)
          ? addressesRes.data.data
          : [];
        setSavedAddresses(addrs);

        // Ships to the sender: no address to pick, and the backend prices
        // shipping on the sender's governorate on its own.
        if (shared?.ship_to === "sender") return;

        if (addrs.length > 0) {
          const def = addrs.find((a) => a.is_default) || addrs[0];
          applyAddress(def, citiesList);
        } else {
          // fallback to saved contact
          setShowNewForm(true);
          if (contactRes?.data?.status && contactRes.data.data) {
            const saved = contactRes.data.data;
            setFormData((prev) => ({
              address: saved.address || prev.address,
              phone: saved.phone || prev.phone,
              order_note: saved.order_note || prev.order_note,
            }));
          }
        }
      } catch (error: any) {
        if (error?.response?.data?.errors?.code === SHARED_CART_UNAVAILABLE) {
          leaveSharedCart(error.response.data.message);
          return;
        }
        toast.error(t("checkout.loadError"));
      }
    };
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState.isAuthenticated, modeReady]);

  // Loyalty checkout preview — fully automatic (the system reads points
  // straight from cart contents now), re-checked whenever the cart total
  // shifts (e.g. summary refresh via updateSummaryCity).
  useEffect(() => {
    if (!authState.isAuthenticated || !loyaltySummary?.is_active || !modeReady) return;
    api
      .get("/loyalty/checkout-preview", cartCfg)
      .then((res) => {
        if (res.data.status) setLoyaltyPreview(res.data.data);
      })
      .catch(() => {
        // Silent — loyalty preview is supplementary, checkout still works without it
      });
  }, [authState.isAuthenticated, loyaltySummary?.is_active, summary?.total, modeReady, cartCfg]);

  // Referral code check — debounced so a mistyped code is caught before
  // checkout instead of silently falling back to paid shipping (step 3 in
  // the referral flow is required, not optional, per the API docs).
  useEffect(() => {
    const code = referralCode.trim();
    if (!authState.isAuthenticated || !referral?.is_active || !code) {
      setReferralCheck(null);
      setCheckingReferral(false);
      return;
    }
    setCheckingReferral(true);
    const timer = setTimeout(() => {
      api
        .get("/referral/check", { params: { code } })
        .then((res) => {
          if (res.data.status) {
            setReferralCheck({ ...res.data.data, message: res.data.message });
          }
        })
        .catch(() => setReferralCheck(null))
        .finally(() => setCheckingReferral(false));
    }, 500);
    return () => clearTimeout(timer);
    // The shipping (and so the discount) changes with the governorate.
  }, [authState.isAuthenticated, referral?.is_active, referralCode, summary?.shipping_zone?.price, summary?.total]);

  // Close city dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (cityRef.current && !cityRef.current.contains(e.target as Node)) setCityOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  function applyAddress(addr: SavedAddress, citiesList?: ShippingCity[]) {
    setSelectedAddressId(addr.id);
    setShowNewForm(false);
    setFormData((prev) => ({
      ...prev,
      address: addr.address,
      phone: addr.phone,
    }));
    const list = citiesList || cities;
    if (addr.city_id && list.length > 0) {
      const city = list.find((c) => Number(c.id) === Number(addr.city_id));
      if (city) {
        setSelectedCity(city);
        updateSummaryCity(Number(city.id));
      }
    }
  }

  function handleSelectAddress(addr: SavedAddress) {
    applyAddress(addr);
  }

  function handleShowNewForm() {
    setSelectedAddressId(null);
    setShowNewForm(true);
    setFormData({ address: "", phone: "", order_note: "" });
    setSelectedCity(null);
  }

  const updateSummaryCity = async (cityId: number) => {
    try {
      const fd = new FormData();
      fd.append("city_id", String(cityId));
      const res = await api.post("/summary", fd, cartCfg);
      if (res.data.status) setSummary(res.data.data);
    } catch (error: any) {
      if (error?.response?.data?.errors?.code === SHARED_CART_UNAVAILABLE) {
        leaveSharedCart(error.response.data.message);
        return;
      }
      const cityError = error.response?.data?.errors?.city_id?.[0];
      if (cityError) toast.error(cityError);
    }
  };

  const handleCitySelect = (city: ShippingCity) => {
    if (city.shipping_price == null) return;
    setSelectedCity(city);
    setCityOpen(false);
    setCitySearch("");
    updateSummaryCity(Number(city.id));
  };


  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === "phone") {
      setFormData((prev) => ({ ...prev, [name]: value.replace(/[^0-9]/g, "") }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (sharedId && !sharedCart) return;
    if (!shipsToSender) {
      if (!selectedCity && selectedAddressId === null) { toast.error(t("checkout.selectCity")); return; }
      if (selectedAddressId === null && (!formData.address.trim() || !formData.phone.trim())) {
        toast.error(t("checkout.fillAddressPhone"));
        return;
      }
    }

    setIsSubmitting(true);
    try {
      // The sender's address is not mine: don't save it as my contact.
      if (!shipsToSender) {
        await api.post("/contact", {
          address: formData.address,
          phone: formData.phone,
          order_note: formData.order_note,
        });
      }

      const fd = new FormData();
      fd.append("payment_method_id", String(paymentMethod));
      if (selectedAddressId && !shipsToSender) fd.append("address_id", String(selectedAddressId));
      if (shipsToSender && formData.order_note.trim()) fd.append("notes", formData.order_note.trim());
      if (referralCode.trim()) fd.append("referral_code", referralCode.trim());
      const checkoutRes = await api.post("/checkout", fd, cartCfg);

      if (checkoutRes.data.status) {
        const { redirect_url, total, loyalty_points_used, referral_applied, shipping_saved } =
          checkoutRes.data.data || {};
        await refreshCart();
        if (redirect_url && redirect_url.trim()) {
          window.location.href = redirect_url;
        } else {
          toast.success(
            total != null
              ? `${t("checkout.orderSuccess")} — ${t("checkout.total")}: ${formatCurrency(total)}`
              : t("checkout.orderSuccess"),
          );
          if (loyalty_points_used > 0) {
            toast.success(`${t("loyalty.orderPointsUsedLabel")}: ${loyalty_points_used}`);
          }
          if (referral_applied && shipping_saved > 0) {
            toast.success(`${t("referral.shippingSavedLabel")}: ${formatCurrency(shipping_saved)}`);
          }
          setTimeout(() => router.push("/account/orders"), 1500);
        }
      } else {
        toast.error(checkoutRes.data.message || t("checkout.orderError"));
      }
    } catch (error: any) {
      if (error?.response?.data?.errors?.code === SHARED_CART_UNAVAILABLE) {
        leaveSharedCart(error.response.data.message);
        return;
      }
      const cityError = error.response?.data?.errors?.city_id?.[0];
      const loyaltyError = error.response?.data?.errors?.loyalty_points?.[0];
      toast.error(cityError || loyaltyError || error.response?.data?.message || t("checkout.orderErrorGeneric"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredCities = cities.filter((c) =>
    tApi(c.name, lang).toLowerCase().includes(citySearch.toLowerCase()),
  );

  const hasNewAddress = !!selectedCity && !!formData.address.trim() && !!formData.phone.trim();
  const canSubmit = sharedId
    ? !!sharedCart && (shipsToSender || selectedAddressId !== null || hasNewAddress) && !!paymentMethod
    : (selectedAddressId !== null || hasNewAddress) && paymentMethod;

  if (authState.isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 flex justify-center">
        <div className="animate-spin w-8 h-8 border-3 border-black border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 md:py-10">
      <h1 className="text-xl md:text-2xl font-bold mb-6">{t("checkout.title")}</h1>

      {sharedCart && (
        <div className="mb-6 rounded-2xl border-2 border-amber-200 bg-amber-50/70 p-4 flex items-start gap-3">
          <ChatAvatar person={sharedCart.user} size={44} />
          <div className="flex-1 min-w-0">
            <p className="font-bold">{t("sharedCart.checkoutBanner", { name: sharedCart.user.name })}</p>
            <p className="text-xs text-gray-600 mt-0.5">{t("sharedCart.checkoutBannerHint")}</p>
            {sharedCart.note && (
              <p className="text-sm mt-2 bg-white rounded-lg px-3 py-2 border border-amber-100" dir="auto">
                {sharedCart.note}
              </p>
            )}
            {sharedCart.items.length > 0 && (
              <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
                {sharedCart.items.map((item) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={item.id}
                    src={item.product.variant_item?.image || item.product.images?.[0] || "/product-placeholder.jpg"}
                    alt={item.product.name}
                    title={`${item.product.name} × ${item.quantity}`}
                    className="w-12 h-12 rounded-lg object-cover bg-white border border-amber-100 shrink-0"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Steps */}
      <div className="flex items-center justify-center gap-2 md:gap-4 mb-8">
        {[
          { icon: ShoppingBag, label: t("checkout.stepCart"), done: true },
          { icon: MapPin, label: t("checkout.stepShipping"), done: true },
          { icon: CreditCard, label: t("checkout.stepPayment"), done: false },
        ].map((step, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${
              step.done ? "bg-success/10 text-success" : "bg-surface-2 text-text-muted"
            }`}>
              {step.done ? <CheckCircle className="w-3.5 h-3.5" /> : <step.icon className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{step.label}</span>
            </div>
            {i < 2 && <div className="w-8 h-px bg-border" />}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <div className="lg:col-span-2">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Shipping */}
            <div className="card p-5">
              <h3 className="font-bold flex items-center gap-2 mb-4">
                <MapPin className="w-5 h-5 text-black" />
                {t("checkout.shippingInfo")}
              </h3>

              {/* Shared cart shipping to the friend who sent it: their address, read-only */}
              {shipsToSender && sharedCart?.ship && (
                <div className="mb-5 rounded-xl border-2 border-black bg-black/5 p-3.5 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0 text-sm">
                    <p className="font-semibold">{t("sharedCart.shipToSenderTitle", { name: sharedCart.user.name })}</p>
                    <p className="text-xs text-text-muted mt-0.5">
                      {sharedCart.ship.address}
                      {sharedCart.ship.city_name && ` — ${sharedCart.ship.city_name}`}
                    </p>
                    {(sharedCart.ship.name || sharedCart.ship.phone) && (
                      <p className="text-xs text-text-faint mt-0.5 flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        {[sharedCart.ship.name, sharedCart.ship.phone].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Saved addresses */}
              {!shipsToSender && savedAddresses.length > 0 && (
                <div className="mb-5">
                  <p className="text-xs font-medium text-text-muted mb-2">{t("checkout.savedAddresses")}</p>
                  <div className="space-y-2">
                    {savedAddresses.map((addr) => {
                      const isSelected = selectedAddressId === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => handleSelectAddress(addr)}
                          className={`w-full text-start p-3.5 rounded-xl border-2 transition-all flex items-start gap-3 ${
                            isSelected
                              ? "border-black bg-black/5"
                              : "border-border hover:border-text-faint"
                          }`}
                        >
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected ? "bg-black text-white" : "bg-surface-2 text-text-muted"
                          }`}>
                            {addr.label === "العمل" ? <Briefcase className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="text-sm font-semibold">{addr.label}</span>
                              {addr.is_default && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] bg-black/10 text-black px-1.5 py-0.5 rounded-full">
                                  <Star className="w-2.5 h-2.5 fill-black" />
                                  {t("checkout.default")}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-text-muted">
                              {addr.address}
                              {addr.city_name && ` — ${addr.city_name}`}
                            </p>
                            <p className="text-xs text-text-faint mt-0.5">{tApi(addr.name, lang)} · {addr.phone}</p>
                          </div>
                          {isSelected && <CheckCircle className="w-4 h-4 text-black shrink-0 mt-1" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Add new address */}
                  <button
                    type="button"
                    onClick={handleShowNewForm}
                    className={`w-full mt-2 p-3 rounded-xl border-2 border-dashed text-sm font-medium transition-all flex items-center justify-center gap-2 ${
                      showNewForm
                        ? "border-black text-black bg-black/5"
                        : "border-border text-text-muted hover:border-black hover:text-black"
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    {t("checkout.addNewAddress")}
                  </button>

                </div>
              )}

              {/* New address: city, address & phone */}
              {!shipsToSender && selectedAddressId === null && (
                <>
                  <div className="mb-4" ref={cityRef}>
                    <label className="text-sm font-medium mb-1.5 block">{t("checkout.cityLabel")}</label>
                    <button
                      type="button"
                      className="input-field flex items-center justify-between !py-3"
                      onClick={() => setCityOpen(!cityOpen)}
                    >
                      <span className={selectedCity ? "text-text" : "text-text-faint"}>
                        {selectedCity ? tApi(selectedCity.name, lang) : t("checkout.selectCity")}
                      </span>
                      {cityOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {cityOpen && (
                      <div className="mt-1 bg-surface border border-border rounded-xl shadow-card-hover max-h-52 overflow-hidden z-20 relative">
                        <div className="p-2 border-b border-divider">
                          <div className="relative">
                            <input
                              type="text"
                              value={citySearch}
                              onChange={(e) => setCitySearch(e.target.value)}
                              placeholder={t("checkout.searchCity")}
                              className="input-field !py-2 ps-3 pe-8 text-sm"
                              autoFocus
                            />
                            <Search className="absolute end-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-faint" />
                          </div>
                        </div>
                        <div className="max-h-40 overflow-y-auto">
                          {filteredCities.map((city) => {
                            const unavailable = city.shipping_price == null;
                            return (
                              <button
                                key={city.id}
                                type="button"
                                disabled={unavailable}
                                className={`w-full text-start px-4 py-2.5 text-sm transition-colors flex justify-between items-center ${
                                  unavailable
                                    ? "text-text-faint cursor-not-allowed"
                                    : "hover:bg-surface-2"
                                } ${selectedCity?.id === city.id ? "bg-black/5 font-bold" : ""}`}
                                onClick={() => handleCitySelect(city)}
                              >
                                <span>{tApi(city.name, lang)}</span>
                                {unavailable && (
                                  <span className="text-xs text-text-faint">{t("checkout.cityUnavailable")}</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mb-4">
                    <label className="text-sm font-medium mb-1.5 block">{t("checkout.addressLabel")}</label>
                    <input
                      type="text"
                      name="address"
                      value={formData.address}
                      onChange={handleInputChange}
                      placeholder={t("checkout.addressPlaceholder")}
                      className="input-field"
                    />
                  </div>

                  <div className="mb-4">
                    <label className="text-sm font-medium mb-1.5 block">{t("checkout.phoneLabel")}</label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      placeholder={t("checkout.phonePlaceholder")}
                      className="input-field"
                      dir="ltr"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="text-sm font-medium mb-1.5 block">{t("checkout.notesOptional")}</label>
                <textarea
                  name="order_note"
                  value={formData.order_note}
                  onChange={handleInputChange}
                  placeholder={t("checkout.notesPlaceholder")}
                  className="input-field !py-2"
                  rows={3}
                />
              </div>
            </div>

            {/* Sizes — only when the cart has clothes; optional, never blocks the order */}
            {!sharedId && <CheckoutMeasurementsCard />}

            {/* Payment */}
            <div className="card p-5">
              <h3 className="font-bold flex items-center gap-2 mb-4">
                <CreditCard className="w-5 h-5 text-black" />
                {t("checkout.paymentMethod")}
              </h3>
              <div className="space-y-2.5">
                {paymentMethods.map((method) => (
                  <label
                    key={method.id}
                    className={`flex items-center gap-3 p-3.5 border rounded-xl cursor-pointer transition-all ${
                      paymentMethod === method.id
                        ? "border-black bg-black/5"
                        : "border-border hover:border-text-faint"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value={method.id}
                      checked={paymentMethod === method.id}
                      onChange={() => setPaymentMethod(method.id)}
                      className="w-4 h-4 text-black accent-black"
                    />
                    <div>
                      <p className="text-sm font-medium">{tApi(method.name, lang)}</p>
                      {method.description && (
                        <p className="text-xs text-text-muted mt-0.5">{tApi(method.description, lang)}</p>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Referral code — checked live so a typo is caught here instead
                of the customer paying full shipping without realizing it. */}
            {referral?.is_active && (
              <div className="card p-5">
                <h3 className="font-bold flex items-center gap-2 mb-4">
                  <Gift className="w-5 h-5 text-black" />
                  {t("referral.checkoutCodeLabel")}
                </h3>
                <input
                  type="text"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value)}
                  placeholder={t("referral.checkoutCodePlaceholder")}
                  className="input-field"
                  dir="ltr"
                />
                {checkingReferral && (
                  <p className="text-xs text-text-faint mt-2">{t("referral.checkingCode")}</p>
                )}
                {!checkingReferral && referralCheck && (
                  <p className={`text-xs mt-2 ${referralCheck.valid ? "text-success" : "text-error"}`}>
                    {referralCheck.message || referralCheck.reason}
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              className="btn-primary w-full !py-4 text-base"
              disabled={isSubmitting || !canSubmit}
            >
              {isSubmitting ? t("checkout.processing") : t("checkout.confirmOrder")}
            </button>
          </form>
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-1">
          <div className="card p-5 sticky top-24">
            <h3 className="font-bold flex items-center gap-2 mb-4">
              <ShoppingBag className="w-5 h-5 text-black" />
              {t("checkout.orderSummary")}
            </h3>

            {summary && (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-text-muted">{t("checkout.subtotal")}</span>
                  <span>{formatCurrency(summary.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">{t("checkout.shipping")}</span>
                  <span>
                    {!summary.shipping_zone
                      ? t("checkout.shippingNotCalculated")
                      : summary.shipping_zone.price === 0
                      ? t("cart.free")
                      : formatCurrency(summary.shipping_zone.price)}
                  </span>
                </div>
                {summary.shipping_zone?.name && (
                  <div className="flex justify-between">
                    <span className="text-text-muted">{t("checkout.zone")}</span>
                    <span>{tApi(summary.shipping_zone.name, lang)}</span>
                  </div>
                )}
                {(summary.shipping_discount ?? 0) > 0 && (
                  <div className="flex justify-between text-success">
                    <span>
                      {summary.free_shipping_reason === "prime" ? t("extras.freeShippingPrime") : t("extras.freeShippingGranted")}
                    </span>
                    <span>-{formatCurrency(summary.shipping_discount ?? 0)}</span>
                  </div>
                )}
                {summary.discount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-text-muted">{t("checkout.discount")}</span>
                    <span className="text-success">-{formatCurrency(summary.discount)}</span>
                  </div>
                )}
                {referralSaving > 0 && (
                  <div className="flex justify-between text-success">
                    <span>{t("extras.referralShippingDiscount")}</span>
                    <span>-{formatCurrency(referralSaving)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-base pt-3 border-t border-divider">
                  <span>{t("checkout.total")}</span>
                  <span className="text-black">{formatCurrency(Math.max(0, summary.total - referralSaving))}</span>
                </div>
              </div>
            )}

            {/* Loyalty points — fully automatic from cart contents, nothing to choose here */}
            {loyaltySummary?.is_active && loyaltyPreview && (loyaltyPreview.points_required > 0 || loyaltyPreview.will_earn > 0) && (
              <div className="mt-4 p-3.5 bg-surface-2 rounded-xl space-y-2">
                <h4 className="text-sm font-bold flex items-center gap-1.5">
                  <Gift className="w-4 h-4 text-black" />
                  {t("loyalty.checkoutSummaryTitle")}
                </h4>

                {loyaltyPreview.points_required > 0 && !loyaltyPreview.enough_points && (
                  <p className="text-xs text-error flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {loyaltyPreview.reason || t("loyalty.insufficientBalance")}
                  </p>
                )}

                {loyaltyPreview.will_earn > 0 && (
                  <p className="text-xs text-text-muted pt-1 border-t border-divider">
                    {t("loyalty.willEarn", { points: loyaltyPreview.will_earn })}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 text-text-muted text-xs mt-4 p-3 bg-surface-2 rounded-xl">
              <Truck className="w-4 h-4 text-black flex-shrink-0" />
              <span>{t("checkout.deliveryEstimate")}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
