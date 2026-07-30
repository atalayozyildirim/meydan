import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="social-shell auth-shell">
      <section className="auth-card legal-card">
        <p className="eyebrow">Yasal / Legal</p>
        <h1>Gizlilik Politikası / Privacy Policy</h1>
        <p className="copy">
          Bu gizlilik politikası, meydan.world İnternet sitesi kapsamında kişisel
          verilerinizin nasıl toplandığı, kullanıldığı ve korunduğu hakkında sizi
          bilgilendirmeyi amaçlamaktadır. Bizimle paylaşacağınız kişisel verileriniz
          hassasiyetle korunmaktadır.
          <br />
          <br />
          This privacy policy informs you about how your personal data is collected,
          used, and protected under the meydan.world website. Your personal data shared
          with us is protected with high sensitivity.
        </p>

        <div className="legal-copy">
          {/* TR - Google Disclosures */}
          <h2 style={{ color: "#00f2fe" }}>
            [TR] Google API ve OAuth Veri Kullanımı Açılaması
          </h2>
          <p>
            Meydan, kullanıcıların Google hesapları ile kolayca üye olmasını veya giriş
            yapmasını sağlamak için Google OAuth 2.0 kimlik doğrulama servislerini
            kullanır. Bu kapsamda yalnızca hesabınızın güvenliği ve profil oluşturma
            amacıyla <strong>e-posta adresiniz</strong>,{" "}
            <strong>adınız-soyadınız</strong>, <strong>profil fotoğrafınız</strong> ve
            benzersiz <strong>Google Kullanıcı ID'niz (User ID)</strong> alınır.
          </p>
          <p>
            <strong>Önemli Sınırlı Kullanım Beyanı:</strong> Meydan’ın Google
            API’lerinden alınan bilgileri kullanımı ve başka bir uygulamaya aktarımı,
            Sınırlı Kullanım gereksinimleri de dahil olmak üzere{" "}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#00f2fe", textDecoration: "underline" }}
            >
              Google API Services User Data Policy
            </a>{" "}
            ile tam uyumludur. Google API'leri aracılığıyla toplanan hiçbir veri reklam
            amaçlı olarak kullanılmaz, üçüncü taraf veri simsarlarına veya reklam
            ağlarına satılmaz ya da aktarılmaz.
          </p>

          {/* EN - Google Disclosures */}
          <h2 style={{ color: "#00f2fe" }}>
            [EN] Google API & OAuth User Data Disclosure
          </h2>
          <p>
            Meydan uses Google OAuth 2.0 authentication services to allow users to
            easily sign up or log into their accounts. We only collect your{" "}
            <strong>email address</strong>, <strong>full name</strong>,{" "}
            <strong>profile picture</strong>, and unique <strong>Google User ID</strong>{" "}
            for account creation, identification, and security purposes.
          </p>
          <p>
            <strong>Limited Use Disclosure:</strong> Meydan's use and transfer of
            information received from Google APIs to any other app will adhere to the{" "}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#00f2fe", textDecoration: "underline" }}
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements. No data gathered from Google APIs
            will be sold, transferred, or disclosed to third-party data brokers,
            advertising networks, or research companies.
          </p>

          <h2>Veri Sorumlusu / Data Controller</h2>
          <p>
            KVKK ve GDPR uyarınca veri sorumlusu Atalay Özyıldırım’dır (İstanbul,
            Kadıköy, Caferağa Mah. / atalayozyildirim@gmail.com). Veri sorumlusu olarak
            hangi verilerinizin hangi amaçlarla işleneceği ve haklarınız konusunda siz
            kullanıcılarımızı aydınlatmayı amaçlıyoruz.
            <br />
            Pursuant to KVKK and GDPR, the data controller is Atalay Özyıldırım.
          </p>

          <h2>Toplanan Veriler ve İşlenme Amaçları / Collected Data & Purposes</h2>
          <p>
            Platform üzerinde; cihaz bilgileri, e-posta, IP adresi, konum, ad-soyad,
            telefon numarası, sosyal medya profil bilgileri ve kullanım verileri
            toplanır. Bu veriler; hizmet sunumu, yasal yükümlülükler, iletişim, güvenlik
            ve hizmet kalitesinin artırılması amacıyla işlenir.
            <br />
            Data such as device info, email, IP address, name, social profiles, and
            usage details are processed strictly for quality, compliance, account
            creation, and user experience.
          </p>

          <h2>Saklama, Silme ve Aktarım / Data Retention & Deletion Requests</h2>
          <p>
            Verileriniz, işlendikleri amaç için gerekli süre kadar muhafaza edilir ve
            sonunda silinir. Log dosyaları 1 yıldan az, 2 yıldan fazla tutulamaz.
            Kullanıcılar hesap ayarlarından veya doğrudan{" "}
            <Link href="mailto:atalayozyildirim@gmail.com" style={{ color: "#00f2fe" }}>
              atalayozyildirim@gmail.com
            </Link>{" "}
            adresine mail göndererek verilerinin kalıcı olarak silinmesini (unutulma
            hakkı) talep edebilirler.
            <br />
            Users can permanently delete all their account data at any time via settings
            or by requesting deletion at our official contact email.
          </p>

          <h2>Kullanılan Servisler ve Çerezler / Third-Party Services & Cookies</h2>
          <p>
            Altyapı ve güvenlik için <strong>Google Cloud</strong> ve{" "}
            <strong>Cloudflare</strong>; analiz için <strong>Google Analytics</strong>;
            hızlı giriş için <strong>Google</strong> ve <strong>Apple</strong>;
            reklam/yayıncılık hizmetleri için ise <strong>Google AdSense</strong> ve{" "}
            <strong>Ezoic</strong> çerezleri ve servisleri kullanılmaktadır.
            <br />
            We use Google Cloud, Cloudflare, Google Analytics, Google/Apple Auth, and
            Google AdSense to manage and secure the platform.
          </p>

          <h2>Yasal Haklarınız (KVKK & GDPR) / Your Legal Rights</h2>
          <p>
            KVKK madde 11 ve GDPR madde 6 uyarınca; verilerinizin işlenip işlenmediğini
            öğrenme, eksik/yanlış verileri düzeltme, verilerin silinmesini (unutulma
            hakkı) veya taşınmasını talep etme haklarına sahipsiniz. Talepleriniz için{" "}
            <Link href="mailto:atalayozyildirim@gmail.com" style={{ color: "#00f2fe" }}>
              atalayozyildirim@gmail.com
            </Link>{" "}
            adresinden bizimle iletişime geçebilirsiniz.
          </p>
        </div>

        <div className="legal-actions">
          <Link className="auth-button" href="/terms">
            Kullanıcı Sözleşmesi / Terms
          </Link>
          <Link className="outline-pill" href="/help">
            Yardım ve Destek / Help
          </Link>
        </div>
      </section>
    </main>
  );
}
