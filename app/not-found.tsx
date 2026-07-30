import Link from "next/link";
import LottieAnimation from "../components/LottieComponent/LottieAnimation";
import { generateSeoMetadata } from "../lib/seo/seo";

export const metadata = generateSeoMetadata({
  title: "Sayfa bulunamadı",
  description: "Aradığın Meydan sayfası bulunamadı.",
  path: "/404",
  noIndex: true,
});

export default function NotFound() {
  return (
    <main className="not-found-page">
      <section className="not-found-panel" aria-labelledby="not-found-title">
        <LottieAnimation
          className="not-found-lottie"
          ariaLabel="Fire animasyonu"
        />
        <p className="not-found-code">404</p>
        <h1 id="not-found-title">Bu sayfa yok.</h1>
        <p className="copy">
          Link uçmuş olabilir ya da sayfa taşınmış olabilir. Akışa dönüp devam
          edebilirsin.
        </p>
        <div className="not-found-actions">
          <Link className="primary-cta" href="/feed">
            Feed'e dön
          </Link>
          <Link className="outline-pill" href="/">
            Ana sayfa
          </Link>
        </div>
      </section>
    </main>
  );
}
