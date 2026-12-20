import { getUserSelectedTaskFormat } from '../Config/Settings';
import { TasksFile } from '../Scripting/TasksFile';
import { DefaultTaskSerializer, taskIdRegex } from '../TaskSerializer/DefaultTaskSerializer';
import { Task } from './Task';
import { TaskLocation } from './TaskLocation';

/**
 * t7 fork feature: rename task IDs and jump to tasks by ID. Spec: `fork-features/task-ids.md`.
 *
 * Finding and renaming the IDs in task lines: the task's own (🆔) and those of the tasks it depends on (⛔).
 */

/** An ID in a task line: its text and columns. */
export interface IdToken {
    id: string;
    from: number;
    to: number;
}

/** An ID or depends on field of a task line: its columns, with the symbol, and its IDs. */
export interface IdClause {
    from: number;
    to: number;
    tokens: IdToken[];
}

/** The IDs in {@link text}, which is the value of an ID or depends on field, starting at column {@link offset}. */
export function idTokens(text: string, offset = 0): IdToken[] {
    return [...text.matchAll(new RegExp(taskIdRegex.source, 'g'))].map((match) => {
        const from = offset + match.index;
        return { id: match[0], from, to: from + match[0].length };
    });
}

function parseTask(line: string): Task | null {
    return Task.fromLine({
        line,
        taskLocation: TaskLocation.fromUnknownPosition(new TasksFile('')),
        fallbackDate: null,
    });
}

/**
 * The ID and depends on fields of a line. Empty for a line that is not a task, including one without the global filter.
 */
export function idClausesInLine(line: string): IdClause[] {
    const { taskSerializer } = getUserSelectedTaskFormat();
    const task = parseTask(line);
    if (task === null || !(taskSerializer instanceof DefaultTaskSerializer)) {
        return [];
    }
    const { idRegex, dependsOnRegex } = taskSerializer.symbols.TaskFormatRegularExpressions;
    const clauses: IdClause[] = [];
    if (task.id !== '') {
        clauses.push(...lastClause(line, idRegex));
    }
    if (task.dependsOn.length > 0) {
        clauses.push(...lastClause(line, dependsOnRegex));
    }
    return clauses;
}

/**
 * The last match of a field regex in a line. The regexes end with `$`, as Tasks reads fields from the end of the line;
 * without it they match anywhere. When the task has the field, the last match is the field.
 */
function lastClause(line: string, fieldRegex: RegExp): IdClause[] {
    const match = [...line.matchAll(new RegExp(fieldRegex.source.replace(/\$$/, ''), 'g'))].pop();
    if (match === undefined) {
        return [];
    }
    const from = match.index;
    // The value is the last thing in the field, so this can't find the field's name instead.
    const tokens = idTokens(match[1], from + match[0].lastIndexOf(match[1]));
    return [{ from, to: from + match[0].length, tokens }];
}

/**
 * The IDs a right-click at column {@link ch} of a line is about: the one under it, or, elsewhere in an ID or depends on
 * field (on its symbol, say), all of the field's. Empty outside those fields.
 */
export function idsAtColumn(line: string, ch: number): string[] {
    const clause = idClausesInLine(line).find(({ from, to }) => from <= ch && ch <= to);
    if (clause === undefined) {
        return [];
    }
    const token = clause.tokens.find(({ from, to }) => from <= ch && ch <= to);
    return token ? [token.id] : uniqueIds(clause.tokens);
}

export function uniqueIds(tokens: IdToken[]): string[] {
    return [...new Set(tokens.map((token) => token.id))];
}

/**
 * The line with {@link oldId} renamed in its ID and depends on fields, and nothing else changed.
 * Returns null if that would not give the same task with the new ID.
 */
export function renameIdInLine(line: string, oldId: string, newId: string): string | null {
    const tokens = idClausesInLine(line)
        .flatMap((clause) => clause.tokens)
        .filter((token) => token.id === oldId)
        .sort((a, b) => b.from - a.from);
    const renamed = tokens.reduce((text, { from, to }) => text.slice(0, from) + newId + text.slice(to), line);

    const before = parseTask(line);
    const after = parseTask(renamed);
    if (tokens.length === 0 || before === null || after === null) {
        return null;
    }
    const rename = (id: string) => (id === oldId ? newId : id);
    const isRight = after.id === rename(before.id) && after.dependsOn.join() === before.dependsOn.map(rename).join();
    return isRight ? renamed : null;
}

export function hasId(task: Task, id: string): boolean {
    return task.id === id;
}

export function mentionsId(task: Task, id: string): boolean {
    return hasId(task, id) || task.dependsOn.includes(id);
}

/** Why a task can't be given {@link newId} instead of {@link oldId}, or null if it can. */
export function newIdError(newId: string, oldId: string, allTasks: Task[]): string | null {
    if (newId === '') {
        return 'Enter an ID.';
    }
    if (!new RegExp(`^${taskIdRegex.source}$`).test(newId)) {
        return 'An ID can only have the letters a-z and A-Z, digits, - and _.';
    }
    if (newId === oldId) {
        return 'This is the current ID. Enter another one.';
    }
    const owner = allTasks.find((task) => hasId(task, newId));
    if (owner) {
        return `The ID ${newId} is already taken by a task in "${owner.path}". Enter another one.`;
    }
    const dependent = allTasks.find((task) => mentionsId(task, newId));
    if (dependent) {
        return `A task in "${dependent.path}" already depends on the ID ${newId}. Enter another one.`;
    }
    return null;
}

/**
 * Rename an ID in the text of a note.
 * @param content - the note's text.
 * @param tasks - the tasks of the note to change, as Tasks last read them.
 * @param oldId
 * @param newId
 * @returns the new text, or null if a task's line can't be found or changed.
 */
export function renameIdInContent(content: string, tasks: Task[], oldId: string, newId: string): string | null {
    const original = content.split('\n');
    const lines = [...original];

    const tasksByLine = new Map<string, Task[]>();
    for (const task of tasks) {
        tasksByLine.set(task.originalMarkdown, [...(tasksByLine.get(task.originalMarkdown) ?? []), task]);
    }

    for (const [text, sameTasks] of tasksByLine) {
        const lineNumbers = findLines(original, text, sameTasks);
        const renamed = renameIdInLine(text, oldId, newId);
        if (lineNumbers === null || renamed === null) {
            return null;
        }
        lineNumbers.forEach((lineNumber) => (lines[lineNumber] = renamed));
    }
    return lines.join('\n');
}

/**
 * Where the tasks with the line {@link text} are: where they were, or, if lines moved, every line with that text, as
 * long as there are as many as tasks (one more may be in a code block, say).
 */
function findLines(lines: string[], text: string, tasks: Task[]): number[] | null {
    const lineNumbers = tasks.map((task) => task.taskLocation.lineNumber);
    if (lineNumbers.every((lineNumber) => lines[lineNumber] === text)) {
        return lineNumbers;
    }
    const found = lines.flatMap((line, lineNumber) => (line === text ? [lineNumber] : []));
    return found.length === tasks.length ? found : null;
}
