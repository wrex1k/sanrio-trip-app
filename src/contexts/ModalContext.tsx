import React, { createContext, useContext, useMemo, useState } from "react";
import BlurModal, { BlurModalButton } from "../components/BlurModal";

type ConfirmOpts = {
  title?: string;
  text?: string | React.ReactNode;
  variant?: "alert" | "center" | "form" | "actionsheet";
  onConfirm?: () => void | Promise<void>;
  zIndex?: string;
  shake?: boolean;
};

type PasswordOpts = {
  title?: string;
  for?: string;
  placeholder?: string;
  validate: (val: string) => boolean | Promise<boolean>;
  onSuccess?: () => void | Promise<void>;
  zIndex?: string;
  shakeOnFail?: boolean;
};

type ModalContextType = {
  openConfirm: (opts: ConfirmOpts) => void;
  openPassword: (opts: PasswordOpts) => void;
  close: () => void;
};

const ModalCtx = createContext<ModalContextType | null>(null);

export function useModal() {
  const ctx = useContext(ModalCtx);
  if (!ctx) throw new Error("useModal must be used within ModalProvider");
  return ctx;
}

export function ModalProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [opts, setOpts] = useState<ConfirmOpts | null>(null);
  const [pwOpts, setPwOpts] = useState<PasswordOpts | null>(null);
  const [pwValue, setPwValue] = useState("");
  const [pwStatus, setPwStatus] = useState<"idle" | "ok" | "bad">("idle");
  const [pwShake, setPwShake] = useState(false);

  const openConfirm = (o: ConfirmOpts) => {
    setPwOpts(null);
    setOpts(o);
    setPwValue("");
    setPwStatus("idle");
    setPwShake(false);

    // Defer opening to next frame to avoid click/tap event leaking into background
    requestAnimationFrame(() => setOpen(true));
  };

  const openPassword = (o: PasswordOpts) => {
    setOpts(null);
    setPwOpts(o);
    setPwValue("");
    setPwStatus("idle");
    setPwShake(false);
    // Defer opening to next frame to avoid click/tap event leaking into background
    requestAnimationFrame(() => setOpen(true));
  };

  const close = () => {
    setOpen(false);
    setTimeout(() => setOpts(null), 200);
  };

  const ctx = useMemo(() => ({ openConfirm, openPassword, close }), []);

  const buttons: BlurModalButton[] = opts
    ? [
        { label: "Cancel", role: "cancel" },
        {
          label: "Confirm",
          role: "default",
          onPress: async () => {
            try {
              await opts.onConfirm?.();
            } catch {}
          },
        },
      ]
    : pwOpts
      ? [
          { label: "Cancel", role: "cancel" },
          {
            label: "OK",
            role: "default",
            onPress: async () => {
              if (!pwOpts) return;
              try {
                const ok = await pwOpts.validate(pwValue);
                if (!ok) {
                  setPwStatus("bad");
                  if (pwOpts.shakeOnFail !== false) {
                    setPwShake(true);
                    try {
                      if ((navigator as any).vibrate)
                        (navigator as any).vibrate(10);
                    } catch {}
                    window.setTimeout(() => setPwShake(false), 450);
                  }
                  return false;
                }
                setPwStatus("ok");
                await pwOpts.onSuccess?.();
              } catch {}
            },
          },
        ]
      : [];

  return (
    <ModalCtx.Provider value={ctx}>
      {children}
      <BlurModal
        open={open}
        title={opts?.title || pwOpts?.title}
        variant={(opts?.variant as any) || (pwOpts ? "alert" : "alert")}
        onClose={() => close()}
        buttons={buttons}
        zIndex={opts?.zIndex || pwOpts?.zIndex || "z-60"}
        shake={!!opts?.shake || !!pwShake}
      >
        {opts ? (
          opts.text
        ) : pwOpts ? (
          <div className="transition">
            <div className="relative">
              <input
                value={pwValue}
                onChange={(e) => setPwValue(e.target.value)}
                className="w-full rounded-xl px-4 py-3 bg-zinc-100 text-base outline-none focus:bg-zinc-200/50 transition"
                placeholder={pwOpts.placeholder || "Password"}
                type="text"
                inputMode="text"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
              />
            </div>
            {pwStatus === "bad" && (
              <div className="mt-2 text-[13px] text-red-500 text-center">
                Access Denied
              </div>
            )}
            {pwStatus === "ok" && (
              <div className="mt-2 text-[13px] text-green-600 text-center">
                Access Granted
              </div>
            )}
          </div>
        ) : null}
      </BlurModal>
    </ModalCtx.Provider>
  );
}

export default ModalCtx;
