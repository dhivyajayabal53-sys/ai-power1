import { getInitials } from "@/lib/format";

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_MAP = {
  xs: "h-7 w-7 text-[11px]",
  sm: "h-9 w-9 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-base",
  xl: "h-24 w-24 text-2xl",
};

export function Avatar({ src, name, size = "md", className = "" }: AvatarProps) {
  const dim = SIZE_MAP[size];
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name || "Learner avatar"}
        className={`${dim} rounded-full object-cover border border-[#ECE7E8] shrink-0 bg-[#F3E8EC] ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name || "Learner avatar"}
      className={`${dim} rounded-full bg-[#F3E8EC] text-[#681C32] font-semibold flex items-center justify-center border border-[#E5D5DA] shrink-0 select-none ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
