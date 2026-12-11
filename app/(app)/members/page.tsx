"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Search, Trash2, Users } from "lucide-react";
import { membersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { humanize } from "@/lib/utils";
import { formatDate } from "@/lib/dates";
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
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

const ROLES = ["SCHOOL_ADMIN", "TEACHER", "STUDENT", "GUARDIAN"] as const;
const STAFF_ROLES = ["SCHOOL_ADMIN", "TEACHER"] as const; // family roles come with linking a student/guardian record

export default function MembersPage() {
  return (
    <RequirePermission permission="user.list">
      <MembersContent />
    </RequirePermission>
  );
}

function MembersContent() {
  const { schoolId, can, me, reload } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [role, setRole] = useState("");
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{ userId: string; email: string; roleName: string } | null>(null);

  const members = useQuery({
    queryKey: ["members", schoolId, page, role, search],
    queryFn: () =>
      membersApi.list({
        page,
        pageSize: 20,
        ...(role && { role }),
        ...(search.trim() && { search: search.trim() }),
      }),
  });

  // The last admin can't be removed (the API refuses too), so don't offer it.
  const admins = useQuery({ queryKey: ["members", schoolId, "admins"], queryFn: () => membersApi.list({ role: "SCHOOL_ADMIN", pageSize: 1 }) });
  const lastAdmin = (admins.data?.meta?.total ?? 0) <= 1;
  const removingSelf = removeTarget?.userId === me?.id && removeTarget?.roleName === "SCHOOL_ADMIN";

  const remove = useMutation({
    mutationFn: ({ userId, roleName }: { userId: string; roleName: string }) =>
      membersApi.removeRole(userId, roleName),
    onSuccess: (_, v) => {
      toast.success("Role removed");
      setRemoveTarget(null);
      qc.invalidateQueries({ queryKey: ["members", schoolId] });
      if (v.userId === me?.id) void reload(); // your own permissions just changed
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Members & roles"
        subtitle="Everyone with access to this school, and their roles."
        actions={
          can("user.create") && (
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" />
              Assign role
            </Button>
          )
        }
      />

      <Card>
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <FormField label="Search email" className="min-w-[220px] flex-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by email…"
                className="pl-8"
              />
            </div>
          </FormField>
          <FormField label="Role filter" className="min-w-[170px]">
            <NativeSelect
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setPage(1);
              }}
              placeholder="All roles"
              options={ROLES.map((r) => ({ value: r, label: humanize(r) }))}
            />
          </FormField>
        </CardContent>
      </Card>

      {members.isLoading ? (
        <TableSkeleton />
      ) : members.error ? (
        <ErrorState error={members.error} onRetry={() => void members.refetch()} />
      ) : !members.data?.data.length ? (
        <EmptyState icon={<Users className="h-5 w-5" />} title="No members found" />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User email</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead>Account created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.data.data.map((m) => (
                <TableRow key={m.userId}>
                  <TableCell className="font-medium">{m.email}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      {m.roles.map((r) => (
                        <Badge key={r} variant={r === "SCHOOL_ADMIN" ? "primary" : "neutral"} className="gap-1.5">
                          <span>{humanize(r)}</span>
                          {can("user.delete") && !(r === "SCHOOL_ADMIN" && lastAdmin) && (
                            <button
                              type="button"
                              onClick={() => setRemoveTarget({ userId: m.userId, email: m.email, roleName: r })}
                              className="rounded hover:text-danger"
                              title={`Remove ${humanize(r)}`}
                              aria-label={`Remove ${humanize(r)} role from ${m.email}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums text-secondary">{formatDate(m.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <PaginationBar meta={members.data.meta} onPageChange={setPage} />
        </Card>
      )}

      {addOpen && (
        <AddMemberDialog
          onClose={() => setAddOpen(false)}
          onAdded={() => qc.invalidateQueries({ queryKey: ["members", schoolId] })}
        />
      )}

      <ConfirmDialog
        open={!!removeTarget}
        onOpenChange={(o) => !o && setRemoveTarget(null)}
        title={removingSelf ? "Remove your own admin role?" : `Remove ${humanize(removeTarget?.roleName ?? "")} role?`}
        description={
          removingSelf
            ? "You'll lose admin access to this school straight away, and only another admin can give it back."
            : `${removeTarget?.email ?? ""} will no longer have the ${humanize(removeTarget?.roleName ?? "").toLowerCase()} role here.`
        }
        confirmLabel="Remove role"
        loading={remove.isPending}
        onConfirm={() =>
          removeTarget && remove.mutate({ userId: removeTarget.userId, roleName: removeTarget.roleName })
        }
      />
    </div>
  );
}

function AddMemberDialog({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [email, setEmail] = useState("");
  const [roleName, setRoleName] = useState("TEACHER");

  const add = useMutation({
    mutationFn: () => membersApi.add({ email, roleName }),
    onSuccess: () => {
      toast.success("Role assigned");
      onAdded();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Assign school role</DialogTitle>
          <DialogDescription>The user must have already registered an account.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Email address" required>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="user@school.edu" required />
          </FormField>
          <FormField label="Role" required hint="Students and guardians get portal access from their own profile page (Portal access).">
            <NativeSelect
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              options={STAFF_ROLES.map((r) => ({ value: r, label: humanize(r) }))}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={add.isPending}>
              Assign role
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
