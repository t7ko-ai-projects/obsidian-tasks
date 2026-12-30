import { DateFallback } from 'DateTime/DateFallback';
import type { HappensDate } from 'DateTime/DateFieldTypes';
import { getDateFieldToPostponeOrStart } from 'DateTime/Postponer';
import { capitalizeFirstLetter } from 'lib/StringHelpers';
import { Occurrence } from 'Task/Occurrence';
import { Recurrence } from 'Task/Recurrence';
import { Task } from 'Task/Task';

/** Enough for a daily task that is five years overdue. */
const MAX_OCCURRENCES_TO_SKIP = 2000;

export interface DelayByRecurrence {
    delayedTask: Task;
    /** The date named in the menu, and its new value. */
    field: HappensDate;
    date: moment.Moment;
}

/**
 * t7 fork feature: complete or delay. Spec: `fork-features/complete-or-delay.md`.
 *
 * Move the open {@link task} to its next occurrence after today, without completing it.
 * A task without dates gets a start date, counted from today.
 *
 * @returns null if the task does not recur, or its rule gives no date after today.
 */
export function delayByRecurrence(task: Task): DelayByRecurrence | null {
    if (task.recurrence === null) {
        return null;
    }

    const today = window.moment().startOf('day');
    const recurrenceRuleText = task.recurrence.toText();
    let occurrence = task.recurrence.occurrence;
    if (occurrence.referenceDate === null) {
        occurrence = new Occurrence({ startDate: today });
    }

    // An overdue task's next occurrence can be in the past too: that would not delay it, so go on.
    let steps = 0;
    do {
        const next = Recurrence.fromText({ recurrenceRuleText, occurrence })?.next();
        if (!next?.referenceDate?.isValid() || ++steps > MAX_OCCURRENCES_TO_SKIP) {
            return null;
        }
        occurrence = next;
    } while (!occurrence.referenceDate!.isAfter(today, 'day'));

    const { startDate, scheduledDate, dueDate } = occurrence;
    // The next occurrence may lack the date that the delay button moves: see removeScheduledDateOnRecurrence.
    const fields: (HappensDate | null)[] = [
        getDateFieldToPostponeOrStart(task),
        'dueDate',
        'scheduledDate',
        'startDate',
    ];
    const field = fields.find((name) => name !== null && occurrence[name] !== null)!;

    const [delayedTask] = DateFallback.removeInferredStatusIfNeeded(task, [
        new Task({ ...task, startDate, scheduledDate, dueDate }),
    ]);
    return { delayedTask, field, date: occurrence[field]! };
}

export function delayByRecurrenceTitle({ field, date }: DelayByRecurrence): string {
    const name = capitalizeFirstLetter(field.replace('Date', ''));
    return `${name} at next recurrence, on ${date.format('ddd Do MMM')}`;
}
