import { api } from "./client";
import type {
  AbsenceRequest,
  ExamRemarks,
  TeacherPersonal,
  NoticeReaders,
  NoticeRole,
  Admission,
  AdmissionStage,
  Meta,
  AcademicYear,
  Absentee,
  Announcement,
  AppNotification,
  Assignment,
  AtRisk,
  AuditLog,
  CollectionReport,
  DailyRow,
  DocumentCategory,
  Enrollment,
  ExamAnalysis,
  ExamDetail,
  ExamSubject,
  ExamSummary,
  FeeCategory,
  FeeStructure,
  FinanceMonth,
  Grade,
  GradeBand,
  Guardian,
  GuardianDetail,
  GuardianListItem,
  InvoiceDetail,
  InvoiceListItem,
  LoginEvent,
  MarkSheet,
  Me,
  Member,
  NotificationPreferences,
  OutstandingReport,
  Overview,
  Period,
  PlatformOverview,
  PlatformSchool,
  PlatformSchoolDetail,
  Register,
  ReportCard,
  Room,
  School,
  Section,
  SectionAttendanceReport,
  SectionRate,
  SectionResults,
  Statement,
  StoredDocument,
  Student,
  StudentAssignment,
  StudentAttendanceReport,
  Subject,
  Submission,
  SubmissionRow,
  Teacher,
  TeacherDetail,
  Term,
  TimetableEntry,
  TrendWeek,
  Book,
  BookLoan,
  LibrarySummary,
  MessageTemplate,
  MessageThread,
  MessageThreadSummary,
  ModuleId,
  PlanCatalog,
  PlanId,
  TemplateList,
  TransportRoute,
} from "../types";

export const authApi = {
  me: () => api.get<Me>("/auth/me"),
  login: (body: { email: string; password: string }) =>
    api.post<{ user: { id: string; email: string; createdAt: string }; accessToken: string }>("/auth/login", body),
  register: (body: { email: string; password: string }) =>
    api.post<{ user: { id: string; email: string; createdAt: string }; accessToken: string }>("/auth/register", body),
  logout: () => api.post<{ message: string }>("/auth/logout"),
  logoutAll: () => api.post<{ message: string }>("/auth/logout-all"),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    api.post<{ message: string }>("/auth/change-password", body),
  requestPasswordReset: (body: { email: string }) =>
    api.post<{ message: string }>("/auth/password-reset/request", body),
  resetPassword: (body: { token: string; newPassword: string }) =>
    api.post<{ message: string }>("/auth/password-reset", body),
  requestVerifyEmail: () => api.post<{ alreadyVerified: boolean }>("/auth/verify-email/request"),
  verifyEmail: (body: { token: string }) => api.post<{ message: string }>("/auth/verify-email", body),
  loginHistory: () => api.get<LoginEvent[]>("/auth/login-history"),
};

export const schoolsApi = {
  my: () => api.get<School[]>("/schools/my"),
  current: () => api.get<School>("/schools/current"),
  create: (body: { name: string }) => api.post<School>("/schools", body),
  updateCurrent: (body: { name?: string; brandColor?: string | null }) => api.patch<School>("/schools/current", body),
  setLogo: (dataUrl: string) => api.put<School>("/schools/current/logo", { dataUrl }),
  removeLogo: () => api.del("/schools/current/logo"),
  roles: () => api.get<{ catalog: Record<string, string[]>; roles: { name: string; members: number; permissions: string[] }[] }>("/schools/current/roles"),
  holidays: (from: string, to: string) => api.get<{ id: string; date: string; name: string }[]>("/schools/current/holidays", { from, to }),
  addHoliday: (body: { date: string; name: string }) => api.post<{ id: string; date: string; name: string }>("/schools/current/holidays", body),
  removeHoliday: (id: string) => api.del(`/schools/current/holidays/${id}`),
};

export const membersApi = {
  list: (query?: { page?: number; pageSize?: number; role?: string; search?: string }) =>
    api.list<Member>("/members", query),
  add: (body: { email: string; roleName: string }) =>
    api.post<{ userId: string; email: string; role: string; assignedAt: string }>("/members", body),
  removeRole: (userId: string, roleName: string) =>
    api.del(`/members/${userId}/roles/${encodeURIComponent(roleName)}`),
};

export const academicApi = {
  listYears: () => api.get<AcademicYear[]>("/academic/years"),
  currentYear: () => api.get<AcademicYear>("/academic/years/current"),
  createYear: (body: { name: string; startDate: string; endDate: string; isCurrent?: boolean }) =>
    api.post<AcademicYear>("/academic/years", body),
  updateYear: (id: string, body: Partial<{ name: string; startDate: string; endDate: string; isCurrent: boolean }>) =>
    api.patch<AcademicYear>(`/academic/years/${id}`, body),
  setCurrentYear: (id: string) => api.patch<AcademicYear>(`/academic/years/${id}/set-current`, {}),
  deleteYear: (id: string) => api.del(`/academic/years/${id}`),

  listTerms: (yearId: string) => api.get<Term[]>(`/academic/years/${yearId}/terms`),
  createTerm: (yearId: string, body: { name: string; startDate: string; endDate: string }) =>
    api.post<Term>(`/academic/years/${yearId}/terms`, body),
  updateTerm: (yearId: string, termId: string, body: Partial<{ name: string; startDate: string; endDate: string }>) =>
    api.patch<Term>(`/academic/years/${yearId}/terms/${termId}`, body),
  deleteTerm: (yearId: string, termId: string) => api.del(`/academic/years/${yearId}/terms/${termId}`),

  listSubjects: () => api.get<Subject[]>("/academic/subjects"),
  createSubject: (body: { name: string; code?: string | null }) => api.post<Subject>("/academic/subjects", body),
  updateSubject: (id: string, body: { name?: string; code?: string | null }) =>
    api.patch<Subject>(`/academic/subjects/${id}`, body),
  deleteSubject: (id: string) => api.del(`/academic/subjects/${id}`),

  listGrades: () => api.get<Grade[]>("/academic/grades"),
  createGrade: (body: { name: string; level: number }) => api.post<Grade>("/academic/grades", body),
  updateGrade: (id: string, body: { name?: string; level?: number }) =>
    api.patch<Grade>(`/academic/grades/${id}`, body),
  deleteGrade: (id: string) => api.del(`/academic/grades/${id}`),

  listRooms: () => api.get<Room[]>("/academic/rooms"),
  createRoom: (body: { name: string; capacity?: number | null }) => api.post<Room>("/academic/rooms", body),
  updateRoom: (id: string, body: { name?: string; capacity?: number | null }) =>
    api.patch<Room>(`/academic/rooms/${id}`, body),
  deleteRoom: (id: string) => api.del(`/academic/rooms/${id}`),

  listPeriods: () => api.get<Period[]>("/academic/periods"),
  createPeriod: (body: { name: string; startTime: string; endTime: string; sortOrder: number; isBreak?: boolean }) =>
    api.post<Period>("/academic/periods", body),
  updatePeriod: (
    id: string,
    body: Partial<{ name: string; startTime: string; endTime: string; sortOrder: number; isBreak: boolean }>
  ) => api.patch<Period>(`/academic/periods/${id}`, body),
  deletePeriod: (id: string) => api.del(`/academic/periods/${id}`),

  listSections: (query?: { academicYearId?: string; gradeId?: string }) =>
    api.get<Section[]>("/academic/sections", query),
  getSection: (id: string) => api.get<Section>(`/academic/sections/${id}`),
  createSection: (body: {
    gradeId: string;
    academicYearId: string;
    name: string;
    capacity?: number | null;
    classTeacherId?: string | null;
    roomId?: string | null;
  }) => api.post<Section>("/academic/sections", body),
  updateSection: (
    id: string,
    body: { name?: string; capacity?: number | null; classTeacherId?: string | null; roomId?: string | null }
  ) => api.patch<Section>(`/academic/sections/${id}`, body),
  deleteSection: (id: string) => api.del(`/academic/sections/${id}`),

  addClassSubject: (sectionId: string, body: { subjectId: string; teacherId?: string | null }) =>
    api.post(`/academic/sections/${sectionId}/subjects`, body),
  updateClassSubject: (sectionId: string, classSubjectId: string, teacherId: string | null) =>
    api.patch(`/academic/sections/${sectionId}/subjects/${classSubjectId}`, { teacherId }),
  deleteClassSubject: (sectionId: string, classSubjectId: string) =>
    api.del(`/academic/sections/${sectionId}/subjects/${classSubjectId}`),

  listTimetable: (query: { sectionId?: string; teacherId?: string; roomId?: string; dayOfWeek?: string }) =>
    api.get<TimetableEntry[]>("/academic/timetable", query),
  myTimetable: (dayOfWeek?: string) => api.get<TimetableEntry[]>("/academic/timetable/me", { dayOfWeek }),
  createTimetableEntry: (body: {
    classSubjectId: string;
    dayOfWeek: string;
    periodId?: string;
    startTime?: string;
    endTime?: string;
    roomId?: string | null;
  }) => api.post<TimetableEntry>("/academic/timetable", body),
  updateTimetableEntry: (
    id: string,
    body: { dayOfWeek: string; periodId?: string; startTime?: string; endTime?: string; roomId?: string | null }
  ) => api.put<TimetableEntry>(`/academic/timetable/${id}`, body),
  deleteTimetableEntry: (id: string) => api.del(`/academic/timetable/${id}`),
  cloneTimetable: (body: { fromSectionId: string; toSectionId: string; replace?: boolean }) =>
    api.post<{ lessons: number; subjectsAdded: number; replaced: number }>("/academic/timetable/clone", body),
};

export const teachersApi = {
  list: (query?: { page?: number; pageSize?: number; search?: string; isActive?: boolean }) =>
    api.list<Teacher>("/teachers", query),
  get: (id: string) => api.get<TeacherDetail>(`/teachers/${id}`),
  me: () => api.get<TeacherDetail>("/teachers/me"),
  mySections: (query?: { academicYearId?: string; gradeId?: string }) =>
    api.get<Section[]>("/teachers/me/sections", query),
  create: (body: {
    userId?: string;
    email?: string;
    employeeId?: string | null;
    designation?: string | null;
    joinedAt?: string;
  }) => api.post<Teacher>("/teachers", body),
  update: (
    id: string,
    body: { employeeId?: string | null; designation?: string | null; joinedAt?: string; isActive?: boolean } & Partial<TeacherPersonal>
  ) => api.patch<Teacher>(`/teachers/${id}`, body),
  updateMe: (body: Partial<TeacherPersonal>) => api.patch<TeacherDetail>("/teachers/me", body),
};

export type StudentSort = "name" | "admissionNumber" | "createdAt";

export const studentsApi = {
  list: (query?: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: string;
    sectionId?: string;
    gradeId?: string;
    academicYearId?: string;
    sort?: StudentSort;
    order?: "asc" | "desc";
  }) => api.list<Student>("/students", query),
  me: () => api.get<Student>("/students/me"),
  get: (id: string) => api.get<Student>(`/students/${id}`),
  create: (body: unknown) => api.post<Student>("/students", body),
  /** CSV import: all rows or none; dryRun checks against the database without saving. */
  importRows: (rows: unknown[], dryRun: boolean) => api.post<{ dryRun: boolean; imported: number; valid: number }>("/students/import", { rows, dryRun }),
  update: (id: string, body: unknown) => api.patch<Student>(`/students/${id}`, body),
  linkUser: (id: string, email: string) => api.post<Student>(`/students/${id}/link-user`, { email }),
  linkGuardian: (
    id: string,
    body: {
      guardianId: string;
      relationship: string;
      isPrimary?: boolean;
      isEmergencyContact?: boolean;
      canPickUp?: boolean;
    }
  ) => api.post(`/students/${id}/guardians`, body),
  unlinkGuardian: (id: string, guardianId: string) => api.del(`/students/${id}/guardians/${guardianId}`),
  timetable: (id: string) => api.get<TimetableEntry[]>(`/students/${id}/timetable`),
  results: (id: string) => api.get<ReportCard[]>(`/students/${id}/results`),
  downloadReportCard: (id: string, examId: string) =>
    api.download(`/students/${id}/results/${examId}/pdf`, `report-card-${examId}.pdf`),
  assignments: (id: string) => api.get<StudentAssignment[]>(`/students/${id}/assignments`),
  submitAssignment: (id: string, assignmentId: string, body: { body: string; link?: string | null }) =>
    api.put<StudentAssignment>(`/students/${id}/assignments/${assignmentId}/submission`, body),
  uploadSubmissionDocument: (id: string, assignmentId: string, file: File) =>
    api.upload<StoredDocument>(`/students/${id}/assignments/${assignmentId}/documents`, file),
  finance: (id: string) => api.get<Statement>(`/students/${id}/finance`),
  documents: (id: string) => api.get<StoredDocument[]>(`/students/${id}/documents`),
  uploadDocument: (id: string, file: File, query: { category: DocumentCategory; visibleToFamily: boolean }) =>
    api.upload<StoredDocument>(`/students/${id}/documents`, file, query),
};

export const guardiansApi = {
  list: (query?: { page?: number; pageSize?: number; search?: string }) =>
    api.list<GuardianListItem>("/guardians", query),
  me: () => api.get<GuardianDetail>("/guardians/me"),
  get: (id: string) => api.get<GuardianDetail>(`/guardians/${id}`),
  create: (body: {
    firstName: string;
    lastName: string;
    email?: string | null;
    phone?: string | null;
    occupation?: string | null;
  }) => api.post<Guardian>("/guardians", body),
  update: (id: string, body: unknown) => api.patch<Guardian>(`/guardians/${id}`, body),
  linkUser: (id: string, email: string) => api.post<Guardian>(`/guardians/${id}/link-user`, { email }),
};

export const enrollmentsApi = {
  list: (query?: {
    page?: number;
    pageSize?: number;
    sectionId?: string;
    academicYearId?: string;
    studentId?: string;
    status?: string;
  }) => api.list<Enrollment>("/enrollments", query),
  create: (body: { studentId: string; sectionId: string; rollNumber?: string | null }) =>
    api.post<Enrollment>("/enrollments", body),
  update: (id: string, body: { sectionId?: string; rollNumber?: string | null; status?: string }) =>
    api.patch<Enrollment>(`/enrollments/${id}`, body),
  promote: (body: {
    fromSectionId: string;
    toSectionId: string;
    studentIds?: string[];
    outcome?: "PROMOTED" | "REPEATED";
  }) => api.post<{ moved: number }>("/enrollments/promote", body),
};

export const attendanceApi = {
  getRegister: (sectionId: string, date: string) =>
    api.get<Register>(`/attendance/sections/${sectionId}/${date}`),
  saveRegister: (
    sectionId: string,
    date: string,
    body: { records: { studentId: string; status: string; remark?: string | null }[]; submit?: boolean }
  ) => api.put<Register>(`/attendance/sections/${sectionId}/${date}`, body),
  correctRecord: (
    sectionId: string,
    date: string,
    studentId: string,
    body: { status: string; remark?: string | null; reason: string }
  ) => api.patch<Register>(`/attendance/sections/${sectionId}/${date}/students/${studentId}`, body),
  dailyReport: (date: string) => api.get<DailyRow[]>("/attendance/reports/daily", { date }),
  absentees: (date: string) => api.get<Absentee[]>("/attendance/reports/absentees", { date }),
  sectionReport: (sectionId: string, from: string, to: string) =>
    api.get<SectionAttendanceReport>(`/attendance/reports/sections/${sectionId}`, { from, to }),
  studentReport: (studentId: string, from: string, to: string) =>
    api.get<StudentAttendanceReport>(`/attendance/reports/students/${studentId}`, { from, to }),
  absenceRequests: (status?: AbsenceRequest["status"]) => api.get<AbsenceRequest[]>("/attendance/absence-requests", { status }),
  requestAbsence: (body: { studentId: string; fromDate: string; toDate: string; reason: string }) => api.post<AbsenceRequest>("/attendance/absence-requests", body),
  decideAbsence: (id: string, approve: boolean, note: string | null) => api.post<AbsenceRequest>(`/attendance/absence-requests/${id}/decision`, { approve, note }),
};

export const examsApi = {
  getScale: () => api.get<GradeBand[]>("/exams/grading-scale"),
  setScale: (bands: GradeBand[]) => api.put<GradeBand[]>("/exams/grading-scale", { bands }),
  list: (academicYearId?: string) => api.get<ExamSummary[]>("/exams", { academicYearId }),
  get: (id: string) => api.get<ExamDetail>(`/exams/${id}`),
  create: (body: { academicYearId: string; termId?: string | null; name: string }) =>
    api.post<ExamSummary>("/exams", body),
  update: (id: string, body: { name?: string; termId?: string | null }) => api.patch<ExamDetail>(`/exams/${id}`, body),
  del: (id: string) => api.del(`/exams/${id}`),
  publish: (id: string) => api.post<ExamSummary>(`/exams/${id}/publish`),
  results: (id: string, sectionId: string) => api.get<SectionResults>(`/exams/${id}/results`, { sectionId }),
  addSubjects: (
    id: string,
    body: { classSubjectIds?: string[]; sectionIds?: string[]; maxMarks: number; passMarks: number }
  ) => api.post<{ added: number; skipped: number }>(`/exams/${id}/subjects`, body),
  updateSubject: (id: string, subjectId: string, body: { maxMarks?: number; passMarks?: number }) =>
    api.patch<ExamSubject>(`/exams/${id}/subjects/${subjectId}`, body),
  removeSubject: (id: string, subjectId: string) => api.del(`/exams/${id}/subjects/${subjectId}`),
  getMarks: (id: string, subjectId: string) => api.get<MarkSheet>(`/exams/${id}/subjects/${subjectId}/marks`),
  saveMarks: (
    id: string,
    subjectId: string,
    marks: { studentId: string; marks: number | null; remark?: string | null }[]
  ) => api.put<MarkSheet>(`/exams/${id}/subjects/${subjectId}/marks`, { marks }),
  remarks: (id: string, sectionId: string) => api.get<ExamRemarks>(`/exams/${id}/remarks`, { sectionId }),
  saveRemarks: (id: string, sectionId: string, remarks: { studentId: string; remark: string | null; conduct: string | null }[]) =>
    api.put<{ saved: number }>(`/exams/${id}/remarks`, { sectionId, remarks }),
};

export const assignmentsApi = {
  list: (query?: { sectionId?: string; classSubjectId?: string; when?: "upcoming" | "past" }) =>
    api.get<Assignment[]>("/assignments", query),
  get: (id: string) => api.get<Assignment>(`/assignments/${id}`),
  create: (body: {
    classSubjectId: string;
    title: string;
    instructions: string;
    dueAt: string;
    maxPoints?: number | null;
    alsoClassSubjectIds?: string[];
  }) => api.post<Assignment & { sectionsAssigned?: number }>("/assignments", body),
  update: (
    id: string,
    body: { title?: string; instructions?: string; dueAt?: string; maxPoints?: number | null }
  ) => api.patch<Assignment>(`/assignments/${id}`, body),
  del: (id: string) => api.del(`/assignments/${id}`),
  submissions: (id: string) => api.get<SubmissionRow[]>(`/assignments/${id}/submissions`),
  grade: (id: string, studentId: string, body: { points: number | null; feedback?: string | null; onPaper?: boolean }) =>
    api.put<Submission>(`/assignments/${id}/submissions/${studentId}/grade`, body),
  markMissing: (id: string) => api.post<{ marked: number }>(`/assignments/${id}/submissions/missing`),
  returnForChanges: (id: string, studentId: string, note: string | null) =>
    api.post<Submission>(`/assignments/${id}/submissions/${studentId}/return`, { note }),
  uploadDocument: (id: string, file: File) => api.upload<StoredDocument>(`/assignments/${id}/documents`, file),
};

type GenerateInvoicesBody = { academicYearId: string; gradeIds: string[]; labels?: string[]; title: string; dueDate: string };

export const financeApi = {
  listCategories: () => api.get<FeeCategory[]>("/finance/categories"),
  createCategory: (body: { name: string; description?: string | null }) =>
    api.post<FeeCategory>("/finance/categories", body),
  updateCategory: (id: string, body: { name?: string; description?: string | null }) =>
    api.patch<FeeCategory>(`/finance/categories/${id}`, body),

  listStructures: (academicYearId: string) =>
    api.get<FeeStructure[]>("/finance/structures", { academicYearId }),
  createStructure: (body: {
    academicYearId: string;
    gradeId: string;
    feeCategoryId: string;
    label: string;
    amount: number;
    ridersOnly?: boolean;
  }) => api.post<FeeStructure>("/finance/structures", body),
  updateStructure: (id: string, body: { label?: string; amount?: number }) =>
    api.patch<FeeStructure>(`/finance/structures/${id}`, body),
  deleteStructure: (id: string) => api.del(`/finance/structures/${id}`),

  listInvoices: (query?: {
    page?: number;
    pageSize?: number;
    academicYearId?: string;
    studentId?: string;
    gradeId?: string;
    status?: string;
    search?: string;
  }) => api.list<InvoiceListItem>("/finance/invoices", query),
  getInvoice: (id: string) => api.get<InvoiceDetail>(`/finance/invoices/${id}`),
  createInvoice: (body: {
    studentId: string;
    academicYearId: string;
    title: string;
    dueDate: string;
    items: { description: string; amount: number; feeCategoryId?: string | null }[];
  }) => api.post<InvoiceDetail>("/finance/invoices", body),
  generateInvoices: (body: GenerateInvoicesBody) => api.post<{ created: number; skipped: number }>("/finance/invoices/generate", body),
  /** What generating would bill, without issuing anything. */
  previewInvoices: (body: GenerateInvoicesBody) => api.post<{ students: number; total: number; skipped: number }>("/finance/invoices/generate/preview", body),
  addAdjustment: (id: string, body: { kind: string; amount: number; reason: string }) =>
    api.post<InvoiceDetail>(`/finance/invoices/${id}/adjustments`, body),
  sendReminders: (body: { invoiceIds?: string[]; studentIds?: string[] }) =>
    api.post<{ sent: number; skipped: number }>("/finance/invoices/reminders", body),
  voidInvoice: (id: string, reason: string) => api.post<InvoiceDetail>(`/finance/invoices/${id}/void`, { reason }),
  recordPayment: (
    id: string,
    body: {
      amount: number;
      method: string;
      reference?: string | null;
      note?: string | null;
      receivedAt?: string;
      idempotencyKey: string;
    }
  ) => api.post<{ id: string; receiptNumber: string }>(`/finance/invoices/${id}/payments`, body),
  refundPayment: (paymentId: string, body: { amount: number; reason: string }) =>
    api.post<InvoiceDetail>(`/finance/payments/${paymentId}/refunds`, body),
  downloadReceipt: (paymentId: string, receiptNumber?: string) =>
    api.download(`/finance/payments/${paymentId}/receipt`, `receipt-${receiptNumber ?? paymentId}.pdf`),
  collectionReport: (from: string, to: string) =>
    api.get<CollectionReport>("/finance/reports/collection", { from, to }),
  outstandingReport: (academicYearId: string, gradeId?: string) =>
    api.get<OutstandingReport>("/finance/reports/outstanding", { academicYearId, gradeId }),
};

export const documentsApi = {
  download: (id: string) => api.openDocument(id),
  update: (id: string, body: { category?: DocumentCategory; visibleToFamily?: boolean }) =>
    api.patch<StoredDocument>(`/documents/${id}`, body),
  del: (id: string) => api.del(`/documents/${id}`),
};

export const commsApi = {
  listNotifications: (query?: { page?: number; pageSize?: number; unread?: boolean }) =>
    api.list<AppNotification>("/notifications", query),
  markNotificationRead: (id: string) => api.post<void>(`/notifications/${id}/read`),
  markAllNotificationsRead: () => api.post<{ updated: number }>("/notifications/read-all"),
  getNotificationPreferences: () => api.get<NotificationPreferences>("/notifications/preferences"),
  updateNotificationPreferences: (body: { notifyEmail?: boolean; notifyInApp?: boolean }) =>
    api.patch<NotificationPreferences>("/notifications/preferences", body),

  listAnnouncements: (query?: { page?: number; pageSize?: number; unread?: boolean }) =>
    api.list<Announcement>("/announcements", query),
  createAnnouncement: (body: {
    title: string;
    body: string;
    audience: "SCHOOL" | "GRADE" | "SECTION";
    roles?: NoticeRole[];
    gradeId?: string;
    sectionId?: string;
  }) => api.post<Announcement>("/announcements", body),
  updateAnnouncement: (id: string, body: { title?: string; body?: string }) =>
    api.patch<Announcement>(`/announcements/${id}`, body),
  deleteAnnouncement: (id: string) => api.del(`/announcements/${id}`),
  markAnnouncementRead: (id: string) => api.post<void>(`/announcements/${id}/read`),
  announcementReaders: (id: string) => api.get<NoticeReaders>(`/announcements/${id}/readers`),

  listAuditLogs: (query?: {
    page?: number;
    pageSize?: number;
    entityType?: string;
    entityId?: string;
    actorId?: string;
    action?: string;
  }) => api.list<AuditLog>("/audit-logs", query),
};

export const reportsApi = {
  overview: (academicYearId?: string) => api.get<Overview>("/reports/overview", { academicYearId }),
  attendanceTrend: (from: string, to: string, sectionId?: string) =>
    api.get<TrendWeek[]>("/reports/attendance/trend", { from, to, sectionId }),
  sectionAttendance: (from: string, to: string) =>
    api.get<SectionRate[]>("/reports/attendance/sections", { from, to }),
  atRiskStudents: (query: { from: string; to: string; threshold?: number; minDays?: number; sectionId?: string }) =>
    api.get<AtRisk[]>("/reports/attendance/at-risk", query),
  examAnalysis: (examId: string) => api.get<ExamAnalysis>(`/reports/exams/${examId}`),
  financeMonthly: (academicYearId: string) =>
    api.get<FinanceMonth[]>("/reports/finance/monthly", { academicYearId }),

  exportStudents: (academicYearId?: string) =>
    api.download("/reports/export/students.csv", "students.csv", { academicYearId }),
  exportAttendance: (from: string, to: string, sectionId?: string) =>
    api.download("/reports/export/attendance.csv", "attendance.csv", { from, to, sectionId }),
  exportExamResults: (examId: string) =>
    api.download("/reports/export/exam-results.csv", "exam-results.csv", { examId }),
  exportInvoices: (academicYearId: string) =>
    api.download("/reports/export/invoices.csv", "invoices.csv", { academicYearId }),
  exportPayments: (from: string, to: string) =>
    api.download("/reports/export/payments.csv", "payments.csv", { from, to }),
};

export const platformApi = {
  overview: () => api.get<PlatformOverview>("/platform/overview"),
  listSchools: (query?: { search?: string; status?: "ACTIVE" | "SUSPENDED" }) =>
    api.get<PlatformSchool[]>("/platform/schools", query),
  getSchool: (id: string) => api.get<PlatformSchoolDetail>(`/platform/schools/${id}`),
  createSchool: (body: { name: string; brandColor?: string | null; adminEmail: string }) =>
    api.post<PlatformSchoolDetail>("/platform/schools", body),
  suspendSchool: (id: string, reason: string) =>
    api.post<PlatformSchoolDetail>(`/platform/schools/${id}/suspend`, { reason }),
  restoreSchool: (id: string) => api.post<PlatformSchoolDetail>(`/platform/schools/${id}/restore`),
  addAdmin: (id: string, email: string) => api.post<PlatformSchoolDetail>(`/platform/schools/${id}/admins`, { email }),
  removeAdmin: (id: string, userId: string) =>
    api.del(`/platform/schools/${id}/admins/${userId}`),
  plans: () => api.get<PlanCatalog>("/platform/plans"),
  setSubscription: (id: string, body: { plan: PlanId; modules: ModuleId[] }) => api.put<PlatformSchoolDetail>(`/platform/schools/${id}/subscription`, body),
};

export type AdmissionPage = { data: Admission[]; meta?: Meta & { stageCounts: Record<AdmissionStage, number> } };
export type AdmissionInput = Omit<Admission, "id" | "grade" | "stage" | "declineReason" | "student" | "createdAt" | "updatedAt">;

export const admissionsApi = {
  /** One page (max 100) plus per-stage counts over every match, so board totals stay right while paging. */
  list: (query?: { academicYearId?: string; search?: string; page?: number; pageSize?: number }) =>
    api.list<Admission>("/admissions", query) as Promise<AdmissionPage>,
  create: (body: Partial<AdmissionInput>) => api.post<Admission>("/admissions", body),
  update: (id: string, body: Partial<AdmissionInput> & { stage?: Exclude<AdmissionStage, "ENROLLED">; declineReason?: string | null }) =>
    api.patch<Admission>(`/admissions/${id}`, body),
  remove: (id: string) => api.del(`/admissions/${id}`),
  enrol: (id: string, body: { sectionId: string; rollNumber?: string | null; admissionNumber?: string | null }) =>
    api.post<Admission>(`/admissions/${id}/enrol`, body),
};

export const libraryApi = {
  summary: () => api.get<LibrarySummary>("/library/summary"),
  books: (search?: string) => api.get<Book[]>("/library/books", { search }),
  createBook: (body: { title: string; author: string; isbn?: string | null; copies: number }) => api.post<Book>("/library/books", body),
  updateBook: (id: string, body: Partial<{ title: string; author: string; isbn: string | null; copies: number }>) => api.patch<Book>(`/library/books/${id}`, body),
  deleteBook: (id: string) => api.del(`/library/books/${id}`),
  loans: (query: { status: "out" | "overdue" | "returned"; studentId?: string }) => api.get<BookLoan[]>("/library/loans", query),
  issue: (body: { bookId: string; studentId: string; dueOn?: string }) => api.post<BookLoan>("/library/loans", body),
  returnLoan: (id: string) => api.post<BookLoan>(`/library/loans/${id}/return`),
};

export const transportApi = {
  routes: () => api.get<TransportRoute[]>("/transport/routes"),
  createRoute: (body: { name: string; vehicleNumber: string; capacity: number; driverName: string; driverPhone?: string | null; stops: { name: string; time: string }[] }) =>
    api.post<TransportRoute>("/transport/routes", body),
  updateRoute: (id: string, body: Partial<{ name: string; vehicleNumber: string; capacity: number; driverName: string; driverPhone: string | null }>) =>
    api.patch<TransportRoute>(`/transport/routes/${id}`, body),
  deleteRoute: (id: string) => api.del(`/transport/routes/${id}`),
  addStop: (id: string, body: { name: string; time: string }) => api.post<TransportRoute>(`/transport/routes/${id}/stops`, body),
  removeStop: (id: string, stopId: string) => api.del(`/transport/routes/${id}/stops/${stopId}`),
  addRider: (id: string, body: { studentId: string; stopId: string }) => api.post<TransportRoute>(`/transport/routes/${id}/riders`, body),
  removeRider: (riderId: string) => api.del(`/transport/riders/${riderId}`),
};

export const messagesApi = {
  threads: () => api.list<MessageThreadSummary>("/messages/threads") as Promise<{ data: MessageThreadSummary[]; meta?: Meta & { unread?: number } }>,
  thread: (id: string) => api.get<MessageThread>(`/messages/threads/${id}`),
  start: (body: { studentId: string; guardianId?: string; body: string }) => api.post<MessageThread>("/messages/threads", body),
  reply: (id: string, body: string) => api.post<MessageThread>(`/messages/threads/${id}/messages`, { body }),
  markRead: (id: string) => api.post<void>(`/messages/threads/${id}/read`),
  /** The same message to every family in a class, each in its own conversation. */
  broadcast: (sectionId: string, body: string) => api.post<{ sent: number; skipped: number }>("/messages/broadcast", { sectionId, body }),
};

export const templatesApi = {
  list: () => api.get<TemplateList>("/templates"),
  save: (key: string, body: { subject?: string | null; body: string }) => api.put<MessageTemplate>(`/templates/${key}`, body),
  reset: (key: string) => api.del(`/templates/${key}`),
};
