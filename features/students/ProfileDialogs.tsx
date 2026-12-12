"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { enrollmentsApi, studentsApi } from "@/lib/api";
import { toInputDate } from "@/lib/dates";
import { GENDERS, STUDENT_STATUSES, type Gender, type Student, type StudentStatus } from "@/lib/types";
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

export function EditStudentDialog({
  student,
  onClose,
  onSaved,
}: {
  student: Student;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [firstName, setFirstName] = useState(student.firstName);
  const [lastName, setLastName] = useState(student.lastName);
  const [admissionNumber, setAdmissionNumber] = useState(student.admissionNumber ?? "");
  const [email, setEmail] = useState(student.email ?? "");
  const [gender, setGender] = useState<Gender | "">(student.gender ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(toInputDate(student.dateOfBirth));
  const [today] = useState(() => toInputDate(new Date()));
  const futureBirth = !!dateOfBirth && dateOfBirth > today;
  const [status, setStatus] = useState<StudentStatus>(student.status);

  const save = useMutation({
    mutationFn: () =>
      studentsApi.update(student.id, {
        firstName,
        lastName,
        admissionNumber: admissionNumber.trim() || null,
        email: email.trim() || null,
        gender: gender || null,
        dateOfBirth: dateOfBirth || null,
        status,
      }),
    onSuccess: () => {
      toast.success("Student updated");
      onSaved();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Edit student profile</DialogTitle>
          <DialogDescription>
            Setting status to Withdrawn, Transferred, or Graduated also closes any active enrollment.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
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
            <FormField label="Admission #">
              <Input value={admissionNumber} onChange={(e) => setAdmissionNumber(e.target.value)} />
            </FormField>
            <FormField label="Email">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </FormField>
            <FormField label="Gender">
              <NativeSelect
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender | "")}
                placeholder="Unspecified"
                options={GENDERS.map((g) => ({ value: g, label: humanize(g) }))}
              />
            </FormField>
            <FormField label="Date of birth" error={futureBirth ? "Date of birth can't be in the future" : undefined}>
              <Input type="date" max={today} value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
            </FormField>
          </div>
          <FormField label="Status">
            <NativeSelect
              value={status}
              onChange={(e) => setStatus(e.target.value as StudentStatus)}
              options={STUDENT_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={futureBirth} loading={save.isPending}>
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function LinkStudentUserDialog({
  studentId,
  onClose,
  onLinked,
}: {
  studentId: string;
  onClose: () => void;
  onLinked: () => void;
}) {
  const [email, setEmail] = useState("");
  const link = useMutation({
    mutationFn: () => studentsApi.linkUser(studentId, email),
    onSuccess: () => {
      toast.success("Student portal account linked");
      onLinked();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Link student portal account</DialogTitle>
          <DialogDescription>
            Enter the email of a registered user account to grant them STUDENT portal access for this record.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            link.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Registered email" required>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@school.edu" required />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={link.isPending}>
              Link account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function LinkGuardianDialog({
  studentId,
  guardians,
  onClose,
  onLinked,
}: {
  studentId: string;
  guardians: { id: string; firstName: string; lastName: string; phone: string | null }[];
  onClose: () => void;
  onLinked: () => void;
}) {
  const [guardianId, setGuardianId] = useState(guardians[0]?.id ?? "");
  const [relationship, setRelationship] = useState("Parent");
  const [isPrimary, setIsPrimary] = useState(false);
  const [isEmergencyContact, setIsEmergencyContact] = useState(true);
  const [canPickUp, setCanPickUp] = useState(true);

  const link = useMutation({
    mutationFn: () =>
      studentsApi.linkGuardian(studentId, { guardianId, relationship, isPrimary, isEmergencyContact, canPickUp }),
    onSuccess: () => {
      toast.success("Guardian linked");
      onLinked();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Link guardian</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            link.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Guardian" required>
            <NativeSelect
              value={guardianId}
              onChange={(e) => setGuardianId(e.target.value)}
              options={guardians.map((g) => ({
                value: g.id,
                label: `${g.firstName} ${g.lastName}${g.phone ? ` (${g.phone})` : ""}`,
              }))}
            />
          </FormField>
          <FormField label="Relationship" required>
            <Input value={relationship} onChange={(e) => setRelationship(e.target.value)} required />
          </FormField>
          <div className="space-y-2 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isPrimary} onChange={(e) => setIsPrimary(e.target.checked)} className="h-4 w-4 accent-primary" />
              Primary guardian (unsets any previous primary)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isEmergencyContact} onChange={(e) => setIsEmergencyContact(e.target.checked)} className="h-4 w-4 accent-primary" />
              Emergency contact
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={canPickUp} onChange={(e) => setCanPickUp(e.target.checked)} className="h-4 w-4 accent-primary" />
              Authorized for pickup
            </label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!guardianId} loading={link.isPending}>
              Link
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EnrollStudentDialog({
  studentId,
  sections,
  onClose,
  onEnrolled,
}: {
  studentId: string;
  sections: { id: string; name: string; grade: { name: string }; academicYear: { name: string } }[];
  onClose: () => void;
  onEnrolled: () => void;
}) {
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [rollNumber, setRollNumber] = useState("");
  const enroll = useMutation({
    mutationFn: () => enrollmentsApi.create({ studentId, sectionId, rollNumber: rollNumber.trim() || null }),
    onSuccess: () => {
      toast.success("Student enrolled");
      onEnrolled();
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Enroll student</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            enroll.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Section" required>
            <NativeSelect
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              options={sections.map((s) => ({
                value: s.id,
                label: `${s.grade.name} – ${s.name} (${s.academicYear.name})`,
              }))}
            />
          </FormField>
          <FormField label="Roll number (optional)">
            <Input value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!sectionId} loading={enroll.isPending}>
              Enroll
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
