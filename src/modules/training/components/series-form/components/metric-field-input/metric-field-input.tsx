'use client'

import React from 'react'
import type { Control, RegisterOptions, UseFormRegister } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { Field } from '@/components/ui/field'
import { Input, Select } from '@/components/ui/input'
import { METRIC_FIELDS, type MetricField } from '@/modules/training/exercises'
import {
  getMetricMinutesField,
  getMetricSecondsField,
  getMetricUnitField,
  type MetricFormValues,
} from '@/modules/training/logs'

const BILATERAL_LABELS: Partial<Record<MetricField, string>> = {
  weightLeft: 'Weight (kg)',
  repsLeft: 'Reps',
}

export function MetricFieldInput({
  field,
  bilateral = false,
  isFirst,
  autoFocus,
  register,
  control,
  validate,
}: {
  field: MetricField
  /** Two-sided lift: one weight/reps pair, stored in the left fields. */
  bilateral?: boolean
  isFirst: boolean
  autoFocus: boolean
  register: UseFormRegister<MetricFormValues>
  control: Control<MetricFormValues>
  validate: () => true | string
}) {
  const meta = METRIC_FIELDS[field]
  const firstFieldOptions: RegisterOptions<MetricFormValues> = isFirst ? { validate } : {}

  if (meta.composite === 'duration') {
    const minutesField = getMetricMinutesField(field)
    const secondsField = getMetricSecondsField(field)
    return (
      <>
        <Field label="Duration (min)">
          <Input
            variant="compact"
            type="number"
            min={0}
            step={1}
            placeholder="min"
            autoFocus={autoFocus}
            {...register(minutesField, firstFieldOptions)}
          />
        </Field>
        <Field label="Duration (s)">
          <Input
            variant="compact"
            type="number"
            min={0}
            max={59}
            step={1}
            placeholder="s"
            {...register(secondsField)}
          />
        </Field>
      </>
    )
  }

  if (meta.units) {
    return (
      <Field label={(bilateral && BILATERAL_LABELS[field]) || meta.label}>
        <span className="inline-flex items-stretch gap-1">
          <Input
            variant="compact-unit"
            type="number"
            step="any"
            placeholder={bilateral && field === 'weightLeft' ? 'kg' : meta.placeholder}
            autoFocus={autoFocus}
            {...register(field, firstFieldOptions)}
          />
          <Controller
            name={getMetricUnitField(field)}
            control={control}
            defaultValue={meta.units.default}
            render={({ field: unitField }) => (
              <Select {...unitField}>
                {meta.units!.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            )}
          />
        </span>
      </Field>
    )
  }

  return (
    <Field label={(bilateral && BILATERAL_LABELS[field]) || meta.label}>
      <Input
        variant="compact"
        type={meta.numeric ? 'number' : 'text'}
        step={meta.numeric ? (meta.step ?? '0.5') : undefined}
        min={meta.numeric ? meta.min : undefined}
        max={meta.numeric ? meta.max : undefined}
        inputMode={meta.inputMode}
        placeholder={bilateral && field === 'weightLeft' ? 'kg' : meta.placeholder}
        autoFocus={autoFocus}
        {...register(field, firstFieldOptions)}
      />
    </Field>
  )
}
