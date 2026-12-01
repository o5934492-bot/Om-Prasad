import React, { useState } from 'react';
import { Calendar, CheckCircle2, Circle, Plus, Trash2, Bell } from 'lucide-react';
import type { FarmTask, TaskStage } from '../../types/agri';
import { apiFetch } from '../../utils/apiClient';

interface CalendarTasksViewProps {
  tasks: FarmTask[];
  onAddTask: (task: FarmTask) => void;
  onToggleTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
}

const STAGES: TaskStage[] = [
  'Land preparation',
  'Seed selection',
  'Sowing',
  'Germination',
  'Irrigation',
  'Fertilizer application',
  'Pest monitoring',
  'Weed management',
  'Harvesting',
  'Post-harvest management',
];

export const CalendarTasksView: React.FC<CalendarTasksViewProps> = ({
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
}) => {
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [form, setForm] = useState({
    title: '',
    crop: 'Wheat',
    fieldName: 'North Canal Plot',
    stage: 'Irrigation' as TaskStage,
    dueDate: new Date().toISOString().slice(0, 10),
    reminderEnabled: true,
    notes: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Please enter a task title.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (navigator.onLine) {
        const res = await apiFetch<{ item: FarmTask }>('/api/tasks', {
          method: 'POST',
          body: JSON.stringify({ ...form, completed: false }),
        });
        onAddTask(res.item);
      } else {
        // Offline local queued task
        onAddTask({
          id: `offline-tsk-${Date.now()}`,
          userId: 'local',
          ...form,
          completed: false,
          offlinePendingSync: true,
        });
      }
      setForm((p) => ({ ...p, title: '', notes: '' }));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const filtered = tasks.filter((t) =>
    filter === 'pending' ? !t.completed : filter === 'completed' ? t.completed : true,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Crop Calendar & Farm Tasks</h1>
          <p className="text-sm text-[#27332C]/75">
            Plan activities across all 10 crop lifecycle stages. Offline task additions queue and sync automatically.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#DCE8D5]/60 p-1">
          {(['all', 'pending', 'completed'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                filter === f ? 'bg-white text-[#1F4D3A] shadow-sm' : 'text-[#27332C]/75'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Schedule Farm Activity</h2>
          {error && <p className="text-xs text-[#C9784A]">{error}</p>}

          <div className="space-y-3 text-xs">
            <div>
              <label htmlFor="tsk-title" className="block font-semibold text-[#1F4D3A] mb-1">
                Activity Title
              </label>
              <input
                id="tsk-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Apply second urea split after irrigation"
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Crop</label>
                <input
                  type="text"
                  value={form.crop}
                  onChange={(e) => setForm((p) => ({ ...p, crop: e.target.value }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Field</label>
                <input
                  type="text"
                  value={form.fieldName}
                  onChange={(e) => setForm((p) => ({ ...p, fieldName: e.target.value }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Lifecycle Stage</label>
                <select
                  value={form.stage}
                  onChange={(e) => setForm((p) => ({ ...p, stage: e.target.value as TaskStage }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                >
                  {STAGES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Due Date</label>
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[#1F4D3A] cursor-pointer">
              <input
                type="checkbox"
                checked={form.reminderEnabled}
                onChange={(e) => setForm((p) => ({ ...p, reminderEnabled: e.target.checked }))}
                className="rounded border-[#1F4D3A]/30"
              />
              <span>Enable dashboard reminder</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1F4D3A] py-2.5 text-sm font-semibold text-white hover:bg-[#163829] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Adding...' : 'Add Farm Task'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-4 h-4 text-[#1F4D3A]" />
            <h2 className="font-display text-lg font-bold text-[#1F4D3A]">
              Scheduled Activities ({filtered.length})
            </h2>
          </div>

          {filtered.length === 0 ? (
            <p className="text-sm text-[#27332C]/70 py-6">No tasks match this filter.</p>
          ) : (
            <ul className="divide-y divide-[#1F4D3A]/10">
              {filtered.map((task) => (
                <li key={task.id} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={`Toggle ${task.title}`}
                      className="mt-0.5 text-[#1F4D3A] cursor-pointer"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="w-5 h-5 text-[#6DAB72]" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#1F4D3A]/45" />
                      )}
                    </button>
                    <div>
                      <p className={`text-sm font-semibold ${task.completed ? 'line-through text-[#27332C]/50' : 'text-[#1F4D3A]'}`}>
                        {task.title}
                      </p>
                      <p className="text-xs text-[#8B674A]">
                        {task.crop} · {task.fieldName} · {task.stage} · Due {task.dueDate}
                        {task.offlinePendingSync ? ' · Pending sync' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {task.reminderEnabled && <Bell className="w-3.5 h-3.5 text-[#6DAB72]" />}
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`Delete task ${task.title}`}
                      className="p-1.5 text-[#27332C]/55 hover:text-[#C9784A] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
