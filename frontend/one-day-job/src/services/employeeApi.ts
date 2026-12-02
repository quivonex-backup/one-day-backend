
import api from "./api";

export interface ApiResult<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
}

export function employeeHeaders() {
  const token = sessionStorage.getItem("access_token");

  if (!token) {
    throw new Error("Please login again. Access token not found.");
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function employeePost<T>(
  path: string,
  payload: unknown = {}
): Promise<T> {
  const response = await api.post<T>(path, payload, {
    headers: employeeHeaders(),
  });

  return response.data;
}

export async function employeeGet<T>(
  path: string
): Promise<T> {
  const response = await api.get<T>(path, {
    headers: employeeHeaders(),
  });

  return response.data;
}
