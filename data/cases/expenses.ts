import { CATEGORIES, type ExpenseInput } from '../../api/types';

// The expense rules: a title of 1 to 100 characters, counted without the spaces around it; an
// amount in whole cents from 1 to 100 000 000; a category from the list; a date as YYYY-MM-DD.
// Each boundary is checked from both sides, and the same rules hold for creating an
// expense and for updating one.

export const MAX_AMOUNT_CENTS = 100_000_000;

/** One row of a data-driven test: what to spoil and which field the API must name. */
export interface InvalidExpense {
    name: string;
    /** Values of any type: a row may send what the types of the API client forbid. */
    input: Partial<Record<keyof ExpenseInput, unknown>>;
    field: keyof ExpenseInput;
}

/** Outside the rules: each row must be rejected on its own field. */
export const INVALID_EXPENSES: readonly InvalidExpense[] = [
    { name: 'an empty title', input: { title: '' }, field: 'title' },
    { name: 'a title of spaces only', input: { title: '   ' }, field: 'title' },
    { name: 'a title of 101 characters', input: { title: 't'.repeat(101) }, field: 'title' },
    { name: 'a number as the title', input: { title: 123 }, field: 'title' },
    { name: 'no title', input: { title: undefined }, field: 'title' },

    { name: 'an amount of 0', input: { amountCents: 0 }, field: 'amountCents' },
    { name: 'a negative amount', input: { amountCents: -1 }, field: 'amountCents' },
    { name: 'a fraction of a cent', input: { amountCents: 12.5 }, field: 'amountCents' },
    { name: 'an amount as text', input: { amountCents: '1250' }, field: 'amountCents' },
    {
        name: 'an amount one cent above the limit',
        input: { amountCents: MAX_AMOUNT_CENTS + 1 },
        field: 'amountCents',
    },
    { name: 'no amount', input: { amountCents: undefined }, field: 'amountCents' },

    { name: 'an unknown category', input: { category: 'travel' }, field: 'category' },
    { name: 'a category in upper case', input: { category: 'FOOD' }, field: 'category' },
    { name: 'no category', input: { category: undefined }, field: 'category' },

    { name: 'a date as DD.MM.YYYY', input: { spentOn: '20.11.2026' }, field: 'spentOn' },
    { name: 'a date without leading zeros', input: { spentOn: '2026-1-5' }, field: 'spentOn' },
    { name: 'a number as the date', input: { spentOn: 20261120 }, field: 'spentOn' },
    { name: 'a date in month 13', input: { spentOn: '2026-13-01' }, field: 'spentOn' },
    { name: 'no date', input: { spentOn: undefined }, field: 'spentOn' },
];

/** One row of a data-driven test: a value the API must accept as it is. */
export interface ValidExpense {
    name: string;
    input: Partial<ExpenseInput>;
}

/** Inside the rules: the nearest allowed value of every boundary, and every category. */
export const VALID_EXPENSES: readonly ValidExpense[] = [
    { name: 'a title of 1 character', input: { title: 't' } },
    { name: 'a title of 100 characters', input: { title: 't'.repeat(100) } },
    { name: 'an amount of 1 cent', input: { amountCents: 1 } },
    { name: 'an amount at the limit', input: { amountCents: MAX_AMOUNT_CENTS } },
    { name: 'February 29 of a leap year', input: { spentOn: '2024-02-29' } },
    ...CATEGORIES.map((category) => ({ name: `the category ${category}`, input: { category } })),
];

/** Markup and SQL in a title are text: the API must store and return them character by character. */
export const TITLE_WITH_MARKUP = `<script>alert(1)</script>'; DROP TABLE expenses;--`;
