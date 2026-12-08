"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Search, UsersRound } from "lucide-react";
import { guardiansApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  FormField,
  Input,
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

export default function GuardiansPage() {
  return (
    <RequirePermission permission="guardian.list">
      <GuardiansContent />
    </RequirePermission>
  );
}

function GuardiansContent() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const guardians = useQuery({
    queryKey: ["guardians", schoolId, page, search],
    queryFn: () => guardiansApi.list({ page, pageSize: 20, ...(search.trim() && { search: search.trim() }) }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Guardians"
        subtitle="Manage parents and guardians, emergency contacts, and portal access."
        actions={
          can("guardian.create") && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New guardian
            </Button>
          )
        }
      />

      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or phone…"
              className="pl-8"
            />
          </div>
        </CardContent>
      </Card>

      {guardians.isLoading ? (
        <TableSkeleton />
      ) : guardians.error ? (
        <ErrorState error={guardians.error} onRetry={() => void guardians.refetch()} />
      ) : !guardians.data?.data.length ? (
        <EmptyState
          icon={<UsersRound className="h-5 w-5" />}
          title="No guardians found"
          description="Guardians can be created here or inline during student admission."
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Portal</TableHead>
                <TableHead className="text-right">Students</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {guardians.data.data.map((g) => (
                <TableRow key={g.id}>
                  <TableCell className="font-medium">
                    <Link href={`/guardians/${g.id}`} className="text-foreground hover:text-primary hover:underline">
                      {g.firstName} {g.lastName}
                    </Link>
                  </TableCell>
                  <TableCell className="tabular-nums text-secondary">{g.phone ?? "—"}</TableCell>
                  <TableCell className="text-secondary">{g.email ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={g.userId ? "success" : "neutral"}>{g.userId ? "Linked" : "Not linked"}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{g._count.students}</TableCell>
                  <TableCell className="text-right">
                    <Button asChild size="xs" variant="outline">
                      <Link href={`/guardians/${g.id}`}>Open</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <PaginationBar meta={guardians.data.meta} onPageChange={setPage} />
        </Card>
      )}

      {createOpen && (
        <CreateGuardianDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreated={() => qc.invalidateQueries({ queryKey: ["guardians", schoolId] })}
        />
      )}
    </div>
  );
}

function CreateGuardianDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: () => void;
}) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [occupation, setOccupation] = useState("");

  const create = useMutation({
    mutationFn: () =>
      guardiansApi.create({
        firstName,
        lastName,
        phone: phone.trim() || null,
        email: email.trim() || null,
        occupation: occupation.trim() || null,
      }),
    onSuccess: () => {
      toast.success("Guardian created");
      onCreated();
      onOpenChange(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>New guardian</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField label="First name" required>
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </FormField>
            <FormField label="Last name" required>
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} required />
            </FormField>
          </div>
          <FormField label="Phone">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+977 98..." />
          </FormField>
          <FormField label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
          <FormField label="Occupation">
            <Input value={occupation} onChange={(e) => setOccupation(e.target.value)} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              Create guardian
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
