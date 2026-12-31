const hill = "transition-[fill] duration-500";

/** Paisagem no tom do deck, com a Poké Bola como sol, que sai quando o conteúdo a cobriria. Só decoração. */
export function Scene({ className = "", ball = true, children }: { className?: string; ball?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`relative isolate overflow-hidden rounded-[28px] bg-sky transition-colors duration-500 ${className}`}>
      {ball && (
        <svg
          data-ball
          className="absolute top-[42%] right-[9%] -z-10 aspect-square h-[46%] text-sky md:top-[8%] md:h-[74%]"
          viewBox="0 0 100 100"
          aria-hidden="true"
        >
          <circle cx="50" cy="50" r="50" fill="#fff" fillOpacity="0.6" />
          <path d="M0 50h100" stroke="currentColor" strokeWidth="4" />
          <circle cx="50" cy="50" r="13" fill="#fff" stroke="currentColor" strokeWidth="4" />
        </svg>
      )}
      <svg
        className="absolute inset-x-0 bottom-0 -z-10 h-[62%] w-full"
        viewBox="0 0 1200 280"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path className={`fill-hill opacity-55 ${hill}`} d="M0 150C120 70 210 60 330 120S560 40 700 90 960 20 1200 110V280H0z" />
        <path className={`fill-hill ${hill}`} d="M0 210C160 130 300 170 430 190S700 120 860 160 1080 120 1200 170V280H0z" />
        <path className={`fill-ground ${hill}`} d="M0 262C200 226 380 236 560 246S900 206 1200 236V280H0z" />
      </svg>
      {children}
    </div>
  );
}
