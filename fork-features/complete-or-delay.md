# Complete or delay

Checking a task tagged `#MILESTONE`, `#USE-DELAY` or `#MILESTONE--USE-DELAY` opens a small menu that asks whether to delay the task or really complete it.

## User-facing behaviour

- A click or tap on the checkbox of an open task with one of the tags (case ignored) opens a menu below the checkbox: for a recurring task, first `Start at next recurrence, on Wed 6th Jan` (or `Due ...`, `Scheduled ...`); then the items of the delay button's right-click menu (`Due today`, `Due tomorrow`, `Due in 2 days` ...) and, last, `Complete`. The task may recur or not.
- **Delay:** the chosen item changes the task's date, or adds a start date if it has none. The task stays open, no next occurrence is created, and its 🆔 and ⛔ stay.
- **Next recurrence:** moves the task to the next date its 🔁 rule gives after today, without completing it. All its start, scheduled and due dates move, as they would on the next occurrence. A `when done` rule counts from today. A task without dates gets a start date, counted from today.
- **Complete:** what checking the task does without this feature, including the next occurrence, `🏁 delete` and [passing on the ID](keep-id-on-recurrence.md).
- Closing the menu (Esc, or a click elsewhere) changes nothing.
- It asks at checkboxes in Live Preview, query results and Reading mode, and for the command `Toggle task done`, where the menu opens at the cursor.
- It does not ask when unchecking a task, for a status chosen from a menu or by a `Change status` command, or in the edit dialog: those choices are explicit.
- A [multi-step task](multi-step-tasks.md) asks only at the step that completes it. A custom status that does not lead to a done status, such as `[ ]` to `[/]`, does not ask either.
- Delaying a recurring task can move its series: `🔁 every week` counts from the new date, `🔁 every week on Monday` stays on Mondays. The delay button does the same.

## Requirements

1. It asks only if the task has one of the tags, has a delay button (so not for a task with an invalid date, or whose only dates are excluded by the postpone setting), and the toggle would give it a status of type DONE.
2. `Complete` gives the same lines as a toggle, and in the command also the same cursor position.
3. In the editor the choice is one edit, so one Undo reverts it. If the line has changed while the menu was open, nothing is written and a notice says so.
4. The next recurrence is always after today: for an overdue task, occurrences up to today are skipped. The item is missing if the rule gives no such date.
5. Tasks without the tags toggle at once, as in upstream.
6. The Tasks API's `executeToggleTaskDoneCommand` completes at once: it returns the new text to its caller, so it cannot wait for a choice.

## Decisions

- **A menu, not a dialog or an undo notice:** one more tap, works on a phone, and nothing is written before the choice. Undoing a completed recurring task would also have to remove its next occurrence.
- **Delay first, `Complete` last:** the tags' names ask for delaying. The menu opens below the checkbox, so a double click does not choose an item.
- **The same tags as [Keep the ID of recurring milestones](keep-id-on-recurrence.md)**, from one list in the code (`KEEP_ID_TAGS`). No setting.
- **The next recurrence comes first** (asked for by the user, 2026-12-30): it is the usual delay for a recurring milestone. It is only in this menu, not in the delay button's.
- **Skip past occurrences:** completing an overdue task can create an occurrence that is overdue too, but a delay to a past date would delay nothing.
- **The delay button's own items**, so there is one set of delay rules to know.
