import React, { useState } from "react";
import BlurModal from "./BlurModal";

export default function CheckOutScreen({
  onBack,
  canCheckIn = true,
  onCheckIn,
}: {
  onBack: () => void;
  canCheckIn?: boolean;
  onCheckIn?: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="px-5">
      <div className="mt-4 flex items-center justify-between">
        <div className="w-[64px]" />
        <div className="font-semibold text-zinc-900/90">Check-in</div>
        <div className="w-[64px]" />
      </div>

      <div className="mt-10">
        <button
          className="w-full rounded-[28px] bg-white/80 backdrop-blur shadow-2xl px-6 py-6 text-lg font-semibold active:scale-[0.99] transition disabled:opacity-60"
          onClick={() => setOpen(true)}
          disabled={!canCheckIn}
        >
          CHECK IN
        </button>
        {!canCheckIn && (
          <div className="mt-3 text-center text-xs text-zinc-800/70">
            Already checked in
          </div>
        )}
      </div>

      <BlurModal
        open={open}
        title="Confirm"
        onClose={() => setOpen(false)}
        variant="alert"
      >
        <div>Save check-in now?</div>
        <div className="mt-3 flex gap-3">
          <button
            className="flex-1 rounded-xl bg-zinc-100 py-3 font-semibold"
            onClick={() => setOpen(false)}
          >
            Cancel
          </button>
          <button
            className="flex-1 rounded-xl bg-blue-500 text-white py-3 font-semibold"
            onClick={() => {
              setOpen(false);
              onCheckIn?.();
            }}
          >
            Confirm
          </button>
        </div>
      </BlurModal>
    </div>
  );
}
