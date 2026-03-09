export type UserRole = 'admin' | 'member';
export type UserStatus = 'pending' | 'approved' | 'rejected';
export type GroupType = 'خليل 21' | 'خليل 29' | 'فرقة البحث والوقاية';

export interface UserProfile {
  uid: string;
  username: string;
  firstName?: string;
  lastName?: string;
  rank?: string;
  group?: GroupType;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
}

export interface WeeklyRest {
  id: string;
  employeeId: string;
  employeeName: string;
  weekStart: string;
  restDay: 'Friday' | 'Saturday';
  assignedBy: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  targetType: 'all' | 'group' | 'individual';
  targetValue?: string;
  senderId: string;
  createdAt: string;
}

export interface Task {
  id: string;
  employeeId: string;
  type: 'weapon_check' | 'fuel_voucher';
  status: 'pending' | 'completed';
  dueDate: string;
  completedAt?: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  userId: string;
  userName: string;
  details: string;
  createdAt: string;
}
