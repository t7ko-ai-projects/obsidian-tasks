# Edit from the menu

`Edit` in the context menu of a rendered task opens the standard Tasks edit dialog for it, the same one as the pencil button of query results.

## User-facing behaviour

- Right-click (long-press on a phone) a rendered task's text in query results or Reading mode: the menu, the one with `Jump to` and `Add nail`, has `Edit` right after `Jump to`, before the separator.
- Choosing it opens the edit dialog. Apply saves the task in its note, as the pencil button does; Cancel or Escape changes nothing.
- It works in Reading mode too, where there is no pencil button, and in query results that hide the pencil (`hide edit button`).
- A task whose note has no known path (a task in a canvas card, say) has no menu at all, as before.
- There is no setting.
- `Edit` has a pencil icon (Lucide `pencil`).

## Requirements

1. `Edit` is in the nail menu right after `Jump to` (first if `Jump to` is not there), before the separator, whenever the plugin has registered itself.
2. Choosing it opens `TaskModal` with the task and all the plugin's tasks (for the dependency fields), and saves with `replaceTaskWithTasks`, removing an inferred scheduled date as the pencil does (`DateFallback.removeInferredStatusIfNeeded`).

## Decisions

- **In the nail menu:** it is the menu of a right-click on a task's text, where `Jump to` already is; both are about the whole task.
- **Next to `Jump to`:** both open something rather than change the task at once.
- **Same save as the pencil:** so the two ways to edit behave the same. The pencil's code in `QueryRenderer.ts` is upstream's and stays untouched; the fork copies its few lines.
- **Not in the editor menu:** the editor has upstream's own `Tasks: Create or edit task` command for that.
