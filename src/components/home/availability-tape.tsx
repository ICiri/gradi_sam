export default function AvailabilityTape() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute right-[-12%] bottom-[34%] left-[-12%] z-20 -rotate-6 overflow-hidden bg-brand py-3 text-center text-navy-900 shadow-[0_14px_28px_rgba(0,0,0,0.38)] ring-1 ring-black/40 sm:bottom-[31%] lg:right-[-8%] lg:bottom-[29%] lg:left-[-4%]"
    >
      <span
        className="absolute inset-x-0 top-0 h-1.5"
        style={{
          backgroundImage:
            "repeating-linear-gradient(135deg, #111827 0 18px, #F4B400 18px 36px)",
        }}
      />
      <p className="text-xs font-black tracking-[0.32em] uppercase sm:text-sm lg:text-base">
        DOSTUPNO ODMAH
      </p>
      <span
        className="absolute inset-x-0 bottom-0 h-1.5"
        style={{
          backgroundImage:
            "repeating-linear-gradient(135deg, #111827 0 18px, #F4B400 18px 36px)",
        }}
      />
    </div>
  );
}
