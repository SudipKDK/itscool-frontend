"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { academicApi } from "@/lib/api";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";

export function PeriodsTab({
  periods,
  loading,
  error,
  onRetry,
  onRefresh,
  onDelete,
}: {
  periods: { id: string; name: string; startTime: string; endTime: string; sortOrder: number; isBreak: boolean }[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => void;
  onDelete: (label: string, run: () => Promise<void>) => void;
}) {
  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("09:45");
  const [sortOrder, setSortOrder] = useState(String((periods.at(-1)?.sortOrder ?? 0) + 1));
  const [isBreak, setIsBreak] = useState(false);

  const create = useMutation({
    mutationFn: () =>
      academicApi.createPeriod({ name, startTime, endTime, sortOrder: Number(sortOrder), isBreak }),
    onSuccess: () => {
      toast.success("Period added");
      setName("");
      setSortOrder(String(Number(sortOrder) + 1));
      setIsBreak(false);
      onRefresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>Add period slot</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Period 1" required />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Start (HH:mm)" required>
                <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
              </FormField>
              <FormField label="End (HH:mm)" required>
                <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
              </FormField>
            </div>
            <FormField label="Sort order" required>
              <Input type="number" min={0} max={100} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} required />
            </FormField>
            <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
              <input type="checkbox" checked={isBreak} onChange={(e) => setIsBreak(e.target.checked)} className="h-4 w-4 accent-primary" />
              Break slot (cannot schedule classes)
            </label>
            <Button type="submit" className="w-full" loading={create.isPending}>
              <Plus className="h-4 w-4" />
              Add period
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Daily periods</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-5 h-32 animate-pulse bg-muted/40" />
          ) : error ? (
            <div className="p-5"><ErrorState error={error} onRetry={onRetry} /></div>
          ) : periods.length === 0 ? (
            <div className="p-5"><EmptyState title="No periods defined" description="Define standard bell periods to speed up timetable creation." /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {periods.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="tabular-nums text-muted-foreground">{p.sortOrder}</TableCell>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {p.startTime} – {p.endTime}
                    </TableCell>
                    <TableCell>
                      <Badge variant={p.isBreak ? "warning" : "neutral"}>{p.isBreak ? "Break" : "Class"}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        aria-label={`Delete ${p.name}`}
                        size="xs"
                        variant="ghost"
                        className="text-danger hover:bg-danger-soft"
                        onClick={() =>
                          onDelete(`period "${p.name}"`, async () => {
                            await academicApi.deletePeriod(p.id);
                            toast.success("Period deleted");
                            onRefresh();
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
