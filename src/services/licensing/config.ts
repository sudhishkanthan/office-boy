import type { SubscriptionPlan } from './types';

// Configurable pricing and payment details for testing/production
export const LICENSING_CONFIG = {
  offlineGraceHours: 24,
  reviewerEmails: ['guest.reviewer@officeboy.nexus', 'guest.runner@officeboy.nexus'],
  upiId: 'sudhishkenth-1@okaxis',
  payeeName: 'Office Boy Licensing',
  superAdmins: [
    'sudhishkenth@gmail.com',
    'nasasabraish@gmail.com'
  ],
  plans: [
    {
      id: 'demo',
      name: 'Free Demo Plan',
      price: 0,
      durationLabel: 'Free / Reviewer Access',
      durationDays: -1
    },
    {
      id: 'yearly',
      name: 'Yearly Plan',
      price: 10, // Testing Price (configurable)
      durationLabel: '1 Year',
      durationDays: 365
    },
    {
      id: 'lifetime',
      name: 'Lifetime Plan',
      price: 20, // Testing Price (configurable)
      durationLabel: 'Lifetime',
      durationDays: -1
    }
  ] as SubscriptionPlan[]
};
