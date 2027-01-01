import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { categories, categoryLabels, type Card, type CardCategory } from "@/modules/catalog/domain/card";
import { gridOf, layoutSections, visibleItems } from "../domain/grid";

const HEADING = 48;
/** Folga acima e abaixo da janela, para a rolagem não alcançar um vazio. */
const SPARE = 600;
/** A lista só é refeita a cada tanto de rolagem ou de altura, e não a cada pixel. */
const STEP = 200;

/** `scrollTo` responde se há cartas da categoria. */
export type LibraryGridHandle = { scrollTo: (category: CardCategory) => boolean };
type LibraryGridProps = {
  cards: readonly Card[];
  scroller: React.RefObject<HTMLDivElement | null>;
  ref: React.Ref<LibraryGridHandle>;
  children: (card: Card) => React.ReactNode;
};

/** Todas as cartas, por categoria. A barra de rolagem conta com todas, mas só existem na página as que estão perto da janela. */
export function LibraryGrid({ cards, scroller, ref, children }: LibraryGridProps) {
  const [view, setView] = useState({ width: 0, height: 0, top: 0 });
  /** A carta com o foco do teclado continua na página mesmo longe da janela; sem isso o foco se perderia. */
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const area = scroller.current;
    const content = root.current;
    if (!area || !content) return;
    const measure = () => {
      const next = {
        width: content.clientWidth,
        height: Math.ceil(area.clientHeight / STEP) * STEP,
        top: Math.floor(area.scrollTop / STEP) * STEP,
      };
      setView((current) =>
        current.width === next.width && current.height === next.height && current.top === next.top ? current : next,
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    observer.observe(content);
    area.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      area.removeEventListener("scroll", measure);
    };
  }, [scroller]);

  const grid = gridOf(Math.max(view.width, 1));
  const groups = categories.map((category) => cards.filter((card) => card.category === category));
  const { sections, height } = layoutSections(
    groups.map((group) => group.length),
    grid,
    HEADING,
  );

  useImperativeHandle(ref, () => ({
    scrollTo(category) {
      const section = sections[categories.indexOf(category)];
      if (!section || !root.current) return false;
      scroller.current?.scrollTo({ top: section.top + root.current.offsetTop - 8 });
      return true;
    },
  }));

  return (
    <div ref={root} className="relative" style={{ height }}>
      {view.width > 0 &&
        sections.map((section, position) => {
          if (!section) return null;
          const group = groups[position]!;
          const category = categories[position]!;
          const { first, last } = visibleItems(
            section,
            grid,
            { top: view.top, bottom: view.top + STEP + view.height },
            SPARE,
          );
          const shown = Array.from({ length: last - first }, (_, offset) => first + offset);
          const focused = focusedId === null ? -1 : group.findIndex((card) => card.id === focusedId);
          if (focused >= 0 && focused < first) shown.unshift(focused);
          if (focused >= last) shown.push(focused);
          return (
            <section key={category} aria-label={categoryLabels[category]}>
              <h2 className="absolute text-xl font-semibold tracking-tight" style={{ top: section.top }}>
                {categoryLabels[category]}{" "}
                <span className="text-base font-normal text-ink-soft tabular-nums">
                  {group.length.toLocaleString("pt-BR")}
                </span>
              </h2>
              <ul>
                {shown.map((index) => {
                  const card = group[index]!;
                  const column = index % grid.columns;
                  return (
                    <li
                      key={card.id}
                      aria-setsize={group.length}
                      aria-posinset={index + 1}
                      onFocus={() => setFocusedId(card.id)}
                      // Abrir a janela da carta não conta como sair: ao fechar, o foco volta para cá.
                      onBlur={({ currentTarget, relatedTarget }) =>
                        !currentTarget.contains(relatedTarget) &&
                        !relatedTarget?.closest("dialog") &&
                        setFocusedId(null)
                      }
                      className="absolute"
                      style={{
                        top: section.rowsTop + Math.floor(index / grid.columns) * grid.rowHeight,
                        left: column * (grid.cardWidth + grid.gap),
                        width: grid.cardWidth,
                      }}
                    >
                      {children(card)}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
    </div>
  );
}
