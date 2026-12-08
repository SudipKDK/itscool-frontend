"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { toast } from "sonner";
import { Building2, School as SchoolIcon } from "lucide-react";
import { schoolsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { schoolNameSchema } from "@/lib/schemas";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, FormField, Input, PageHeader } from "@/components/ui";

export function NoSchoolOnboarding() {
  const { me, superAdmin, reload, selectSchool } = useAuth();
  const form = useForm<{ name: string }>({
    resolver: zodResolver(schoolNameSchema),
    defaultValues: { name: "" },
  });

  const create = useMutation({
    mutationFn: (v: { name: string }) => schoolsApi.create(v),
    onSuccess: async (school) => {
      toast.success(`Created "${school.name}"`);
      await reload();
      selectSchool(school.id);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Welcome to itscool"
        subtitle={`Signed in as ${me?.email}`}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Create your school</CardTitle>
              <CardDescription>
                Start a new school workspace as its administrator. You can configure academic years, classes, teachers, and admissions right away.
              </CardDescription>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-soft text-primary">
              <SchoolIcon className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit((v) => create.mutate(v))} className="space-y-4">
              <FormField label="School name" required error={form.formState.errors.name?.message}>
                <Input placeholder="e.g. Everest Public School" {...form.register("name")} />
              </FormField>
              <Button type="submit" loading={create.isPending}>
                Create school workspace
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Joining an existing school?</CardTitle>
              <CardDescription>
                If you are a teacher, student, or guardian, ask your school administrator to invite or link your email address.
              </CardDescription>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted text-secondary">
              <Building2 className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-secondary">
            <p>
              Once your school administrator assigns a role or links your profile to{" "}
              <strong className="text-foreground">{me?.email}</strong>, refresh your session and your school will appear in the switcher.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => void reload()}>
                Check for invitations
              </Button>
              {superAdmin && (
                <Button asChild size="sm">
                  <Link href="/platform">Open Platform Console</Link>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
