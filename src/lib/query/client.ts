import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 2, refetchOnReconnect: true },
    mutations: { retry: 0 },
  },
});

export const queryKeys = {
  task: (taskId: string) => ['task', taskId] as const,
  children: (taskId: string) => ['task', taskId, 'children'] as const,
  comments: (taskId: string) => ['task', taskId, 'comments'] as const,
  breadcrumb: (taskId: string) => ['task', taskId, 'breadcrumb'] as const,
  shares: ['shares'] as const,
  search: (query: string) => ['search', query] as const,
};
