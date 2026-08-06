---
Task ID: 5a-bugfix-batch-a
Agent: Bug Fix Agent
Task: Fix 9 bugs across the codebase

Work Log:
- Read worklog.md (200 lines) for project context
- Read all 6 target files in parallel for bug analysis
- Applied all 9 fixes using MultiEdit/Edit tools
- Ran `bun run lint` — passed clean (zero errors, zero warnings)

Bugs Fixed:

1. **Support form shows success toast on API failure** (support-view.tsx)
   - Added `const res =` to capture fetch response
   - Added `if (!res.ok)` check with error toast and early return
   - Changed catch block from `toast.success` to `toast.error('Network error...')`

2. **Notification "View all" button is dead** (notification-center.tsx)
   - Added `onClick={() => { setOpen(false); setCurrentSection('activity'); }}` to the "View all notifications" button
   - Popover already had `open`/`onOpenChange` via `handleOpenChange`, so no additional state needed

3. **Header duplicate menu items** (app-header.tsx)
   - Removed the "Manage Account" DropdownMenuItem (duplicate of "Profile & Settings")
   - Kept only "Profile & Settings"

4. **Header logout missing toast** (app-header.tsx)
   - Added `import { toast } from 'sonner'`
   - Added `toast.success('Signed out')` after `setView('auth')` in handleLogout

5. **Footer duplicate Building2 import + fake Connected status** (app-footer.tsx)
   - Removed `Building2 as Building2Icon` duplicate import
   - Changed `Building2Icon` reference to `Building2` in SECTION_META
   - Added `isOnline` state with online/offline event listeners via useEffect
   - Connection indicator now shows green pulsing dot + "Online" when connected, gray dot + "Offline" when disconnected

6. **Businesses archiveProject doesn't call API** (businesses-view.tsx)
   - Changed to async, added `fetch DELETE /api/businesses/{id}` before local state removal
   - Wrapped API call in try/catch with silent catch

7. **Businesses deleteProject missing error handling** (businesses-view.tsx)
   - Added try/catch block with `res.ok` check
   - Error toasts for API failure and network error

8. **Pages toolbar dead buttons** (pages-view.tsx)
   - Undo: `onClick={() => { document.execCommand('undo'); }}`
   - Redo: `onClick={() => { document.execCommand('redo'); }}`
   - AlignLeft/AlignCenter/AlignRight: Added onClick with insertMarkdown for text-align divs

9. **Pages TOC buttons don't scroll** (pages-view.tsx)
   - Added onClick to each TOC heading button: `document.getElementById(heading.id).scrollIntoView({ behavior: 'smooth', block: 'start' })`

Stage Summary:
- 9 bugs fixed across 6 files
- All edits made with Edit/MultiEdit (no Write overwrites)
- Lint: 0 errors, 0 warnings
- Files modified: support-view.tsx, notification-center.tsx, app-header.tsx, app-footer.tsx, businesses-view.tsx, pages-view.tsx
