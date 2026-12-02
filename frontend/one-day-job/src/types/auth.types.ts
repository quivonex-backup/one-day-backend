export interface AuthUser {
  id: number;
  email: string | null;
  is_admin: boolean;
}

export interface RegisterRequest {
  full_name: string;
  email: string;
  mobile_number: string;
  password: string;
  confirm_password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterResponse {
  success: boolean;
  message: string;
  errors?: Record<string, string[] | string>;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  access: string;
  refresh: string;
  user: AuthUser;
  errors?: Record<string, string[] | string>;
}

export interface UserProfile {
  full_name: string;
  profile_picture: string | null;
  gender: "MALE" | "FEMALE" | "OTHER" | "";
  date_of_birth: string | null;
  email: string | null;
  mobile_number: string | null;
  is_admin: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, string[] | string>;
}