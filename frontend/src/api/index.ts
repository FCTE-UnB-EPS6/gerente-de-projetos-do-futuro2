import type { GpfApi } from './client';
import { createHttpApi } from './httpApi';
import { createMockApi } from './mockApi';

/** Escolhe a implementação pela configuração de build (`VITE_API_MODE`, ver `.env.example`). */
export function createApi(env: ImportMetaEnv = import.meta.env): GpfApi {
  if (env.VITE_API_MODE === 'http') {
    return createHttpApi({
      baseUrl: env.VITE_API_URL || '/api',
      projectId: env.VITE_PROJECT_ID || 'gemeo-digital',
      getToken: () => {
        try {
          return window.sessionStorage.getItem('gpf:token');
        } catch {
          return null;
        }
      },
    });
  }
  return createMockApi();
}

export * from './client';
