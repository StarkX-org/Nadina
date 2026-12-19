import type { Me, Organization, Publication } from '@/api/types';

/** Fictional sample data shaped like the API contract. Not real organizations. */

export const mockMe: Me = {
  accountId: '00000000-0000-4000-8000-000000000001',
  role: 'student',
  studentProfile: { displayName: 'Sam Lee', university: 'Example University' },
};

export const mockOrganizations: Organization[] = [
  {
    id: '8a2ed584-eae6-4b7e-81ca-d43ca365c764',
    kind: 'team',
    name: 'University Computing Society',
    description: 'Student technical team',
    isFollowed: true,
  },
  {
    id: '3f1c9d2e-5b7a-4c8e-9f10-2a3b4c5d6e7f',
    kind: 'company',
    name: 'Example Software Ltd',
    description: 'A fictional software company used for mock data.',
    isFollowed: false,
  },
  {
    id: 'b4d6f8a0-1c3e-4a5b-8d7f-9e0a1b2c3d4e',
    kind: 'team',
    name: 'Robotics Lab Team',
    description: null,
    isFollowed: false,
  },
];

export const mockPublications: Publication[] = [
  {
    id: '071272aa-9600-49d1-b4d3-f108909ff110',
    organizationId: '8a2ed584-eae6-4b7e-81ca-d43ca365c764',
    category: 'training',
    title: 'Intro to C#',
    body: 'A beginner workshop on campus.',
    externalUrl: 'https://example.org/workshops/csharp',
    visibility: 'published',
    publishedAt: '2026-11-25T13:00:00Z',
  },
  {
    id: 'c2a4e6f8-0b1d-4e3f-a5b7-c9d1e3f5a7b9',
    organizationId: '3f1c9d2e-5b7a-4c8e-9f10-2a3b4c5d6e7f',
    category: 'event',
    title: 'Open day for students',
    body: 'Meet the engineering team and learn about internships.',
    externalUrl: null,
    visibility: 'published',
    publishedAt: '2026-11-24T09:30:00Z',
  },
  {
    id: 'd3b5f7a9-1c2e-4f40-b6c8-d0e2f4a6b8c0',
    organizationId: '8a2ed584-eae6-4b7e-81ca-d43ca365c764',
    category: 'announcement',
    title: 'Hackathon registration is open',
    body: 'Form a team of up to four and register before the deadline.',
    externalUrl: null,
    visibility: 'published',
    publishedAt: '2026-11-20T16:00:00Z',
  },
];
