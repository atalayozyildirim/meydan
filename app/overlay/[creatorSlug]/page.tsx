import { ObsOverlayClient } from "../../../components/dashboard/ObsOverlayClient";

export default async function OverlayPage({
  params,
}: {
  params: Promise<{ creatorSlug: string }>;
}) {
  const { creatorSlug } = await params;
  return (
    <>
      <style>{`
        body { margin: 0; background: transparent; overflow: hidden; }
        .obs-overlay-root {
          min-height: 100vh;
          display: grid;
          place-items: end center;
          padding: 48px;
          background: transparent;
          color: white;
          font-family: Inter, ui-sans-serif, system-ui, sans-serif;
        }
        .obs-overlay-event {
          font-size: clamp(28px, 5vw, 72px);
          font-weight: 900;
          text-shadow: 0 10px 30px rgba(0,0,0,.65);
          padding: 22px 34px;
          border-radius: 24px;
          background: rgba(0,0,0,.42);
          border: 1px solid rgba(255,255,255,.24);
          animation: overlay-pop 5.8s ease both;
        }
        @keyframes overlay-pop {
          0% { opacity: 0; transform: translateY(24px) scale(.96); }
          12%, 82% { opacity: 1; transform: translateY(0) scale(1); }
          100% { opacity: 0; transform: translateY(-18px) scale(.98); }
        }
      `}</style>
      <ObsOverlayClient creatorSlug={creatorSlug} />
    </>
  );
}
