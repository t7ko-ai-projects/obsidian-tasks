# Keep the ID of recurring milestones

A recurring task tagged `#MILESTONE`, `#USE-DELAY` or `#MILESTONE--USE-DELAY` keeps its 🆔 and ⛔ when it is completed: the ID moves to the new occurrence, so the tasks that depend on it stay linked to it, and the new occurrence still depends on what the task depended on.

## User-facing behaviour

- Complete a recurring task that has a 🆔 and one of the tags (case ignored), by any means in the plugin (checkbox, status menu, command, edit dialog): the new occurrence has the same 🆔 and ⛔; the completed copy keeps the ⛔ but has no 🆔.
- Without one of these tags, nothing changes: the new occurrence has no 🆔 or ⛔ and the completed copy keeps them (upstream).
- A task that does not recur, or that is un-completed, keeps its 🆔 as before.
- Only these exact tags count: `#MILESTONE/sub` or `#MILESTONES` do not.
- Checking a task with one of the tags first [asks whether to complete or delay it](complete-or-delay.md).
- There is no setting; the tags are fixed in the code (`KEEP_ID_TAGS`).
- On a device with vanilla Tasks, completing such a task loses the 🆔 and ⛔ from the new occurrence, as before this feature.

## Requirements

1. In `Task.handleNewStatus`, when a new occurrence is made and `keepsIdOnRecurrence(task)` is true (a 🆔 and one of the tags), the new occurrence gets the 🆔 and the ⛔, and the completed copy gets no 🆔 (its ⛔ stays).
2. Nothing else in recurrence changes.

## Decisions

- **The ID moves, rather than being copied:** two tasks with one 🆔 would make `Jump to task by ID` ask which one, `Rename ID` warn, and the edit dialog list both; the completed copy needs no ID, since done tasks never block.
- **⛔ kept on the new occurrence too:** the agent first left upstream's clearing (#2654) alone; the user asked to keep it (2026-12-23): a recurring milestone keeps waiting on the same tasks. The completed copy keeps its ⛔ as well; a done task is never blocked, so the duplicate does no harm.
- **Tags fixed in the code:** the user's three tags; a setting is easy to add if the list changes often.
