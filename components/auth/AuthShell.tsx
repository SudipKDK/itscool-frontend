import { ThemeToggle, Wordmark } from "@/components/layout/brand";
import { RegisterCell } from "@/components/ui/register";
import type { AttendanceStatus } from "@/lib/types";

/** Sample morning register for the preview: what a teacher sees after taking attendance. */
const REGISTER: { roll: string; name: string; status: AttendanceStatus }[] = [
  { roll: "01", name: "Aarav Shrestha", status: "PRESENT" },
  { roll: "02", name: "Asha Gurung", status: "PRESENT" },
  { roll: "03", name: "Bikash Tamang", status: "ABSENT" },
  { roll: "04", name: "Chandra KC", status: "PRESENT" },
  { roll: "05", name: "Dipika Rai", status: "LATE" },
  { roll: "06", name: "Kiran Thapa", status: "PRESENT" },
];

/** Split layout: the form on the left; on wide screens, the product itself on the right. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-4 py-6 sm:px-8">
        <header className="flex items-center justify-between">
          <Wordmark href="/" />
          <ThemeToggle />
        </header>

        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10 animate-fade-in">
          <h1 className="text-2xl font-medium text-foreground">{title}</h1>
          <p className="mt-2 text-sm text-secondary">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <p className="mt-6 text-sm text-secondary">{footer}</p>}
        </main>

        <footer className="text-xs text-muted-foreground">© {new Date().getFullYear()} itscool</footer>
      </div>

      <aside className="hidden flex-col justify-center gap-12 border-l border-border bg-muted px-16 py-16 lg:flex" aria-label="About itscool">
        <div className="max-w-md">
          <p className="text-sm text-secondary">For the school office, the staffroom and families</p>
          <p className="mt-3 text-3xl font-medium leading-tight text-foreground">Registers, marks and fees, kept the way a school keeps them</p>
        </div>

        {/* The product, not a picture of it: today's register and a receipt from the fee book. */}
        <div className="relative max-w-md pb-16" aria-hidden>
          <div className="rounded-lg border border-border bg-surface shadow-sm">
            <div className="flex items-baseline justify-between border-b border-border px-5 py-3">
              <span className="text-sm font-medium text-foreground">Grade 8 · A</span>
              <span className="text-xs text-muted-foreground">Morning register</span>
            </div>
            <ol className="divide-y divide-border">
              {REGISTER.map((r) => (
                <li key={r.roll} className="flex items-center gap-4 px-5 py-2">
                  <span className="w-6 font-mono text-xs tabular-nums text-muted-foreground">{r.roll}</span>
                  <span className="flex-1 text-sm text-foreground">{r.name}</span>
                  <RegisterCell status={r.status} />
                </li>
              ))}
            </ol>
            <div className="border-t border-border px-5 py-3 text-xs text-secondary">
              4 present · 1 late · 1 absent, family told at 9:42
            </div>
          </div>

          <div className="absolute -right-8 bottom-0 w-64 rotate-2 rounded-lg border border-border bg-surface p-4 shadow-lg">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Receipt</p>
                <p className="font-mono text-xs text-foreground">RCT-2026-000142</p>
              </div>
              <span className="-rotate-6 rounded-sm border-2 border-primary px-2 py-0.5 text-xs font-medium text-primary">Paid</span>
            </div>
            <p className="mt-4 text-xs text-secondary">Term 1 fees · Asha Gurung</p>
            <p className="mt-1 font-mono text-xl tabular-nums text-foreground">Rs 18,000.00</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
