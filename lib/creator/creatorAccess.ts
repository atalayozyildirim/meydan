type ProfileLike =
  | {
      isAdmin?: boolean;
      role?: string;
      influencerApprovedAt?: string | null;
      identityStatus?: {
        influencerApproved?: boolean;
      };
    }
  | null
  | undefined;

export function isApprovedCreator(profile: ProfileLike) {
  return (
    profile?.role === "influencer" ||
    Boolean(profile?.influencerApprovedAt) ||
    Boolean(profile?.identityStatus?.influencerApproved)
  );
}
