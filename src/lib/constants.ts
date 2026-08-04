import { Layout, Info, Phone, CreditCard, PenLine, HelpCircle } from 'lucide-react';

export const APP_NAME = 'BusinessHub AI';
export const APP_TAGLINE = 'Build, Manage & Grow Your Business with AI';

export const SIDEBAR_SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard' },
  { id: 'conversations', label: 'Conversations', icon: 'Inbox' },
  { id: 'assistant', label: 'AI Employee', icon: 'Bot' },
  { id: 'businesses', label: 'Businesses', icon: 'Building2' },
  { id: 'pages', label: 'Websites', icon: 'Globe' },
  { id: 'knowledge', label: 'Knowledge Base', icon: 'BookOpen' },
  { id: 'media', label: 'Media Library', icon: 'Image' },
  { id: 'chatbots', label: 'AI Chatbots', icon: 'MessageSquareCode' },
] as const;

export const BOTTOM_SECTIONS = [
  { id: 'billing', label: 'Billing', icon: 'CreditCard' },
  { id: 'settings', label: 'Settings', icon: 'Settings' },
  { id: 'support', label: 'Support', icon: 'HelpCircle' },
] as const;

export const ADMIN_SECTIONS = [
  { id: 'platform-admin', label: 'Platform Admin', icon: 'ShieldCheck' },
] as const;

export const ASSISTANT_TEMPLATES = [
  { label: 'Help me write', prompt: 'Help me write a professional and engaging ' },
  { label: "Explain like I'm 5", prompt: 'Explain the following concept in simple terms that a 5-year-old could understand: ' },
  { label: 'Summarize this', prompt: 'Provide a concise summary of the following text: ' },
  { label: 'Code review', prompt: 'Review the following code for bugs, performance issues, and best practices: ' },
  { label: 'Translate to', prompt: 'Translate the following text to ' },
  { label: 'Brainstorm ideas', prompt: 'Brainstorm creative ideas for: ' },
];

/** @deprecated Use ASSISTANT_TEMPLATES instead. */
export const CHAT_TEMPLATES = ASSISTANT_TEMPLATES;

export const PLAN_DETAILS = {
  free: {
    name: 'Starter',
    price: '$0',
    period: '/forever',
    credits: 100,
    features: ['1 Business', '5 Website Pages', 'Basic AI models', '1 GB media storage', 'Community support'],
  },
  pro: {
    name: 'Business',
    price: '$49',
    period: '/month',
    credits: 5000,
    features: ['Unlimited Businesses', 'Unlimited Pages', 'All AI models', '50 GB media storage', 'Priority support', 'AI Chatbots', 'Custom domains'],
  },
  business: {
    name: 'Growth',
    price: '$149',
    period: '/month',
    credits: 25000,
    features: ['Unlimited Businesses', 'Unlimited Pages', 'All AI models', '500 GB media storage', 'Priority support', 'AI Chatbots', 'Custom domains', 'Team collaboration', 'Advanced analytics', 'Form builder'],
  },
  enterprise: {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    credits: -1,
    features: ['Unlimited everything', 'All AI models', 'Unlimited storage', 'Dedicated support', 'AI Chatbots', 'Custom domains', 'Team collaboration', 'Advanced analytics', 'Form builder', 'SLA guarantee', 'Custom integrations'],
  },
} as const;

export const WORKFLOW_TEMPLATES = [
  { id: 'content-pipeline', name: 'Content Pipeline', description: 'Research, draft, edit, and publish content automatically', nodeCount: 4, icon: 'FileText', category: 'Content' },
  { id: 'code-review', name: 'Code Review', description: 'Analyze pull requests, review code quality, and approve', nodeCount: 3, icon: 'Code', category: 'Development' },
  { id: 'data-analysis', name: 'Data Analysis', description: 'Ingest, clean, analyze data and generate reports', nodeCount: 4, icon: 'BarChart3', category: 'Analytics' },
  { id: 'customer-support', name: 'Customer Support', description: 'Classify, research, draft and respond to support tickets', nodeCount: 4, icon: 'Headphones', category: 'Support' },
  { id: 'email-campaign', name: 'Email Campaign', description: 'Generate, personalize, and schedule email campaigns', nodeCount: 3, icon: 'Mail', category: 'Marketing' },
];

export const MARKETPLACE_FEATURED = {
  id: 'featured-super-agent', name: 'BusinessHub Super Agent',
  description: 'The ultimate multi-purpose AI agent for business research, writing, coding, and data analysis.',
  author: 'BusinessHub Team', rating: 4.9, installCount: 12847, category: 'Agents', icon: 'Sparkles', installed: false, price: 0,
};

export const FAQ_ITEMS = [
  { category: 'Account', items: [
    { question: 'How do I reset my password?', answer: 'Go to Settings and click "Change Password". Enter your current password and set a new one. You will receive a confirmation email.' },
    { question: 'How do I delete my account?', answer: 'Navigate to Settings > Danger Zone and click "Delete Account". This action is permanent and will remove all your data.' },
    { question: 'Can I change my email address?', answer: 'Currently, email changes require contacting support. Go to Settings > Support to submit a request.' },
  ]},
  { category: 'Billing', items: [
    { question: 'How do credits work?', answer: 'Credits are consumed when you use AI features: 1 credit per assistant message, 5 per image generation, 2 per page generation, 3 per research query.' },
    { question: 'Can I get a refund?', answer: 'We offer a 14-day money-back guarantee for paid plans. Contact support within 14 days of purchase for a full refund.' },
    { question: 'What happens when I run out of credits?', answer: 'You can continue using free features or upgrade your plan for more credits. We will notify you when you are running low.' },
  ]},
  { category: 'Features', items: [
    { question: 'Which AI models are available?', answer: 'We support GPT-4o, Claude Sonnet 4, Gemini 2.5 Pro, Llama 4, DeepSeek V3, and more. Availability depends on your plan.' },
    { question: 'Can I create custom AI chatbots?', answer: 'Yes! Business plan and above can create custom chatbots with custom instructions, model selection, and temperature settings.' },
    { question: 'How does the Knowledge Base work?', answer: 'Upload documents (PDF, TXT, MD, CSV) and the AI will use them as context when answering your questions in the Knowledge Base chat.' },
  ]},
  { category: 'Technical', items: [
    { question: 'Is there an API?', answer: 'Yes! Business plan and above get API access. Contact support for API documentation.' },
    { question: 'What browsers are supported?', answer: 'BusinessHub AI supports all modern browsers: Chrome, Firefox, Safari, and Edge (latest two versions).' },
    { question: 'How is my data stored?', answer: 'All data is encrypted at rest and in transit. We use industry-standard security practices and never share your data with third parties.' },
  ]},
];

export const CHATBOT_TEMPLATES = [
  { id: 'research-assistant', name: 'Research Assistant', description: 'Deep research and analysis on any topic', instructions: 'You are a research assistant. Help users research topics thoroughly. Provide well-structured, fact-based responses with sources when possible.', model: 'anthropic/claude-sonnet-4', avatarColor: '#06b6d4' },
  { id: 'code-reviewer', name: 'Code Reviewer', description: 'Reviews code for bugs and best practices', instructions: 'You are a senior code reviewer. Analyze code for bugs, performance issues, security vulnerabilities, and adherence to best practices. Provide specific, actionable feedback.', model: 'anthropic/claude-sonnet-4', avatarColor: '#8b5cf6' },
  { id: 'content-writer', name: 'Content Writer', description: 'Creates engaging content for any purpose', instructions: 'You are a professional content writer. Create engaging, well-structured content tailored to the user\'s needs. Adapt tone, style, and format as requested.', model: 'openai/gpt-4o', avatarColor: '#f59e0b' },
  { id: 'data-analyst', name: 'Data Analyst', description: 'Analyzes data and generates insights', instructions: 'You are a data analyst. Help users understand their data, identify patterns, and generate actionable insights. Provide clear visualizations descriptions.', model: 'openai/gpt-4o', avatarColor: '#10b981' },
  { id: 'support-bot', name: 'Customer Support Bot', description: 'Handles customer support queries', instructions: 'You are a helpful customer support assistant. Be empathetic, clear, and solution-oriented. Escalate complex issues and provide step-by-step guidance.', model: 'openai/gpt-4o-mini', avatarColor: '#ec4899' },
  { id: 'translator', name: 'Translator', description: 'Translates text between languages', instructions: 'You are a professional translator. Translate text accurately while preserving tone, context, and cultural nuances. Offer alternatives when appropriate.', model: 'openai/gpt-4o-mini', avatarColor: '#0ea5e9' },
];

/** @deprecated Use CHATBOT_TEMPLATES instead. */
export const AGENT_TEMPLATES = CHATBOT_TEMPLATES;

export const PAGE_TEMPLATES = [
  { id: 'landing-page', name: 'Landing Page', description: 'High-converting landing page with hero, features, and CTA', type: 'landing', icon: Layout, color: 'text-emerald-500', content: '# Welcome to Your Business\n\nDescribe your business value proposition here...\n\n## Key Features\n\n- Feature one\n- Feature two\n- Feature three\n\n## Call to Action\n\nStart your journey today.' },
  { id: 'about-page', name: 'About Page', description: 'Tell your business story and mission', type: 'about', icon: Info, color: 'text-blue-500', content: '# About Us\n\n**Our Mission**\n\nDescribe your company mission here...\n\n## Our Story\n\nShare your founding story and journey.\n\n## Our Team\n\nIntroduce your team members.' },
  { id: 'contact-page', name: 'Contact Page', description: 'Contact information and form', type: 'contact', icon: Phone, color: 'text-amber-500', content: '# Contact Us\n\nWe\'d love to hear from you.\n\n## Get in Touch\n\n- **Email:** hello@yourbusiness.com\n- **Phone:** (555) 123-4567\n- **Address:** 123 Business St, City, State' },
  { id: 'pricing-page', name: 'Pricing Page', description: 'Display your pricing plans', type: 'pricing', icon: CreditCard, color: 'text-purple-500', content: '# Pricing\n\nChoose the plan that works for you.\n\n## Starter - Free\n- 1 Business\n- 5 Pages\n\n## Business - $49/mo\n- Unlimited Pages\n- AI Chatbots\n\n## Enterprise - Custom\n- Everything unlimited\n- Dedicated support' },
  { id: 'blog-post', name: 'Blog Post', description: 'Engaging blog article with structure', type: 'blog', icon: PenLine, color: 'text-orange-500', content: '# [Post Title]\n\nWrite an engaging introduction here...\n\n## Key Points\n\n- Point one\n- Point two\n- Point three\n\n## Conclusion\n\nWrap up with a strong closing thought and call to action.' },
  { id: 'faq-page', name: 'FAQ Page', description: 'Frequently asked questions page', type: 'faq', icon: HelpCircle, color: 'text-cyan-500', content: '# Frequently Asked Questions\n\n## General\n\n**Q: What is your product?**\nA: Describe your product here.\n\n**Q: How do I get started?**\nA: Sign up and follow the onboarding guide.' },
];

/** @deprecated Use PAGE_TEMPLATES instead. */
export const DOCUMENT_TEMPLATES = PAGE_TEMPLATES;
