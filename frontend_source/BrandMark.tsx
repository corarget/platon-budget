type BrandMarkProps = { className?: string };
export default function BrandMark({ className }: BrandMarkProps) {
  return <img className={className} src="/brand-mark.svg?v=4" alt="" aria-hidden="true" draggable={false} />;
}
