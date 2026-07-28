export const APP_NAME = 'Nova AI Workspace';
export const APP_TAGLINE = 'One Workspace. Unlimited AI.';

export const SIDEBAR_SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard' },
  { id: 'chat', label: 'AI Chat', icon: 'MessageSquare' },
  { id: 'projects', label: 'Projects', icon: 'FolderKanban' },
  { id: 'documents', label: 'Documents', icon: 'FileText' },
  { id: 'research', label: 'Research', icon: 'Search' },
  { id: 'knowledge', label: 'Knowledge Base', icon: 'Brain' },
  { id: 'images', label: 'Image Studio', icon: 'Image' },
  { id: 'videos', label: 'Video Studio', icon: 'Video' },
  { id: 'agents', label: 'AI Agents', icon: 'Bot' },
  { id: 'workflows', label: 'Workflows', icon: 'Workflow' },
  { id: 'marketplace', label: 'Marketplace', icon: 'Store' },
] as const;

export const BOTTOM_SECTIONS = [
  { id: 'billing', label: 'Billing', icon: 'CreditCard' },
  { id: 'api-keys', label: 'API Keys', icon: 'Key' },
  { id: 'settings', label: 'Settings', icon: 'Settings' },
  { id: 'support', label: 'Support', icon: 'HelpCircle' },
] as const;

export const CHAT_TEMPLATES = [
  { label: 'Help me write', prompt: 'Help me write a professional and engaging ' },
  { label: 'Explain like I\'m 5', prompt: 'Explain the following concept in simple terms that a 5-year-old could understand: ' },
  { label: 'Summarize this', prompt: 'Provide a concise summary of the following text: ' },
  { label: 'Code review', prompt: 'Review the following code for bugs, performance issues, and best practices: ' },
  { label: 'Translate to', prompt: 'Translate the following text to ' },
  { label: 'Brainstorm ideas', prompt: 'Brainstorm creative ideas for: ' },
];

export const PLAN_DETAILS = {
  free: {
    name: 'Free',
    price: '$0',
    period: '/forever',
    credits: 100,
    features: [
      '100 AI credits/month',
      '5 Projects',
      'Basic AI models',
      '1 GB storage',
      'Community support',
    ],
  },
  pro: {
    name: 'Pro',
    price: '$29',
    period: '/month',
    credits: 5000,
    features: [
      '5,000 AI credits/month',
      'Unlimited Projects',
      'All AI models',
      '50 GB storage',
      'Priority support',
      'API access',
      'Custom agents',
    ],
  },
  business: {
    name: 'Business',
    price: '$99',
    period: '/month',
    credits: 25000,
    features: [
      '25,000 AI credits/month',
      'Unlimited Projects',
      'All AI models',
      '500 GB storage',
      'Priority support',
      'API access',
      'Custom agents',
      'Team collaboration',
      'Advanced analytics',
      'SSO/SAML',
    ],
  },
  enterprise: {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    credits: -1,
    features: [
      'Unlimited credits',
      'Unlimited everything',
      'All AI models',
      'Unlimited storage',
      'Dedicated support',
      'API access',
      'Custom agents',
      'Team collaboration',
      'Advanced analytics',
      'SSO/SAML',
      'SLA guarantee',
      'Custom integrations',
    ],
  },
} as const;
