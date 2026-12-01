/**
 * API types matching docs/openapi.yaml (v1.0.0-draft) and docs/API_CONTRACT.md.
 * IDs are UUID strings; timestamps are RFC 3339 UTC strings.
 */

export type Uuid = string;
export type IsoDateTime = string;

export type Role = 'student' | 'publisher' | 'admin';
export type OrganizationKind = 'company' | 'team';
export type OrganizationStatus = 'pending' | 'approved' | 'rejected';
export type PublicationCategory = 'post' | 'announcement' | 'course' | 'training' | 'event';
export type PublicationVisibility = 'published' | 'hidden';

/** Cursor-paginated list. `nextCursor` is null at the end. Do not infer totals from a page. */
export type Page<T> = {
  items: T[];
  nextCursor: string | null;
};

/** Common pagination query parameters. `limit` is 1–50 (server default 20). */
export type PageParams = {
  limit?: number;
  cursor?: string;
};

export type StudentProfile = {
  /** 1–100 characters */
  displayName: string;
  /** 1–150 characters */
  university: string;
};

export type Me = {
  accountId: Uuid;
  role: Role;
  studentProfile: StudentProfile | null;
};

/** An approved organization as seen by a student. */
export type Organization = {
  id: Uuid;
  kind: OrganizationKind;
  name: string;
  description: string | null;
  isFollowed: boolean;
};

export type Publication = {
  id: Uuid;
  organizationId: Uuid;
  category: PublicationCategory;
  title: string;
  body: string;
  /** HTTPS URL or null */
  externalUrl: string | null;
  visibility: PublicationVisibility;
  publishedAt: IsoDateTime;
};

export type OrganizationListParams = PageParams & {
  /** Case-insensitive name substring, 1–100 characters */
  q?: string;
  kind?: OrganizationKind;
};
