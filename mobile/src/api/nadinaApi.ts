import { apiClient } from './client';
import type {
  Me,
  Organization,
  OrganizationListParams,
  Page,
  PageParams,
  Publication,
  StudentProfile,
  Uuid,
} from './types';

/**
 * The student-facing operations the app uses. Both the real HTTP implementation
 * below and the mock in src/mocks implement this interface; src/lib/dataSource.ts
 * picks one. Features depend on the interface, not on either implementation.
 */
export interface NadinaApi {
  getMe(signal?: AbortSignal): Promise<Me>;
  saveStudentProfile(profile: StudentProfile): Promise<StudentProfile>;
  listOrganizations(params?: OrganizationListParams, signal?: AbortSignal): Promise<Page<Organization>>;
  getOrganization(id: Uuid, signal?: AbortSignal): Promise<Organization>;
  listOrganizationPosts(id: Uuid, params?: PageParams, signal?: AbortSignal): Promise<Page<Publication>>;
  /** A single visible publication. Hidden or unknown posts are 404. */
  getPost(id: Uuid, signal?: AbortSignal): Promise<Publication>;
  followOrganization(id: Uuid): Promise<void>;
  unfollowOrganization(id: Uuid): Promise<void>;
  getFeed(params?: PageParams, signal?: AbortSignal): Promise<Page<Publication>>;
}

const id = (value: string) => encodeURIComponent(value);

export const httpNadinaApi: NadinaApi = {
  getMe: (signal) => apiClient.get<Me>('/me', { signal }),
  saveStudentProfile: (profile) => apiClient.put<StudentProfile>('/me/student-profile', profile),
  listOrganizations: (params, signal) =>
    apiClient.get<Page<Organization>>('/organizations', { query: params, signal }),
  getOrganization: (orgId, signal) =>
    apiClient.get<Organization>(`/organizations/${id(orgId)}`, { signal }),
  listOrganizationPosts: (orgId, params, signal) =>
    apiClient.get<Page<Publication>>(`/organizations/${id(orgId)}/posts`, { query: params, signal }),
  getPost: (postId, signal) => apiClient.get<Publication>(`/posts/${id(postId)}`, { signal }),
  followOrganization: (orgId) => apiClient.put<void>(`/me/follows/${id(orgId)}`),
  unfollowOrganization: (orgId) => apiClient.delete<void>(`/me/follows/${id(orgId)}`),
  getFeed: (params, signal) => apiClient.get<Page<Publication>>('/me/feed', { query: params, signal }),
};
