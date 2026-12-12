"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { API_BASE_URL, authApi, refreshSession, session } from "./api";
import type { Me, ModuleId } from "./types";

const SCHOOL_KEY = "currentSchoolId";

/** Permission resources that belong to an optional module (mirrors the backend's requireModule gates). */
const MODULE_OF: Partial<Record<string, ModuleId>> = { grade: "exams", assignment: "homework", fee: "fees", library: "library", transport: "transport" };

export type UserSchool = {
  id: string;
  name: string;
  roles: string[];
  suspended: boolean;
  brandColor: string | null;
  /** URL of the school's logo, or null; versioned so a new logo isn't served from cache. */
  logoUrl: string | null;
  modules: ModuleId[] | null;
};

type AuthState = {
  status: "loading" | "anonymous" | "authenticated";
  me: Me | null;
  schoolId: string | null;
  currentSchool: UserSchool | null;
  schools: UserSchool[];
  rolesInSchool: string[];
  superAdmin: boolean;
  can: (permission: string) => boolean;
  /** Is this module part of the current school's plan? (Every module when no plan is set.) */
  hasModule: (module: ModuleId) => boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  selectSchool: (id: string) => void;
  reload: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

// One session restore per page load: StrictMode runs the mount effect twice in development.
let restoring: Promise<Me | null> | null = null;
const restoreSession = () =>
  (restoring ??= refreshSession()
    .then((ok) => (ok ? authApi.me() : null))
    .finally(() => {
      restoring = null;
    }));

function readStoredSchool(): string | null {
  try {
    return localStorage.getItem(SCHOOL_KEY);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthState["status"]>("loading");
  const [me, setMe] = useState<Me | null>(null);
  const [schoolId, setSchoolId] = useState<string | null>(null);

  const applyMe = useCallback((profile: Me) => {
    setMe(profile);
    const ids = profile.roles.flatMap((r) => (r.schoolId ? [r.schoolId] : []));
    const stored = readStoredSchool();
    const chosen = stored && ids.includes(stored) ? stored : (ids[0] ?? null);
    session.setSchool(chosen);
    setSchoolId(chosen);
    setStatus("authenticated");
  }, []);

  const clear = useCallback(() => {
    session.setToken(null);
    session.setSchool(null);
    setMe(null);
    setSchoolId(null);
    setStatus("anonymous");
    queryClient.clear();
  }, [queryClient]);

  const reload = useCallback(async () => {
    const profile = await authApi.me();
    applyMe(profile);
  }, [applyMe]);

  useEffect(() => {
    session.onLost(() => {
      clear();
    });
    session.onForbidden((err) => {
      if (err.code === "SCHOOL_SUSPENDED") {
        toast.error("This school's account is suspended.");
      }
    });
    restoreSession().then((profile) => (profile ? applyMe(profile) : clear()), clear);
  }, [clear, applyMe]);

  const value = useMemo<AuthState>(() => {
    const grants = me?.roles.filter((r) => r.schoolId === schoolId) ?? [];
    const permissions = new Set(grants.flatMap((g) => g.permissions));
    const schoolMap = new Map<string, UserSchool>();
    for (const r of me?.roles ?? []) {
      if (!r.schoolId) continue;
      const s = schoolMap.get(r.schoolId) ?? {
        id: r.schoolId,
        name: r.schoolName ?? "School",
        roles: [],
        suspended: !!r.schoolSuspended,
        brandColor: r.schoolBrandColor ?? null,
        logoUrl: r.schoolLogoVersion ? `${API_BASE_URL}/schools/${r.schoolId}/logo?v=${r.schoolLogoVersion}` : null,
        modules: r.schoolModules ?? null,
      };
      s.roles.push(r.role);
      schoolMap.set(r.schoolId, s);
    }
    const schools = [...schoolMap.values()];
    const currentSchool = schools.find((s) => s.id === schoolId) ?? null;
    const hasModule = (m: ModuleId) => !currentSchool?.modules || currentSchool.modules.includes(m);

    return {
      status,
      me,
      schoolId,
      currentSchool,
      schools,
      rolesInSchool: currentSchool?.roles ?? [],
      superAdmin: !!me?.roles.some((r) => r.role === "SUPER_ADMIN" && !r.schoolId),
      // A module switched off in the school's plan takes its permissions with it, so every
      // permission-gated menu, tab and query hides it the way the API refuses it.
      can: (p) => {
        const mod = MODULE_OF[p.split(".")[0]!];
        return permissions.has(p) && (!mod || hasModule(mod));
      },
      hasModule,
      login: async (email, password) => {
        const data = await authApi.login({ email, password });
        session.setToken(data.accessToken);
        await reload();
      },
      register: async (email, password) => {
        const data = await authApi.register({ email, password });
        session.setToken(data.accessToken);
        await reload();
      },
      logout: async () => {
        await authApi.logout().catch(() => undefined);
        clear();
      },
      selectSchool: (id) => {
        try {
          localStorage.setItem(SCHOOL_KEY, id);
        } catch {
          // ignore private browsing errors
        }
        session.setSchool(id);
        setSchoolId(id);
        queryClient.invalidateQueries();
      },
      reload,
    };
  }, [status, me, schoolId, clear, reload, queryClient]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
