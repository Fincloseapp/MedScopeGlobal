export const Watermark: React.FC<{ domain: string; fontFamily: string; opacity?: number }> = ({
  domain,
  fontFamily,
  opacity = 0.72,
}) => (
  <div
    style={{
      position: "absolute",
      top: 64,
      left: 0,
      right: 0,
      textAlign: "center",
      fontFamily,
      fontSize: 22,
      letterSpacing: 6,
      textTransform: "lowercase",
      color: "#F8FAFC",
      opacity,
      fontWeight: 500,
    }}
  >
    {domain}
  </div>
);
