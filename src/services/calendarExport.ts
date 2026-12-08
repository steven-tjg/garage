import type { ComputedReminder } from '../types/models';
import { addDaysToDateStr, toDateInputValue } from '../utils/format';

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsDate(dateStr: string): string {
  return dateStr.slice(0, 10).replace(/-/g, '');
}

function formatIcsTimestamp(date: Date = new Date()): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

export function buildReminderIcs(reminder: ComputedReminder, now: Date = new Date()): string {
  const targetDate = reminder.nextDate ?? reminder.estimatedDueDate ?? toDateInputValue(now);
  const dtStart = formatIcsDate(targetDate);
  const dtEnd = formatIcsDate(addDaysToDateStr(targetDate, 1));
  const summary = `${reminder.title} — ${reminder.vehicleName}`;
  const descParts = [reminder.subtitle];
  if (reminder.nextOdometer) {
    descParts.push(`Target odometer: ${reminder.nextOdometer.toLocaleString('id-ID')} km`);
  }
  if (!reminder.nextDate && reminder.estimatedDueDate) {
    descParts.push('Date estimated from recent driving pace.');
  }

  const isStnk = reminder.category === 'stnk_annual' || reminder.category === 'stnk_plate';
  const alarmTrigger = isStnk ? '-P14D' : '-P3D';

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Garage PWA//Vehicle Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${reminder.id}@garage-pwa`,
    `DTSTAMP:${formatIcsTimestamp(now)}`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descParts.join(' | '))}`,
    'BEGIN:VALARM',
    `TRIGGER:${alarmTrigger}`,
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(summary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

export function downloadReminderIcs(reminder: ComputedReminder): void {
  const ics = buildReminderIcs(reminder);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = `${reminder.vehicleName}-${reminder.title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.href = url;
  a.download = `${slug || 'garage-reminder'}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
