"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Search, UserCheck } from "lucide-react";
import { teachersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useOpenFromUrl } from "@/lib/useOpenFromUrl";
import { formatDate } from "@/lib/dates";
import { teacherName } from "@/lib/format";
import {
  PageSkeleton,
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  NativeSelect,
  PageHeader,
  PaginationBar,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from "@/components/ui";
import { RequirePermission } from "@/components/layout/RouteGuard";

export default function TeachersPage() {
  return (
    <RequirePermission permission="teacher.list">
      {/* useSearchParams (?new=1 opens the add form) needs a Suspense boundary for the static shell */}
      <Suspense fallback={<PageSkeleton />}>
        <TeachersContent />
      </Suspense>
    </RequirePermission>
  );
}

function TeachersContent() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [createOpen, setCreateOpen] = useOpenFromUrl();

  const teachers = useQuery({
    queryKey: ["teachers", schoolId, page, search, activeFilter],
    queryFn: () =>
      teachersApi.list({
        page,
        pageSize: 20,
        ...(search.trim() && { search: search.trim() }),
        ...(activeFilter !== "" && { isActive: activeFilter === "true" }),
      }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff"
        subtitle="Teachers and staff, and the classes they take."
        actions={
          can("teacher.create") && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Onboard teacher
            </Button>
          )
        }
      />

      <Card>
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <FormField label="Search" className="min-w-[220px] flex-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Email, employee ID, or designation…"
                className="pl-8"
              />
            </div>
          </FormField>
          <FormField label="Status" className="min-w-[150px]">
            <NativeSelect
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value);
                setPage(1);
              }}
              placeholder="All teachers"
              options={[
                { value: "true", label: "Active only" },
                { value: "false", label: "Inactive only" },
              ]}
            />
          </FormField>
        </CardContent>
      </Card>

      {teachers.isLoading ? (
        <TableSkeleton />
      ) : teachers.error ? (
        <ErrorState error={teachers.error} onRetry={() => void teachers.refetch()} />
      ) : !teachers.data?.data.length ? (
        <EmptyState
          icon={<UserCheck className="h-5 w-5" />}
          title="No staff found"
          description="Onboard registered users as teachers to assign them to sections and subjects."
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Employee ID</TableHead>
                <TableHead>Designation</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {teachers.data.data.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">
                    <Link href={`/teachers/${t.id}`} className="text-foreground hover:text-primary hover:underline">
                      {teacherName(t)}
                    </Link>
                    {teacherName(t) !== t.user.email && <span className="block text-xs font-normal text-muted-foreground">{t.user.email}</span>}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-secondary">{t.employeeId ?? "—"}</TableCell>
                  <TableCell className="text-secondary">{t.designation ?? "—"}</TableCell>
                  <TableCell className="tabular-nums text-secondary">{formatDate(t.joinedAt)}</TableCell>
                  <TableCell>
                    <Badge variant={t.isActive ? "success" : "neutral"}>{t.isActive ? "Active" : "Inactive"}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild size="xs" variant="outline">
                      <Link href={`/teachers/${t.id}`}>Open</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <PaginationBar meta={teachers.data.meta} onPageChange={setPage} />
        </Card>
      )}

      {createOpen && (
        <CreateTeacherDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreated={() => qc.invalidateQueries({ queryKey: ["teachers", schoolId] })}
        />
      )}
    </div>
  );
}

function CreateTeacherDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: () => void;
}) {
  const [email, setEmail] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [designation, setDesignation] = useState("");
  const [joinedAt, setJoinedAt] = useState("");

  const create = useMutation({
    mutationFn: () =>
      teachersApi.create({
        email,
        employeeId: employeeId.trim() || null,
        designation: designation.trim() || null,
        ...(joinedAt && { joinedAt }),
      }),
    onSuccess: () => {
      toast.success("Teacher onboarded");
      onCreated();
      onOpenChange(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Onboard teacher</DialogTitle>
          <DialogDescription>
            Creates a teacher profile and grants the TEACHER role. The user must register an account first.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Registered email" required>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teacher@school.edu" required />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Employee ID">
              <Input value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} placeholder="T-001" />
            </FormField>
            <FormField label="Joined date">
              <Input type="date" value={joinedAt} onChange={(e) => setJoinedAt(e.target.value)} />
            </FormField>
          </div>
          <FormField label="Designation">
            <Input value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Senior Math Teacher" />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              Onboard teacher
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
