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
  { label: "Explain like I'm 5", prompt: 'Explain the following concept in simple terms that a 5-year-old could understand: ' },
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
    features: ['100 AI credits/month', '5 Projects', 'Basic AI models', '1 GB storage', 'Community support'],
  },
  pro: {
    name: 'Pro',
    price: '$29',
    period: '/month',
    credits: 5000,
    features: ['5,000 AI credits/month', 'Unlimited Projects', 'All AI models', '50 GB storage', 'Priority support', 'API access', 'Custom agents'],
  },
  business: {
    name: 'Business',
    price: '$99',
    period: '/month',
    credits: 25000,
    features: ['25,000 AI credits/month', 'Unlimited Projects', 'All AI models', '500 GB storage', 'Priority support', 'API access', 'Custom agents', 'Team collaboration', 'Advanced analytics', 'SSO/SAML'],
  },
  enterprise: {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    credits: -1,
    features: ['Unlimited credits', 'Unlimited everything', 'All AI models', 'Unlimited storage', 'Dedicated support', 'API access', 'Custom agents', 'Team collaboration', 'Advanced analytics', 'SSO/SAML', 'SLA guarantee', 'Custom integrations'],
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
  id: 'featured-super-agent', name: 'Nova Super Agent',
  description: 'The ultimate multi-purpose AI agent for research, writing, coding, and data analysis.',
  author: 'Nova Team', rating: 4.9, installCount: 12847, category: 'Agents', icon: 'Sparkles', installed: false, price: 0,
};

export const FAQ_ITEMS = [
  { category: 'Account', items: [
    { question: 'How do I reset my password?', answer: 'Go to Settings and click "Change Password". Enter your current password and set a new one. You will receive a confirmation email.' },
    { question: 'How do I delete my account?', answer: 'Navigate to Settings > Danger Zone and click "Delete Account". This action is permanent and will remove all your data.' },
    { question: 'Can I change my email address?', answer: 'Currently, email changes require contacting support. Go to Settings > Support to submit a request.' },
  ]},
  { category: 'Billing', items: [
    { question: 'How do credits work?', answer: 'Credits are consumed when you use AI features: 1 credit per chat message, 5 per image generation, 2 per document generation, 3 per research query.' },
    { question: 'Can I get a refund?', answer: 'We offer a 14-day money-back guarantee for paid plans. Contact support within 14 days of purchase for a full refund.' },
    { question: 'What happens when I run out of credits?', answer: 'You can continue using free features or upgrade your plan for more credits. We will notify you when you are running low.' },
  ]},
  { category: 'Features', items: [
    { question: 'Which AI models are available?', answer: 'We support GPT-4o, Claude Sonnet 4, Gemini 2.5 Pro, Llama 4, DeepSeek V3, and more. Availability depends on your plan.' },
    { question: 'Can I create custom AI agents?', answer: 'Yes! Pro and above plans can create custom agents with custom instructions, model selection, and temperature settings.' },
    { question: 'How does the Knowledge Base work?', answer: 'Upload documents (PDF, TXT, MD, CSV) and the AI will use them as context when answering your questions in the Knowledge Base chat.' },
  ]},
  { category: 'Technical', items: [
    { question: 'Is there an API?', answer: 'Yes! Pro and above plans get API access. Go to API Keys in the sidebar to create and manage your keys.' },
    { question: 'What browsers are supported?', answer: 'Nova AI Workspace supports all modern browsers: Chrome, Firefox, Safari, and Edge (latest two versions).' },
    { question: 'How is my data stored?', answer: 'All data is encrypted at rest and in transit. We use industry-standard security practices and never share your data with third parties.' },
  ]},
];

export const AGENT_TEMPLATES = [
  { id: 'research-assistant', name: 'Research Assistant', description: 'Deep research and analysis on any topic', instructions: 'You are a research assistant. Help users research topics thoroughly. Provide well-structured, fact-based responses with sources when possible.', model: 'anthropic/claude-sonnet-4', avatarColor: '#06b6d4' },
  { id: 'code-reviewer', name: 'Code Reviewer', description: 'Reviews code for bugs and best practices', instructions: 'You are a senior code reviewer. Analyze code for bugs, performance issues, security vulnerabilities, and adherence to best practices. Provide specific, actionable feedback.', model: 'anthropic/claude-sonnet-4', avatarColor: '#8b5cf6' },
  { id: 'content-writer', name: 'Content Writer', description: 'Creates engaging content for any purpose', instructions: 'You are a professional content writer. Create engaging, well-structured content tailored to the user\'s needs. Adapt tone, style, and format as requested.', model: 'openai/gpt-4o', avatarColor: '#f59e0b' },
  { id: 'data-analyst', name: 'Data Analyst', description: 'Analyzes data and generates insights', instructions: 'You are a data analyst. Help users understand their data, identify patterns, and generate actionable insights. Provide clear visualizations descriptions.', model: 'openai/gpt-4o', avatarColor: '#10b981' },
  { id: 'support-bot', name: 'Customer Support Bot', description: 'Handles customer support queries', instructions: 'You are a helpful customer support assistant. Be empathetic, clear, and solution-oriented. Escalate complex issues and provide step-by-step guidance.', model: 'openai/gpt-4o-mini', avatarColor: '#ec4899' },
  { id: 'translator', name: 'Translator', description: 'Translates text between languages', instructions: 'You are a professional translator. Translate text accurately while preserving tone, context, and cultural nuances. Offer alternatives when appropriate.', model: 'openai/gpt-4o-mini', avatarColor: '#0ea5e9' },
];

export const DOCUMENT_TEMPLATES = [
  { id: 'blog-post', name: 'Blog Post', description: 'Engaging blog article with structure', type: 'blog', icon: 'PenLine', content: '# [Post Title]\n\nWrite an engaging introduction here...\n\n## Key Points\n\n- Point one\n- Point two\n- Point three\n\n## Detailed Analysis\n\nExpand on your key points here.\n\n## Conclusion\n\nWrap up with a strong closing thought and call to action.' },
  { id: 'meeting-notes', name: 'Meeting Notes', description: 'Structured meeting documentation', type: 'article', icon: 'ClipboardList', content: '# Meeting Notes\n\n**Date:** [Date]\n**Attendees:** [Names]\n**Objective:** [Purpose]\n\n---\n\n## Agenda\n1. Item one\n2. Item two\n3. Item three\n\n## Discussion Notes\n\n### Item 1: [Title]\n- Key discussion points\n- Decisions made\n\n### Item 2: [Title]\n- Key discussion points\n- Decisions made\n\n## Action Items\n| Task | Owner | Due Date | Status |\n|------|-------|----------|--------|\n| | | | |' },
  { id: 'technical-spec', name: 'Technical Spec', description: 'Detailed technical specification', type: 'report', icon: 'Code', content: '# Technical Specification\n\n## Overview\n\n## Requirements\n\n### Functional Requirements\n- FR-1: \n- FR-2: \n\n### Non-Functional Requirements\n- NFR-1: \n- NFR-2: \n\n## Architecture\n\n## API Design\n\n## Data Models\n\n## Testing Strategy' },
  { id: 'project-brief', name: 'Project Brief', description: 'Clear project definition and scope', type: 'proposal', icon: 'Briefcase', content: '# Project Brief\n\n## Project Name\n\n## Background\n\n## Objectives\n1. \n2. \n3. \n\n## Scope\n\n### In Scope\n- \n- \n\n### Out of Scope\n- \n- \n\n## Timeline\n\n## Budget\n\n## Success Metrics' },
  { id: 'product-requirements', name: 'Product Requirements', description: 'Comprehensive PRD document', type: 'report', icon: 'ScrollText', content: '# Product Requirements Document\n\n## 1. Introduction\n\n## 2. Problem Statement\n\n## 3. Target Users\n\n## 4. User Stories\n\n## 5. Functional Requirements\n\n## 6. Non-Functional Requirements\n\n## 7. Design Considerations\n\n## 8. Success Criteria\n\n## 9. Milestones' },
  { id: 'weekly-report', name: 'Weekly Report', description: 'Team or personal weekly summary', type: 'report', icon: 'BarChart3', content: '# Weekly Report\n\n**Week of:** [Date Range]\n**Author:** [Name]\n\n---\n\n## Summary\n\n## Accomplishments\n- \n- \n\n## In Progress\n- \n- \n\n## Blockers\n- \n\n## Next Week\'s Goals\n- \n- \n\n## Metrics\n| Metric | Value | Change |' },
];
