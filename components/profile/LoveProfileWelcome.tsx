"use client";

import { X } from "lucide-react";
import { useState } from "react";
import LottieAnimation from "../LottieComponent/LottieAnimation";
import heartAnimation from "../../lib/lottie/heart.json";

export function LoveProfileWelcome({ className = "" }: { className?: string }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  return (
    <div className={`love-profile-welcome ${className}`.trim()} role="status">
      <button
        className="love-profile-close"
        type="button"
        aria-label="Özel profil animasyonunu kapat"
        onClick={() => setHidden(true)}
      >
        <X aria-hidden="true" />
      </button>
      <LottieAnimation
        className="love-profile-lottie"
        animationData={heartAnimation}
        ariaLabel="Kalp animasyonu"
      />
      <span className="love-heart-burst" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <div>
        <span>Atanın sevdiği kadın</span>
        <strong>muhteşem alevi hoşgeldin</strong>
      </div>
    </div>
  );
}
