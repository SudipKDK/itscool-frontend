"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { teachersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { TeacherDetail } from "@/lib/types";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, FormField, Input } from "@/components/ui";

/** Settings → Account for teachers: their own name, phone and qualifications. Employment details stay with admins. */
export function MyTeacherProfile() {
  const { schoolId, rolesInSchool } = useAuth();
  const me = useQuery({
    queryKey: ["teacher-me", schoolId],
    enabled: !!schoolId && rolesInSchool.includes("TEACHER"),
    retry: false,
    queryFn: () => teachersApi.me(),
  });
  if (!me.data) return null;
  return <ProfileForm teacher={me.data} />; // after a save the form already shows what was saved
}

function ProfileForm({ teacher }: { teacher: TeacherDetail }) {
  const { schoolId } = useAuth();
  const qc = useQueryClient();
  const [firstName, setFirstName] = useState(teacher.firstName ?? "");
  const [lastName, setLastName] = useState(teacher.lastName ?? "");
  const [phone, setPhone] = useState(teacher.phone ?? "");
  const [qualifications, setQualifications] = useState(teacher.qualifications ?? "");
  const save = useMutation({
    mutationFn: () =>
      teachersApi.updateMe({
        firstName: firstName.trim() || null,
        lastName: lastName.trim() || null,
        phone: phone.trim() || null,
        qualifications: qualifications.trim() || null,
      }),
    onSuccess: () => {
      toast.success("Profile saved");
      void qc.invalidateQueries({ queryKey: ["teacher-me", schoolId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Your teacher profile</CardTitle>
          <CardDescription>How colleagues see you. Your employee ID and designation are set by the school office.</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField label="First name">
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" />
            </FormField>
            <FormField label="Last name">
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" />
            </FormField>
          </div>
          <FormField label="Phone">
            <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+977 98…" autoComplete="tel" />
          </FormField>
          <FormField label="Qualifications">
            <Input value={qualifications} onChange={(e) => setQualifications(e.target.value)} placeholder="M.Ed. (Mathematics), TU" />
          </FormField>
          <Button type="submit" size="sm" loading={save.isPending}>
            Save profile
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
