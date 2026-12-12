"use client";

import { useQuery } from "@tanstack/react-query";
import { academicApi, teachersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { todayIso } from "@/lib/dates";
import { useUrlState } from "@/lib/useUrlState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { RegisterView } from "./RegisterView";
import { SchoolDay } from "./SchoolDay";
import { SectionReport } from "./SectionReport";
import { AbsenceRequestsPanel } from "./AbsenceRequests";

const DEFAULTS = { tab: "", section: "", date: "", range: "30", from: "", to: "" };

export function AttendancePage() {
  const { schoolId, can } = useAuth();
  const [url, setUrl] = useUrlState(DEFAULTS);
  const admin = can("attendance.report");

  // Admins work across every class this year; teachers see the classes they teach.
  const all = useQuery({ queryKey: ["sections", schoolId], enabled: admin && can("classroom.list"), queryFn: () => academicApi.listSections() });
  const mine = useQuery({ queryKey: ["teacher-my-sections", schoolId], enabled: !admin && can("classroom.read"), queryFn: () => teachersApi.mySections() });
  const sections = ((admin ? all.data : mine.data) ?? [])
    .filter((s) => s.academicYear.isCurrent)
    .sort((a, b) => a.grade.level - b.grade.level || a.name.localeCompare(b.name));
  const sectionId = sections.some((s) => s.id === url.section) ? url.section : sections[0]?.id ?? "";
  const date = url.date || todayIso();
  const loading = admin ? all.isLoading : mine.isLoading;

  const tabs = [
    { value: "register", label: "Take attendance", show: can("attendance.create") },
    { value: "school", label: "Whole school", show: admin },
    { value: "report", label: "Class report", show: can("attendance.list") },
    { value: "requests", label: "Absence requests", show: can("attendance.update") },
  ].filter((t) => t.show);
  const tab = tabs.some((t) => t.value === url.tab) ? url.tab : tabs[0]?.value ?? "register";

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-medium text-foreground">Attendance</h1>
        <p className="mt-1 text-sm text-secondary">Take today&apos;s register, see who&apos;s absent, and spot students who need a follow-up.</p>
      </header>

      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading classes">
          <div className="h-10 w-full max-w-md animate-pulse rounded-md bg-muted" />
          <div className="h-80 animate-pulse rounded-md bg-muted" />
        </div>
      ) : (
      <Tabs value={tab} onValueChange={(v) => setUrl({ tab: v })}>
        {tabs.length > 1 && (
          <TabsList>
            {tabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        )}
        <TabsContent value="register">
          <RegisterView sections={sections} sectionId={sectionId} date={date} onChange={(p) => setUrl({ ...(p.section !== undefined && { section: p.section }), ...(p.date !== undefined && { date: p.date === todayIso() ? "" : p.date }) })} />
        </TabsContent>
        {admin && (
          <TabsContent value="school">
            <SchoolDay date={date} onDate={(d) => setUrl({ date: d === todayIso() ? "" : d })} />
          </TabsContent>
        )}
        <TabsContent value="requests">
          <AbsenceRequestsPanel />
        </TabsContent>
        <TabsContent value="report">
          <SectionReport
            sections={sections}
            sectionId={sectionId}
            range={url.range}
            from={url.from}
            to={url.to}
            onChange={(p) => setUrl(Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) as Partial<typeof DEFAULTS>)}
          />
        </TabsContent>
      </Tabs>
      )}
    </div>
  );
}
