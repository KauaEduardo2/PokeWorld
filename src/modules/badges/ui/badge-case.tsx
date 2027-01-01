import styles from "./badge-case.module.css";

/** O estojo aberto. `className` organiza os encaixes no feltro. */
export function BadgeCase({
  className,
  small = false,
  ref,
  children,
}: {
  className: string;
  small?: boolean;
  ref?: React.Ref<HTMLUListElement>;
  children: React.ReactNode;
}) {
  return (
    <div className={`${styles.shell} ${small ? styles.small : ""}`}>
      <ul ref={ref} className={`${styles.felt} ${className}`}>
        {children}
      </ul>
      <span className={styles.latch} />
    </div>
  );
}
