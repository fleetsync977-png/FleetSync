export const REPORT_CATEGORIES = [
  'Vehicle Breakdown',
  'Mechanical Problem',
  'Tire Problem',
  'Road Condition',
  'Traffic / Road Closure',
  'Delivery Problem',
  'Loading / Unloading Problem',
  'Safety Concern',
  'Accident / Incident',
  'Fuel or Expense Concern',
  'Customer Concern',
  'Driver Feedback',
  'Other',
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const REPORT_STATUSES = [
  'Pending',
  'Received',
  'Under Review',
  'In Progress',
  'Resolved',
  'Rejected',
] as const;

export type ReportStatus = (typeof REPORT_STATUSES)[number];

export type UserRole = 'driver';

export interface AuthSession {
  token: string;
  role: UserRole;
  username: string;
  driverId: string;
  driverName: string;
  vehicleNumber: string;
  contact: string;
  accountStatus: 'Active' | 'On Duty';
  loginAt: string;
}

export interface GpsPoint {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: string;
}

export interface FieldReport {
  id: string;
  referenceNumber: string;
  driverUsername: string;
  driverId: string;
  driverName: string;
  vehicleNumber: string;
  category: ReportCategory;
  title: string;
  description: string;
  location: GpsPoint | null;
  photoFilename: string | null;
  photoOriginalName: string | null;
  status: ReportStatus;
  managementResponse: string;
  respondedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DriverLocationRecord {
  driverUsername: string;
  driverId: string;
  driverName: string;
  vehicleNumber: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: string;
  trackingStatus: 'Active' | 'Paused' | 'Offline';
  receivedAt: string;
}

export interface FleetNotification {
  id: string;
  recipientUsername: string | 'ALL';
  type: 'report_received' | 'status_change' | 'management_response' | 'announcement' | 'operational_notice';
  title: string;
  message: string;
  relatedReportId: string | null;
  relatedRef: string | null;
  createdAt: string;
  readBy: string[];
}

export type DriverTab = 'home' | 'reports' | 'feedback' | 'notifications' | 'profile';
