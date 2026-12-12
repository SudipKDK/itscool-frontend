"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  Bell,
  Check,
  ChevronsUpDown,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
} from "lucide-react";
import { useAuth, type UserSchool } from "@/lib/auth";
import { authApi, schoolsApi, studentsApi } from "@/lib/api";
import { schoolNameSchema } from "@/lib/schemas";
import { accentCss, isHexColor } from "@/lib/theme";
import { useUnreadCounts } from "@/lib/unread";
import { cn, getInitials, roleLabel } from "@/lib/utils";
import {
  AlertBanner,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  FormField,
  Input,
  PageSkeleton,
  SheetContent,
} from "@/components/ui";
import { isActive, visibleNav, type NavGroup } from "./nav";
import { CommandPalette, useCommandPaletteHotkey } from "./CommandPalette";
import { ThemeToggle, Wordmark } from "./brand";
import { ChildSwitcher } from "@/features/portal/ChildSwitcher";

const COLLAPSED_KEY = "itscool.sidebarCollapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { status, me, schoolId, currentSchool, superAdmin, can, logout, reload } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const unread = useUnreadCounts();
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const mobileOpen = mobileOpenPath === pathname; // closes itself on navigation
  const [createSchoolOpen, setCreateSchoolOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false; // prerender: the skeleton shows first anyway
    try {
      return localStorage.getItem(COLLAPSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  useCommandPaletteHotkey(setPaletteOpen);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSED_KEY, c ? "0" : "1");
      } catch {
        // private browsing: the choice just won't persist
      }
      return !c;
    });
  }, []);

  useEffect(() => {
    if (status === "anonymous") router.replace("/login");
  }, [status, router]);

  const resendVerification = useMutation({
    mutationFn: () => authApi.requestVerifyEmail(),
    onSuccess: (res) => {
      if (res.alreadyVerified) {
        toast.success("Email is already verified.");
        void reload();
      } else {
        toast.success("Verification email sent. Check your inbox.");
      }
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const nav = useMemo(() => visibleNav({ can, inSchool: !!schoolId, superAdmin }), [can, schoolId, superAdmin]);

  if (status !== "authenticated" || !me) {
    return (
      <div className="mx-auto max-w-6xl p-6 sm:p-8">
        <PageSkeleton />
      </div>
    );
  }

  const badges = { notifications: unread.notifications, announcements: unread.announcements, messages: unread.messages };
  const brand = currentSchool?.brandColor;

  return (
    <Tooltip.Provider delayDuration={300}>
      {/* Validated again here: this string becomes CSS. */}
      {brand && isHexColor(brand) && <style>{accentCss(brand)}</style>}

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:shadow-lg"
      >
        Skip to content
      </a>

      <div className="flex min-h-screen bg-canvas">
        <aside
          className={cn(
            "no-print hidden shrink-0 border-r border-border bg-surface transition-[width] duration-250 ease-out lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col",
            collapsed ? "w-16" : "w-64"
          )}
        >
          <Sidebar nav={nav} badges={badges} pathname={pathname} collapsed={collapsed} onToggle={toggleCollapsed} />
        </aside>

        <Dialog open={mobileOpen} onOpenChange={(o) => setMobileOpenPath(o ? pathname : null)}>
          <SheetContent side="left" title="Navigation" className="max-w-72 lg:hidden">
            <Sidebar nav={nav} badges={badges} pathname={pathname} collapsed={false} />
          </SheetContent>
        </Dialog>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-surface/90 px-3 backdrop-blur-sm sm:gap-3 sm:px-6">
            <Button variant="ghost" size="icon-sm" className="max-sm:size-10 lg:hidden" onClick={() => setMobileOpenPath(pathname)} aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </Button>

            <SchoolSwitcher onCreateSchool={() => setCreateSchoolOpen(true)} />
            {/* Reads ?child=; its own Suspense keeps the rest of the shell static. */}
            <Suspense fallback={null}>
              <ChildSwitcher />
            </Suspense>

            <div className="flex-1" />

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex h-8 items-center gap-2 rounded-md border border-border bg-canvas px-2.5 text-sm max-sm:size-10 max-sm:justify-center max-sm:px-0 text-muted-foreground shadow-2xs transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:w-56"
              aria-label="Search (Ctrl K)"
              aria-keyshortcuts="Control+K Meta+K"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <span className="hidden flex-1 text-left sm:inline">Search</span>
              <kbd className="hidden rounded border border-border bg-surface px-1.5 font-mono text-2xs sm:inline">⌘K</kbd>
            </button>

            {schoolId && can("school.read") && (
              <Button asChild variant="ghost" size="icon-sm" className="relative max-sm:size-10">
                <Link href="/notifications" aria-label={unread.notifications ? `Notifications, ${unread.notifications} unread` : "Notifications"}>
                  <Bell className="h-4 w-4" />
                  {unread.notifications > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-primary px-1 text-center text-2xs font-medium leading-4 text-on-primary" aria-hidden>
                      {unread.notifications > 9 ? "9+" : unread.notifications}
                    </span>
                  )}
                </Link>
              </Button>
            )}

            <ThemeToggle />
            <ProfileMenu onCreateSchool={() => setCreateSchoolOpen(true)} onLogout={() => void logout()} />
          </header>

          <div className="mx-auto w-full max-w-360 space-y-3 px-4 pt-4 empty:hidden sm:px-8">
            {currentSchool?.suspended && (
              <AlertBanner tone="danger" title="School account suspended">
                Access to {currentSchool.name} is temporarily disabled. Switch to another school or contact the platform administrator.
              </AlertBanner>
            )}
            {/* Dashboard only: Settings has its own verify control, and the profile menu notes it everywhere. */}
            {!me.emailVerified && pathname === "/dashboard" && (
              <AlertBanner
                tone="warning"
                title="Verify your email address"
                action={
                  <Button size="xs" variant="outline" loading={resendVerification.isPending} onClick={() => resendVerification.mutate()}>
                    Send verification link
                  </Button>
                }
              >
                Confirm your inbox ({me.email}) to secure password recovery and notifications.
              </AlertBanner>
            )}
          </div>

          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-360 flex-1 px-4 py-6 focus:outline-none sm:px-8 sm:py-8">
            {children}
          </main>
        </div>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} nav={nav} onCreateSchool={() => setCreateSchoolOpen(true)} />
      <CreateSchoolModal open={createSchoolOpen} onOpenChange={setCreateSchoolOpen} />
    </Tooltip.Provider>
  );
}

function Sidebar({
  nav,
  badges,
  pathname,
  collapsed,
  onToggle,
}: {
  nav: NavGroup[];
  badges: Record<"notifications" | "announcements" | "messages", number>;
  pathname: string;
  collapsed: boolean;
  onToggle?: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-14 shrink-0 items-center border-b border-border", collapsed ? "justify-center" : "justify-between px-4")}>
        {!collapsed && <Wordmark />}
        {onToggle && (
          <Button variant="ghost" size="icon-sm" onClick={onToggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}>
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </Button>
        )}
      </div>

      <nav aria-label="Main" className={cn("flex-1 space-y-6 overflow-y-auto py-4", collapsed ? "px-2" : "px-3")}>
        {nav.map((group) => (
          <div key={group.title}>
            {collapsed ? (
              <div className="mx-2 mb-2 border-t border-border first:hidden" aria-hidden />
            ) : (
              <div className="mb-2 px-2.5 text-xs text-muted-foreground">{group.title}</div>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item, pathname);
                const count = item.badge ? badges[item.badge] : 0;
                const link = (
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    aria-label={collapsed ? (count ? `${item.label}, ${count} unread` : item.label) : undefined}
                    className={cn(
                      "relative flex items-center gap-2.5 rounded-md text-sm font-medium transition-colors duration-150",
                      collapsed ? "h-8 justify-center" : "h-8 px-2.5",
                      active ? "bg-muted text-foreground ring-1 ring-inset ring-border [&>svg]:text-primary" : "text-secondary hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                    {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                    {count > 0 &&
                      (collapsed ? (
                        <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" aria-hidden />
                      ) : (
                        <span className="font-mono text-2xs tabular-nums text-primary">
                          {count > 99 ? "99+" : count}
                        </span>
                      ))}
                  </Link>
                );
                return (
                  <li key={item.href}>
                    {collapsed ? (
                      <Tooltip.Root>
                        <Tooltip.Trigger asChild>{link}</Tooltip.Trigger>
                        <Tooltip.Portal>
                          <Tooltip.Content
                            side="right"
                            sideOffset={8}
                            className="z-50 rounded-md bg-foreground px-2 py-1 text-xs font-medium text-canvas shadow-lg animate-fade-in"
                          >
                            {item.label}
                          </Tooltip.Content>
                        </Tooltip.Portal>
                      </Tooltip.Root>
                    ) : (
                      link
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

/** School monogram tile in the school's own accent (a logo upload replaces this later). */
function SchoolMark({ school, className }: { school: UserSchool; className?: string }) {
  if (school.logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- tiny, already-optimised logo from our own API; next/image adds nothing here
    return <img src={school.logoUrl} alt="" className={cn("h-7 w-7 shrink-0 rounded-md object-contain", className)} />;
  }
  return (
    <span
      className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary-soft text-2xs font-medium text-primary", className)}
      aria-hidden
    >
      {getInitials(school.name)}
    </span>
  );
}

function SchoolSwitcher({ onCreateSchool }: { onCreateSchool: () => void }) {
  const { schools, currentSchool, schoolId, superAdmin, selectSchool } = useAuth();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex min-w-0 shrink items-center gap-2 rounded-md px-1.5 py-1 text-left transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:max-w-xs"
          aria-label="Switch school"
        >
          {currentSchool && <SchoolMark school={currentSchool} />}
          {/* Families rarely switch schools: on phones their bar keeps room for the child switcher. */}
          <span className={cn("min-w-0", currentSchool?.roles.some((r) => r === "GUARDIAN") && "hidden sm:block")}>
            <span className="block truncate text-sm font-medium text-foreground">
              {currentSchool?.name ?? (superAdmin ? "Platform console" : "Select a school")}
            </span>
            {currentSchool && (
              <span className="hidden truncate text-2xs text-muted-foreground sm:block">
                {currentSchool.suspended ? "Suspended" : currentSchool.roles.map(roleLabel).join(", ")}
              </span>
            )}
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" align="start">
        <DropdownMenuLabel>Your schools</DropdownMenuLabel>
        {schools.length === 0 ? (
          <div className="px-2.5 py-2 text-xs text-muted-foreground">You aren&apos;t a member of any school yet.</div>
        ) : (
          schools.map((s) => (
            <DropdownMenuItem key={s.id} onClick={() => selectSchool(s.id)} className="gap-2.5">
              <SchoolMark school={s} className="h-6 w-6" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{s.name}</span>
                <span className="block truncate text-2xs text-muted-foreground">{s.roles.map(roleLabel).join(", ")}</span>
              </span>
              {s.suspended && <Badge variant="danger">Suspended</Badge>}
              {s.id === schoolId && <Check className="h-3.5 w-3.5 text-primary" aria-label="Current school" />}
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onCreateSchool}>
          <Plus className="h-3.5 w-3.5" />
          Create a school
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ProfileMenu({ onCreateSchool, onLogout }: { onCreateSchool: () => void; onLogout: () => void }) {
  const { me, currentSchool, superAdmin, schoolId, rolesInSchool } = useAuth();
  // Students see their own name, not their login email (same query as the portal's).
  const isStudent = rolesInSchool.includes("STUDENT");
  const student = useQuery({ queryKey: ["student-me", schoolId], enabled: isStudent, queryFn: () => studentsApi.me() });
  if (!me) return null;
  const name = isStudent && student.data ? `${student.data.firstName} ${student.data.lastName}` : me.email;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft max-sm:size-10 text-2xs font-medium text-primary transition-shadow duration-150 hover:ring-2 hover:ring-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          aria-label="Account menu"
        >
          {getInitials(name)}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <div className="truncate text-sm font-medium text-foreground">{name}</div>
          {name !== me.email && <div className="truncate text-2xs text-muted-foreground">{me.email}</div>}
          <div className="text-2xs text-muted-foreground">
            {superAdmin ? "Super admin" : currentSchool?.roles.map(roleLabel).join(", ") ?? "Member"}
            {!me.emailVerified && " · email not verified"}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings className="h-4 w-4" />
            Profile & security
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onCreateSchool}>
          <Plus className="h-4 w-4" />
          Create a school
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-danger focus:text-danger" onClick={onLogout}>
          <LogOut className="h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function CreateSchoolModal({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { selectSchool, reload } = useAuth();
  const form = useForm<{ name: string }>({
    resolver: zodResolver(schoolNameSchema),
    defaultValues: { name: "" },
  });

  const create = useMutation({
    mutationFn: (values: { name: string }) => schoolsApi.create(values),
    onSuccess: async (school) => {
      toast.success(`Created "${school.name}"`);
      await reload();
      selectSchool(school.id);
      form.reset();
      onOpenChange(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Create a new school</DialogTitle>
          <DialogDescription>You become its administrator, with full access to set up years, classes and staff.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => create.mutate(v))} className="space-y-4">
          <FormField label="School name" required error={form.formState.errors.name?.message}>
            <Input placeholder="e.g. Himalayan Valley Academy" {...form.register("name")} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              Create school
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
