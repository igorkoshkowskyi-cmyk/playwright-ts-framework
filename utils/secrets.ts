// What must not be published: the reports of this repository are public.

/** Stands in a report for a value that is not shown. */
export const HIDDEN = '***';

/** A field whose value is a secret: any key that names a password. */
export const isSecret = (key: string): boolean => /password/i.test(key);
