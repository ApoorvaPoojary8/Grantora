function GrantoraLogo({ size = 34, theme = "light", showWordmark = true, className = "" }) {
  const isDark = theme === "dark";

  return (
    <span
      className={`grantora-logo${isDark ? " grantora-logo--dark" : ""}${className ? ` ${className}` : ""}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "10px",
        lineHeight: 1,
        verticalAlign: "middle",
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{ flex: "0 0 auto", display: "block" }}
      >
        <rect
          width="36"
          height="36"
          rx="9"
          fill={isDark ? "#1e4ed8" : "#0b1b36"}
        />
        <rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="8"
          stroke={isDark ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.14)"}
          strokeWidth="1"
        />
        <path
          d="M18 7.5L27 12V13.8H9V12L18 7.5Z"
          fill="#ffffff"
        />
        <rect x="11.2" y="15.8" width="2.8" height="9.2" rx="0.8" fill="#dbeafe" />
        <rect x="16.6" y="15.8" width="2.8" height="9.2" rx="0.8" fill="#ffffff" />
        <rect x="22" y="15.8" width="2.8" height="9.2" rx="0.8" fill="#dbeafe" />
        <rect x="9" y="26.2" width="18" height="2.4" rx="1" fill="#ffffff" />
      </svg>
      {showWordmark && (
        <span
          style={{
            color: isDark ? "#ffffff" : "#0b1b36",
            fontSize: size >= 34 ? "1.14rem" : "1.02rem",
            fontWeight: 800,
            letterSpacing: "-0.035em",
            whiteSpace: "nowrap",
          }}
        >
          Grantora
        </span>
      )}
    </span>
  );
}

export default GrantoraLogo;
