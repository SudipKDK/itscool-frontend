"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { academicApi, enrollmentsApi } from "@/lib/api";
import { ENROLLMENT_STATUSES, type Enrollment, type EnrollmentStatus, type Section } from "@/lib/types";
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
import { humanize } from "@/lib/utils";

export function EditSectionDialog({
  section,
  rooms,
  teachers,
  onClose,
  onSaved,
}: {
  section: Section;
  rooms: { id: string; name: string }[];
  teachers: { id: string; user: { email: string } }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(section.name);
  const [capacity, setCapacity] = useState(section.capacity ? String(section.capacity) : "");
  const [classTeacherId, setClassTeacherId] = useState(section.classTeacher?.id ?? "");
  const [roomId, setRoomId] = useState(section.room?.id ?? "");

  const save = useMutation({
    mutationFn: () =>
      academicApi.updateSection(section.id, {
        name,
        capacity: capacity ? Number(capacity) : null,
        classTeacherId: classTeacherId || null,
        roomId: roomId || null,
      }),
    onSuccess: () => {
      toast.success("Section updated");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Edit section</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </FormField>
            <FormField label="Capacity">
              <Input type="number" min={1} max={1000} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
            </FormField>
          </div>
          <FormField label="Class teacher">
            <NativeSelect
              value={classTeacherId}
              onChange={(e) => setClassTeacherId(e.target.value)}
              placeholder="Unassigned"
              options={teachers.map((t) => ({ value: t.id, label: t.user.email }))}
            />
          </FormField>
          <FormField label="Room">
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
            <Button type="submit" loading={save.isPending}>
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddSubjectDialog({
  section,
  subjects,
  teachers,
  onClose,
  onSaved,
}: {
  section: Section;
  subjects: { id: string; name: string }[];
  teachers: { id: string; user: { email: string } }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const assignedIds = new Set((section.classSubjects ?? []).map((cs) => cs.subject.id));
  const available = subjects.filter((s) => !assignedIds.has(s.id));
  const [subjectId, setSubjectId] = useState(available[0]?.id ?? "");
  const [teacherId, setTeacherId] = useState("");

  const add = useMutation({
    mutationFn: () => academicApi.addClassSubject(section.id, { subjectId, teacherId: teacherId || null }),
    onSuccess: () => {
      toast.success("Subject added to section");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Add subject to section</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Subject" required>
            <NativeSelect
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              required
              placeholder={available.length ? undefined : "All subjects already assigned"}
              options={available.map((s) => ({ value: s.id, label: s.name }))}
            />
          </FormField>
          <FormField label="Teacher (optional)">
            <NativeSelect
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              placeholder="Unassigned"
              options={teachers.map((t) => ({ value: t.id, label: t.user.email }))}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!subjectId} loading={add.isPending}>
              Add subject
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PromoteDialog({
  fromSection,
  sections,
  roster,
  onClose,
  onPromoted,
}: {
  fromSection: Section;
  sections: Section[];
  roster: Enrollment[];
  onClose: () => void;
  onPromoted: () => void;
}) {
  const [toSectionId, setToSectionId] = useState(sections[0]?.id ?? "");
  const [outcome, setOutcome] = useState<"PROMOTED" | "REPEATED">("PROMOTED");

  const activeCount = roster.filter((r) => r.status === "ACTIVE").length;

  const promote = useMutation({
    mutationFn: () => enrollmentsApi.promote({ fromSectionId: fromSection.id, toSectionId, outcome }),
    onSuccess: (res) => {
      toast.success(`Moved ${res.moved} student(s)`);
      onPromoted();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Promote / move active students</DialogTitle>
          <DialogDescription>
            Moves all {activeCount} active student(s) in {fromSection.grade.name} – {fromSection.name} to a section in a later academic year.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            promote.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Target section" required>
            <NativeSelect
              value={toSectionId}
              onChange={(e) => setToSectionId(e.target.value)}
              placeholder={sections.length ? undefined : "No sections in a later year yet"}
              options={sections.map((s) => ({
                value: s.id,
                label: `${s.grade.name} – ${s.name} (${s.academicYear.name})`,
              }))}
            />
          </FormField>
          <FormField label="Source enrollment outcome" required>
            <NativeSelect
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as "PROMOTED" | "REPEATED")}
              options={[
                { value: "PROMOTED", label: "Promoted" },
                { value: "REPEATED", label: "Repeated" },
              ]}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!toSectionId || activeCount === 0} loading={promote.isPending}>
              Promote {activeCount} student(s)
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditEnrollmentDialog({
  enrollment,
  sameYearSections,
  onClose,
  onSaved,
}: {
  enrollment: Enrollment;
  sameYearSections: Section[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [sectionId, setSectionId] = useState(enrollment.section.id);
  const [rollNumber, setRollNumber] = useState(enrollment.rollNumber ?? "");
  const [status, setStatus] = useState<EnrollmentStatus>(enrollment.status);

  const save = useMutation({
    mutationFn: () =>
      enrollmentsApi.update(enrollment.id, {
        sectionId,
        rollNumber: rollNumber.trim() || null,
        status,
      }),
    onSuccess: () => {
      toast.success("Enrollment updated");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {enrollment.student.firstName} {enrollment.student.lastName}
          </DialogTitle>
          <DialogDescription>Transfer within the same year, change roll number, or update status.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Section">
            <NativeSelect
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              options={sameYearSections.map((s) => ({ value: s.id, label: `${s.grade.name} – ${s.name}` }))}
            />
          </FormField>
          <FormField label="Roll number">
            <Input value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} placeholder="e.g. 12" />
          </FormField>
          <FormField label="Status">
            <NativeSelect
              value={status}
              onChange={(e) => setStatus(e.target.value as EnrollmentStatus)}
              options={ENROLLMENT_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
