"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import SocialLayout from "../../../components/layout/SocialLayout";
import { normalizeCommunityId } from "../../../util/communities/communitySecurity";

export default function CommunityDetailPage() {
  const params = useParams();
  const router = useRouter();

  useEffect(() => {
    const communityId = normalizeCommunityId(
      Array.isArray(params?.id) ? params.id[0] : params?.id,
    );
    if (communityId) {
      router.replace(`/communities?c=${encodeURIComponent(communityId)}`);
    } else {
      router.replace("/communities");
    }
  }, [params?.id]);

  return (
    <SocialLayout showRail={false}>
      <div className="feed-loading">
        <div className="spinner" />
        <p>Topluluk yükleniyor...</p>
      </div>
    </SocialLayout>
  );
}
