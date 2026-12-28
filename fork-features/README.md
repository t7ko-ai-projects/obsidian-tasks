# Fork features

Specs for the features this fork adds on top of upstream Tasks. Each spec gives the feature's user-facing behaviour, the requirements that define correct behaviour, and the decisions behind it, with the alternatives rejected. Read a feature's spec before changing it, or before resolving a rebase conflict in its code.

After a rebase, run the [smoke test](smoke-test.md): one quick manual step per feature.

| Spec | What it does |
| --- | --- |
| [Let Slash snippets work on task lines](slash-snippets-step-aside.md) | Tasks' auto-suggest steps aside while a Slash snippets name is typed on a task line |
| [Multi-step tasks](multi-step-tasks.md) | A task lists steps after 🪜; checking it off finishes only the current step |
| [Priority menu](priority-menu.md) | Click or right-click a task's priority, or a placeholder when it has none, to change it from a menu |
| [Horizon](horizon.md) | A task's 🔭 horizon (today ... next month): filter, sort and group by it in order of meaning, change it from a menu |
| [Filter clear button](filter-clear-button.md) | A round × at the right end of a query's filter box, or Escape in it, empties it |
| [Horizon history](horizon-history.md) | A daily history of the tasks with a horizon, or of all open tasks: each planned task gets a planned date and shows a badge when late; `planned`, `opened`, `is late` and `group by lateness` serve weekly reviews |
| [Nails](nails.md) | Each ⚠️ at the start of a task is a nail, one more request from someone waiting for it: add and remove them from menus, the editor and auto-suggest; filter, sort and group by them |
| [Date menu in the editor](editor-date-menu.md) | A right-click on a task's date in the editor opens the date menu of query results, plus `Pick a date...` for the calendar |
| [🏁 delete for typed recurrences](recurrence-delete-on-completion.md) | Optionally, a 🔁 typed into a task in the editor brings `🏁 delete` with it, so completing the task leaves only its next occurrence |
| [Recurrence suggestions that keep what you typed](recurrence-suggestions.md) | Auto-suggest offers `<rule> when done`, and its ✅ suggestion no longer replaces typed words it didn't understand |
| [`block` finds depends on](block-finds-depends-on.md) | Typing `block` (or `blo` ... `blocked`) in a task brings up auto-suggest's `⛔ depends on id`, as `dep` does |
| [Split tasks](split-tasks.md) | `Split task` in the context menus turns a task with parts separated by `//`, such as a multi-step task's steps, into one task per part, keeping its fields |
| [Status menu in the editor](editor-status-menu.md) | A right-click on a task's checkbox in the editor opens the status menu of query results and Reading mode |
| [Complete permanently](complete-permanently.md) | `Complete permanently` in the context menus marks a recurring task done without a next occurrence, keeping the done line even with `🏁 delete` |
| [Jump anchor](jump-anchor.md) | Ctrl+J puts the cursor at the note's `^jump-anchor` line; Ctrl+Shift+J starts a new entry right under it |
| [Delay a task without dates](delay-undated-tasks.md) | The delay button, and a `Delay task` editor menu item and command, work on a task with no dates by adding a start date of tomorrow |
| [Load time](load-time-notice.md) | A line in the Tasks settings (Diagnostics) with how long Tasks took to be ready at the last start of Obsidian, for finding out why query blocks load slowly on a phone |
| [Jump to](jump-to-task.md) | `Jump to` at the top of a rendered task's context menu opens its note at the task's line |
| [Task IDs](task-ids.md) | A right-click on a task's 🆔, or on an ID it depends on, offers `Jump to task by ID`, `Show dependent tasks` (a list to jump from) and `Rename ID`, which also updates the tasks that depend on it |
| [Edit from the menu](edit-from-menu.md) | `Edit` in a rendered task's context menu, after `Jump to`, opens the standard edit dialog |
| [Keep the ID of recurring milestones](keep-id-on-recurrence.md) | A recurring task tagged `#MILESTONE`, `#USE-DELAY` or `#MILESTONE--USE-DELAY` passes its 🆔 on to the next occurrence |
| [Reliable saving of task edits](reliable-task-saving.md) | Reversing a dependency in the edit dialog saves both tasks, and a change in a task line's layout no longer makes later edits fail with `Could not find the correct task line to update` |
| [Complete or delay](complete-or-delay.md) | Checking a task tagged `#MILESTONE`, `#USE-DELAY` or `#MILESTONE--USE-DELAY` opens a menu to delay it or complete it |
