"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Phone, Plus, Trash2, X } from "lucide-react";
import { transportApi } from "@/lib/api";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TransportRoute } from "@/lib/types";
import { Button, Card, ConfirmDialog, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, EmptyState, ErrorState, FormField, Input, NativeSelect, PageHeader, TableSkeleton } from "@/components/ui";
import { StudentPicker } from "./StudentPicker";

/** A mutation that toasts its outcome and refreshes the routes. */
function useAction<T>(fn: (v: T) => Promise<unknown>, done: string, onDone: () => void) {
  return useMutation({ mutationFn: fn, onSuccess: () => { toast.success(done); onDone(); }, onError: (e: Error) => toast.error(e.message) });
}

export function Transport() {
  const { schoolId, can } = useAuth();
  const qc = useQueryClient();
  const manage = can("transport.manage");
  const key = ["transport-routes", schoolId];
  const routes = useQuery({ queryKey: key, queryFn: () => transportApi.routes() });
  const [adding, setAdding] = useState(false);
  const [seating, setSeating] = useState<TransportRoute | null>(null);
  const [removing, setRemoving] = useState<TransportRoute | null>(null);

  const refresh = () => void qc.invalidateQueries({ queryKey: key });
  const removeRider = useAction((riderId: string) => transportApi.removeRider(riderId), "Removed from the route", refresh);
  const removeStop = useAction((v: { routeId: string; stopId: string }) => transportApi.removeStop(v.routeId, v.stopId), "Stop removed", refresh);
  const deleteRoute = useAction((id: string) => transportApi.deleteRoute(id), "Route deleted", refresh);

  const list = routes.data ?? [];
  const riders = list.reduce((n, r) => n + r.riders.length, 0);
  const seats = list.reduce((n, r) => n + r.capacity, 0);
  const riding = list.flatMap((r) => r.riders.map((x) => x.student.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transport"
        subtitle={list.length ? `${formatNumber(list.length)} routes · ${formatNumber(riders)} of ${formatNumber(seats)} seats taken` : "Bus routes, stops and who rides where"}
        actions={
          manage && (
            <Button onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" aria-hidden />
              Add route
            </Button>
          )
        }
      />

      {routes.isLoading ? (
        <TableSkeleton rows={4} />
      ) : routes.error ? (
        <ErrorState error={routes.error} onRetry={() => void routes.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState title="No routes yet" description={manage ? "Add a route with its vehicle and morning stops, then seat students on it." : "Routes appear here once the school adds them."} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
          {list.map((r) => {
            const full = r.riders.length >= r.capacity;
            const pct = Math.min(100, (r.riders.length / r.capacity) * 100);
            return (
              <Card key={r.id} className="flex flex-col">
                <header className="flex items-start gap-3 border-b border-border px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-medium text-foreground">{r.name}</h2>
                    <p className="text-xs text-secondary">
                      <span className="font-mono">{r.vehicleNumber}</span> · {r.driverName}
                    </p>
                  </div>
                  {r.driverPhone && (
                    <Button asChild size="icon-sm" variant="outline">
                      <a href={`tel:${r.driverPhone.replace(/\s/g, "")}`} aria-label={`Call ${r.driverName}`}>
                        <Phone className="h-4 w-4" />
                      </a>
                    </Button>
                  )}
                  {manage && (
                    <Button size="icon-sm" variant="ghost" onClick={() => setRemoving(r)} aria-label={`Delete ${r.name}`}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </header>
                <div className="space-y-5 p-5">
                  <div>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <span className="text-secondary">Seats</span>
                      <span className={cn("font-mono tabular-nums", full ? "text-danger" : "text-secondary")}>
                        {r.riders.length} of {r.capacity}
                        {full && " · full"}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`${r.name} seats taken`} aria-valuemin={0} aria-valuemax={r.capacity} aria-valuenow={r.riders.length}>
                      <div className={cn("h-full rounded-full", full ? "bg-danger" : pct > 85 ? "bg-warning" : "bg-primary")} style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <ol className="relative space-y-2.5 border-l border-border pl-5" aria-label="Morning stops">
                    {r.stops.map((s) => {
                      const here = r.riders.filter((x) => x.stopId === s.id).length;
                      return (
                        <li key={s.id} className="group relative flex items-center gap-2 text-sm">
                          <span className="absolute -left-6 top-1.5 h-2 w-2 rounded-full border-2 border-surface bg-primary" aria-hidden />
                          <span className="font-mono text-xs tabular-nums text-muted-foreground">{s.time}</span>
                          <span className="min-w-0 flex-1 truncate text-foreground">{s.name}</span>
                          {here > 0 && <span className="font-mono text-xs text-muted-foreground">{here}</span>}
                          {manage && here === 0 && r.stops.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeStop.mutate({ routeId: r.id, stopId: s.id })}
                              className="rounded-sm text-muted-foreground opacity-0 transition-opacity duration-150 hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
                              aria-label={`Remove stop ${s.name}`}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                  {manage && <AddStop route={r} onAdded={refresh} />}

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs text-muted-foreground">Students ({r.riders.length})</h3>
                      {manage && (
                        <Button size="xs" variant="outline" disabled={full} onClick={() => setSeating(r)}>
                          <Plus className="h-3.5 w-3.5" aria-hidden />
                          Add student
                        </Button>
                      )}
                    </div>
                    {r.riders.length === 0 ? (
                      <p className="text-sm text-secondary">Nobody on this route yet</p>
                    ) : (
                      <ul className="space-y-1">
                        {r.riders.map((x) => (
                          <li key={x.id} className="flex items-center gap-2 text-sm">
                            <span className="min-w-0 flex-1 truncate text-foreground">{x.student.name}</span>
                            <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{r.stops.find((s) => s.id === x.stopId)?.name}</span>
                            {manage && (
                              <Button size="icon-sm" variant="ghost" aria-label={`Remove ${x.student.name} from ${r.name}`} onClick={() => removeRider.mutate(x.id)}>
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {adding && <AddRoute onClose={() => setAdding(false)} onAdded={() => { setAdding(false); refresh(); }} />}
      {seating && <SeatStudent route={seating} exclude={riding} onClose={() => setSeating(null)} onDone={() => { setSeating(null); refresh(); }} />}
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete ${removing?.name ?? "this route"}?`}
        description={removing?.riders.length ? `${removing.riders.length} students ride it. Remove them first.` : "Its stops go with it."}
        confirmLabel="Delete route"
        loading={deleteRoute.isPending}
        onConfirm={() => removing && deleteRoute.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
      />
    </div>
  );
}

function AddStop({ route, onAdded }: { route: TransportRoute; onAdded: () => void }) {
  const [stop, setStop] = useState({ name: "", time: "" });
  const add = useMutation({
    mutationFn: () => transportApi.addStop(route.id, { name: stop.name.trim(), time: stop.time }),
    onSuccess: () => {
      setStop({ name: "", time: "" });
      onAdded();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (stop.name.trim() && stop.time) add.mutate();
      }}
    >
      <Input type="time" value={stop.time} onChange={(e) => setStop({ ...stop, time: e.target.value })} className="h-8 w-28 font-mono text-xs" aria-label="Stop time" />
      <Input value={stop.name} onChange={(e) => setStop({ ...stop, name: e.target.value })} placeholder="Add a stop" className="h-8 text-sm" aria-label="Stop name" maxLength={80} />
      <Button type="submit" size="sm" variant="outline" loading={add.isPending} disabled={!stop.name.trim() || !stop.time}>
        Add
      </Button>
    </form>
  );
}

function SeatStudent({ route, exclude, onClose, onDone }: { route: TransportRoute; exclude: string[]; onClose: () => void; onDone: () => void }) {
  const [stopId, setStopId] = useState(route.stops[0]?.id ?? "");
  const seat = useMutation({
    mutationFn: (v: { studentId: string; name: string }) => transportApi.addRider(route.id, { studentId: v.studentId, stopId }),
    onSuccess: (_r, v) => {
      toast.success(`${v.name} added to ${route.name}`);
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && !seat.isPending && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Add a student to {route.name}</DialogTitle>
          <DialogDescription>Students already on a route aren&apos;t listed.</DialogDescription>
        </DialogHeader>
        <label className="block space-y-1">
          <span className="block text-xs font-medium text-foreground">Pick-up stop</span>
          <NativeSelect value={stopId} onChange={(e) => setStopId(e.target.value)} options={route.stops.map((s) => ({ value: s.id, label: `${s.time} · ${s.name}` }))} />
        </label>
        <StudentPicker exclude={exclude} onPick={(s) => seat.mutate({ studentId: s.id, name: s.name })} />
      </DialogContent>
    </Dialog>
  );
}

type StopDraft = { name: string; time: string };

function AddRoute({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [r, setR] = useState({ name: "", vehicleNumber: "", capacity: "30", driverName: "", driverPhone: "" });
  const [stops, setStops] = useState<StopDraft[]>([{ name: "", time: "" }]);
  const [tried, setTried] = useState(false);
  const filled = stops.filter((s) => s.name.trim() && s.time);
  const errors = {
    name: !r.name.trim() ? "Name the route" : undefined,
    vehicleNumber: !r.vehicleNumber.trim() ? "Enter the number plate" : undefined,
    capacity: !/^\d+$/.test(r.capacity) || Number(r.capacity) < 1 || Number(r.capacity) > 120 ? "1 to 120 seats" : undefined,
    driverName: !r.driverName.trim() ? "Enter the driver's name" : undefined,
    stops: filled.length === 0 ? "Add at least one stop with its time" : undefined,
  };
  const add = useMutation({
    mutationFn: () =>
      transportApi.createRoute({
        name: r.name.trim(),
        vehicleNumber: r.vehicleNumber.trim(),
        capacity: Number(r.capacity),
        driverName: r.driverName.trim(),
        driverPhone: r.driverPhone.trim() || null,
        stops: filled.map((s) => ({ name: s.name.trim(), time: s.time })),
      }),
    onSuccess: (route) => {
      toast.success(`${route.name} added`);
      onAdded();
    },
  });
  const server = add.error instanceof ApiError ? add.error : null;
  const set = (i: number, patch: Partial<StopDraft>) => setStops(stops.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  return (
    <Dialog open onOpenChange={(o) => !o && !add.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a route</DialogTitle>
          <DialogDescription>The vehicle, its driver and the morning stops in order.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setTried(true);
            if (!Object.values(errors).some(Boolean)) add.mutate();
          }}
        >
          {server && <p className="text-sm text-danger">{server.message}</p>}
          <FormField label="Route name" required error={tried ? errors.name : undefined}>
            <Input value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} placeholder="Route 1 · Baneshwor" autoFocus maxLength={80} />
          </FormField>
          <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
            <FormField label="Number plate" required error={tried ? errors.vehicleNumber : undefined}>
              <Input value={r.vehicleNumber} onChange={(e) => setR({ ...r, vehicleNumber: e.target.value })} placeholder="Ba 2 Kha 4521" className="font-mono" maxLength={30} />
            </FormField>
            <FormField label="Seats" required error={tried ? errors.capacity : undefined}>
              <Input value={r.capacity} onChange={(e) => setR({ ...r, capacity: e.target.value })} inputMode="numeric" />
            </FormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Driver" required error={tried ? errors.driverName : undefined}>
              <Input value={r.driverName} onChange={(e) => setR({ ...r, driverName: e.target.value })} maxLength={80} />
            </FormField>
            <FormField label="Driver's phone">
              <Input value={r.driverPhone} onChange={(e) => setR({ ...r, driverPhone: e.target.value })} inputMode="tel" placeholder="+977 98…" maxLength={30} />
            </FormField>
          </div>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-xs font-medium text-foreground">Morning stops</legend>
            {stops.map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input type="time" value={s.time} onChange={(e) => set(i, { time: e.target.value })} className="w-28 font-mono" aria-label={`Stop ${i + 1} time`} />
                <Input value={s.name} onChange={(e) => set(i, { name: e.target.value })} placeholder={i === 0 ? "First pick-up" : "Next stop"} aria-label={`Stop ${i + 1} name`} maxLength={80} />
                {stops.length > 1 && (
                  <Button type="button" size="icon-sm" variant="ghost" onClick={() => setStops(stops.filter((_, j) => j !== i))} aria-label={`Remove stop ${i + 1}`}>
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            ))}
            {tried && errors.stops && <p className="text-xs text-danger">{errors.stops}</p>}
            <Button type="button" size="xs" variant="outline" onClick={() => setStops([...stops, { name: "", time: "" }])}>
              <Plus className="h-3.5 w-3.5" aria-hidden />
              Another stop
            </Button>
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={add.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={add.isPending}>
              Add route
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
