import { z } from 'zod';

/** Matches PUT /me/student-profile: required, trimmed, non-blank, inclusive lengths. */
export const studentProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Enter your name.')
    .max(100, 'Use 100 characters or fewer.'),
  university: z
    .string()
    .trim()
    .min(1, 'Enter your university.')
    .max(150, 'Use 150 characters or fewer.'),
});

export type StudentProfileFormValues = z.input<typeof studentProfileSchema>;
