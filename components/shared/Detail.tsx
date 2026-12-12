/** One label and value in a read-only details list (inside a <dl>). */
export function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={mono ? "mt-0.5 font-mono text-sm text-foreground" : "mt-0.5 text-sm text-foreground"}>{value}</dd>
    </div>
  );
}
