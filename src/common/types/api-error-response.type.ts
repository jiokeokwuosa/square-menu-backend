export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  code: string;
  details?: unknown;
}
