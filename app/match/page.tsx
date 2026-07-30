import ProtectedRoute from "../../components/ProtectedRoute";
import MatchExperience from "../../components/match/MatchExperience";

export default function MatchPage() {
  return (
    <ProtectedRoute requireAuth requireVerified>
      <MatchExperience />
    </ProtectedRoute>
  );
}
