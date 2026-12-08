"use client";

import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { ImageUp, Trash2 } from "lucide-react";
import { schoolsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatBytes, getInitials } from "@/lib/utils";
import { Button } from "@/components/ui";
import { Panel } from "@/features/dashboard/admin/panels";

const MAX = 200 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

/** The school's logo: shown in the top bar and school switcher. The server re-checks type and size. */
export function LogoCard() {
  const { currentSchool, reload } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = useMutation({
    mutationFn: (dataUrl: string) => schoolsApi.setLogo(dataUrl),
    onSuccess: async () => {
      toast.success("Logo updated");
      await reload();
    },
    onError: (e: Error) => setError(e.message),
  });
  const remove = useMutation({
    mutationFn: () => schoolsApi.removeLogo(),
    onSuccess: async () => {
      toast.success("Logo removed");
      await reload();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pick = (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!TYPES.includes(file.type)) return setError("Use a PNG, JPEG or WebP image. SVG isn't accepted.");
    if (file.size > MAX) return setError(`That image is ${formatBytes(file.size)}. Keep it under 200 KB; a 256×256 PNG is plenty.`);
    const reader = new FileReader();
    reader.onload = () => upload.mutate(String(reader.result));
    reader.onerror = () => setError("Couldn't read that file.");
    reader.readAsDataURL(file);
  };

  return (
    <Panel title="Logo" description="Shown next to the school's name across itscool">
      <div className="flex items-center gap-5 p-5">
        {currentSchool?.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- small logo served by our API
          <img src={currentSchool.logoUrl} alt={`${currentSchool.name} logo`} className="h-16 w-16 rounded-lg border border-border object-contain" />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-md bg-primary-soft text-lg font-medium text-primary" aria-hidden>
            {getInitials(currentSchool?.name ?? "")}
          </span>
        )}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => input.current?.click()} loading={upload.isPending}>
              <ImageUp className="h-4 w-4" aria-hidden />
              {currentSchool?.logoUrl ? "Replace" : "Upload logo"}
            </Button>
            {currentSchool?.logoUrl && (
              <Button size="sm" variant="ghost" className="text-danger hover:bg-danger-soft" onClick={() => remove.mutate()} loading={remove.isPending}>
                <Trash2 className="h-4 w-4" aria-hidden />
                Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Square PNG, JPEG or WebP, up to 200 KB.</p>
          {error && (
            <p className="text-xs text-danger" role="alert">
              {error}
            </p>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </Panel>
  );
}
