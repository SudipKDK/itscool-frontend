/** Complete TypeScript contracts matching the backend API models and responses. */

export type Meta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  unread?: number;
};

// ─── Auth & Tenancy ──────────────────────────────────────────────────────────

export type RoleGrant = {
  role: string;
  schoolId: string | null;
  schoolName: string | null;
  schoolSuspended?: boolean;
  schoolBrandColor?: string | null;
  schoolLogoVersion?: number | null;
  /** Modules the school's plan includes (all of them when no plan is set); null for platform roles. */
  schoolModules?: ModuleId[] | null;
  permissions: string[];
};

export type Me = {
  id: string;
  email: string;
  createdAt: string;
  emailVerified: boolean;
  roles: RoleGrant[];
};

export type LoginEvent = {
  success: boolean;
  reason: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
};

export type School = {
  id: string;
  name: string;
  brandColor: string | null;
  logoUpdatedAt: string | null;
  createdAt: string;
};

export type Member = {
  userId: string;
  email: string;
  roles: string[];
  createdAt: string;
};

// ─── Academic Structure ──────────────────────────────────────────────────────

export type Term = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
};

export type AcademicYear = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  terms?: Term[];
  _count?: { sections: number };
};

export type Grade = {
  id: string;
  name: string;
  level: number;
};

export type Subject = {
  id: string;
  name: string;
  code: string | null;
};

export type Room = {
  id: string;
  name: string;
  capacity: number | null;
};

export type Period = {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  sortOrder: number;
  isBreak: boolean;
};

export type TeacherSummary = {
  id: string;
  employeeId: string | null;
  user: { id: string; email: string };
};

export type Teacher = TeacherSummary & {
  designation: string | null;
  isActive: boolean;
  joinedAt: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  qualifications?: string | null;
};

/** What a teacher can change about themselves. */
export type TeacherPersonal = { firstName: string | null; lastName: string | null; phone: string | null; qualifications: string | null };

export type TeacherSectionRef = {
  id: string;
  name: string;
  grade: { name: string };
  academicYearId: string;
};

export type TeacherDetail = Teacher & {
  sections: TeacherSectionRef[];
  classSubjects: {
    id: string;
    subject: { id: string; name: string };
    section: TeacherSectionRef;
  }[];
};

export type ClassSubject = {
  id: string;
  subject: Subject;
  teacher: TeacherSummary | null;
};

export type Section = {
  id: string;
  name: string;
  capacity: number | null;
  grade: { id: string; name: string; level: number };
  academicYear: { id: string; name: string; isCurrent: boolean; startDate: string };
  classTeacher: TeacherSummary | null;
  room: { id: string; name: string } | null;
  _count: { enrollments: number };
  classSubjects?: ClassSubject[];
};

export type SectionRef = {
  id: string;
  name: string;
  grade: { id: string; name: string; level?: number };
};

// ─── Students, Guardians & Enrollments ───────────────────────────────────────

export const STUDENT_STATUSES = ["ACTIVE", "INACTIVE", "GRADUATED", "TRANSFERRED", "WITHDRAWN"] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];
export const GENDERS = ["MALE", "FEMALE", "OTHER"] as const;
export type Gender = (typeof GENDERS)[number];

export type Student = {
  id: string;
  user?: { email: string } | null; // on the detail view only
  firstName: string;
  lastName: string;
  email: string | null;
  admissionNumber: string | null;
  gender: Gender | null;
  dateOfBirth: string | null;
  status: StudentStatus;
  enrolledAt?: string;
  userId?: string | null;
  enrollments: {
    id: string;
    status?: EnrollmentStatus;
    rollNumber: string | null;
    enrolledAt?: string;
    academicYearId?: string;
    academicYear?: { id: string; name: string };
    section: SectionRef;
  }[];
  guardians?: {
    relationship: string;
    isPrimary: boolean;
    isEmergencyContact: boolean;
    canPickUp: boolean;
    guardian: {
      id: string;
      firstName: string;
      lastName: string;
      email: string | null;
      phone: string | null;
      userId?: string | null;
    };
  }[];
};

export const ENROLLMENT_STATUSES = [
  "ACTIVE",
  "PROMOTED",
  "REPEATED",
  "TRANSFERRED",
  "WITHDRAWN",
  "COMPLETED",
] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export type Enrollment = {
  id: string;
  rollNumber: string | null;
  status: EnrollmentStatus;
  enrolledAt?: string;
  student: {
    id: string;
    firstName: string;
    lastName: string;
    admissionNumber: string | null;
    status: StudentStatus;
  };
  section: SectionRef;
  academicYear?: { id: string; name: string };
};

export type Guardian = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  occupation?: string | null;
  notifyEmail?: boolean;
  notifyInApp?: boolean;
  userId?: string | null;
};

export type GuardianListItem = Guardian & {
  userId: string | null;
  _count: { students: number };
};

export type GuardianDetail = Guardian & {
  userId: string | null;
  occupation: string | null;
  notifyEmail: boolean;
  notifyInApp: boolean;
  students: {
    relationship: string;
    isPrimary: boolean;
    isEmergencyContact: boolean;
    canPickUp: boolean;
    student: {
      id: string;
      firstName: string;
      lastName: string;
      admissionNumber: string | null;
      status: StudentStatus;
      enrollments?: { id: string; rollNumber: string | null; section: SectionRef }[];
    };
  }[];
};

// ─── Timetable ───────────────────────────────────────────────────────────────

export const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;
export type Day = (typeof DAYS)[number];

export type TimetableEntry = {
  id: string;
  dayOfWeek: Day;
  startTime: string;
  endTime: string;
  section: SectionRef;
  classSubject: {
    id: string;
    subject: Subject;
    teacher: { id: string; user: { id?: string; email: string } } | null;
  };
  room: { id: string; name: string } | null;
  period: { id: string; name: string } | null;
};

// ─── Attendance ──────────────────────────────────────────────────────────────

export const ATTENDANCE = ["PRESENT", "ABSENT", "LATE", "EXCUSED", "HALF_DAY"] as const;
export type AttendanceStatus = (typeof ATTENDANCE)[number];
export type AttendanceCounts = Partial<Record<AttendanceStatus, number>>;

export type Register = {
  section: { id: string; name: string; grade: string; academicYear: string };
  date: string;
  status: "NOT_TAKEN" | "DRAFT" | "SUBMITTED";
  submittedAt: string | null;
  canTake?: boolean; // false: someone else's register (view only)
  closedReason?: string | null; // Saturday, a holiday, or too long ago
  students: {
    id: string;
    firstName: string;
    lastName: string;
    admissionNumber: string | null;
    rollNumber: string | null;
    /** false: left the section after being marked; shown for history, never saved. */
    enrolled: boolean;
    status: AttendanceStatus | null;
    remark: string | null;
    /** The family's approved absence request covering this day: the register suggests Excused with it. */
    excuse?: string | null;
  }[];
};

export type AbsenceRequest = {
  id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "DECLINED";
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
  student: { id: string; name: string; className: string | null };
  guardian: { id: string; name: string };
};

export type DailyRow = {
  sectionId: string;
  section: string;
  enrolled: number;
  status: Register["status"];
  counts: AttendanceCounts;
};

export type Absentee = {
  student: { id: string; name: string; admissionNumber: string | null };
  section: { id: string; name: string };
  remark: string | null;
  contact: {
    relationship: string;
    guardian: { firstName: string; lastName: string; phone: string | null };
  } | null;
};

export type SectionAttendanceReport = {
  from: string;
  to: string;
  days: number;
  byDay: { date: string; counts: AttendanceCounts; rate: number | null }[];
  students: { id: string; name: string; counts: AttendanceCounts; rate: number | null }[];
};

export type StudentAttendanceReport = {
  from: string;
  to: string;
  counts: AttendanceCounts;
  rate: number | null;
  records: { date: string; status: AttendanceStatus; remark: string | null }[];
};

// ─── Notifications, Announcements & Audit ────────────────────────────────────

export type AppNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, string> | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationPreferences = {
  notifyEmail: boolean;
  notifyInApp: boolean;
  email: string | null;
};

export type NoticeRole = "TEACHER" | "STUDENT" | "GUARDIAN";

export type Announcement = {
  id: string;
  authorId?: string | null;
  title: string;
  body: string;
  audience: "SCHOOL" | "GRADE" | "SECTION";
  /** Who reads it; empty means everyone in the audience. */
  roles: NoticeRole[];
  grade: { id: string; name: string } | null;
  section: { id: string; name: string; grade: { name: string } } | null;
  author: { email: string } | null;
  createdAt: string;
  updatedAt?: string;
  readAt: string | null;
  /** How many people have opened it. */
  readCount?: number;
};

export type AuditLog = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValues: unknown;
  newValues: unknown;
  ipAddress: string | null;
  userAgent?: string | null;
  createdAt: string;
  actor: { id: string; email: string } | null;
};

// ─── Exams & Results ─────────────────────────────────────────────────────────

export type GradeBand = {
  label: string;
  minPercent: number;
  remark: string | null;
};

export type ExamSummary = {
  id: string;
  name: string;
  publishedAt: string | null;
  createdAt: string;
  academicYear: { id: string; name: string };
  term: { id: string; name: string } | null;
  _count: { subjects: number };
};

export type ExamSubject = {
  id: string;
  maxMarks: number;
  passMarks: number;
  classSubject: {
    id: string;
    subject: { id: string; name: string };
    section: { id: string; name: string; grade: { id: string; name: string; level: number } };
    teacher: { id: string; user: { id: string; email: string } } | null;
  };
  _count: { marks: number };
};

export type ExamDetail = Omit<ExamSummary, "_count"> & {
  academicYearId: string;
  subjects: ExamSubject[];
};

export type MarkSheet = {
  exam: { id: string; name: string; publishedAt: string | null };
  subject: { id: string; maxMarks: number; passMarks: number; classSubject: ExamSubject["classSubject"] };
  students: {
    id: string;
    name: string;
    admissionNumber: string | null;
    rollNumber: string | null;
    marks: number | null;
    entered: boolean;
    remark: string | null;
    enrolled: boolean;
  }[];
};

type ResultOutcome = {
  total: number;
  max: number;
  percent: number | null;
  passed: boolean | null;
  complete: boolean;
  band: string | null;
};

export type SectionResults = {
  exam: { id: string; name: string; publishedAt: string | null };
  subjects: { id: string; name: string; maxMarks: number; passMarks: number }[];
  students: (ResultOutcome & {
    student: { id: string; name: string };
    rank: number | null;
    subjects: { examSubjectId: string; marks: number | null; entered: boolean; passed: boolean | null }[];
  })[];
};

export const CONDUCT_GRADES = ["Excellent", "Very good", "Good", "Satisfactory", "Needs improvement"] as const;

/** The class teacher's remark and conduct grade per student, for one exam and section. */
export type ExamRemarks = {
  exam: { id: string; name: string; publishedAt: string | null };
  canEdit: boolean;
  students: { id: string; name: string; rollNumber: string | null; remark: string | null; conduct: string | null }[];
};

export type ReportCard = ResultOutcome & {
  classTeacherRemark?: string | null;
  conduct?: string | null;
  exam: {
    id: string;
    name: string;
    publishedAt: string | null;
    academicYear: { id?: string; name: string };
    term: { name: string } | null;
  };
  rank: number | null;
  outOf: number | null;
  subjects: {
    name: string;
    maxMarks: number;
    passMarks: number;
    marks: number | null;
    entered: boolean;
    remark: string | null;
    percent: number | null;
    band: string | null;
    passed: boolean | null;
  }[];
};

// ─── Assignments / Homework ──────────────────────────────────────────────────

export type Assignment = {
  id: string;
  title: string;
  instructions: string;
  dueAt: string;
  maxPoints: number | null;
  createdAt: string;
  classSubject: {
    id: string;
    subject: { id: string; name: string };
    section: { id: string; name: string; grade: { id: string; name: string } };
    teacher: { id: string; user: { id: string; email: string } } | null;
  };
  _count: { submissions: number };
  /** Handed in but not graded yet (list endpoint only). */
  toGrade?: number;
  documents: StoredDocument[];
};

export type Submission = {
  body: string;
  link: string | null;
  /** How it reached the teacher: here, on paper, or marked as not handed in. */
  kind?: "ONLINE" | "PAPER" | "MISSING";
  submittedAt: string;
  late: boolean;
  points: number | null;
  feedback: string | null;
  gradedAt: string | null;
  documents: StoredDocument[];
};

export type SubmissionRow = {
  student: { id: string; name: string };
  rollNumber: string | null;
  enrolled: boolean;
  missing: boolean;
  submission: Submission | null;
};

export type StudentAssignment = {
  id: string;
  title: string;
  instructions: string;
  dueAt: string;
  maxPoints: number | null;
  classSubject: { subject: { name: string }; teacher: { user: { email: string } } | null };
  status: "TODO" | "SUBMITTED" | "GRADED" | "MISSING";
  documents: StoredDocument[];
  submission: Submission | null;
};

// ─── Finance (Integer Paisa) ─────────────────────────────────────────────────

export type InvoiceStatus = "VOID" | "PAID" | "PARTIAL" | "UNPAID" | "OVERDUE";
export const INVOICE_STATUSES: InvoiceStatus[] = ["UNPAID", "PARTIAL", "OVERDUE", "PAID", "VOID"];
export const PAYMENT_METHODS = ["CASH", "BANK_TRANSFER", "CHEQUE", "CARD", "OTHER"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const ADJUSTMENT_KINDS = ["DISCOUNT", "SCHOLARSHIP", "WAIVER", "LATE_FEE", "CORRECTION"] as const;
export type AdjustmentKind = (typeof ADJUSTMENT_KINDS)[number];

export type FeeCategory = {
  id: string;
  name: string;
  description: string | null;
};

export type FeeStructure = {
  id: string;
  label: string;
  amount: number;
  /** Billed only to students on a transport route. */
  ridersOnly: boolean;
  gradeId: string;
  feeCategoryId: string;
  grade: { id: string; name: string; level: number };
  category: { id: string; name: string };
};

type Money = {
  charges: number;
  adjustments: number;
  totalDue: number;
  paid: number;
  refunded: number;
  netPaid: number;
  balance: number;
  status: InvoiceStatus;
};

type FinanceStudent = {
  id: string;
  name: string;
  admissionNumber: string | null;
  className: string | null;
};

export type InvoiceListItem = Money & {
  id: string;
  number: string;
  title: string;
  issuedAt: string;
  dueDate: string;
  voidedAt: string | null;
  student: FinanceStudent;
};

export type InvoiceDetail = InvoiceListItem & {
  voidReason: string | null;
  academicYear: { id: string; name: string };
  items: { id: string; description: string; amount: number; category: { id: string; name: string } | null }[];
  adjustmentRows: { id: string; kind: AdjustmentKind; amount: number; reason: string; createdAt: string }[];
  payments: {
    id: string;
    receiptNumber: string;
    amount: number;
    method: PaymentMethod;
    reference: string | null;
    note: string | null;
    receivedAt: string;
    refunded: number;
    refunds: { id: string; amount: number; reason: string; refundedAt: string }[];
  }[];
};

export type Statement = {
  invoices: InvoiceDetail[];
  totalDue: number;
  netPaid: number;
  balance: number;
  overdue: number;
};

export type CollectionReport = {
  from: string;
  to: string;
  received: number;
  refunded: number;
  net: number;
  payments: number;
  byMethod: Record<string, number>;
  days: { date: string; received: number; refunded: number; count: number }[];
};

export type OutstandingReport = {
  billed: number;
  collected: number;
  outstanding: number;
  overdue: number;
  students: {
    student: FinanceStudent;
    invoices: number;
    totalDue: number;
    netPaid: number;
    balance: number;
    overdue: number;
  }[];
};

// ─── Documents ───────────────────────────────────────────────────────────────

export const DOCUMENT_CATEGORIES = [
  "BIRTH_CERTIFICATE",
  "TRANSFER_CERTIFICATE",
  "ID_PROOF",
  "MEDICAL",
  "PHOTO",
  "CERTIFICATE",
  "OTHER",
] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export type StoredDocument = {
  id: string;
  name: string;
  contentType: string;
  size: number;
  category: DocumentCategory | null;
  visibleToFamily: boolean;
  createdAt: string;
  uploadedBy: { email: string } | null;
};

// ─── Analytics & Reports ─────────────────────────────────────────────────────

export type Overview = {
  academicYear: { id: string; name: string };
  people: { students: number; teachers: number; sections: number };
  setup?: { subjectsWithoutTeacher: number; periods: number; gradeBands: number }; // absent from older API builds
  attendance: {
    last30Days: { rate: number | null; counts: AttendanceCounts };
    registersSubmittedToday: number;
    registersExpectedToday: number;
  };
  exam: {
    id: string;
    name: string;
    publishedAt: string;
    students: number;
    average: number | null;
    passRate: number | null;
  } | null;
  homework: {
    assignments: number;
    expected: number;
    handedIn: number;
    handInRate: number | null;
    onTimeRate: number | null;
  };
  finance: {
    billed: number;
    collected: number;
    outstanding: number;
    overdue: number;
    collectedThisMonth: number;
  };
};

export type TrendWeek = {
  weekStart: string;
  counts: AttendanceCounts;
  rate: number | null;
};

export type SectionRate = {
  section: { id: string; name: string };
  counts: AttendanceCounts;
  rate: number | null;
};

export type AtRisk = {
  student: { id: string; name: string; admissionNumber: string | null; className: string | null };
  rate: number;
  days: number;
  absent: number;
  contact: { name: string; relationship: string; phone: string | null } | null;
};

type ExamSubjectStats = {
  count: number;
  sat: number;
  average: number | null;
  passRate: number | null;
  highest: number | null;
  lowest: number | null;
};

export type ExamAnalysis = {
  exam: { id: string; name: string; publishedAt: string | null };
  students: number;
  average: number | null;
  passRate: number | null;
  distribution: { band: string; students: number }[];
  subjects: (ExamSubjectStats & { subject: string })[];
  classes: (ExamSubjectStats & { examSubjectId: string; subject: string; className: string })[];
};

export type FinanceMonth = {
  month: string;
  billed: number;
  collected: number;
  refunded: number;
  net: number;
};

// ─── Platform (Super Admin) ──────────────────────────────────────────────────

export type PlatformOverview = {
  schools: { total: number; active: number; suspended: number; newLast30Days: number };
  users: { total: number; verified: number; newLast30Days: number };
  activeStudents: number;
  activeTeachers: number;
  /** Monthly recurring revenue (paisa) from active schools on a plan. */
  billing: { mrr: number; onPlans: number };
};

// ─── Plans and modules ───────────────────────────────────────────────────────

export type ModuleId = "attendance" | "students" | "exams" | "homework" | "fees" | "library" | "transport";
export type PlanId = "starter" | "standard" | "premium";
export type Plan = { id: PlanId; name: string; pricePerMonth: number; studentLimit: number | null; blurb: string };
export type PlanCatalog = { plans: Plan[]; modules: { id: ModuleId; name: string; core: boolean }[]; defaultModules: ModuleId[] };
export type Subscription = { plan: PlanId; modules: ModuleId[]; updatedAt: string };

// ─── Library ─────────────────────────────────────────────────────────────────

export type Book = { id: string; title: string; author: string; isbn: string | null; copies: number; onLoan: number; available: number };
export type BookLoan = {
  id: string;
  issuedOn: string;
  dueOn: string;
  returnedOn: string | null;
  overdue: boolean;
  book: { id: string; title: string; author: string };
  student: { id: string; name: string; admissionNumber: string | null; className: string | null };
};
export type LibrarySummary = { titles: number; copies: number; onLoan: number; overdue: number; returned: number; loanDays: number };

// ─── Transport ───────────────────────────────────────────────────────────────

export type TransportRoute = {
  id: string;
  name: string;
  vehicleNumber: string;
  capacity: number;
  driverName: string;
  driverPhone: string | null;
  stops: { id: string; name: string; time: string }[];
  riders: { id: string; stopId: string; student: { id: string; name: string; className: string | null } }[];
};

// ─── Messages and templates ──────────────────────────────────────────────────

type ThreadBase = {
  id: string;
  lastMessageAt: string;
  /** Which side the viewer is on. */
  side: "school" | "family";
  student: { id: string; name: string; className: string | null };
  guardian: { id: string; name: string; hasAccount: boolean };
};
export type MessageThreadSummary = ThreadBase & {
  lastMessage: { body: string; at: string; mine: boolean; sender: string } | null;
  unread: number;
};
export type MessageThread = ThreadBase & {
  messages: { id: string; body: string; at: string; mine: boolean; sender: string; fromFamily: boolean }[];
};

export type MessageTemplate = {
  key: string;
  name: string;
  channel: "SMS" | "EMAIL";
  variables: string[];
  subject: string | null;
  body: string;
  custom: boolean;
  defaults: { subject: string | null; body: string };
  updatedAt: string | null;
};
export type TemplateList = { variables: { key: string; label: string; sample: string }[]; templates: MessageTemplate[] };

export type PlatformSchool = {
  id: string;
  name: string;
  createdAt: string;
  status: "ACTIVE" | "SUSPENDED";
  suspendedAt: string | null;
  suspendedReason: string | null;
  students: number;
  teachers: number;
  roleGrants: number;
  lastActivityAt: string | null;
  admins: { id: string; email: string }[];
  /** null: no plan set yet, so every module is on. */
  subscription: Subscription | null;
};

export type PlatformSchoolDetail = PlatformSchool & {
  currentYear: string | null;
  recentActivity: {
    action: string;
    entityType: string;
    createdAt: string;
    actor: { email: string } | null;
  }[];
};

// ─── Admissions ──────────────────────────────────────────────────────────────

export const ADMISSION_STAGES = ["ENQUIRY", "APPLIED", "OFFERED", "ENROLLED", "DECLINED"] as const;
export type AdmissionStage = (typeof ADMISSION_STAGES)[number];

export type Admission = {
  id: string;
  academicYearId: string;
  gradeId: string;
  grade: { id: string; name: string; level: number };
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  gender: Gender | null;
  guardianFirstName: string;
  guardianLastName: string;
  guardianRelationship: string;
  guardianPhone: string | null;
  guardianEmail: string | null;
  source: string | null;
  notes: string | null;
  stage: AdmissionStage;
  declineReason: string | null;
  student: { id: string } | null;
  createdAt: string;
  updatedAt: string;
};

export type NoticeReader = { userId: string; name: string; role: "TEACHER" | "STUDENT" | "GUARDIAN" | "STAFF"; readAt?: string };
export type NoticeReaders = { read: (NoticeReader & { readAt: string })[]; notRead: NoticeReader[] };
