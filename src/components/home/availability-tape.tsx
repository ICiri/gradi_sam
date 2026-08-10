import Image from "next/image";

export default function AvailabilityTape() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-3 right-[-3.2rem] z-30 w-[13.5rem] rotate-[14deg] sm:top-4 sm:right-[-2.5rem] sm:w-[18rem] lg:top-[4.5rem] lg:right-[-1.5rem] lg:w-[21rem] lg:rotate-[13deg]"
    >
      <Image
        src="/images/home/preuzmi-odmah-ribbon.png"
        alt=""
        width={1407}
        height={197}
        priority
        className="h-auto w-full select-none drop-shadow-[0_16px_30px_rgba(0,0,0,0.5)]"
      />
    </div>
  );
}
