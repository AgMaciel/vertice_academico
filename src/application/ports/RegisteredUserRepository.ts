export interface RegisteredUser {
  id: string;
  displayName: string;
  email: string | null;
  role: 'admin' | 'student';
  createdAt: string;
}

export interface RegisteredUserRepository {
  findAll(): Promise<RegisteredUser[]>;
}
