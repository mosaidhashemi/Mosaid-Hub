import Link from "next/link";
import { BRAND } from "@/lib/brand";

export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="0.5" stopColor="#60a5fa" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <path
        d="M31.5 11.5A14 14 0 1 0 31.5 28.5"
        fill="none"
        stroke="url(#logo-g)"
        strokeWidth="7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label={BRAND.full}>
      <LogoMark />
      <span className="whitespace-nowrap text-[17px] font-extrabold tracking-[0.06em]">
        {BRAND.primary} <span className="font-semibold text-muted">{BRAND.secondary}</span>
      </span>
    </Link>
  );
}
