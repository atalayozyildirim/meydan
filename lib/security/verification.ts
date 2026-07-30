import type { UserProfile } from "../../context/AuthContext";

export function isProfileApproved(
  profile:
    | Pick<
        UserProfile,
        | "isAdmin"
        | "isVerifiedAlevi"
        | "role"
        | "verificationStatus"
        | "influencerApprovedAt"
      >
    | null
    | undefined,
) {
  return Boolean(
    profile?.isAdmin ||
    profile?.role === "admin" ||
    profile?.role === "moderator" ||
    profile?.role === "influencer" ||
    profile?.influencerApprovedAt ||
    profile?.isVerifiedAlevi ||
    profile?.verificationStatus === "approved",
  );
}
