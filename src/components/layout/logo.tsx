import Image from "next/image";
import Link from "next/link";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`brand-mark${light ? " brand-mark-light" : ""}`}
      aria-label="Coding World home"
    >
      <Image
        src="/images/logo.webp"
        alt="Coding World"
        width={640}
        height={163}
        priority
        className="brand-logo-image"
      />
    </Link>
  );
}
