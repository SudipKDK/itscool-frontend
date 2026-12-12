"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { academicApi } from "@/lib/api";
import { DAYS, type Section } from "@/lib/types";
import { humanize } from "@/lib/utils";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  NativeSelect,
} from "@/components/ui";

export function AddLessonDialog({
  section,
  periods,
  rooms,
  onClose,
  onSaved,
}: {
  section: Section;
  periods: { id: string; name: string; startTime: string; endTime: string; isBreak: boolean }[];
  rooms: { id: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const classSubjects = section.classSubjects ?? [];
  const bookablePeriods = periods.filter((p) => !p.isBreak);
  const [classSubjectId, setClassSubjectId] = useState(classSubjects[0]?.id ?? "");
  const [dayOfWeek, setDayOfWeek] = useState("MONDAY");
  const [usePeriod, setUsePeriod] = useState(bookablePeriods.length > 0);
  const [periodId, setPeriodId] = useState(bookablePeriods[0]?.id ?? "");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("09:45");
  const [roomId, setRoomId] = useState(section.room?.id ?? "");

  const create = useMutation({
    mutationFn: () =>
      academicApi.createTimetableEntry({
        classSubjectId,
        dayOfWeek,
        ...(usePeriod ? { periodId } : { startTime, endTime }),
        roomId: roomId || null,
      }),
    onSuccess: () => {
      toast.success("Lesson added");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Schedule timetable lesson</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Class subject" required>
            <NativeSelect
              value={classSubjectId}
              onChange={(e) => setClassSubjectId(e.target.value)}
              required
              placeholder={classSubjects.length ? undefined : "Add subjects to this section first"}
              options={classSubjects.map((cs) => ({
                value: cs.id,
                label: `${cs.subject.name}${cs.teacher ? ` (${cs.teacher.user.email})` : ""}`,
              }))}
            />
          </FormField>

          <FormField label="Day of week" required>
            <NativeSelect
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(e.target.value)}
              options={DAYS.filter((d) => d !== "SATURDAY").map((d) => ({ value: d, label: humanize(d) }))}
            />
          </FormField>

          {bookablePeriods.length > 0 && (
            <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={usePeriod}
                onChange={(e) => setUsePeriod(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Use defined bell period
            </label>
          )}

          {usePeriod && bookablePeriods.length > 0 ? (
            <FormField label="Period" required>
              <NativeSelect
                value={periodId}
                onChange={(e) => setPeriodId(e.target.value)}
                options={bookablePeriods.map((p) => ({
                  value: p.id,
                  label: `${p.name} (${p.startTime}–${p.endTime})`,
                }))}
              />
            </FormField>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Start time" required>
                <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
              </FormField>
              <FormField label="End time" required>
                <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
              </FormField>
            </div>
          )}

          <FormField label="Room (optional)">
            <NativeSelect
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="No room"
              options={rooms.map((r) => ({ value: r.id, label: r.name }))}
            />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!classSubjectId} loading={create.isPending}>
              Schedule
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CloneTimetableDialog({
  toSectionId,
  sections,
  onClose,
  onCloned,
}: {
  toSectionId: string;
  sections: Section[];
  onClose: () => void;
  onCloned: () => void;
}) {
  const [fromSectionId, setFromSectionId] = useState(sections[0]?.id ?? "");
  const [replace, setReplace] = useState(false);

  const clone = useMutation({
    mutationFn: () => academicApi.cloneTimetable({ fromSectionId, toSectionId, replace }),
    onSuccess: (res) => {
      toast.success(`Copied ${res.lessons} lessons (${res.subjectsAdded} subjects added)`);
      onCloned();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Copy timetable from another section</DialogTitle>
          <DialogDescription>
            Copies all lessons and missing subjects all-or-nothing through the conflict engine.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            clone.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Source section" required>
            <NativeSelect
              value={fromSectionId}
              onChange={(e) => setFromSectionId(e.target.value)}
              options={sections.map((s) => ({
                value: s.id,
                label: `${s.grade.name} – ${s.name} (${s.academicYear.name})`,
              }))}
            />
          </FormField>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={replace}
              onChange={(e) => setReplace(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Replace existing lessons in this section
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!fromSectionId} loading={clone.isPending}>
              Clone timetable
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
