// TanStack Query hooks: the modern replacement for jira_clone's hand-rolled useApi.query /
// useApi.mutation. Every write invalidates the affected tree so the UI and stats refresh.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Category, Item, ItemInput, Project, Tree, User } from '../constants/types'
import { request } from './client'

export const keys = {
  me: ['me'] as const,
  projects: ['projects'] as const,
  tree: (projectId: string) => ['tree', projectId] as const,
}

export const useCurrentUser = () =>
  useQuery({ queryKey: keys.me, queryFn: () => request<User>('GET', '/api/me'), staleTime: Infinity })

export const useProjects = () =>
  useQuery({ queryKey: keys.projects, queryFn: () => request<Project[]>('GET', '/api/projects') })

export const useTree = (projectId: string | undefined) =>
  useQuery({
    queryKey: keys.tree(projectId ?? ''),
    queryFn: () => request<Tree>('GET', `/api/projects/${projectId}/tree`),
    enabled: !!projectId,
  })

// ---------- projects ----------

export function useCreateProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => request<Project>('POST', '/api/projects', { name }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.projects }),
  })
}

export function useRenameProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => request<Project>('PATCH', `/api/projects/${id}`, { name }),
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: keys.projects })
      qc.invalidateQueries({ queryKey: keys.tree(p.id) })
    },
  })
}

export function useDeleteProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>('DELETE', `/api/projects/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.projects }),
  })
}

// ---------- categories ----------

export function useSaveCategory(projectId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ category, name, parentId }: { category?: Category; name: string; parentId: string | null }) =>
      category
        ? request<Category>('PATCH', `/api/categories/${category.id}`, {
            name,
            parent_id: parentId,
            sort_order: category.sort_order,
          })
        : request<Category>('POST', `/api/projects/${projectId}/categories`, { name, parent_id: parentId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.tree(projectId) }),
  })
}

export function useDeleteCategory(projectId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>('DELETE', `/api/categories/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.tree(projectId) }),
  })
}

// ---------- items ----------

export function useSaveItem(projectId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ItemInput }) =>
      id
        ? request<Item>('PUT', `/api/items/${id}`, input)
        : request<Item>('POST', `/api/projects/${projectId}/items`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.tree(projectId) }),
  })
}

export function useDeleteItem(projectId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>('DELETE', `/api/items/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.tree(projectId) }),
  })
}
