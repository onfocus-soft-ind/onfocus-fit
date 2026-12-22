import type { CollectionConfig } from 'payload'
import { isAdmin } from '../../access'

/** Web Push subscriptions, one per trainee device. Written only via /api/push/subscribe. */
export const PushSubscriptions: CollectionConfig = {
  slug: 'push-subscriptions',
  admin: { group: 'Coaching', defaultColumns: ['client', 'createdAt'] },
  access: { create: isAdmin, read: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    { name: 'client', type: 'relationship', relationTo: 'clients', required: true, index: true },
    { name: 'endpoint', type: 'text', required: true, unique: true },
    { name: 'p256dh', type: 'text', required: true },
    { name: 'auth', type: 'text', required: true },
  ],
}
