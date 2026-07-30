import Link from "next/link";

const supportTopics = [
  {
    title: "Hesap ve giriş",
    body: "Google/Apple giriş, profil fotoğrafı, rol ve rozet sorunlarında hesabının uid bilgisiyle destek isteği aç.",
  },
  {
    title: "Cüzdan ve çekim",
    body: "Fire, boost, satın alma ve çekim talepleri backend loglarıyla incelenir. İşlem tarihi ve tutarı ekle.",
  },
  {
    title: "Creator onayı",
    body: "Creator başvurusu için telefon doğrulaması gerekir; ödeme ve kimlik kontrolleri Stripe Connect üzerinden tamamlanır.",
  },
  {
    title: "Canlı linkler",
    body: "Yayın sohbetlerinden toplanan linkler önce bekleyen kuyruğa düşer; creator veya mod onayından sonra görünür.",
  },
];

export default function HelpPage() {
  return (
    <main className="social-shell auth-shell">
      <section className="auth-card legal-card support-card">
        <p className="eyebrow">Destek</p>
        <h1>Yardım ve destek</h1>
        <p className="copy">
          Sorun yaşadığında önce ilgili başlığı kontrol et. Cüzdan ve kimlik
          işlemlerinde güvenlik için her kayıt audit log üzerinden incelenir.
        </p>

        <div className="support-topic-grid">
          {supportTopics.map((topic) => (
            <article key={topic.title}>
              <h2>{topic.title}</h2>
              <p>{topic.body}</p>
            </article>
          ))}
        </div>

        <div className="legal-copy">
          <h2>Destek talebi açarken</h2>
          <p>
            Hesap e-postanı, mümkünse kullanıcı id’ni, ekran görüntüsünü, işlem tarihini
            ve beklediğin sonucu yaz. Ödeme veya çekim konularında IBAN tamamını herkese
            açık kanallarda paylaşma.
          </p>
          <h2>Güvenlik bildirimi</h2>
          <p>
            Şüpheli giriş, izinsiz ödeme, sahte profil veya zararlı link gördüğünde
            destek ekibine bildir. Kritik güvenlik talepleri öncelikli incelenir.
          </p>
        </div>

        <div className="legal-actions">
          <Link className="auth-button" href="mailto:meydan.creator@proton.me">
            meydan.creator@proton.me
          </Link>
          <Link className="outline-pill" href="/privacy">
            Gizlilik politikası
          </Link>
        </div>
      </section>
    </main>
  );
}
