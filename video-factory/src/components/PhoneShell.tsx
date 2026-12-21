import type { ReactNode } from "react";

export const PhoneShell: React.FC<{ children: ReactNode; accent: string; light?: string; glass?: boolean }> = ({
  children,
  accent,
  light,
  glass = false,
}) => {
  const glow = light ?? accent;
  return (
    <div
      style={{
        width: 780,
        height: 1320,
        borderRadius: 72,
        padding: 12,
        background: glass
          ? "linear-gradient(155deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.08) 28%, rgba(12,12,16,0.4) 100%)"
          : "linear-gradient(160deg, #3A3A42 0%, #121216 38%, #1C1C22 100%)",
        boxShadow: `0 46px 90px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.16), 0 0 90px ${glow}66, inset 0 1px 0 rgba(255,255,255,0.35)`,
        backdropFilter: glass ? "blur(10px)" : undefined,
      }}
    >
      <div
        style={{
          position: "relative",
          height: "100%",
          borderRadius: 60,
          overflow: "hidden",
          background: glass ? "rgba(7,7,9,0.78)" : "#0C0C10",
          display: "flex",
          flexDirection: "column",
          boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 180,
            background: "linear-gradient(180deg, rgba(255,255,255,0.16), transparent)",
            pointerEvents: "none",
            zIndex: 2,
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 14,
            left: "50%",
            width: 156,
            height: 26,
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
};
