import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "liens.app – Votre page de liens personnalisée";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          background: "#0f172a",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "sans-serif",
          gap: 32,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="72" height="72" viewBox="0 0 520 520" xmlns="http://www.w3.org/2000/svg">
            <rect width="520" height="520" rx="116" fill="#f8fafc" />
            <line x1="260" y1="260" x2="125" y2="120" stroke="#94a3b8" strokeWidth="24" strokeLinecap="round" />
            <line x1="260" y1="260" x2="395" y2="120" stroke="#94a3b8" strokeWidth="24" strokeLinecap="round" />
            <line x1="260" y1="260" x2="105" y2="305" stroke="#94a3b8" strokeWidth="24" strokeLinecap="round" />
            <line x1="260" y1="260" x2="415" y2="320" stroke="#94a3b8" strokeWidth="24" strokeLinecap="round" />
            <line x1="260" y1="260" x2="260" y2="425" stroke="#94a3b8" strokeWidth="24" strokeLinecap="round" />
            <circle cx="125" cy="120" r="44" fill="#3b82f6" />
            <circle cx="395" cy="120" r="44" fill="#10b981" />
            <circle cx="105" cy="305" r="44" fill="#ec4899" />
            <circle cx="415" cy="320" r="44" fill="#f59e0b" />
            <circle cx="260" cy="425" r="44" fill="#8b5cf6" />
            <circle cx="260" cy="260" r="62" fill="#1e293b" />
            <circle cx="260" cy="260" r="28" fill="#f8fafc" />
          </svg>
          <span style={{ fontSize: 64, fontWeight: 700, color: "#f8fafc", letterSpacing: "-1px" }}>
            liens.app
          </span>
        </div>
        <p style={{ fontSize: 28, color: "#94a3b8", margin: 0 }}>
          Tous vos liens sur une seule page.
        </p>
      </div>
    ),
    { ...size },
  );
}
