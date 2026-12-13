import Link from "next/link";

interface NivoLogoProps {
  href?: string;
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
}

export function NivoLogo({ href = "/", showTagline = false, size = "md" }: NivoLogoProps) {
  const boxSize = size === "lg" ? "h-11 w-11" : size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const textSize = size === "lg" ? "text-2xl" : size === "sm" ? "text-lg" : "text-xl";

  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group focus:outline-none">
      <span
        className={`${boxSize} rounded-xl bg-[#681C32] text-white flex items-center justify-center shadow-sm transition-transform group-hover:scale-[1.03]`}
      >
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none" aria-hidden="true">
          <path d="M8 24V8h3.5l9 11V8H24v16h-3.5l-9-11v11H8z" fill="currentColor" />
          <circle cx="24" cy="7" r="2.2" fill="#F3E8EC" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={`${textSize} font-bold tracking-tight text-[#681C32] font-heading`}>
          NIVO
        </span>
        {showTagline && (
          <span className="text-[11px] font-medium text-[#777777] tracking-wide mt-0.5">
            Connect. Learn. Share.
          </span>
        )}
      </span>
    </Link>
  );
}
