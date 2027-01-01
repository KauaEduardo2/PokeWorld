import { spreadOf } from "../../domain/binder";
import { Face } from "./binder-pages";
import styles from "./binder.module.css";
import type { Turn } from "./use-page-turn";

type BinderBookProps = Omit<React.ComponentProps<typeof Face>, "face" | "side"> & {
  ref: React.Ref<HTMLDivElement>;
  page: number;
  turn: Turn | null;
  two: boolean;
};

/** O fichário na mesa: as páginas à vista, as argolas e a folha que estiver virando. */
export function BinderBook({ ref, page, turn, two, onOpen, onGo, ...face }: BinderBookProps) {
  // Com uma folha no ar, as páginas de baixo são a da esquerda de onde ela sai e a da direita de onde chega.
  const spread = spreadOf(page, two);
  const low = turn && spreadOf(Math.min(turn.from, turn.to), two);
  const high = turn && spreadOf(Math.max(turn.from, turn.to), two);
  const left = low ? low.left : spread.left;
  const right = high ? high.right : spread.right;
  const last = Math.max(1, face.binder.pages.length);
  const behind = Math.max(0, page - 1) / last;

  return (
    <div ref={ref} className={styles.binder} data-closed={page === 0 && !turn}>
      {left !== null && (
        <div className={styles.half} data-side="left">
          <div className={styles.board} />
          <div className={styles.stack} style={{ "--sheets": Math.ceil(4 * behind) } as React.CSSProperties} />
          <Face key={left} {...face} face={left} side="left" onOpen={onOpen} onGo={onGo} />
          <div data-left-shade className={styles.shade} />
        </div>
      )}
      <div className={styles.half} data-side="right">
        <div className={styles.board} />
        <div
          className={styles.stack}
          style={{ "--sheets": Math.ceil(4 * (1 - behind - 1 / last)) } as React.CSSProperties}
        />
        <Face key={right} {...face} face={right} side="right" onOpen={onOpen} onGo={onGo} />
        <div data-right-shade className={styles.shade} />
      </div>
      {turn && low && high && (
        <Leaf
          key={turn.id}
          front={<Face {...face} face={low.right} side="right" />}
          back={high.left !== null && <Face {...face} face={high.left} side="left" />}
        />
      )}
      {page !== 0 && turn?.from !== 0 && (
        <div aria-hidden="true" className={styles.rings}>
          <i style={{ top: "12%" }} />
          <i style={{ top: "48%" }} />
          <i style={{ top: "84%" }} />
        </div>
      )}
    </div>
  );
}

/** A folha no ar, com frente e verso. Só enfeita: o leitor de tela e o teclado já estão na página nova. */
function Leaf({ front, back }: { front: React.ReactNode; back: React.ReactNode }) {
  return (
    <div className={styles.leaves} aria-hidden="true" inert>
      <div data-leaf className={styles.leaf}>
        <div className={styles.face}>
          {front}
          <div data-front-shade className={styles.shade} />
        </div>
        <div className={`${styles.face} ${styles.back}`}>
          {back || <div className={styles.blank} />}
          <div data-back-shade className={styles.shade} />
        </div>
        <div data-sheen className={styles.sheen} />
      </div>
    </div>
  );
}
