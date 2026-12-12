"use client";

import { useState, type CSSProperties } from "react";
import { useTheme } from "next-themes";
import { Check, Palette } from "lucide-react";
import { ACCENT_PRESETS, accentVars, isHexColor } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { useUrlState } from "@/lib/useUrlState";
import { LogoCard } from "@/features/settings/LogoCard";
import { RolesMatrix } from "@/features/settings/RolesMatrix";
import { HolidayCalendar } from "@/features/settings/HolidayCalendar";
import { MyTeacherProfile } from "@/features/settings/MyTeacherProfile";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { LogOut, MailCheck, Shield } from "lucide-react";
import { authApi, schoolsApi, studentsApi } from "@/lib/api";
import { describeClient } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { formatDateIn, formatDateTime, getCalendar, setCalendar, type Calendar } from "@/lib/dates";
import { formatBsDay } from "@/lib/bs";
import { changePasswordFormSchema, schoolNameSchema } from "@/lib/schemas";
import type { z } from "zod";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  ErrorState,
  FormField,
  Input,
  NativeSelect,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";

const FAILURE: Record<string, string> = { bad_password: "wrong password", unknown_email: "unknown email", locked: "account locked" };
const LOOPBACK = new Set(["::1", "127.0.0.1", "::ffff:127.0.0.1"]);

export default function SettingsPage() {
  const { me, schoolId, currentSchool, can, reload, logout, rolesInSchool } = useAuth();
  const isStudent = rolesInSchool.includes("STUDENT");
  const student = useQuery({ queryKey: ["student-me", schoolId], enabled: isStudent, queryFn: () => studentsApi.me() });
  const enrollment = student.data?.enrollments[0];
  const qc = useQueryClient();
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);
  const [url, setUrl] = useUrlState({ tab: "account" });
  const tab = url.tab;

  const history = useQuery({
    queryKey: ["login-history", me?.id],
    queryFn: () => authApi.loginHistory(),
  });

  const pwForm = useForm<z.infer<typeof changePasswordFormSchema>>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const changePw = useMutation({
    mutationFn: (v: z.infer<typeof changePasswordFormSchema>) =>
      authApi.changePassword({
        currentPassword: v.currentPassword,
        newPassword: v.newPassword,
      }),
    onSuccess: async () => {
      toast.success("Password changed. Please sign in again.");
      await logout();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const verify = useMutation({
    mutationFn: () => authApi.requestVerifyEmail(),
    onSuccess: (res) => {
      if (res.alreadyVerified) {
        toast.success("Email is already verified");
        void reload();
      } else {
        toast.success("Verification email sent");
      }
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const logoutAll = useMutation({
    mutationFn: () => authApi.logoutAll(),
    onSuccess: async () => {
      toast.success("Signed out from all devices");
      setLogoutAllOpen(false);
      await logout();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const schoolForm = useForm<z.infer<typeof schoolNameSchema>>({
    resolver: zodResolver(schoolNameSchema),
    values: { name: currentSchool?.name ?? "" },
  });

  const updateSchool = useMutation({
    mutationFn: (v: { name: string }) => schoolsApi.updateCurrent(v),
    onSuccess: async () => {
      toast.success("School name updated");
      await reload();
      qc.invalidateQueries({ queryKey: ["schools"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-medium text-foreground">
          Settings
        </h1>
        <p className="mt-1 text-sm text-secondary">
          {can("school.update")
            ? `Your account, and ${currentSchool ? `${currentSchool.name}'s` : "the school's"} profile, roles and holidays.`
            : "Your account, password and recent sign-ins."}
        </p>
      </header>

      <Tabs value={tab} onValueChange={(v) => setUrl({ tab: v })}>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList className="w-max flex-nowrap">
            <TabsTrigger value="account">Account</TabsTrigger>
            {schoolId && can("school.update") && (
              <TabsTrigger value="school">School</TabsTrigger>
            )}
            {schoolId && can("user.list") && (
              <TabsTrigger value="roles">Roles and permissions</TabsTrigger>
            )}
            {schoolId && can("school.read") && (
              <TabsTrigger value="calendar">Holidays</TabsTrigger>
            )}
          </TabsList>
        </div>

        <TabsContent value="account" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <MyTeacherProfile />
            {/* Account */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{student.data ? `${student.data.firstName} ${student.data.lastName}` : "Profile & sessions"}</CardTitle>
                  <CardDescription>
                    {enrollment && `${enrollment.section.grade.name} – ${enrollment.section.name}${enrollment.rollNumber ? ` · Roll ${enrollment.rollNumber}` : ""} · `}
                    {me?.email}
                  </CardDescription>
                </div>
                <Badge variant={me?.emailVerified ? "success" : "warning"}>
                  {me?.emailVerified ? "Verified" : "Unverified"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                {!me?.emailVerified && (
                  <Button
                    size="sm"
                    variant="outline"
                    loading={verify.isPending}
                    onClick={() => verify.mutate()}
                  >
                    <MailCheck className="h-4 w-4" />
                    Send verification email
                  </Button>
                )}

                <div className="border-t border-border pt-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-foreground">
                      Signed-in devices
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Sign out on every browser and device, including this one.
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="danger-outline"
                    onClick={() => setLogoutAllOpen(true)}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out everywhere
                  </Button>
                </div>

                <div className="border-t border-border pt-4 flex items-center justify-between gap-3">
                  <div>
                    <label htmlFor="calendar" className="text-sm font-medium text-foreground">
                      Calendar
                    </label>
                    <div className="text-xs text-muted-foreground">
                      How dates are shown to you in this browser. Today is {formatDateIn(new Date(), "d MMMM yyyy", "AD")} AD, {formatBsDay(new Date())} BS.
                    </div>
                  </div>
                  <div className="w-44 shrink-0">
                    <NativeSelect
                      id="calendar"
                      value={getCalendar()}
                      onChange={(e) => {
                        setCalendar(e.target.value as Calendar);
                        window.location.reload(); // dates are formatted outside React state; a reload redraws them all
                      }}
                      options={[
                        { value: "AD", label: "AD (Gregorian)" },
                        { value: "BS", label: "BS (Bikram Sambat)" },
                      ]}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Change Password */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Change password</CardTitle>
                  <CardDescription>
                    Changing your password signs out all active sessions.
                  </CardDescription>
                </div>
                <Shield className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={pwForm.handleSubmit((v) => changePw.mutate(v))}
                  className="space-y-3"
                >
                  <FormField
                    label="Current password"
                    required
                    error={pwForm.formState.errors.currentPassword?.message}
                  >
                    <Input
                      type="password"
                      {...pwForm.register("currentPassword")}
                    />
                  </FormField>
                  <FormField
                    label="New password"
                    required
                    error={pwForm.formState.errors.newPassword?.message}
                  >
                    <Input
                      type="password"
                      {...pwForm.register("newPassword")}
                    />
                  </FormField>
                  <FormField
                    label="Confirm new password"
                    required
                    error={pwForm.formState.errors.confirmPassword?.message}
                  >
                    <Input
                      type="password"
                      {...pwForm.register("confirmPassword")}
                    />
                  </FormField>
                  <Button type="submit" size="sm" loading={changePw.isPending}>
                    Update password
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
          {/* Login History */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Recent sign-ins</CardTitle>
                <CardDescription>
                  Last 20 sign-in attempts on your account.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {history.isLoading ? (
                <div className="p-5 h-32 animate-pulse bg-muted/40" />
              ) : history.error ? (
                <div className="p-5">
                  <ErrorState
                    error={history.error}
                    onRetry={() => void history.refetch()}
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Time</TableHead>
                      <TableHead>Outcome</TableHead>
                      <TableHead>Device</TableHead>
                      <TableHead>Network address</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(history.data ?? []).map((ev, i) => (
                      <TableRow key={i}>
                        <TableCell className="tabular-nums text-xs text-secondary whitespace-nowrap">
                          {formatDateTime(ev.createdAt)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={ev.success ? "success" : "danger"}>
                            {ev.success ? "Signed in" : `Failed${ev.reason ? `: ${FAILURE[ev.reason] ?? ev.reason}` : ""}`}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-secondary" title={ev.userAgent ?? ""}>
                          {describeClient(ev.userAgent)}
                        </TableCell>
                        <TableCell className="text-xs text-secondary">
                          {!ev.ipAddress ? "—" : LOOPBACK.has(ev.ipAddress) ? "This computer" : <span className="font-mono">{ev.ipAddress}</span>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="school">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Current School Settings */}
            {schoolId && can("school.update") && !currentSchool?.suspended && (
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>School profile</CardTitle>
                    <CardDescription>
                      Update the display name of {currentSchool?.name}.
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={schoolForm.handleSubmit((v) =>
                      updateSchool.mutate(v),
                    )}
                    className="space-y-3"
                  >
                    <FormField
                      label="School name"
                      required
                      error={schoolForm.formState.errors.name?.message}
                    >
                      <Input {...schoolForm.register("name")} />
                    </FormField>
                    <Button
                      type="submit"
                      size="sm"
                      loading={updateSchool.isPending}
                    >
                      Save school name
                    </Button>
                  </form>
                </CardContent>
              </Card>
            )}

            {schoolId && can("school.update") && !currentSchool?.suspended && (
              <BrandingCard />
            )}
            {schoolId && can("school.update") && !currentSchool?.suspended && (
              <LogoCard />
            )}
          </div>
        </TabsContent>

        {schoolId && can("user.list") && (
          <TabsContent value="roles">
            <RolesMatrix />
          </TabsContent>
        )}
        {schoolId && can("school.read") && (
          <TabsContent value="calendar">
            <HolidayCalendar />
          </TabsContent>
        )}
      </Tabs>

      <ConfirmDialog
        open={logoutAllOpen}
        onOpenChange={setLogoutAllOpen}
        title="Sign out everywhere?"
        description="You'll need to sign in again on every browser and device, including this one."
        confirmLabel="Sign out everywhere"
        loading={logoutAll.isPending}
        onConfirm={() => logoutAll.mutate()}
      />
    </div>
  );
}

/** The school's accent colour. Any colour works: the app derives readable (WCAG AA) shades from it. */
function BrandingCard() {
  const { currentSchool, reload } = useAuth();
  const { resolvedTheme } = useTheme();
  const saved = currentSchool?.brandColor ?? null;
  const [draft, setDraft] = useState<string | null>(null);
  const color = draft ?? saved ?? ACCENT_PRESETS[0]!;
  const valid = isHexColor(color);
  const preview = valid
    ? accentVars(color, resolvedTheme === "dark" ? "dark" : "light")
    : null;
  const adjusted = preview && preview.primary !== color.toLowerCase();

  const save = useMutation({
    mutationFn: (brandColor: string | null) =>
      schoolsApi.updateCurrent({ brandColor }),
    onSuccess: async (_, brandColor) => {
      toast.success(
        brandColor ? "Brand colour saved" : "Brand colour reset to the default",
      );
      setDraft(null);
      await reload();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Branding</CardTitle>
          <CardDescription>
            The accent colour everyone in {currentSchool?.name} sees.
          </CardDescription>
        </div>
        <Palette className="h-4 w-4 text-muted-foreground" aria-hidden />
      </CardHeader>
      <CardContent className="space-y-4">
        <fieldset>
          <legend className="mb-2 text-xs font-medium text-foreground">
            Presets
          </legend>
          <div className="flex flex-wrap gap-2">
            {ACCENT_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setDraft(c)}
                aria-label={`Use ${c}`}
                aria-pressed={color.toLowerCase() === c}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full border border-border transition-shadow duration-150 hover:ring-2 hover:ring-border-strong hover:ring-offset-2 hover:ring-offset-surface",
                  color.toLowerCase() === c &&
                    "ring-2 ring-ring ring-offset-2 ring-offset-surface",
                )}
                style={{ backgroundColor: c }}
              >
                {color.toLowerCase() === c && (
                  <Check className="h-4 w-4 text-white" aria-hidden />
                )}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex items-end gap-3">
          <FormField
            label="Custom colour"
            className="flex-1"
            error={valid ? undefined : "Use a hex colour like #0f766e"}
          >
            <Input
              value={color}
              onChange={(e) => setDraft(e.target.value.trim())}
              maxLength={7}
              className="font-mono"
              spellCheck={false}
            />
          </FormField>
          <input
            type="color"
            value={valid ? color : "#000000"}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="Pick a colour"
            className="h-9 w-12 cursor-pointer rounded-md border border-border bg-surface p-1"
          />
        </div>

        {preview && (
          <div
            className="space-y-3 rounded-lg border border-border bg-canvas p-4"
            style={
              {
                "--primary": preview.primary,
                "--primary-hover": preview.hover,
                "--primary-soft": preview.soft,
                "--on-primary": preview.on,
              } as CSSProperties
            }
          >
            <p className="text-2xs font-medium text-muted-foreground">
              Preview
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" type="button" tabIndex={-1}>
                Primary action
              </Button>
              <span className="rounded-md bg-primary-soft px-2 py-1 text-xs font-medium text-primary">
                Active menu item
              </span>
              <span className="text-sm font-medium text-primary underline underline-offset-4">
                A link
              </span>
            </div>
            {adjusted && (
              <p className="text-xs text-secondary">
                Shown as <span className="font-mono">{preview.primary}</span> in
                this theme so text stays readable.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={!valid || color.toLowerCase() === saved}
            loading={save.isPending && save.variables !== null}
            onClick={() => save.mutate(color)}
          >
            Save colour
          </Button>
          {saved && (
            <Button
              size="sm"
              variant="ghost"
              loading={save.isPending && save.variables === null}
              onClick={() => save.mutate(null)}
            >
              Reset to default
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
