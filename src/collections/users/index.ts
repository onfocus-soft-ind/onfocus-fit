import type { CollectionConfig } from 'payload'
import { isAdmin } from '../../access'
import { validatePassword } from '../../lib/validate-password'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Coach', plural: 'Coaches' },
  admin: {
    hideAPIURL: true,
    useAsTitle: 'email',
  },
  access: {
    // Coach/staff accounts are visible to staff only — without this, Payload's
    // default lets any authenticated client read coach emails via /api/users.
    create: isAdmin,
    read: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  auth: {
    tokenExpiration: 60 * 60 * 2, // 2h session
    maxLoginAttempts: 5,
    lockTime: 1000 * 60 * 10, // 10 min lockout after too many attempts
    cookies: {
      secure: process.env.NODE_ENV === 'production', // HTTPS-only cookie in prod
      sameSite: 'Lax',
    },
  },
  hooks: {
    beforeValidate: [validatePassword],
  },
  fields: [
    { name: 'name', type: 'text', label: 'Name' },
    { name: 'title', type: 'text', label: 'Title', admin: { description: 'e.g. Strength & conditioning coach' } },
    { name: 'phone', type: 'text', label: 'Phone (shown to trainees)' },
    { name: 'bio', type: 'textarea', label: 'About you', maxLength: 600 },
    // Small JPEG data URL (resized on the device) — no file storage needed on Vercel.
    { name: 'photo', type: 'text', admin: { hidden: true } },
  ],
  versions: false,
}
