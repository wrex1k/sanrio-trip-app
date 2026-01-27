import React, { useEffect, useMemo } from "react";

type Variant = "center" | "alert" | "actionsheet" | "form";
type Role = "default" | "cancel" | "destructive";

export type BlurModalButton = {
  label: string;
  onPress?: () => void | boolean | Promise<void | boolean>;
  role?: Role;
  disabled?: boolean;
  testID?: string;
};

export default function BlurModal({
  open,
  title,
  children = null,
  onClose,
  disableOutsideClose,
  variant = "center",
  buttons,
  ensureCancel = true,
  cancelLabel = "Cancel",
  shake = false,
  /** optional tailwind z-index class, e.g. 'z-50' */
  zIndex = "z-50",
}: {
  open: boolean;
  title?: string;
  children?: React.ReactNode;
  onClose: () => void;
  disableOutsideClose?: boolean;
  variant?: Variant;
  buttons?: BlurModalButton[];
  /** If true, automatically add a Cancel button when none is provided. */
  ensureCancel?: boolean;
  /** Label used for the auto-added cancel button. */
  cancelLabel?: string;
  /** If true, apply a shake animation to the modal container. */
  shake?: boolean;
  zIndex?: string;
}) {
  if (!open) return null;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !disableOutsideClose) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, disableOutsideClose, onClose]);

  const IOS_BLUE = "#0A84FF";
  const IOS_RED = "#FF453A";

  const isAlert = variant === "alert";
  const isActionSheet = variant === "actionsheet";
  const isForm = variant === "form";

  const containerAlign = isActionSheet
    ? "items-end justify-center"
    : "items-center justify-center";

  // iOS-ish dark “vibrancy” panel
  const surface = "bg-zinc-600/55 backdrop-blur-[26px] backdrop-saturate-150";
  // Use a slightly stronger divider so it reads on blurred backgrounds
  const sep = "bg-white/20";

  // iOS row sizing
  const rowBtn =
    "w-full h-12 px-4 text-[17px] leading-none select-none " +
    "active:bg-white/12 active:scale-[0.985] " +
    "transition-[transform,background-color] duration-150 ease-out " +
    "disabled:opacity-50 disabled:pointer-events-none " +
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25";

  const actionTextStyle = (role?: Role) => {
    const r = role ?? "default";
    if (r === "destructive")
      return { color: IOS_RED, fontWeight: 600 as const };
    if (r === "cancel") return { color: IOS_RED, fontWeight: 600 as const };
    // iOS default action is blue (regular weight)
    return { color: IOS_BLUE, fontWeight: 400 as const };
  };

  // ---- AUTO ADD CANCEL (if missing) ----
  const normalizedButtons = useMemo(() => {
    const src = buttons ?? [];
    const hasCancel = src.some((b) => (b.role ?? "default") === "cancel");
    if (!ensureCancel || hasCancel) return src;

    // Add a default cancel that simply closes
    const autoCancel: BlurModalButton = {
      label: cancelLabel,
      role: "cancel",
      onPress: undefined, // close happens via onClose below
    };

    // For alerts: better UX if there is at least one primary action + cancel.
    // We'll add cancel and later sort to put it on the left in 2-button layout.
    // For actionsheet: cancel will be rendered in separate group.
    // For other variants: append at the end.
    return [...src, autoCancel];
  }, [buttons, ensureCancel, cancelLabel]);

  const cancelButtons = useMemo(
    () => normalizedButtons.filter((b) => (b.role ?? "default") === "cancel"),
    [normalizedButtons],
  );
  const nonCancelButtons = useMemo(
    () => normalizedButtons.filter((b) => (b.role ?? "default") !== "cancel"),
    [normalizedButtons],
  );

  const innerClass = useMemo(() => {
    let base = "";
    if (isAlert) {
      base = [
        "relative w-full max-w-[270px] overflow-hidden rounded-[14px]",
        "shadow-[0_18px_45px_rgba(0,0,0,0.45)]",
        surface,
      ].join(" ");
    } else if (isActionSheet) {
      base = "relative w-full";
    } else if (isForm) {
      base =
        "relative w-full max-w-md rounded-[20px] overflow-hidden bg-white/85 backdrop-blur-xl shadow-2xl";
    } else {
      base =
        "relative w-full max-w-sm rounded-[28px] bg-white/75 backdrop-blur-xl shadow-2xl";
    }

    return shake ? `${base} animate-[shake_0.45s_ease-in-out]` : base;
  }, [isAlert, isActionSheet, isForm, surface, shake]);

  const shakeStyle: React.CSSProperties | undefined = shake
    ? { animation: "shake 0.45s ease-in-out" }
    : undefined;

  // --- ALERT ---
  const renderAlertButtons = () => {
    if (!normalizedButtons.length) return null;

    // iOS: if exactly 2 buttons, cancel should be LEFT, confirm/right action RIGHT
    let btns = normalizedButtons;

    if (btns.length === 2) {
      const leftIsCancel = (btns[0].role ?? "default") === "cancel";
      const rightIsCancel = (btns[1].role ?? "default") === "cancel";
      if (!leftIsCancel && rightIsCancel) {
        btns = [btns[1], btns[0]];
      }
    }

    if (btns.length === 2) {
      const left = btns[0];
      const right = btns[1];

      return (
        <div className="relative">
          <div className={`h-px ${sep}`} />

          {/* vertical connector removed: use the horizontal divider and the
              in-row vertical divider between buttons (w-px) only. */}

          <div className="flex">
            <button
              disabled={left.disabled}
              data-testid={left.testID}
              onClick={async () => {
                const r = await left.onPress?.();
                if (r === false) return;
                onClose();
              }}
              className={`${rowBtn} flex-1`}
              style={actionTextStyle(left.role)}
            >
              {left.label}
            </button>

            <div className={`w-px ${sep}`} />

            <button
              disabled={right.disabled}
              data-testid={right.testID}
              onClick={async () => {
                const r = await right.onPress?.();
                if (r === false) return;
                onClose();
              }}
              className={`${rowBtn} flex-1`}
              style={actionTextStyle(right.role)}
            >
              {right.label}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div>
        <div className={`h-px ${sep}`} />
        <div className="flex flex-col">
          {btns.map((b, i) => (
            <React.Fragment key={i}>
              <button
                disabled={b.disabled}
                data-testid={b.testID}
                onClick={async () => {
                  const r = await b.onPress?.();
                  if (r === false) return;
                  onClose();
                }}
                className={rowBtn}
                style={actionTextStyle(b.role)}
              >
                {b.label}
              </button>
              {i < btns.length - 1 && <div className={`h-px ${sep}`} />}
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  };

  const renderAlert = () => {
    const message =
      typeof children === "string" ? (
        <div className="text-[13px] leading-[18px] text-white/80 px-5 text-center">
          {children}
        </div>
      ) : (
        <div className="px-5 text-center">{children}</div>
      );

    return (
      <div className="ios-alert-field">
        <div className="pt-5 pb-4">
          {title ? (
            <div className="px-5 text-center">
              <div className="text-[17px] font-semibold text-white">
                {title}
              </div>
            </div>
          ) : null}
          <div className={title ? "mt-2" : ""}>{message}</div>
        </div>

        {renderAlertButtons()}

        <style>{`
          .ios-alert-field input,
          .ios-alert-field textarea {
            width: 100%;
            box-sizing: border-box;
            border: 1px solid rgba(255,255,255,0.10);
            background: rgba(0,0,0,0.45);
            color: rgba(255,255,255,0.92);
            border-radius: 10px;
            padding: 10px 12px;
            outline: none;
            font-size: 15px;
            line-height: 20px;
            margin-top: 10px;
          }
          .ios-alert-field input::placeholder,
          .ios-alert-field textarea::placeholder {
            color: rgba(255,255,255,0.35);
          }
          .ios-alert-field input:focus,
          .ios-alert-field textarea:focus {
            border-color: rgba(10,132,255,0.55);
            box-shadow: 0 0 0 2px rgba(10,132,255,0.22);
          }
        `}</style>
      </div>
    );
  };

  // --- ACTIONSHEET ---
  const renderActionSheet = () => {
    return (
      <div className="w-full max-w-md pb-4">
        {/* Actions group */}
        <div
          className={[
            "overflow-hidden rounded-[14px]",
            "shadow-[0_18px_45px_rgba(0,0,0,0.45)]",
            surface,
          ].join(" ")}
        >
          {title ? (
            <div className="px-4 pt-3 pb-2 text-center">
              <div className="text-[13px] font-semibold text-white/50">
                {title}
              </div>
            </div>
          ) : null}

          {title ? <div className={`h-px ${sep}`} /> : null}

          {children ? (
            <div className="px-4 py-2 text-center text-[13px] leading-[18px] text-white/60">
              {children}
            </div>
          ) : null}

          {children && nonCancelButtons.length ? (
            <div className={`h-px ${sep}`} />
          ) : null}

          <div className="flex flex-col">
            {nonCancelButtons.map((b, i) => (
              <React.Fragment key={i}>
                <button
                  disabled={b.disabled}
                  data-testid={b.testID}
                  onClick={async () => {
                    const r = await b.onPress?.();
                    if (r === false) return;
                    onClose();
                  }}
                  className={rowBtn}
                  style={{
                    color:
                      (b.role ?? "default") === "destructive"
                        ? IOS_RED
                        : IOS_BLUE,
                    fontWeight: 400,
                  }}
                >
                  {b.label}
                </button>
                {i < nonCancelButtons.length - 1 && (
                  <div className={`h-px ${sep}`} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Cancel group */}
        {cancelButtons.length ? (
          <div className="mt-3">
            {cancelButtons.map((b, i) => (
              <button
                key={i}
                disabled={b.disabled}
                data-testid={b.testID}
                onClick={async () => {
                  const r = await b.onPress?.();
                  if (r === false) return;
                  onClose();
                }}
                className={[
                  rowBtn,
                  "rounded-[14px]",
                  "shadow-[0_18px_45px_rgba(0,0,0,0.45)]",
                  surface,
                ].join(" ")}
                style={{ color: IOS_BLUE, fontWeight: 600 }}
              >
                {b.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    );
  };

  // --- FORM (keep) ---
  const renderForm = () => (
    <div className="overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-black/10 bg-white/70 backdrop-blur-[18px]">
        <div className="text-[15px] font-semibold text-zinc-900">{title}</div>
        <button
          className="text-[15px] font-semibold text-[#0A84FF] px-2 py-1 rounded-full active:bg-black/5 transition"
          onClick={onClose}
        >
          Done
        </button>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );

  // --- CENTER (generic) ---
  const renderCenter = () => (
    <div className="p-5">
      {title ? (
        <div className="text-center text-[17px] font-semibold text-zinc-900">
          {title}
        </div>
      ) : null}
      <div className={title ? "mt-3" : ""}>{children}</div>
      {normalizedButtons.length ? (
        <div className="mt-4">
          {/* horizontal divider between content and buttons */}
          <div className={`h-px ${sep}`} />

          {/* If there are exactly two actions, render them side-by-side with a vertical divider */}
          {normalizedButtons.length === 2 ? (
            <div className="flex">
              <button
                disabled={normalizedButtons[0].disabled}
                data-testid={normalizedButtons[0].testID}
                onClick={async () => {
                  const r = await normalizedButtons[0].onPress?.();
                  if (r === false) return;
                  onClose();
                }}
                className={`${rowBtn} flex-1`}
                style={actionTextStyle(normalizedButtons[0].role)}
              >
                {normalizedButtons[0].label}
              </button>

              <div className={`w-px ${sep}`} />

              <button
                disabled={normalizedButtons[1].disabled}
                data-testid={normalizedButtons[1].testID}
                onClick={async () => {
                  const r = await normalizedButtons[1].onPress?.();
                  if (r === false) return;
                  onClose();
                }}
                className={`${rowBtn} flex-1`}
                style={actionTextStyle(normalizedButtons[1].role)}
              >
                {normalizedButtons[1].label}
              </button>
            </div>
          ) : (
            <div className="mt-2 space-y-2">
              {normalizedButtons.map((b, i) => (
                <React.Fragment key={i}>
                  <button
                    disabled={b.disabled}
                    data-testid={b.testID}
                    onClick={async () => {
                      const r = await b.onPress?.();
                      if (r === false) return;
                      onClose();
                    }}
                    className={[
                      rowBtn,
                      "rounded-[14px]",
                      "shadow-[0_18px_45px_rgba(0,0,0,0.45)]",
                      surface,
                    ].join(" ")}
                    style={actionTextStyle(b.role)}
                  >
                    {b.label}
                  </button>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );

  return (
    <div className={`fixed inset-0 ${zIndex} flex ${containerAlign} px-5 pb-6`}>
      {/* overlay must not capture clicks */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-none" />

      {/* click-catcher */}
      <div
        className="absolute inset-0"
        onMouseDown={(e) => {
          if (disableOutsideClose) return;
          if (e.target === e.currentTarget) onClose();
        }}
      />

      <div
        className={innerClass}
        style={shakeStyle}
        role="dialog"
        aria-modal="true"
      >
        {isActionSheet
          ? renderActionSheet()
          : isAlert
            ? renderAlert()
            : isForm
              ? renderForm()
              : renderCenter()}
      </div>
    </div>
  );
}
