import { useData } from './DataProvider';
import { newId } from './storage';
import type { Task } from './types';
import { nextOccurrence } from '../lib/habits';

/** Marks a task done or not done. A repeating task adds its next copy when done. */
export function useToggleTask(): (task: Task) => void {
  const { data, upsert } = useData();
  return (task) => {
    const done = !task.done;
    upsert('tasks', { ...task, done, doneAt: done ? new Date().toISOString() : undefined });
    if (done) {
      const next = nextOccurrence(task, data.tasks, newId);
      if (next) upsert('tasks', next);
    }
  };
}
