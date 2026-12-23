import type { CollectionConfig } from 'payload'
import { adminOrOwnByClient } from '../../access'
import { assertDeletableOwnSession, assertWritableOwnSession } from '../shared/log-integrity'

export const ExerciseLogs: CollectionConfig = {
  slug: 'exercise-logs',
  admin: {
    hideAPIURL: true,
    hidden: true,
    useAsTitle: 'id',
    defaultColumns: ['exerciseRow', 'session', 'client'],
    group: 'Training log',
  },
  // One note per exercise per session.
  indexes: [
    {
      fields: ['session', 'exerciseRow'],
      unique: true,
    },
  ],
  access: {
    create: ({ req: { user } }) => Boolean(user),
    // V1: share-token read access removed — logs are strictly coach or owner.
    read: adminOrOwnByClient,
    update: adminOrOwnByClient,
    delete: adminOrOwnByClient,
  },
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        const doc = await req.payload.findByID({ collection: 'exercise-logs', id, depth: 0, req })
        const sessionId = typeof doc.session === 'object' ? doc.session?.id : doc.session
        await assertDeletableOwnSession(req, sessionId)
      },
    ],
    beforeValidate: [
      async ({ data, originalDoc, req }) => {
        if (!data) return data
        await assertWritableOwnSession(req, data.session ?? originalDoc?.session)
        return data
      },
    ],
    beforeChange: [
      ({ data, req }) => {
        if (req.user?.collection === 'clients') {
          data.client = req.user.id
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'session',
      type: 'relationship',
      relationTo: 'workout-logs',
      required: true,
      label: 'Session',
    },
    {
      name: 'client',
      type: 'relationship',
      relationTo: 'clients',
      label: 'Client',
      defaultValue: ({ user }) => (user?.collection === 'clients' ? user.id : undefined),
    },
    {
      name: 'exercise',
      type: 'relationship',
      relationTo: 'exercises',
      label: 'Exercise (catalog)',
    },
    {
      name: 'exerciseName',
      type: 'text',
      label: 'Exercise (name, snapshot)',
    },
    {
      name: 'exerciseRow',
      type: 'relationship',
      relationTo: 'workout-exercise-rows',
      required: true,
      label: 'Exercise row in workout',
    },
    {
      name: 'roundLog',
      type: 'relationship',
      relationTo: 'round-logs',
      label: 'Round',
      admin: { readOnly: true },
    },
    {
      name: 'note',
      type: 'textarea',
      label: 'Note',
    },
  ],
}
