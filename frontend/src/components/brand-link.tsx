import Image from "next/image";
import Link from "next/link";

export function BrandLink({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`brand-link ${className}`}>
      <Image src="/images/skyops-mark.png" width={40} height={40} alt="" />
      <span>SkyOps</span>
    </Link>
  );
}
