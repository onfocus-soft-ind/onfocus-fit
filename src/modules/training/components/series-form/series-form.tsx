'use client'

import { useTranslations } from 'next-intl'
import React, { useCallback, useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { METRIC_FIELDS, type MetricField } from '@/modules/training/exercises'
import {
  BODYWEIGHT_FORM_FIELD,
  getMetricMinutesField,
  getMetricSecondsField,
  type MetricFormValues,
} from '@/modules/training/logs'
import { MetricFieldInput } from './components/metric-field-input'

const SET_TYPES = ['normal', 'warmup', 'drop', 'failure'] as const
const SET_TYPE_COLORS: Record<(typeof SET_TYPES)[number], string> = {
  normal: 'var(--color-ui-fg-muted)',
  warmup: 'var(--color-stat-amber)',
  drop: 'var(--color-stat-blue)',
  failure: 'var(--color-stat-red)',
}

const AUTOSAVE_DEBOUNCE_MS = 900

export function SeriesForm({
  fields,
  bilateral = false,
  initial,
  onSubmit,
  onAutosave,
  onCancel,
}: {
  fields: MetricField[]
  bilateral?: boolean
  initial: MetricFormValues
  onSubmit: (values: MetricFormValues) => Promise<void>
  /**
   * Debounced autosave while typing (same payload as onSubmit, but the form
   * stays open). The save target is idempotent, so repeated calls are safe.
   */
  onAutosave?: (values: MetricFormValues) => Promise<void>
  onCancel?: () => void
}) {
  const t = useTranslations('seriesForm')
  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<MetricFormValues>({ defaultValues: initial })

  const isBodyweight = useWatch({ control, name: BODYWEIGHT_FORM_FIELD }) === 'true'
  const setType = (useWatch({ control, name: 'setType' }) as string) || 'normal'
  const visibleFields = fields.filter((field) => !isBodyweight || !METRIC_FIELDS[field].bodyweightAffected)
  const hasBodyweightFields = fields.some((field) => METRIC_FIELDS[field].bodyweightAffected)
  const toggleBodyweight = useCallback(() => {
    setValue(BODYWEIGHT_FORM_FIELD, isBodyweight ? 'false' : 'true')
    if (!isBodyweight) {
      setValue('weightLeft', '')
      setValue('weightRight', '')
    }
  }, [isBodyweight, setValue])

  const validateAtLeastOne = () => {
    const values = getValues()
    const filled = fields.some((field) => {
      const meta = METRIC_FIELDS[field]
      if (meta.composite === 'duration') {
        return (values[getMetricMinutesField(field)] ?? '').trim() !== '' || (values[getMetricSecondsField(field)] ?? '').trim() !== ''
      }
      return (values[field] ?? '').trim() !== ''
    })
    return filled || t('atLeastOneValue')
  }

  // Debounced autosave: any change persists after a short pause, without
  // closing the form. Skips until at least one metric has a value.
  const watchedValues = useWatch({ control })
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isFirstWatch = useRef(true)
  useEffect(() => {
    if (!onAutosave) return
    if (isFirstWatch.current) {
      isFirstWatch.current = false
      return
    }
    if (validateAtLeastOne() !== true) return
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current)
    autosaveTimer.current = setTimeout(() => {
      void onAutosave(getValues())
    }, AUTOSAVE_DEBOUNCE_MS)
    return () => {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(watchedValues)])

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    // Cancel any pending autosave — the explicit save supersedes it.
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current)
    void handleSubmit(async (data) => {
      await onSubmit(data)
    })(event)
  }

  const firstField = visibleFields[0]

  return (
    <form className="mt-1.5 flex flex-col gap-2" onSubmit={submit} noValidate>
      <div className="flex flex-wrap gap-1">
        {SET_TYPES.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setValue('setType', option)}
            className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider transition-colors"
            style={
              setType === option
                ? {
                    borderColor: SET_TYPE_COLORS[option],
                    color: SET_TYPE_COLORS[option],
                    background: `color-mix(in srgb, ${SET_TYPE_COLORS[option]} 10%, transparent)`,
                  }
                : { borderColor: 'var(--color-ui-border-base)', color: 'var(--color-ui-fg-muted)' }
            }
          >
            {t(`setType_${option}`)}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {visibleFields.map((field, index) => (
          <MetricFieldInput
            key={field}
            field={field}
            bilateral={bilateral}
            isFirst={field === firstField}
            autoFocus={index === 0}
            register={register}
            control={control}
            validate={validateAtLeastOne}
          />
        ))}
        {hasBodyweightFields && (
          <Button size="sm" variant="secondary" type="button" onClick={toggleBodyweight}>
            {isBodyweight ? t('bodyweightActive') : 'Bodyweight'}
          </Button>
        )}
      </div>

      <Field label={t('note')}>
        <Input className="w-full" type="text" placeholder={t('notePlaceholder')} {...register('note')} />
      </Field>

      <div className="flex items-center gap-1.5">
        <Button size="sm" type="submit" disabled={isSubmitting}>
          {isSubmitting ? '…' : t('save')}
        </Button>
        {onCancel && (
          <Button size="sm" variant="secondary" type="button" onClick={onCancel} aria-label={t('cancel')}>
            <X size={13} strokeWidth={2.5} />
          </Button>
        )}
      </div>

      {errors[firstField]?.message && (
        <Alert className="w-full">{errors[firstField]!.message as string}</Alert>
      )}
    </form>
  )
}
