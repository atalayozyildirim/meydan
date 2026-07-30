import Link from "next/link";

export default function LicensePage() {
  return (
    <main className="social-shell auth-shell">
      <section className="auth-card legal-card">
        <p className="eyebrow">Lisans / License</p>
        <h1>Meydan Proprietary License</h1>
        <p className="copy">
          Meydan açık kaynak bir proje değildir. Kaynak kod, tasarım, marka,
          arayüz, iş akışları, veritabanı yapısı ve platform varlıkları Atalay
          Özyıldırım'a aittir ve tüm hakları saklıdır.
          <br />
          <br />
          Meydan is not an open-source project. Its source code, design, brand,
          interface, workflows, database structure, and platform assets are
          owned by Atalay Özyıldırım. All rights are reserved.
        </p>

        <div className="legal-copy">
          <h2>İzin Verilmeyen Kullanımlar / Prohibited Use</h2>
          <p>
            Önceden yazılı izin alınmadan bu projenin veya önemli bir bölümünün
            kopyalanması, klonlanması, çoğaltılması, yayınlanması, dağıtılması,
            satılması, kiralanması, yeniden barındırılması, değiştirilmesi, tersine
            mühendislik yapılması veya türev çalışma oluşturulması yasaktır.
            <br />
            No permission is granted to copy, clone, reproduce, publish,
            distribute, sell, rent, re-host, modify, reverse engineer, or create
            derivative works from this project or any substantial part of it
            without prior written permission.
          </p>

          <h2>Web Sitesi Erişimi / Website Access</h2>
          <p>
            meydan.world adresindeki herkese açık siteyi yalnızca sunulan hizmetin
            olağan kullanımı kapsamında ziyaret edebilirsiniz. Siteye erişim,
            alttaki kaynak kod, tasarım, veritabanı, iş mantığı, görsel kimlik veya
            platform varlıkları üzerinde herhangi bir lisans hakkı vermez.
            <br />
            Access to the public website does not grant any license to the
            underlying source code, design, database, business logic, visual
            identity, or platform assets.
          </p>

          <h2>Üçüncü Taraf Bileşenler / Third-Party Components</h2>
          <p>
            Projede kullanılan veya referans verilen üçüncü taraf paketler ve
            servisler kendi lisanslarına tabidir. Bu lisans metni, üçüncü taraf
            lisanslarıyla verilen hakları değiştirmez.
            <br />
            Third-party dependencies and services remain subject to their own
            licenses. This license does not change rights granted by those
            third-party licenses.
          </p>

          <h2>Yürürlük / Effective Date</h2>
          <p>
            Bu lisans 25 Mayıs 2026 tarihinde yürürlüğe girmiştir. İzinsiz
            kopyalama, klonlama, dağıtım, ticari kullanım veya platformun
            replikasyon amacıyla sistematik şekilde çıkarılması hukuki işlemle
            sonuçlanabilir.
            <br />
            This license is effective as of May 25, 2026. Unauthorized copying,
            cloning, distribution, commercial use, or systematic extraction for
            replication may result in legal action.
          </p>
        </div>

        <div className="legal-actions">
          <Link className="auth-button" href="/terms">
            Kullanım Koşulları / Terms
          </Link>
          <Link className="outline-pill" href="/privacy">
            Gizlilik Politikası / Privacy
          </Link>
        </div>
      </section>
    </main>
  );
}
