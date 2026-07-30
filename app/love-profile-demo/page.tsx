"use client";

import SocialLayout from "../../components/layout/SocialLayout";
import { LoveProfileWelcome } from "../../components/profile/LoveProfileWelcome";

export default function LoveProfileDemoPage() {
  return (
    <SocialLayout requireAuth={false}>
      <section className="profile-page">
        <div className="feed-title detail-title">
          <div>
            <p className="eyebrow">Demo profil</p>
            <h1>{"sevdiğim kadın"}</h1>
          </div>
        </div>

        <div className="profile-cover public-profile-cover" />
        <div className="profile-summary public-profile-summary">
          <LoveProfileWelcome className="public-love-profile" />

          <div className="profile-avatar">Ç</div>
          <div className="profile-summary-copy">
            <h1>{"dünyanın en güzel kadını"}</h1>
            <p className="copy">@dünyanınengüzelkadını</p>
            <div className="profile-chip-row">
              <span className="verified-chip badge-alevi">Alevi Onayli</span>
              <span className="verified-chip badge-gold">Muhteşem Alevi</span>
            </div>
          </div>
        </div>
      </section>
    </SocialLayout>
  );
}
