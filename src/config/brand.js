export const BRAND = {
  companyName: 'Liberating Solution',
  serviceName: 'SocialPulse · LinkedIn Publisher',
  websiteUrl: 'https://www.liberatingsolution.com/',
  logoWhitePath: '/liberating-logo-white.png',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  version: 'v1.0.0',
};

export const POST_STATUS = {
  scheduled: {
    label: 'Scheduled',
    description: 'Queued in database for worker dispatch',
    tone: 'scheduled',
  },
  processing: {
    label: 'Processing',
    description: 'Worker acquired lock and is publishing to LinkedIn',
    tone: 'processing',
  },
  published: {
    label: 'Published',
    description: 'Successfully published to LinkedIn feed',
    tone: 'published',
  },
  failed: {
    label: 'Failed',
    description: 'Max retries exhausted or permanent API error',
    tone: 'failed',
  },
};

export const RETRY_POLICY = {
  maxAttempts: 5,
  backoffSeconds: [5, 10, 20, 40],
};

