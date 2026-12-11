import type { ReactNode } from "react";

export const PhoneShell: React.FC<{ children: ReactNode; accent: string }> = ({ children, accent }) => (
  <div
    style={{
      width: 860,
      height: 1460,
      borderRadius: 78,
      padding: 14,
      background: "linear-gradient(160deg, #3A3A42 0%, #121216 38%, #1C1C22 100%)",
      boxShadow: `0 50px 140px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08), 0 0 80px ${accent}22`,
    }}
  >
    <div
      style={{
        position: "relative",
        height: "100%",
        borderRadius: 64,
        overflow: "hidden",
        background: "#0C0C10",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 14,
          left: "50%",
          width: 168,
          height: 28,
          transform: "translateX(-50%)",
          borderRadius: 20,
          background: "#050506",
          zIndex: 3,
        }}
      />
      {children}
    </div>
  </div>
);
