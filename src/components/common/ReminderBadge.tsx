import type { ReminderStatus } from '../../types/models';

export function ReminderBadge({ status }: { status: ReminderStatus }) {
  if (status === 'overdue') {
    return (
      <span className="inline-flex items-center rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
        Overdue
      </span>
    );
  }
  if (status === 'due_soon') {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
        Due Soon
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
      On Track
    </span>
  );
}
