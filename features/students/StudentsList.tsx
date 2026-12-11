"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, FileUp, GraduationCap, Plus, Search, SearchX, UserCog, X } from "lucide-react";
import { academicApi, reportsApi, studentsApi, type StudentSort } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useOpenFromUrl } from "@/lib/useOpenFromUrl";
import { downloadCsv, toCsv } from "@/lib/csv";
import { formatDate } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { STUDENT_STATUSES } from "@/lib/types";
import { useUrlState } from "@/lib/useUrlState";
import { humanize } from "@/lib/utils";
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  NativeSelect,
  statusBadgeVariant,
} from "@/components/ui";
import { CardCheckbox, DataTable, type ColumnVisibilityState, type RowSelectionState, type SortingState } from "@/components/data-table/DataTable";
import { SavedViewsMenu, useStoredState } from "@/components/data-table/SavedViews";
import { AdmitStudentDialog } from "./AdmitStudentDialog";
import { BulkStatusDialog } from "./BulkStatusDialog";
import { ImportStudentsDialog } from "./ImportStudentsDialog";
import { Avatar, DEFAULT_HIDDEN, SORTABLE, studentClass, studentColumns, studentName, type StudentRow } from "./columns";

const DEFAULTS = { q: "", status: "", grade: "", section: "", sort: "name", order: "asc", page: "1", size: "20" };
const NO_ROWS: StudentRow[] = [];

const CSV_COLUMNS = [
  { header: "First name", value: (s: StudentRow) => s.firstName },
  { header: "Last name", value: (s: StudentRow) => s.lastName },
  { header: "Admission number", value: (s: StudentRow) => s.admissionNumber },
  { header: "Class", value: (s: StudentRow) => studentClass(s) },
  { header: "Roll number", value: (s: StudentRow) => s.enrollments[0]?.rollNumber },
  { header: "Gender", value: (s: StudentRow) => (s.gender ? humanize(s.gender) : "") },
  { header: "Date of birth", value: (s: StudentRow) => s.dateOfBirth?.slice(0, 10) },
  { header: "Email", value: (s: StudentRow) => s.email },
  { header: "Status", value: (s: StudentRow) => humanize(s.status) },
];

export function StudentsList() {
  const { schoolId, can } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [url, setUrl, queryString] = useUrlState(DEFAULTS);
  const [admitOpen, setAdmitOpen] = useOpenFromUrl();
  const [importOpen, setImportOpen] = useState(false);
  const [bulk, setBulk] = useState<StudentRow[] | null>(null);
  const [columns, setColumns] = useStoredState<ColumnVisibilityState>(`itscool.students.columns.${schoolId}`, DEFAULT_HIDDEN);

  // Search types freely; the URL (and the request) follow 300ms later.
  const [search, setSearch] = useState(url.q);
  useEffect(() => {
    if (search.trim() === url.q) return;
    const t = setTimeout(() => setUrl({ q: search.trim(), page: "1" }), 300);
    return () => clearTimeout(t);
  }, [search, url.q, setUrl]);

  // Selection belongs to the rows on screen: a new page, filter or sort starts fresh.
  const [selection, setSelection] = useState<{ key: string; value: RowSelectionState }>({ key: "", value: {} });
  const rowSelection = selection.key === queryString ? selection.value : {};

  const page = Math.max(1, Number(url.page) || 1);
  const pageSize = [20, 50, 100].includes(Number(url.size)) ? Number(url.size) : 20;
  const filtered = !!(url.q || url.status || url.grade || url.section);

  const students = useQuery({
    queryKey: ["students", schoolId, url.q, url.status, url.grade, url.section, url.sort, url.order, page, pageSize],
    queryFn: () =>
      studentsApi.list({
        page,
        pageSize,
        search: url.q || undefined,
        status: url.status || undefined,
        gradeId: url.grade || undefined,
        sectionId: url.section || undefined,
        sort: (url.sort in SORTABLE ? url.sort : "name") as StudentSort,
        order: url.order === "desc" ? "desc" : "asc",
      }),
    placeholderData: keepPreviousData,
  });
  const grades = useQuery({ queryKey: ["grades", schoolId], enabled: can("classroom.list"), queryFn: () => academicApi.listGrades() });
  const sections = useQuery({ queryKey: ["sections", schoolId], enabled: can("classroom.list"), queryFn: () => academicApi.listSections() });
  const sectionOptions = (sections.data ?? []).filter((s) => s.academicYear.isCurrent && (!url.grade || s.grade.id === url.grade));

  const sorting: SortingState = [{ id: url.sort, desc: url.order === "desc" }];
  const total = students.data?.meta?.total;

  const exportAll = async () => {
    try {
      await reportsApi.exportStudents();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  };
  const exportRows = (rows: StudentRow[], name: string) => downloadCsv(`${name}-${formatDate(new Date(), "yyyy-MM-dd")}.csv`, toCsv(rows, CSV_COLUMNS));

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium text-foreground">Students</h1>
          <p className="mt-1 text-sm text-secondary tabular-nums" aria-live="polite">
            {total === undefined ? "Loading…" : filtered ? `${formatNumber(total)} matching` : `${formatNumber(total)} ${total === 1 ? "student" : "students"}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Download className="h-4 w-4" aria-hidden />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {can("report.export") && (
                <DropdownMenuItem onSelect={() => void exportAll()}>
                  <span>
                    All students <span className="block text-xs text-muted-foreground">CSV, opens in Excel</span>
                  </span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem disabled={!students.data?.data.length} onSelect={() => exportRows(students.data?.data ?? [], "students-page")}>
                <span>
                  This page <span className="block text-xs text-muted-foreground">{formatNumber(students.data?.data.length ?? 0)} rows, current filters</span>
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {can("student.create") && (
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <FileUp className="h-4 w-4" aria-hidden />
              Import
            </Button>
          )}
          {can("student.create") && (
            <Button onClick={() => setAdmitOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden />
              Admit student
            </Button>
          )}
        </div>
      </header>

      <DataTable
        caption="Students"
        columns={studentColumns}
        data={students.data?.data ?? NO_ROWS}
        getRowId={(s) => s.id}
        sorting={sorting}
        onSortingChange={(updater) => {
          const next = typeof updater === "function" ? updater(sorting) : updater;
          const s = next[0];
          if (s) setUrl({ sort: s.id, order: s.desc ? "desc" : "asc", page: "1" });
        }}
        columnVisibility={columns}
        onColumnVisibilityChange={(updater) => setColumns(typeof updater === "function" ? updater(columns) : updater)}
        rowSelection={rowSelection}
        onRowSelectionChange={(updater) => setSelection({ key: queryString, value: typeof updater === "function" ? updater(rowSelection) : updater })}
        loading={students.isLoading}
        fetching={students.isFetching && !students.isLoading}
        error={students.error}
        onRetry={() => void students.refetch()}
        meta={students.data?.meta}
        onPageChange={(p) => setUrl({ page: String(p) })}
        onPageSizeChange={(s) => setUrl({ size: String(s), page: "1" })}
        toolbar={
          <>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, admission no. or email" className="h-8 pl-8" aria-label="Search students" type="search" />
            </div>
            {can("classroom.list") && (
              <>
                <NativeSelect
                  aria-label="Filter by class"
                  className="h-8 w-36"
                  value={url.grade}
                  onChange={(e) => setUrl({ grade: e.target.value, section: "", page: "1" })}
                  placeholder="All classes"
                  options={(grades.data ?? []).map((g) => ({ value: g.id, label: g.name }))}
                />
                <NativeSelect
                  aria-label="Filter by section"
                  className="h-8 w-40"
                  value={url.section}
                  onChange={(e) => setUrl({ section: e.target.value, page: "1" })}
                  placeholder="All sections"
                  options={sectionOptions.map((s) => ({ value: s.id, label: `${s.grade.name} – ${s.name}` }))}
                />
              </>
            )}
            <NativeSelect
              aria-label="Filter by status"
              className="h-8 w-36"
              value={url.status}
              onChange={(e) => setUrl({ status: e.target.value, page: "1" })}
              placeholder="Any status"
              options={STUDENT_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
            />
            {filtered && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setUrl({ q: "", status: "", grade: "", section: "", page: "1" });
                }}
              >
                <X className="h-4 w-4" aria-hidden />
                Clear
              </Button>
            )}
            <SavedViewsMenu
              storageKey={`itscool.students.views.${schoolId}`}
              currentQuery={queryString.replace(/(^|&)page=\d+/, "")}
              currentColumns={columns}
              onApply={(v) => {
                setColumns(v.columns);
                const p = new URLSearchParams(v.query);
                setSearch(p.get("q") ?? "");
                setUrl({ ...DEFAULTS, ...Object.fromEntries(p) });
              }}
            />
          </>
        }
        bulkActions={(selected) => (
          <>
            <Button variant="outline" size="sm" onClick={() => exportRows(selected, "students-selected")}>
              <Download className="h-4 w-4" aria-hidden />
              Export
            </Button>
            {can("student.update") && (
              <Button variant="outline" size="sm" onClick={() => setBulk(selected)}>
                <UserCog className="h-4 w-4" aria-hidden />
                Change status
              </Button>
            )}
          </>
        )}
        empty={
          filtered ? (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <SearchX className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden />
              <p className="text-sm font-medium text-foreground">No students match these filters</p>
              <p className="mt-1 text-sm text-secondary">Try a different name or clear the filters.</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearch("");
                  setUrl({ q: "", status: "", grade: "", section: "", page: "1" });
                }}
              >
                Clear filters
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-primary-soft text-primary" aria-hidden>
                <GraduationCap className="h-6 w-6" />
              </span>
              <p className="text-base font-medium text-foreground">No students yet</p>
              <p className="mt-1 max-w-sm text-sm text-secondary">Admit your first student with their class and guardian, all in one step.</p>
              {can("student.create") && (
                <Button className="mt-5" onClick={() => setAdmitOpen(true)}>
                  <Plus className="h-4 w-4" aria-hidden />
                  Admit student
                </Button>
              )}
            </div>
          )
        }
        mobileCard={(s, sel) => (
          <div className="flex items-start gap-3">
            <div className="pt-2">
              <CardCheckbox checked={sel.selected} onChange={sel.toggle} label={`Select ${studentName(s)}`} />
            </div>
            <Avatar name={studentName(s)} />
            <Link href={`/students/${s.id}`} className="min-w-0 flex-1">
              <span className="block truncate font-medium text-foreground">{studentName(s)}</span>
              <span className="block truncate text-xs text-secondary">
                {studentClass(s) ?? "Not enrolled"}
                {s.enrollments[0]?.rollNumber && ` · Roll ${s.enrollments[0].rollNumber}`}
              </span>
              {s.admissionNumber && <span className="block font-mono text-xs text-muted-foreground">{s.admissionNumber}</span>}
            </Link>
            <Badge variant={statusBadgeVariant(s.status)}>{humanize(s.status)}</Badge>
          </div>
        )}
      />

      {admitOpen && (
        <AdmitStudentDialog
          open={admitOpen}
          onOpenChange={setAdmitOpen}
          sections={(sections.data ?? []).filter((s) => s.academicYear.isCurrent)}
          onAdmitted={(id) => {
            void qc.invalidateQueries({ queryKey: ["students", schoolId] });
            router.push(`/students/${id}`);
          }}
        />
      )}
      {importOpen && <ImportStudentsDialog open onOpenChange={setImportOpen} sections={(sections.data ?? []).filter((s) => s.academicYear.isCurrent)} />}
      {bulk && <BulkStatusDialog students={bulk} open onOpenChange={(o) => !o && setBulk(null)} onDone={() => setSelection({ key: "", value: {} })} />}
    </div>
  );
}
