import type { Expense } from '../../api/types';

// Ids that no expense has. The API must respond to each with 404 not_found, on every call that
// takes an id, and not reveal whether the id was malformed or simply unused.

/** The largest id the database column can hold; no expense in the test data gets that far. */
const LARGEST_ID = 2_147_483_647;

export interface MissingExpenseId {
    name: string;
    id: number | string;
}

export const MISSING_EXPENSE_IDS: readonly MissingExpenseId[] = [
    { name: 'an id that is not a number', id: 'abc' },
    { name: 'an id of 0', id: 0 },
    { name: 'a negative id', id: -1 },
    { name: 'a fractional id', id: 1.5 },
    { name: 'the largest id', id: LARGEST_ID },
];

/**
 * The expense under another id. The API client takes numeric ids only, so the one row that is
 * not a number is cast here: in the URL it is text either way.
 */
export const withId = (expense: Expense, id: MissingExpenseId['id']): Expense => ({
    ...expense,
    id: id as number,
});
