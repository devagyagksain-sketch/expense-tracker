import { apiRequest } from './client';
import type { HealthResponse } from '../types/api';

export function checkHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/health', { auth: false, signal });
}
