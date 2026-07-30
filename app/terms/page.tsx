import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="social-shell auth-shell">
      <section className="auth-card legal-card">
        <p className="eyebrow">Yasal / Legal</p>
        <h1>Kullanım Koşulları / Terms of Service</h1>
        <p className="copy">
          Bu Kullanım Koşulları, meydan.world adresindeki İnternet sitesini kullanırken
          uymanız gereken kuralları içermektedir. İnternet sitesini kullanmaya devam
          ettiğiniz takdirde bu koşulları kabul ettiğiniz varsayılacaktır.
          <br />
          <br />
          These Terms of Service outline the rules and regulations for using the
          meydan.world website. By continuing to access this website, we assume you
          accept these terms in full.
        </p>

        <div className="legal-copy">
          <h2 style={{ color: "#00f2fe" }}>
            1. Genel Şartlar & Entegrasyonlar / General Terms & Integrations
          </h2>
          <p>
            meydan.world adresindeki İnternet sitesi, Atalay Özyıldırım tarafından
            işletilmektedir. Platform, kullanıcılara sosyal etkileşim, yayıncı araçları
            ve Google OAuth, Kick, Twitch gibi üçüncü taraf entegrasyonlar sunar. Üçüncü
            taraf hesaplarınızı (örneğin Google) platforma bağlayarak, ilgili
            platformların da hizmet koşullarına uymayı kabul etmiş olursunuz.
            <br />
            The website meydan.world is operated by Atalay Özyıldırım. The platform
            offers social networking features, creator tools, and integrates with
            third-party authentication services like Google OAuth. By connecting your
            third-party accounts, you agree to comply with their respective policies.
          </p>

          <h2 style={{ color: "#00f2fe" }}>
            2. Google Kimlik Doğrulama Servisleri / Google Authentication Services
          </h2>
          <p>
            Meydan, Google OAuth kimlik doğrulaması üzerinden hızlı hesap oluşturma
            seçeneği sunar. Bu entegrasyonu kullanan tüm kullanıcılar, Google'ın hesap
            güvenliği ve veri politikalarına uygun davranmalıdır. Meydan, Google hesap
            şifrenizi asla göremez veya saklayamaz; tüm kimlik doğrulama işlemleri
            Google’ın kendi sunucularında gerçekleştirilir.
            <br />
            Meydan allows quick registration and sign-in via Google OAuth. Users
            utilizing this service must comply with Google's safety guidelines. Meydan
            never accesses, processes, or stores your Google password; authentication is
            managed securely on Google's own servers.
          </p>

          <h2>3. Hizmet İçeriği ve Değişiklikler / Services & Modifications</h2>
          <p>
            Bu İnternet sitesi tarafından sunulan hizmetler, yasal mevzuatlara uygun bir
            şekilde kullanılmak üzere tasarlanmıştır. Atalay Özyıldırım, herhangi bir
            zamanda, herhangi bir nedenle, önceden bildirimde bulunmaksızın hizmetlerini
            değiştirme, askıya alma veya sonlandırma hakkını saklı tutar.
            <br />
            We reserve the right to modify, suspend, or terminate services at any time
            without prior notice.
          </p>

          <h2>4. Kullanıcı Yükümlülükleri / User Responsibilities</h2>
          <p>
            Kullanıcılar yasalara aykırı ve suç teşkil eden paylaşımlarda bulunmamak,
            üçüncü kişilerin fikri mülkiyet haklarını ihlal etmemek, kötü amaçlı
            yazılımları yaymamak ve diğer kullanıcıların hizmetten yararlanmasını
            engelleyecek davranışlardan kaçınmakla yükümlüdür. Kayıt ve kullanım
            süresince doğru ve güncel bilgiler sağlanmalıdır.
            <br />
            Users agree not to publish illegal content, violate copyright laws, or
            distribute malware. Accurate account profile details must be provided.
          </p>

          <h2>5. Fikri Mülkiyet Hakları / Intellectual Property</h2>
          <p>
            İnternet sitesinde yer alan tüm içerik, tasarım, logo, yazılım ve sair
            materyaller, Atalay Özyıldırım fikri mülkiyet ve telif haklarına haiz olup,
            yasal mevzuatlarınca korunmaktadır. Bu içeriklerin izinsiz kullanımı,
            kopyalanması, çoğaltılması, klonlanması, yeniden barındırılması,
            değiştirilmesi, tersine mühendislik yapılması veya dağıtılması yasaktır.
            <br />
            All branding, assets, designs, code, and contents are the intellectual
            property of Atalay Özyıldırım. Unauthorized duplication is strictly
            prohibited.
          </p>

          <h2>6. Yazılım Lisansı / Software License</h2>
          <p>
            Meydan açık kaynak bir proje değildir. Kaynak kod, arayüz, veritabanı
            yapısı, marka ve platform varlıkları kapalı/proprietary lisans kapsamındadır.
            Sitenin herkese açık şekilde erişilebilir olması, kaynak kod veya tasarım
            üzerinde kullanım, kopyalama ya da dağıtım hakkı vermez. Ayrıntılı lisans
            metni için <Link href="/license">Lisans sayfasını</Link> inceleyin.
            <br />
            Meydan is not an open-source project. The source code, interface,
            database structure, brand, and platform assets are proprietary. Public
            access to the website does not grant any right to use, copy, or distribute
            the source code or design. See the <Link href="/license">License page</Link>
            for details.
          </p>

          <h2>7. Sorumluluk Sınırları / Limitation of Liability</h2>
          <p>
            Kullanıcıların site dahilinde yaptıkları işlem ve eylemlerindeki hukuki ve
            cezai sorumluluklar kendilerine aittir. Atalay Özyıldırım, İnternet
            sitesinin kullanımından doğabilecek doğrudan veya dolaylı hiçbir zarardan
            sorumlu tutulamaz. Sitede yer alan üçüncü şahıs bağlantılarının (hyperlink)
            içeriklerinden platform sorumlu değildir.
            <br />
            We are not responsible for any indirect, direct, or consequential damages
            resulting from your use of the website or any third-party links shared on
            the platform.
          </p>

          <h2>8. Uyuşmazlık Çözümü & Yürürlük / Disputes & Jurisdiction</h2>
          <p>
            Bu Kullanım Koşulları, 18 Mayıs 2026 tarihinde yürürlüğe girmiştir.
            Kullanımından doğabilecek uyuşmazlıklarda, İstanbul Mahkemeleri ve İcra
            Daireleri yetkili olacaktır. Koşullar içerisindeki herhangi bir hükmün
            geçersiz sayılması, diğer hükümlerin geçerliliğini etkilemez.
            <br />
            These Terms are governed by the laws of Turkey, and any disputes will fall
            under the exclusive jurisdiction of the courts of Istanbul.
          </p>
        </div>

        <div className="legal-actions">
          <Link className="auth-button" href="/register">
            Kabul Edip Kayıt Ol / Accept & Register
          </Link>
          <Link className="outline-pill" href="/privacy">
            Gizlilik Politikası / Privacy
          </Link>
          <Link className="outline-pill" href="/license">
            Lisans / License
          </Link>
        </div>
      </section>
    </main>
  );
}
