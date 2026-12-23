import { APIError, type CollectionConfig } from 'payload'
import { isAdmin } from '../../access'

/**
 * Coach-marked attendance, one record per trainee per day.
 * Re-marking the same day updates the existing record (no duplicates).
 */
export const Attendance: CollectionConfig = {
  slug: 'attendance',
  labels: { singular: 'Attendance', plural: 'Attendance' },
  admin: {
    hideAPIURL: true,
    useAsTitle: 'day',
    defaultColumns: ['day', 'client', 'status', 'markedAt'],
    group: 'Coaching',
  },
  indexes: [{ fields: ['client', 'day'], unique: true }],
  access: {
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
    read: ({ req: { user } }) =>
      user?.collection === 'users' ? true : user?.collection === 'clients' ? { client: { equals: user.id } } : false,
  },
  hooks: {
    beforeChange: [
      ({ data }) => {
        if (data.day && !/^\d{4}-\d{2}-\d{2}$/.test(data.day)) throw new APIError('day must be YYYY-MM-DD', 400)
        data.markedAt = new Date().toISOString()
        return data
      },
    ],
  },
  fields: [
    { name: 'client', type: 'relationship', relationTo: 'clients', required: true, label: 'Trainee' },
    { name: 'day', type: 'text', required: true, label: 'Day (YYYY-MM-DD)' },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'present',
      options: [
        { label: 'Present', value: 'present' },
        { label: 'Late', value: 'late' },
        { label: 'Absent', value: 'absent' },
      ],
    },
    { name: 'markedAt', type: 'date', admin: { readOnly: true } },
  ],
}
