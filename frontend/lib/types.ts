export type Role = 'OWNER' | 'ADMIN' | 'MEMBER';
export type Plan = 'FREE' | 'PRO';
export type CustomerStatus = 'LEAD' | 'ACTIVE' | 'INACTIVE';

export interface Me {
  user: { id: string; name: string; email: string; role: Role };
  tenant: { id: string; name: string; plan: Plan };
  usage: { customers: number; users: number };
  /** null = ilimitado */
  limits: { customers: number | null; users: number | null };
}

export interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  status: CustomerStatus;
  notes: string | null;
  createdAt: string;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
