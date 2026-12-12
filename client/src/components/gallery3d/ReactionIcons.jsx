// Small line icons for the reaction buttons (heart, sparkle, light bulb); filled when the reaction is chosen.

// Shared <svg> wrapper: 24x24 grid, drawn in currentColor, hidden from screen readers (the button has a label).
function Icon({ children, className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  );
}

export function HeartIcon({ filled, className }) {
  return (
    <Icon className={className}>
      <path
        d="M12 19.5C12 19.5 4.5 14.8 4.5 9.6 4.5 7.3 6.3 5.5 8.5 5.5c1.5 0 2.8.8 3.5 2.1.7-1.3 2-2.1 3.5-2.1 2.2 0 4 1.8 4 4.1 0 5.2-7.5 9.9-7.5 9.9Z"
        fill={filled ? 'currentColor' : 'none'}
      />
    </Icon>
  );
}

export function SparkleIcon({ filled, className }) {
  return (
    <Icon className={className}>
      <path
        d="M11 4.5c.5 4.1 3 6.6 7 7-4 .5-6.5 3-7 7-.5-4-3-6.5-7-7 4-.4 6.5-2.9 7-7Z"
        fill={filled ? 'currentColor' : 'none'}
      />
      <path d="M18.5 3v3M17 4.5h3" />
    </Icon>
  );
}

export function BulbIcon({ filled, className }) {
  return (
    <Icon className={className}>
      <path
        d="M12 3.5a5.5 5.5 0 0 0-3.2 10c.7.5 1.2 1.3 1.2 2.2v1.3h4v-1.3c0-.9.5-1.7 1.2-2.2A5.5 5.5 0 0 0 12 3.5Z"
        fill={filled ? 'currentColor' : 'none'}
      />
      <path d="M10 20.5h4" />
    </Icon>
  );
}
