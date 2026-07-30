import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Meydan";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#101114",
        color: "#f8fafc",
        padding: "72px",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "24px",
          fontSize: 34,
          fontWeight: 700,
          color: "#f97316",
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 16,
            background: "#f97316",
            color: "#101114",
          }}
        >
          M
        </div>
        Meydan
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        <div
          style={{
            maxWidth: 860,
            fontSize: 74,
            fontWeight: 800,
            lineHeight: 1.02,
            letterSpacing: 0,
          }}
        >
          Creator ve topluluk platformu
        </div>
        <div
          style={{
            maxWidth: 890,
            fontSize: 34,
            lineHeight: 1.28,
            color: "#d1d5db",
          }}
        >
          Paylaştıgın gönderilerden fire desteği alıp para kazanmak mı ? Ozaman aramıza
          katıl.
        </div>
      </div>
      <div
        style={{
          display: "flex",
          gap: "16px",
          fontSize: 26,
          color: "#a7f3d0",
        }}
      >
        meydan.world
      </div>
    </div>,
    size,
  );
}
