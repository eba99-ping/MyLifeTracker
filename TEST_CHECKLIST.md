## 4.0.0 preview

Automated and browser checks performed on an isolated profile
- [x] Baseline and v4 npm run check, npm run check:functions.
- [x] Motion and reduced-motion two-tap intro, EN/dark, MN/light, iPhone-sized first task.
- [x] Task → island progress, edit mode reorder, offline reload with island, roof and widget persistence.
- [x] Timetable manual draft, conflict, cancel, reload. Gemini response tests use fixtures.
- [x] Gift send/open races, inactive friend and revoke use isolated mocks. Account switch uses local fixtures.

Remaining release checks

- [ ] Verify both taps, keyboard, reduced motion, offline cold start and no replay on tab changes.
- [ ] Reorder, resize, remove, restore, reset, relaunch. Inspect the first task at 390×844.
- [ ] Complete a task twice, rotate island, decorate, visit, revoke, retry a gift, open concurrently.
- [ ] Keep an original schedule, test camera, missing fields, overlapping rows, cancel, confirm, reload and edit.
- [ ] Run the real-device, private backend and rollback checks in RELEASE-4.md.

# Тэмүүл v2.4 test checklist

### Daily greetings (v3.2.0)

- Run npm run check to verify randomized scheduling across a year, quiet hours, local time zones, special dates, opt-outs and authenticated delivery status.
- Confirm a signed-in, already subscribed device receives greetings with the app closed. Test a fresh permission grant and opt-out separately. Test an iPhone Home Screen app with the screen locked.
- Check the optional month and day field with 02-29, an invalid date, and blank. Verify English and Mongolian copy, offline behavior, and origin-specific tap destinations.
- Check chat replies and retry with network errors. No production account data is needed for automated tests.

## Little Games v2.5

- [ ] Six navigation buttons fit at 320/390 px without overflow; Pet and profile safe-area fixes still work.
- [ ] Memory: reveal/mismatch/match all 8 pairs, no same-card double selection, no extra moves while locked, restart cancels pending flips.
- [ ] Reaction: early taps do not count; three valid green taps produce an average and best; keyboard and touch work without double activation.
- [ ] Puzzle: only adjacent pieces move, every generated board is solvable, solved state saves once, arrows work while board is focused.
- [ ] Switching pages or backgrounding stops pending rounds and timers; returning offers a fresh round.
- [ ] Reload retains local bests; blocked storage still permits playing. Already-installed PWA updates its offline assets.
- [ ] Test Games direct link, light/dark mode, reduced motion and offline play after initial load. No changes to other feature data.

## Workspace redesign

- [ ] Pet page: at 320/390/768/1280 px, measure nonzero character/card width, one column on phones/two on desktop, and no implicit extra grid columns or page overflow.
- [ ] Real iPhone Home Screen app: at the top of the page, confirm logo/theme/profile sit below the clock/status area and are tappable without pulling the page down.
- [ ] Confirm portrait/landscape safe areas and profile/modal close controls; refresh an already-installed PWA to load v2.4.2.

- [ ] At 320, 390, 768, 1100 and 1440 px, confirm no page-level horizontal overflow; all five navigation buttons remain reachable.
- [ ] Today has no full pet profile, Daily Quests or weekly statistics; its small pet shortcut opens the Pet tab.
- [ ] Pet customization and quest rewards work on the dedicated page; direct reload of #pet and #insights restores the correct page and navigation state.
- [ ] Tools → Миний ахиц shows the existing weekly insights and habit overview.
- [ ] Today shows welcome, shortcuts, progress and tasks before supporting sections on mobile; desktop uses two columns.
- [ ] Focus, Journal and AI shortcuts open the correct existing tool. Add Task and task completion still work.
- [ ] Expand/collapse the reminder center and verify summary, permission controls and snooze remain usable.
- [ ] Check light/dark themes on Today, Tools, Planner, Study, Journal, AI and forms; confirm readable text and focus indicators.
- [ ] Check login welcome and Google/email/Device Mode without changing authentication behavior.
- [ ] Update the installed PWA, reload offline and confirm the redesigned stylesheet remains available.

## Pet Studio and background notifications

- [ ] At 320/375/390 px, all four bottom buttons remain in one row, including Tools; repeat on an iPhone with safe-area inset.
- [ ] Change pet name, bunny/bear/cat, color and environment; save/reload and confirm persistence. Repeat in dark mode and Cloud Sync.
- [ ] Cancel customization and confirm no saved changes.
- [ ] Existing pet XP and earned accessories survive update; new accessories stay locked until their level.
- [ ] Cross levels 2–10 and confirm reward message, accessory unlock and next-reward progress; level 11 continues at 3200 XP.
- [ ] Re-completing a previously rewarded task does not duplicate XP.
- [ ] Tap the pet and confirm the existing AI Coach opens.
- [ ] Authorized owner signs in with Firebase CLI and deploys the existing rules and scheduled reminder function (Blaze plan required; do not enable billing without approval).
- [ ] iPhone iOS 16.4+: launch from Home Screen, sign in, allow notifications, schedule a task 2–3 minutes ahead, close app and lock screen; verify one notification, correct title and tap-to-open.
- [ ] Test denied permission, expired token, offline phone, snooze and foreground reminders. A local “Test” notification does not prove server delivery.

## Study timetable and Google login

- [ ] Confirm the Study page shows seven days and seven numbered periods.
- [ ] Tap an empty cell and confirm its day, start time and end time prefill the class form.
- [ ] Save a class and confirm it appears in the correct timetable cell and day list.
- [ ] Tap an occupied timetable cell and confirm the existing class opens for editing.
- [ ] Confirm room/teacher, weekly hours, subject cards and reminders update after editing.
- [ ] Confirm the timetable scrolls inside its card at 320 px without page-level horizontal overflow.
- [ ] Confirm the production domain is in Firebase Authorized Domains and Google provider is enabled.
- [ ] Test Google popup login on desktop, Android Chrome, iOS Safari and the installed PWA.
- [ ] Confirm cancelled/blocked popup errors show a useful Mongolian message without breaking Device Mode.

## Habit Lab

- [ ] Add a custom habit with selected weekdays and reload to confirm persistence.
- [ ] Add a quick-start template and confirm duplicate template taps open the existing habit.
- [ ] Complete today's habit and confirm streak, heatmap, Today progress and +8 Pet XP update once.
- [ ] Uncheck/re-check the same occurrence and confirm XP is not awarded twice.
- [ ] Confirm Weekly Review and AI Coach context reflect the last seven days.
- [ ] Confirm Habit Lab syncs through Backup/Restore and account Cloud Sync.

## Brand and Study Hub

- [ ] Confirm the Тэмүүл logo, “Өдөр бүр өөдөө.” tagline and v2.2.0 version appear on auth, header, footer, manifest and install UI.
- [ ] Add a class with teacher, room/link, color and two or more selected weekdays; reload and confirm it persists.
- [ ] Edit and delete a class; confirm Today, weekly hours, next class and subject cards update.
- [ ] Add an assignment with subject, due date and priority; edit, complete and delete it.
- [ ] Confirm completing an assignment awards AI Pet XP exactly once.
- [ ] Start the 25-minute Study Focus shortcut and confirm Focus Mode receives the selected subject.
- [ ] Confirm today's classes and pending assignments appear in dashboard and AI Coach context.
- [ ] Confirm Study Hub works at 320 px and in both light/dark themes.

## Cloud Push backend

- [ ] Run `npm run check:functions` and confirm all schedule tests pass.
- [ ] Deploy `firestore.rules` and confirm a user can access only their own `reminderUsers/{uid}` registry.
- [ ] Sign in, enable Cloud Push and confirm timezone, sanitized tasks/classes and token sync to the registry.
- [ ] Confirm `sendSmartReminders` runs every minute and sends one notification per due occurrence.
- [ ] Confirm Daily, Weekdays, Weekly and selected-day class schedules fire only on matching dates.
- [ ] Confirm invalid FCM tokens are removed and the scheduler does not resend an already claimed occurrence.
- [ ] Sign out and confirm the reminder registry is disabled for that user.

## Smart Reminders

- [ ] Create a task with a reminder time and confirm it appears immediately in Smart Reminders.
- [ ] Edit the task and confirm reminder time, priority and repeat schedule persist after refresh.
- [ ] Test Once, Daily, Weekdays and Weekly schedules on matching and non-matching days.
- [ ] Press Enable from a user gesture, allow notifications, and confirm the ready notification appears.
- [ ] Press Test and confirm a branded system notification appears once.
- [ ] Set a due reminder and confirm it appears once without duplicate system notifications.
- [ ] Press +10 мин and confirm the reminder moves forward by ten minutes.
- [ ] Press Done and confirm the correct task occurrence completes and Life Insights/Pet update.
- [ ] Close/reopen within 12 hours of a missed reminder and confirm recovery is shown.
- [ ] Click a notification and confirm the existing app window focuses on Today.
- [ ] Confirm reminder controls fit at 320 px and work in light/dark themes.
- [ ] Confirm blocked/unsupported permission states show helpful UI without crashing.

## Life Insights

- [ ] Confirm the dashboard shows a Life Score, four weekly metrics and a seven-day chart.
- [ ] Complete/uncomplete tasks and finish a Focus session; confirm the dashboard updates immediately.
- [ ] Add journal moods on multiple days and confirm weekly and monthly mood values update.
- [ ] Create an overdue or behind-schedule goal and confirm its health badge and next step are correct.
- [ ] Add High, Medium and Low priority tasks and confirm they sort before normal tasks.
- [ ] Confirm AI Pet highlights a High-priority task or At-risk goal when relevant.
- [ ] Confirm AI Coach requests still succeed and receive the expanded tracker context.
- [ ] Confirm Life Insights is readable at 320 px in light, dark and reduced-motion modes.

## Focus Mode

- [ ] Open Tools → Focus Mode and confirm 15, 25 and 45-minute presets work.
- [ ] Link a pending task, start, pause and resume; confirm the countdown survives refresh.
- [ ] Finish after at least one minute and confirm the session appears in recent history.
- [ ] Complete at least 15 minutes and confirm AI Pet XP is awarded exactly once.
- [ ] Confirm today's minutes, session count, focus streak and seven-day chart update.
- [ ] Confirm Focus sessions persist through Backup & Restore and Cloud Sync.
- [ ] Confirm the running timer and dashboard work in light/dark themes and at 320 px width.

## Cloud Sync

- [ ] Enable Firestore and deploy `firestore.rules`; confirm test-mode public access is not enabled.
- [ ] Sign in on device A, press Sync now and confirm the status becomes Synced.
- [ ] Sign in with the same account on device B and confirm Planner, Goals, Journal, Money, Pet and Quests appear.
- [ ] Make different changes on both devices and confirm the merge keeps both records and XP awards.
- [ ] Delete a task, goal, journal entry and transaction; confirm deleted items do not return after sync.
- [ ] Go offline, make a change, reconnect and confirm the pending change syncs automatically.
- [ ] Confirm another Firebase user cannot read or write the first user's document.

## Daily Quests

- [ ] Confirm exactly three quests are generated for the local calendar day.
- [ ] Complete a task and a goal step; confirm their quest progress becomes claimable.
- [ ] Complete the rotating third quest and claim all three rewards.
- [ ] Confirm a reward cannot be claimed twice after unchecking, re-checking or reloading.
- [ ] Confirm quest state and XP persist after reload, Backup & Restore and cloud sync.

## Data and regression

- [ ] Open an existing user profile and confirm Planner, Goals, Journal and Money data remains unchanged.
- [ ] Confirm Firebase Google and Email authentication still signs in on the production domain.
- [ ] Confirm Device Mode, logout, profile editing, Backup and Restore continue to work.
- [ ] Confirm AI Coach still receives responses through `/api/chat`.
- [ ] Confirm PWA install and offline app-shell reload work after upgrading the service worker.

## AI Pet

- [ ] Confirm an existing user receives migration-safe starting XP without modifying existing tracker data.
- [ ] Rename the pet, reload, and confirm the name persists.
- [ ] Complete a task and confirm task XP plus one daily streak bonus is awarded.
- [ ] Uncheck and re-check the same task and confirm XP is not awarded twice.
- [ ] Complete a goal step and a goal; confirm +20 XP and +100 XP are awarded once.
- [ ] Confirm level and XP progress update immediately.
- [ ] Confirm mood and speech change with time, completed tasks and active/overdue goals.
- [ ] Click the pet and confirm the existing AI Coach opens and receives focus.
- [ ] Confirm accessories unlock at levels 2, 3, 5 and 7 and the selected accessory persists.
- [ ] Export and restore a backup and confirm pet name, XP, level and accessory return.

## Responsive and accessibility

- [ ] Test 320 px, 375 px, tablet and desktop layouts with no horizontal overflow.
- [ ] Test both light and dark themes.
- [ ] Enable reduced motion and confirm pet animation is disabled.
- [ ] Confirm pet controls work with keyboard focus and have accessible names.

## 3.0.0
- Run npm run check. Open Today at 320px and desktop widths. Check light and dark modes, cached shell, task completion and an egg after reload.
- With two consenting test accounts, accept a friend request, change cover and Pet visibility, post a photo, react, comment and finish a challenge. Confirm access stops when friendship ends.
- Invite and accept each game mode. Verify turns, draws, wins and a multi-round cup. Repeat a season claim and verify the wallet counts it once.
- Ask AI about a nonpersonal lesson photo. Test /task tomorrow 13:00 Read and cancel the draft.
- On the installed iPhone app sign in, enable push via the bell, use Test, then close the app and verify a message, call and scheduled class. Check scheduled workflow runs. Confirm unsubscribe and logout stop delivery.
- Production uses Web Push via /api/push, a private Vercel Blob store and production-only TEMUUL_PUSH_KEYS. The public key must match world.js. The GitHub workflow authenticates using OIDC. It checks hourly as a fallback. Vercel Queues handle the next scheduled wake-up and the device-specific 20-second closed-app test. The client refreshes up to 200 reminders over a rolling 14-day window. No Firebase Functions deployment is needed.
