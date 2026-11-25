type BrandMarkProps = { className?: string };

export default function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 512 512"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="18" y="18" width="476" height="476" rx="118" fill="#23292c" />
      <rect x="116" y="104" width="82" height="304" rx="30" fill="#f5f0e6" />
      <rect x="154" y="104" width="246" height="188" rx="78" fill="#f5f0e6" />
      <rect x="228" y="166" width="104" height="68" rx="27" fill="#23292c" />
      <rect x="205" y="226" width="205" height="84" fill="#23292c" />
      <circle cx="430" cy="98" r="22" fill="#e08569" />
    </svg>
  );
}
