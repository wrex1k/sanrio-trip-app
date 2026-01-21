import React from "react";
import classNames from "../utils/classNames";

type Variant = "default" | "cancel" | "destructive";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  fullWidth?: boolean;
};

export default function IosButton({
  variant = "default",
  fullWidth = true,
  className,
  disabled,
  children,
  ...rest
}: Props) {
  const base = [
    fullWidth ? "w-full" : "",
    "rounded-[14px]",
    "px-4",
    "py-[14px]",
    "text-[17px]",
    "font-semibold",
    "backdrop-blur-[20px]",
    "backdrop-saturate-150",
    "shadow-[0_10px_30px_rgba(0,0,0,0.35)]",
    "transition-all",
    "duration-150",
    "ease-out",
    "active:bg-white/20",
    "active:scale-[0.985]",
    "focus-visible:outline-none",
    "focus-visible:ring-2",
    "focus-visible:ring-white/30",
    "focus-visible:ring-offset-0",
    disabled ? "opacity-50 pointer-events-none" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const variantClass =
    variant === "cancel"
      ? "text-[#0A84FF]"
      : variant === "destructive"
        ? "text-[#FF453A]"
        : "text-white/90";

  const bg = "bg-black/50";

  return (
    <button
      {...rest}
      disabled={disabled}
      className={classNames(base, bg, variantClass, className)}
    >
      {children}
    </button>
  );
}
