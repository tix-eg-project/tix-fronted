// What the policy pages show until the dashboard has its own text.
// Written for Tix: a marketplace in Egypt, cash on delivery, many vendors.

export type LegalSection = { title: string; body?: string[]; bullets?: string[] };
export type LegalDoc = { intro: string; sections: LegalSection[] };
export type LegalKind = "privacy" | "terms" | "returns";

const ar: Record<LegalKind, LegalDoc> = {
  returns: {
    intro:
      "رضاك أهم حاجة عندنا. لو المنتج ماعجبكش أو جالك فيه مشكلة، تقدر ترجّعه أو تستبدله بسهولة حسب الشروط دي، وده متوافق مع قانون حماية المستهلك المصري رقم 181 لسنة 2018.",
    sections: [
      {
        title: "مدة الإرجاع والاستبدال",
        body: [
          "تقدر تطلب إرجاع أو استبدال أي منتج خلال 14 يوم من يوم ما استلمته.",
          "لو المنتج وصلك تالف أو مختلف عن اللي طلبته، بلّغنا خلال 48 ساعة من الاستلام عشان نحلّها فورًا وعلى حسابنا.",
        ],
      },
      {
        title: "شروط قبول المرتجع",
        bullets: [
          "المنتج بحالته الأصلية، مش مستخدم ولا مغسول.",
          "التيكت والعلامات الأصلية لسه عليه.",
          "في كرتونته أو غلافه الأصلي، ومعاه كل الملحقات والهدايا اللي جت معاه.",
          "معاه الفاتورة أو رقم الطلب.",
        ],
      },
      {
        title: "منتجات ماينفعش ترجع",
        body: ["حفاظًا على صحتك وصحة باقي العملاء، المنتجات دي مابترجعش إلا لو فيها عيب صناعة:"],
        bullets: [
          "الملابس الداخلية والمايوهات والشرابات.",
          "مستحضرات التجميل والعطور والعناية الشخصية بعد فتحها.",
          "الحلقان والإكسسوارات اللي بتتلبس على الجسم مباشرة.",
          "المنتجات اللي اتعملت مخصوص ليك (اسم أو مقاس خاص).",
          "كروت الشحن والمنتجات الرقمية.",
        ],
      },
      {
        title: "إزاي تطلب إرجاع أو استبدال",
        bullets: [
          "ادخل على «حسابي» ← «طلباتي» واختار الطلب.",
          "دوس «طلب إرجاع» جنب المنتج، واختار السبب والكمية.",
          "فريق Tix هيتواصل معاك خلال 24 ساعة عمل لتحديد ميعاد استلام المنتج.",
          "جهّز المنتج في غلافه الأصلي لحد ما المندوب يوصل.",
        ],
      },
      {
        title: "فحص المرتجع واسترداد الفلوس",
        body: [
          "بنفحص المنتج خلال 3 أيام عمل من وصوله لينا، وبنبلغك بالنتيجة.",
          "بعد الموافقة، الفلوس بترجعلك خلال 7 إلى 14 يوم عمل بنفس طريقة الدفع، أو تحويل بنكي / محفظة إلكترونية لو الدفع كان كاش عند الاستلام.",
          "لو استخدمت نقاط Tix أو كوبون في الطلب، النقاط بترجع لرصيدك وقيمة الكوبون مابتتحولش لفلوس.",
        ],
      },
      {
        title: "الاستبدال",
        body: [
          "تقدر تستبدل المقاس أو اللون بنفس المنتج حسب المتاح في المخزن. لو الفرق في السعر، بندفعهولك أو بتدفعه حسب الحالة.",
        ],
      },
      {
        title: "مصاريف الشحن",
        bullets: [
          "لو فيه عيب صناعة أو المنتج غلط: Tix بتتحمل كل مصاريف الشحن.",
          "لو الإرجاع لسبب شخصي (المقاس أو ماعجبكش): مصاريف شحن المرتجع على العميل، ومصاريف الشحن الأصلية مابترجعش.",
        ],
      },
      {
        title: "المنتجات من البائعين على Tix",
        body: [
          "كل المنتجات اللي بتتباع على Tix، سواء من Tix أو من بائع، بتمشي على نفس السياسة دي، وTix هي اللي بتتابع طلبك مع البائع لحد ما يتحل.",
        ],
      },
    ],
  },
  privacy: {
    intro:
      "في Tix بنحترم خصوصيتك. الصفحة دي بتشرح إحنا بنجمع إيه من بياناتك، وبنستخدمها في إيه، وإزاي بنحميها.",
    sections: [
      {
        title: "البيانات اللي بنجمعها",
        bullets: [
          "بيانات الحساب: الاسم ورقم الموبايل والإيميل.",
          "بيانات التوصيل: العنوان والمدينة.",
          "بيانات الطلبات: المنتجات اللي اشتريتها وطريقة الدفع (من غير أي بيانات كروت).",
          "بيانات الاستخدام: المنتجات اللي اتفرجت عليها والبحث، عشان نقترح عليك حاجات تناسبك.",
          "المقاسات لو اخترت تسجلها، عشان نرشّحلك المقاس الصح.",
        ],
      },
      {
        title: "بنستخدم بياناتك في إيه",
        bullets: [
          "تنفيذ طلباتك وتوصيلها والتواصل معاك بخصوصها.",
          "تأكيد الطلبات عن طريق واتساب أو SMS.",
          "اقتراح منتجات تناسبك وتحسين تجربة التسوق.",
          "إرسال العروض، ولو مش عايزها تقدر توقفها في أي وقت.",
          "حماية الموقع ومنع الاحتيال.",
        ],
      },
      {
        title: "مشاركة البيانات",
        body: [
          "مابنبيعش بياناتك لأي حد. بنشارك بس اللي لازم مع شركات الشحن (الاسم والعنوان والموبايل) ومع البائع اللي بتشتري منه عشان يجهّز طلبك، ومع الجهات الرسمية لو القانون طلب ده.",
        ],
      },
      {
        title: "حماية البيانات",
        body: [
          "البيانات بتتنقل مشفّرة (HTTPS)، وكلمات السر متخزنة مشفّرة ومحدش يقدر يشوفها حتى فريق Tix. الوصول للبيانات محدود بالموظفين اللي شغلهم محتاجها.",
        ],
      },
      {
        title: "ملفات الكوكيز",
        body: [
          "بنستخدم الكوكيز عشان نفتكر تسجيل دخولك وسلتك ولغتك. تقدر تقفلها من المتصفح، بس ساعتها بعض أجزاء الموقع مش هتشتغل صح.",
        ],
      },
      {
        title: "حقوقك",
        bullets: [
          "تشوف بياناتك وتعدّلها من «حسابي» في أي وقت.",
          "تطلب مسح حسابك وبياناتك بالتواصل مع خدمة العملاء.",
          "توقف رسائل العروض في أي وقت.",
        ],
      },
    ],
  },
  terms: {
    intro:
      "أهلًا بيك في Tix. استخدامك للموقع أو التطبيق معناه إنك موافق على الشروط دي، فياريت تقراها كويس.",
    sections: [
      {
        title: "الحساب",
        bullets: [
          "لازم تكون 18 سنة أو أكتر، أو بتستخدم الموقع بموافقة ولي أمرك.",
          "إنت مسؤول عن سرية كلمة السر وعن أي نشاط على حسابك.",
          "البيانات اللي بتسجلها لازم تكون صحيحة، خصوصًا رقم الموبايل والعنوان.",
        ],
      },
      {
        title: "الطلبات والأسعار",
        bullets: [
          "كل الأسعار بالجنيه المصري وشاملة الضريبة، ومصاريف الشحن بتظهر قبل تأكيد الطلب.",
          "الطلب بيتأكد بعد ما نراجعه ونتواصل معاك. من حقنا نلغي طلب لو المنتج خلص أو فيه خطأ واضح في السعر، وبنبلغك فورًا.",
          "العروض والكوبونات ليها مدة وشروط، ومابتتجمعش إلا لو مكتوب كده.",
        ],
      },
      {
        title: "الدفع والتوصيل",
        body: [
          "متاح الدفع كاش عند الاستلام وطرق الدفع الإلكتروني المعروضة وقت الطلب. مواعيد التوصيل المكتوبة تقديرية وممكن تتأخر لظروف الشحن، وبنبلغك لو حصل ده.",
        ],
      },
      {
        title: "نقاط Tix والمسابقات",
        body: [
          "النقاط مالهاش قيمة نقدية ومابتتحولش لفلوس، وبتستخدم بس جوه Tix حسب قواعد برنامج النقاط. من حقنا نلغي نقاط اتاخدت بطريقة مخالفة.",
        ],
      },
      {
        title: "البيع على Tix",
        body: [
          "البائعين على Tix مسؤولين عن صحة بيانات منتجاتهم وجودتها، وTix بتراجع المنتجات وبتتابع أي شكوى لحد ما تتحل.",
        ],
      },
      {
        title: "الاستخدام المقبول",
        bullets: [
          "ممنوع استخدام الموقع في أي حاجة مخالفة للقانون أو لإزعاج حد.",
          "ممنوع نسخ محتوى الموقع أو صوره من غير إذن.",
          "ممنوع محاولة اختراق الموقع أو التلاعب بالأسعار أو النقاط.",
        ],
      },
      {
        title: "تعديل الشروط",
        body: [
          "ممكن نحدّث الشروط دي من وقت للتاني، وتاريخ آخر تحديث بيكون مكتوب فوق. استمرارك في استخدام Tix بعد التحديث معناه موافقتك عليه. الشروط دي خاضعة للقانون المصري.",
        ],
      },
    ],
  },
};

const en: Record<LegalKind, LegalDoc> = {
  returns: {
    intro:
      "Your satisfaction comes first. If a product isn't right or arrives with a problem, you can return or exchange it easily under these terms, in line with Egyptian Consumer Protection Law No. 181 of 2018.",
    sections: [
      {
        title: "Return & exchange window",
        body: [
          "You can request a return or exchange within 14 days of receiving your order.",
          "If an item arrives damaged or different from what you ordered, tell us within 48 hours and we will fix it right away at our cost.",
        ],
      },
      {
        title: "Return conditions",
        bullets: [
          "The item is in its original condition, unused and unwashed.",
          "Original tags and labels are still attached.",
          "It is in its original box or packaging, with all accessories and gifts.",
          "You have the invoice or order number.",
        ],
      },
      {
        title: "Non-returnable items",
        body: ["For everyone's health, these items can only be returned if they are defective:"],
        bullets: [
          "Underwear, swimwear and socks.",
          "Cosmetics, perfumes and personal care products once opened.",
          "Earrings and jewellery worn directly on the body.",
          "Personalised or made-to-order items.",
          "Top-up cards and digital products.",
        ],
      },
      {
        title: "How to request a return or exchange",
        bullets: [
          "Go to My Account → My Orders and open the order.",
          "Tap “Request return” next to the item and choose the reason and quantity.",
          "The Tix team will contact you within 24 working hours to schedule a pickup.",
          "Keep the item in its original packaging until the courier arrives.",
        ],
      },
      {
        title: "Inspection & refunds",
        body: [
          "We inspect returned items within 3 working days of receiving them and let you know the result.",
          "Once approved, your refund is issued within 7–14 working days to the original payment method, or by bank transfer / mobile wallet for cash-on-delivery orders.",
          "Tix points used on the order go back to your balance; coupon value is not refunded as cash.",
        ],
      },
      {
        title: "Exchanges",
        body: ["You can exchange for another size or colour of the same item, subject to stock. Any price difference is refunded or charged accordingly."],
      },
      {
        title: "Shipping costs",
        bullets: [
          "Defective or wrong items: Tix covers all shipping costs.",
          "Change-of-mind returns (size, preference): return shipping is paid by the customer and the original shipping fee is not refunded.",
        ],
      },
      {
        title: "Items sold by vendors on Tix",
        body: ["Every product on Tix, whether sold by Tix or by a vendor, follows this same policy, and Tix handles your request with the vendor until it is resolved."],
      },
    ],
  },
  privacy: {
    intro: "Tix respects your privacy. This page explains what data we collect, how we use it and how we protect it.",
    sections: [
      {
        title: "Data we collect",
        bullets: [
          "Account details: name, phone number and email.",
          "Delivery details: address and city.",
          "Order details: what you bought and how you paid (never card numbers).",
          "Usage data: products you viewed and searched, to suggest things you'll like.",
          "Your measurements, if you choose to save them, to recommend the right size.",
        ],
      },
      {
        title: "How we use it",
        bullets: [
          "To fulfil and deliver your orders and contact you about them.",
          "To confirm orders by WhatsApp or SMS.",
          "To suggest products and improve your shopping experience.",
          "To send offers — you can opt out at any time.",
          "To keep the site secure and prevent fraud.",
        ],
      },
      {
        title: "Sharing",
        body: ["We never sell your data. We only share what is needed with couriers (name, address, phone), with the vendor preparing your order, and with authorities when the law requires it."],
      },
      {
        title: "Security",
        body: ["Data travels encrypted (HTTPS) and passwords are stored hashed — not even the Tix team can read them. Access is limited to staff who need it for their work."],
      },
      {
        title: "Cookies",
        body: ["We use cookies to remember your sign-in, cart and language. You can turn them off in your browser, but parts of the site may stop working properly."],
      },
      {
        title: "Your rights",
        bullets: [
          "View and update your data from My Account at any time.",
          "Ask us to delete your account and data through customer service.",
          "Stop promotional messages at any time.",
        ],
      },
    ],
  },
  terms: {
    intro: "Welcome to Tix. By using the website or app you agree to these terms, so please read them carefully.",
    sections: [
      {
        title: "Your account",
        bullets: [
          "You must be 18 or older, or use the site with a guardian's consent.",
          "You are responsible for keeping your password secret and for activity on your account.",
          "The details you register must be accurate, especially your phone number and address.",
        ],
      },
      {
        title: "Orders & prices",
        bullets: [
          "Prices are in Egyptian pounds and include tax; shipping is shown before you confirm.",
          "An order is confirmed after we review it and contact you. We may cancel an order if an item is out of stock or clearly mispriced, and we will tell you right away.",
          "Offers and coupons have their own terms and cannot be combined unless stated.",
        ],
      },
      {
        title: "Payment & delivery",
        body: ["Cash on delivery and the online payment methods shown at checkout are available. Delivery dates are estimates and may slip for courier reasons; we will let you know if they do."],
      },
      {
        title: "Tix points & competitions",
        body: ["Points have no cash value, cannot be exchanged for money and are used only on Tix under the points programme rules. We may cancel points earned in breach of the rules."],
      },
      {
        title: "Selling on Tix",
        body: ["Vendors are responsible for the accuracy and quality of their listings. Tix reviews products and follows up every complaint until it is resolved."],
      },
      {
        title: "Acceptable use",
        bullets: [
          "Do not use the site for anything unlawful or to harass anyone.",
          "Do not copy site content or images without permission.",
          "Do not attempt to attack the site or manipulate prices or points.",
        ],
      },
      {
        title: "Changes to these terms",
        body: ["We may update these terms from time to time; the date of the last update is shown above. Continuing to use Tix after an update means you accept it. These terms are governed by Egyptian law."],
      },
    ],
  },
};

export function legalDefault(kind: LegalKind, lang: "ar" | "en"): LegalDoc {
  return (lang === "en" ? en : ar)[kind];
}
