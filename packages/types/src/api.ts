// ──────────────────────────────────────────────
// API Types — Request/response shapes for
// client-server communication
// ──────────────────────────────────────────────

/** Standard API response wrapper */
export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: ApiError | null;
}

/** Structured error returned by the API */
export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, string[]>; // field-level validation errors
}

/** Paginated list response */
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

/** Common query parameters for list endpoints */
export interface PaginationParams {
  page?: number;
  page_size?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
  search?: string;
}
