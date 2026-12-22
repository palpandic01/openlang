export function OpenLangLogo() {
  return (
    <svg
      viewBox="0 0 36 36"
      width="32"
      height="32"
      className="shrink-0"
      aria-hidden="true"
    >
      {/* Crisp black-and-white rounded square translate emblem */}
      <rect x="2" y="2" width="32" height="32" rx="9" fill="#000000" stroke="#FFFFFF" strokeWidth="1.8" />
      {/* Front white tile with minimalist 'A' glyph */}
      <rect x="6.5" y="7" width="13.5" height="13.5" rx="3.2" fill="#FFFFFF" />
      <path
        d="M13.25 10.6 L10.2 17.2 M13.25 10.6 L16.3 17.2 M11.2 15.1 H15.3"
        stroke="#000000"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Lower-right dark-outlined tile with clean translate lines */}
      <rect x="16" y="15.5" width="13.5" height="13.5" rx="3.2" fill="#000000" stroke="#FFFFFF" strokeWidth="1.5" />
      <path
        d="M22.75 18.8 V20.3 M19.6 20.6 H25.9 M24.4 20.6 C23.9 23 22.3 24.9 19.9 26 M21 22.3 C21.9 23.8 23.4 25.1 25.6 26"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Small crisp exchange connectors */}
      <path
        d="M22.8 10.5 H25.6 V13 M13.2 25.5 H10.4 V23"
        stroke="#FFFFFF"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
