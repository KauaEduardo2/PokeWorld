import styles from "./sky.module.css";

/** `rest`: onde a nuvem fica quando não há movimento, em porcentagem da largura. `start`: segundos de travessia já feitos ao abrir. */
export type Cloud = {
  top: number | string;
  width: number | string;
  opacity: number;
  rest: number;
  seconds: number;
  start: number;
};

/** Nuvens que atravessam uma cena. Só decoração. */
export function Sky({ clouds, className = "" }: { clouds: readonly Cloud[]; className?: string }) {
  return (
    <div aria-hidden="true" className={`${styles.sky} ${className}`}>
      {clouds.map(({ top, width, opacity, rest, seconds, start }, place) => (
        <svg
          key={place}
          viewBox="0 0 92 40"
          fill="currentColor"
          className={styles.cloud}
          style={
            {
              top,
              width,
              opacity,
              "--rest": `${rest}cqw`,
              animationDuration: `${seconds}s`,
              animationDelay: `${-start}s`,
            } as React.CSSProperties
          }
        >
          <path d="M18 38a15 15 0 1 1 5-29 20 20 0 0 1 36 3 14 14 0 1 1 15 26z" />
        </svg>
      ))}
    </div>
  );
}
