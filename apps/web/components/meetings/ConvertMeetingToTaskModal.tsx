'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  useConvertMeetingToTask,
  getMeetingErrorInfo,
  type Meeting,
} from '@/hooks/useMeetings';
import { useAgents } from '@/hooks/useAgents';

const convertSchema = z.object({
  title: z
    .string()
    .min(3, 'Title must be at least 3 characters')
    .max(200, 'Title cannot exceed 200 characters'),
  description: z.string().max(10000, 'Description cannot exceed 10000 characters').optional(),
  budget: z.coerce.number().min(5, 'Minimum budget is €5.00 EUR'),
  assignedAgentId: z.string().optional(),
  dueDate: z.string().optional(),
  centralProjectId: z.string().optional(),
});

type FormInputValues = z.input<typeof convertSchema>;
type FormValues = z.output<typeof convertSchema>;

interface ConvertMeetingToTaskModalProps {
  meeting: Meeting | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (createdTaskId: string) => void;
}

export default function ConvertMeetingToTaskModal({
  meeting,
  isOpen,
  onClose,
  onSuccess,
}: ConvertMeetingToTaskModalProps) {
  const { data: agents = [] } = useAgents();
  const convertMutation = useConvertMeetingToTask();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormInputValues, unknown, FormValues>({
    resolver: zodResolver(convertSchema),
    defaultValues: {
      title: '',
      description: '',
      budget: 50,
      assignedAgentId: '',
      dueDate: '',
      centralProjectId: '',
    },
  });

  useEffect(() => {
    if (meeting && isOpen) {
      setErrorMessage(null);
      setValue('title', `Action Items: ${meeting.title}`.slice(0, 200));
      setValue(
        'description',
        meeting.description ||
          `Agreed actions and deliverables resulting from the meeting "${meeting.title}".`,
      );
      setValue('budget', 50);
      setValue('assignedAgentId', '');
      setValue('dueDate', '');
      setValue('centralProjectId', '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meeting?.id, isOpen]);

  if (!isOpen || !meeting) return null;

  const handleFormSubmit = async (values: FormValues) => {
    setErrorMessage(null);
    try {
      const result = await convertMutation.mutateAsync({
        id: meeting.id,
        input: {
          title: values.title.trim(),
          description: values.description?.trim() || undefined,
          budget: values.budget,
          assignedAgentId: values.assignedAgentId || undefined,
          dueDate: values.dueDate ? new Date(values.dueDate).toISOString() : undefined,
          centralProjectId: values.centralProjectId?.trim() || undefined,
        },
      });
      reset();
      onSuccess?.(result.task.id);
      onClose();
    } catch (err) {
      setErrorMessage(getMeetingErrorInfo(err).message || 'Failed to convert meeting into a task.');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative my-auto flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl max-h-[92vh]">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-slate-50/60 px-5 py-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
              Follow-up work
            </span>
            <h2 className="mt-0.5 text-base font-bold text-slate-900 sm:text-lg">
              Convert Meeting to Task
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        <form
          onSubmit={handleSubmit(handleFormSubmit)}
          className="space-y-4 overflow-y-auto p-5 text-xs sm:text-sm"
        >
          {errorMessage && (
            <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-red-900">
              <span className="material-symbols-outlined mt-0.5 shrink-0 text-base text-red-700">
                error
              </span>
              <p className="text-xs leading-relaxed">{errorMessage}</p>
            </div>
          )}

          <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs text-blue-900">
            <p className="font-semibold text-blue-950">Converting Meeting</p>
            <p className="mt-0.5 text-blue-800">
              This creates a billable deliverable task linked to client business{' '}
              <span className="font-semibold">
                {meeting.business?.businessName || meeting.business?.id}
              </span>
              .
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Task Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-xs text-slate-900 outline-none transition-all sm:text-sm ${
                errors.title ? 'border-red-300 focus:border-red-500' : 'border-slate-200 focus:border-blue-600'
              }`}
              {...register('title')}
            />
            {errors.title && (
              <p className="text-[11px] font-medium text-red-600">{errors.title.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Task Deliverable Brief{' '}
              <span className="font-normal text-slate-400">(Optional)</span>
            </label>
            <textarea
              rows={4}
              className={`w-full rounded-xl border px-3.5 py-2.5 text-xs text-slate-900 outline-none transition-all sm:text-sm ${
                errors.description
                  ? 'border-red-300 focus:border-red-500'
                  : 'border-slate-200 focus:border-blue-600'
              }`}
              {...register('description')}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Fixed Budget (EUR €) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="5"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-xs text-slate-900 outline-none transition-all sm:text-sm ${
                  errors.budget ? 'border-red-300 focus:border-red-500' : 'border-slate-200 focus:border-blue-600'
                }`}
                {...register('budget')}
              />
              {errors.budget && (
                <p className="text-[11px] font-medium text-red-600">{errors.budget.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Due Date
              </label>
              <input
                type="date"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none transition-all focus:border-blue-600 sm:text-sm"
                {...register('dueDate')}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Assign Field Agent{' '}
              <span className="font-normal text-slate-400">(Optional)</span>
            </label>
            <select
              className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none transition-all focus:border-blue-600 sm:text-sm"
              {...register('assignedAgentId')}
            >
              <option value="">Leave unassigned (Open Task Queue)</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                  {agent.skills?.length ? ` · ${agent.skills.slice(0, 2).join(', ')}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Central Hub Project ID{' '}
              <span className="font-normal text-slate-400">(Optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. project-uuid-from-central-hub"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 outline-none transition-all focus:border-blue-600 sm:text-sm"
              {...register('centralProjectId')}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={convertMutation.isPending}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={convertMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-blue-700 disabled:opacity-50"
            >
              {convertMutation.isPending ? (
                <>
                  <span className="material-symbols-outlined !text-sm animate-spin">
                    progress_activity
                  </span>
                  Converting…
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined !text-sm">
                    assignment_turned_in
                  </span>
                  Create Billable Task
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
