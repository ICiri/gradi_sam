export default function AvailabilityTape({ label }: { label: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-2 right-[-4.6rem] z-30 w-[17rem] rotate-[12deg] sm:top-3 sm:right-[-4rem] sm:w-[23rem] lg:top-[1.4rem] lg:right-[-3.2rem] lg:w-[32rem] lg:rotate-[10deg]"
    >
      <div className="relative flex h-9 items-center justify-center overflow-hidden border-y-2 border-navy-900 bg-brand px-14 shadow-[0_15px_28px_rgba(0,0,0,0.48)] sm:h-11 sm:px-20 lg:h-14 lg:px-24">
        <span className="absolute inset-y-0 left-0 w-12 bg-[repeating-linear-gradient(135deg,#081220_0_9px,#f4b400_9px_18px)] sm:w-16 lg:w-20" />
        <strong className="whitespace-nowrap text-[10px] font-black tracking-[0.04em] text-navy-900 uppercase sm:text-sm lg:text-xl">
          {label}
        </strong>
        <span className="absolute inset-y-0 right-0 w-12 bg-[repeating-linear-gradient(135deg,#081220_0_9px,#f4b400_9px_18px)] sm:w-16 lg:w-20" />
      </div>
    </div>
  );
}
