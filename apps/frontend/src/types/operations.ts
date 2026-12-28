export type NccWing = 'ARMY' | 'NAVAL' | 'AIR';
export type BatchStatus = 'ACTIVE' | 'ARCHIVED';
export type CadetStatus = 'ACTIVE' | 'ALUMNI' | 'TRANSFERRED' | 'INACTIVE';
export type EnrollmentStatus = 'ACTIVE' | 'COMPLETED' | 'TRANSFERRED' | 'DROPPED';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'EXCUSED' | 'ON_LEAVE';

export interface BatchItem {
  id: string;
  name: string;
  academicYear: string;
  division: string;
  startDate: string | null;
  endDate: string | null;
  status: BatchStatus;
  createdAt: string;
  updatedAt: string;
  activeCadetCount: number;
  paradeSessionCount: number;
}

export interface CadetItem {
  id: string;
  registrationNumber: string;
  fullName: string;
  wing: NccWing;
  division: string | null;
  rank: string;
  status: CadetStatus;
  gender: string | null;
  email: string | null;
  contactNumber: string | null;
  bloodGroup: string | null;
  dateOfBirth: string | null;
  address: string | null;
  collegeName: string | null;
  photoFileId: string | null;
  guardianName: string | null;
  guardianContact: string | null;
  educationDetails: string | null;
  remarks: string | null;
  createdAt: string;
  updatedAt?: string;
  enrollment: {
    id: string;
    status: EnrollmentStatus;
    enrollmentDate: string;
    batchId: string | null;
    batchName: string | null;
    academicYear: string | null;
  } | null;
  attendanceSummary: {
    attendedCount: number;
    totalSessions: number;
    attendancePct: number | null;
  };
}

export interface CadetListResponse {
  items: CadetItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CadetDetailResponse {
  id: string;
  registrationNumber: string;
  fullName: string;
  dateOfBirth: string | null;
  gender: string | null;
  email: string | null;
  contactNumber: string | null;
  address: string | null;
  collegeName: string | null;
  photoFileId: string | null;
  guardianName: string | null;
  guardianContact: string | null;
  educationDetails: string | null;
  bloodGroup: string | null;
  wing: NccWing;
  division: string | null;
  rank: string;
  status: CadetStatus;
  remarks: string | null;
  createdAt: string;
  updatedAt?: string;
  enrollments: Array<{
    id: string;
    status: EnrollmentStatus;
    enrollmentDate: string;
    endDate: string | null;
    transferReason: string | null;
    batch: { id: string; name: string; academicYear: string; division: string } | null;
  }>;
  recentAttendance: Array<{
    id: string;
    status: AttendanceStatus;
    remarks: string | null;
    paradeSession: {
      id: string;
      title: string;
      sessionDate: string;
      venue: string | null;
    };
  }>;
  counts: {
    campParticipants: number;
    certificates: number;
    achievements: number;
  };
}

export interface ParadeSummaryItem {
  id: string;
  title: string;
  sessionDate: string;
  startTime: string | null;
  endTime: string | null;
  venue: string | null;
  remarks: string | null;
  batch: { id: string; name: string; academicYear: string } | null;
  summary: {
    presentCount: number;
    absentCount: number;
    excusedCount: number;
    onLeaveCount: number;
    totalMarked: number;
    attendancePct: number;
  };
}

export interface ParadeRosterEntry {
  cadetId: string;
  registrationNumber: string;
  fullName: string;
  rank: string;
  wing: NccWing;
  division: string | null;
  batchName: string | null;
  status: AttendanceStatus | null;
  remarks: string | null;
  correctionReason: string | null;
  markedByName: string | null;
  correctedByName: string | null;
  updatedAt: string | null;
}

export interface ParadeRosterResponse {
  parade: {
    id: string;
    title: string;
    sessionDate: string;
    startTime: string | null;
    endTime: string | null;
    venue: string | null;
    remarks: string | null;
    batch: { id: string; name: string; academicYear: string; division: string } | null;
    createdBy: { id: string; fullName: string } | null;
  };
  roster: ParadeRosterEntry[];
}

export type CampCategory = 'ATC' | 'CATC' | 'RDC' | 'TSC' | 'NSC' | 'VSC' | 'OTHER';
export type CampStatus = 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';
export type ParticipantApprovalStatus = 'NOMINATED' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';

export interface CampItem {
  id: string;
  name: string;
  category: CampCategory;
  customType: string | null;
  location: string;
  startDate: string;
  endDate: string;
  capacity: number | null;
  description: string | null;
  status: CampStatus;
  createdAt: string;
  stats: {
    totalNominated: number;
    approvedCount: number;
    attendedCount: number;
    completedCount: number;
  };
}

export interface CampParticipantItem {
  id: string;
  cadetId: string;
  nominationStatus: ParticipantApprovalStatus;
  attended: boolean;
  completed: boolean;
  remarks: string | null;
  createdAt: string;
  cadet: {
    id: string;
    registrationNumber: string;
    fullName: string;
    rank: string;
    wing: NccWing;
    division: string | null;
  };
}

export interface CampDetailResponse {
  camp: {
    id: string;
    name: string;
    category: CampCategory;
    customType: string | null;
    location: string;
    startDate: string;
    endDate: string;
    capacity: number | null;
    description: string | null;
    status: CampStatus;
  };
  participants: CampParticipantItem[];
}

export type CertificateCategory = 'A_CERTIFICATE' | 'B_CERTIFICATE' | 'C_CERTIFICATE' | 'OTHER';
export type CertificateResult = 'PASSED' | 'FAILED' | 'PENDING' | 'APPEARED';

export interface CertificateItem {
  id: string;
  cadetId: string;
  category: CertificateCategory;
  customCategory: string | null;
  examName: string;
  examDate: string | null;
  certificateNumber: string | null;
  result: CertificateResult;
  issueDate: string | null;
  remarks: string | null;
  createdAt: string;
  cadet: {
    id: string;
    registrationNumber: string;
    fullName: string;
    rank: string;
    wing: NccWing;
  };
}

export interface EventItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  eventDate: string;
  venue: string | null;
  reportSummary: string | null;
  isPublic: boolean;
  createdByName: string | null;
  participantCount: number;
  attendedCount: number;
  createdAt: string;
}

export interface EventParticipantItem {
  id: string;
  cadetId: string;
  role: string | null;
  attended: boolean;
  achievementNote: string | null;
  createdAt: string;
  cadet: {
    id: string;
    registrationNumber: string;
    fullName: string;
    rank: string;
    wing: NccWing;
  };
}

export interface EventDetailResponse {
  event: {
    id: string;
    title: string;
    description: string | null;
    category: string;
    eventDate: string;
    venue: string | null;
    reportSummary: string | null;
    isPublic: boolean;
  };
  participants: EventParticipantItem[];
}

export type NoticeStatus = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'ARCHIVED';

export interface StudyMaterialItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  wing: NccWing | null;
  certificateLevel: CertificateCategory | null;
  isPublic: boolean;
  uploadedByName: string | null;
  file: {
    id: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  };
  createdAt: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  content: string;
  category: string;
  status: NoticeStatus;
  isPinned: boolean;
  isPublic: boolean;
  publishAt: string | null;
  targetBatch: { id: string; name: string; academicYear: string } | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReportsOverviewResponse {
  summary: {
    activeCadets: number;
    totalParades: number;
    overallAttendancePct: number;
    totalCamps: number;
    certificatesPassed: number;
  };
  attendanceByCadet: Array<{
    cadetId: string;
    registrationNumber: string;
    fullName: string;
    rank: string;
    wing: NccWing;
    batchName: string;
    presentCount: number;
    absentCount: number;
    excusedCount: number;
    onLeaveCount: number;
    totalSessions: number;
    attendancePct: number;
  }>;
  batchSummary: Array<{
    batchId: string;
    name: string;
    academicYear: string;
    activeCadetCount: number;
    paradeCount: number;
    averageAttendancePct: number;
  }>;
  campSummary: Array<{
    id: string;
    name: string;
    category: CampCategory;
    status: CampStatus;
    nominatedCount: number;
    approvedCount: number;
    attendedCount: number;
    completedCount: number;
  }>;
  certificateSummary: Array<{
    category: CertificateCategory;
    result: CertificateResult;
    count: number;
  }>;
}
