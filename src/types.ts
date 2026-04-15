export interface Classroom {
  id: string;
  building: string;
  floor: number;
  roomNumber: string;
  status: 'vacant' | 'occupied';
  lastUpdated: any; // Firestore Timestamp
}

export interface Booking {
  id: string;
  classroomId: string;
  facultyId: string;
  facultyName: string;
  slot: string; // e.g., "08:00 - 09:00"
  date: string; // YYYY-MM-DD
  courseName: string;
  status: 'pending' | 'approved' | 'rejected';
  timestamp: any;
}

export const TIME_SLOTS = [
  "08:00 - 09:00",
  "09:00 - 10:00",
  "10:00 - 11:00",
  "11:00 - 12:00",
  "12:00 - 13:00",
  "14:00 - 15:00",
  "15:00 - 16:00",
  "16:00 - 17:00",
  "17:00 - 18:00",
];

export interface OccupancyLog {
  id: string;
  classroomId: string;
  status: 'vacant' | 'occupied';
  timestamp: any;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: 'admin' | 'student' | 'faculty';
  studentId?: string;
  employeeId?: string;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}
