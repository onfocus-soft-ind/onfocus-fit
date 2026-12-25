import type { CollectionConfig } from 'payload'
import { isAdmin } from '../../access'
import { sendPushToClients } from '../../modules/notifications/server'

/**
 * Messages from the coach: motivation, reminders, guidance. Shown in the
 * trainee app and pushed to devices that enabled notifications.
 * Empty `client` = broadcast to every active trainee.
 */
export const CoachMessages: CollectionConfig = {
  slug: 'coach-messages',
  admin: {
    hideAPIURL: true,
    hidden: true,
    useAsTitle: 'text',
    defaultColumns: ['text', 'client', 'kind', 'createdAt'],
    group: 'Coaching',
    description: 'Send motivation or guidance. Leave "Trainee" empty to message everyone.',
  },
  access: {
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
    read: ({ req: { user } }) => {
      if (user?.collection === 'users') return true
      if (user?.collection === 'clients') {
        return { or: [{ client: { equals: user.id } }, { client: { exists: false } }] }
      }
      return false
    },
  },
  hooks: {
    afterChange: [
      async ({ doc, operation, req }) => {
        if (operation !== 'create' || doc.kind === 'reminder') return
        const clientId = typeof doc.client === 'object' ? doc.client?.id : doc.client
        await sendPushToClients(req.payload, clientId ? [clientId] : null, {
          title: doc.kind === 'guidance' ? 'Note from your coach' : 'Your coach says 💪',
          body: doc.text,
          url: '/rewards',
        })
      },
    ],
  },
  fields: [
    { name: 'client', type: 'relationship', relationTo: 'clients', label: 'Trainee (empty = everyone)', index: true },
    {
      name: 'kind',
      type: 'select',
      defaultValue: 'motivation',
      options: [
        { label: 'Motivation', value: 'motivation' },
        { label: 'Guidance', value: 'guidance' },
        { label: 'Reminder', value: 'reminder' },
      ],
    },
    { name: 'text', type: 'textarea', required: true, maxLength: 500, label: 'Message' },
  ],
}
