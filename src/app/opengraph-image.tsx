import { ImageResponse } from "next/og";

export const alt = "Coding World — Learn. Build. Innovate.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px",
        color: "#f3f5f8",
        background: "radial-gradient(circle at 75% 20%, #263b5d 0, #10141c 32%, #08090c 68%)",
        fontFamily: "Arial",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "14px", fontSize: 24 }}>
        <div style={{ width: 42, height: 42, border: "1px solid #9dbbe8", borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", color: "#b8d2fa", fontSize: 13, letterSpacing: -1 }}>{"</>"}</div>
        <span>coding world</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <span style={{ color: "#aec7ed", fontSize: 15, letterSpacing: 4 }}>LEARN. BUILD. INNOVATE.</span>
        <div style={{ maxWidth: 900, fontSize: 76, lineHeight: 1.02, letterSpacing: -5, fontWeight: 600 }}>
          Your next chapter in tech starts here.
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", color: "#a6afbd", fontSize: 17 }}>
        <span>Web development · App development · Generative AI</span>
        <span>codingworld.in</span>
      </div>
    </div>,
    size,
  );
}
