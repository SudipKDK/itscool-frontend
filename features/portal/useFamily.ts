"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { guardiansApi, studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export type FamilyChild = { id: string; name: string; firstName: string; className: string | null; rollNumber: string | null; relationship: string | null };

/**
 * Who the portal is about: the student themself, or the guardian's chosen child (?child=, default the first).
 * Shared by the top-bar child switcher and the portal so both always agree.
 */
export function useFamily() {
  const { schoolId, rolesInSchool } = useAuth();
  const params = useSearchParams();
  const isStudent = rolesInSchool.includes("STUDENT");
  const isGuardian = rolesInSchool.includes("GUARDIAN");

  const me = useQuery({ queryKey: ["student-me", schoolId], enabled: isStudent, queryFn: () => studentsApi.me() });
  const guardian = useQuery({ queryKey: ["guardian-me", schoolId], enabled: isGuardian && !isStudent, queryFn: () => guardiansApi.me() });

  const children: FamilyChild[] = isStudent
    ? me.data
      ? [
          {
            id: me.data.id,
            name: `${me.data.firstName} ${me.data.lastName}`,
            firstName: me.data.firstName,
            className: me.data.enrollments[0] ? `${me.data.enrollments[0].section.grade.name} – ${me.data.enrollments[0].section.name}` : null,
            rollNumber: me.data.enrollments[0]?.rollNumber ?? null,
            relationship: null,
          },
        ]
      : []
    : (guardian.data?.students ?? [])
        .filter((s) => s.student.status === "ACTIVE")
        .map((s) => {
          const e = s.student.enrollments?.[0];
          return {
            id: s.student.id,
            name: `${s.student.firstName} ${s.student.lastName}`,
            firstName: s.student.firstName,
            className: e ? `${e.section.grade.name} – ${e.section.name}` : null,
            rollNumber: e?.rollNumber ?? null,
            relationship: s.relationship,
          };
        });

  const wanted = params.get("child");
  const child = children.find((c) => c.id === wanted) ?? children[0] ?? null;
  const query = isStudent ? me : guardian;

  return { isStudent, isGuardian, children, child, loading: query.isLoading, error: query.error, refetch: query.refetch };
}
