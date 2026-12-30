/** The few things the web page asks the phone itself to do. */
import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { REMINDER_HOUR } from '../core/economy';

interface Phone {
  /** Lets the player choose where to write a file. */
  saveFile(options: { name: string; text: string }): Promise<{ saved: boolean }>;
  screenReader(): Promise<{ on: boolean }>;
}

const phone = registerPlugin<Phone>('Phone');
export const native = Capacitor.isNativePlatform();

export async function saveFile(name: string, text: string): Promise<boolean> {
  if (native) return (await phone.saveFile({ name, text })).saved;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return true;
}

export const screenReader = async () => (native ? (await phone.screenReader()).on : false);

/** What Android's back gesture does with nothing left to close: as Home does. */
export function leaveApp(): void {
  if (native) void App.minimizeApp();
}

const REMINDER = 1;

/**
 * Turns the daily notification on or off. Returns whether it is on. With `ask` false it never
 * brings up the phone's permission question.
 */
export async function setReminder(on: boolean, ask = true): Promise<boolean> {
  if (!native) return on;
  await LocalNotifications.cancel({ notifications: [{ id: REMINDER }] });
  if (!on) return false;
  const permission = ask ? LocalNotifications.requestPermissions() : LocalNotifications.checkPermissions();
  if ((await permission).display !== 'granted') return false;
  await LocalNotifications.schedule({
    notifications: [
      {
        id: REMINDER,
        title: 'Birchroll',
        body: "Today's goals are ready.",
        // Inexact is near enough and needs no alarm permission. Left out, the plugin asks for
        // exact timing and opens the phone's "Alarms & reminders" page.
        isExactNotification: false,
        schedule: { on: { hour: REMINDER_HOUR, minute: 0 }, allowWhileIdle: false },
      },
    ],
  });
  return true;
}
