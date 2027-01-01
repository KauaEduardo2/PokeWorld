import { useId } from "react";

type InputProps = { id: string; "aria-describedby": string | undefined; "aria-invalid": boolean | undefined };
type FormFieldProps = {
  label: string;
  hint?: string;
  error?: string | null;
  className?: string;
  children: (props: InputProps) => React.ReactNode;
};

/** Liga rótulo, ajuda e erro ao campo. */
export function FormField({ label, hint, error, className, children }: FormFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      {children({ id, "aria-describedby": message ? messageId : undefined, "aria-invalid": error ? true : undefined })}
      {message && (
        <p
          id={messageId}
          role={error ? "alert" : undefined}
          className={`mt-1.5 text-sm ${error ? "text-danger" : "text-ink-soft"}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
