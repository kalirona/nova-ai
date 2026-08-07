import { db } from '@/lib/db';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface PlanFeature {
  key: string;
  label: string;
  value: string | number | boolean;
  type: 'text' | 'number' | 'boolean';
}

interface PlanLimitDef {
  resource: string;
  limitValue: number;
  label: string;
}

interface PlanFlagDef {
  featureKey: string;
  label: string;
  enabled: boolean;
}

interface PlanSeed {
  key: string;
  name: string;
  description: string;
  billingType: 'free' | 'subscription' | 'lifetime';
  sortOrder: number;
  isPopular: boolean;
  trialDays: number;
  monthlyPrice: number;
  annualPrice: number;
  annualSavings: number;
  monthlyCredits: number;
  oneTimeCredits: number;
  storageMb: number;
  allowedModelTypes: string[];
  allowedCapabilities: string[];
  limits: PlanLimitDef[];
  featureFlags: PlanFlagDef[];
  features: PlanFeature[];
  highlightedFeatures: string[];
}

// ---------------------------------------------------------------------------
// Plan definitions
// ---------------------------------------------------------------------------

const PLANS: PlanSeed[] = [
  // ---- Free (Starter) ----
  {
    key: 'free',
    name: 'Starter',
    description: 'Get started with AI-powered tools for free',
    billingType: 'free',
    sortOrder: 0,
    isPopular: false,
    trialDays: 0,
    monthlyPrice: 0,
    annualPrice: 0,
    annualSavings: 0,
    monthlyCredits: 100,
    oneTimeCredits: 100,
    storageMb: 1024,
    allowedModelTypes: [],
    allowedCapabilities: [],
    limits: [
      { resource: 'team_members', limitValue: 1, label: 'Team Members' },
      { resource: 'projects', limitValue: 5, label: 'Projects' },
      { resource: 'agents', limitValue: 2, label: 'Agents' },
      { resource: 'chatbots', limitValue: 1, label: 'Chatbots' },
      { resource: 'workflows', limitValue: 3, label: 'Workflows' },
      { resource: 'api_keys', limitValue: 0, label: 'API Keys' },
      { resource: 'knowledge_bases', limitValue: 2, label: 'Knowledge Bases' },
    ],
    featureFlags: [
      { featureKey: 'api_access', label: 'API Access', enabled: false },
      { featureKey: 'team_collaboration', label: 'Team Collaboration', enabled: false },
      { featureKey: 'custom_domains', label: 'Custom Domains', enabled: false },
      { featureKey: 'advanced_analytics', label: 'Advanced Analytics', enabled: false },
      { featureKey: 'priority_support', label: 'Priority Support', enabled: false },
      { featureKey: 'white_label', label: 'White Label', enabled: false },
    ],
    features: [
      { key: 'ai_credits', label: 'AI Credits', value: '100/month', type: 'text' },
      { key: 'projects', label: 'Projects', value: '5', type: 'number' },
      { key: 'storage', label: 'Storage', value: '1 GB', type: 'text' },
      { key: 'support', label: 'Support', value: 'Community', type: 'text' },
      { key: 'basic_models', label: 'AI Models', value: true, type: 'boolean' },
    ],
    highlightedFeatures: [
      '100 AI credits/month',
      '5 Projects',
      'Basic AI models',
      'Community support',
    ],
  },

  // ---- Pro (Business) ----
  {
    key: 'pro',
    name: 'Pro',
    description: 'Professional tools for growing teams',
    billingType: 'subscription',
    sortOrder: 1,
    isPopular: true,
    trialDays: 14,
    monthlyPrice: 4900,
    annualPrice: 47040,
    annualSavings: 20,
    monthlyCredits: 5000,
    oneTimeCredits: 5000,
    storageMb: 51200,
    allowedModelTypes: [],
    allowedCapabilities: [],
    limits: [
      { resource: 'team_members', limitValue: 5, label: 'Team Members' },
      { resource: 'projects', limitValue: 50, label: 'Projects' },
      { resource: 'agents', limitValue: 10, label: 'Agents' },
      { resource: 'chatbots', limitValue: 5, label: 'Chatbots' },
      { resource: 'workflows', limitValue: 20, label: 'Workflows' },
      { resource: 'api_keys', limitValue: 3, label: 'API Keys' },
      { resource: 'knowledge_bases', limitValue: 10, label: 'Knowledge Bases' },
    ],
    featureFlags: [
      { featureKey: 'api_access', label: 'API Access', enabled: true },
      { featureKey: 'team_collaboration', label: 'Team Collaboration', enabled: false },
      { featureKey: 'custom_domains', label: 'Custom Domains', enabled: true },
      { featureKey: 'advanced_analytics', label: 'Advanced Analytics', enabled: false },
      { featureKey: 'priority_support', label: 'Priority Support', enabled: true },
      { featureKey: 'white_label', label: 'White Label', enabled: false },
    ],
    features: [
      { key: 'ai_credits', label: 'AI Credits', value: '5,000/month', type: 'text' },
      { key: 'projects', label: 'Projects', value: '50', type: 'number' },
      { key: 'storage', label: 'Storage', value: '50 GB', type: 'text' },
      { key: 'support', label: 'Support', value: 'Priority', type: 'text' },
      { key: 'basic_models', label: 'AI Models', value: true, type: 'boolean' },
      { key: 'chatbots', label: 'AI Chatbots', value: true, type: 'boolean' },
      { key: 'api', label: 'API Access', value: true, type: 'boolean' },
    ],
    highlightedFeatures: [
      '5,000 AI credits/month',
      '50 Projects',
      'All AI models',
      'Priority support',
      'API access',
    ],
  },

  // ---- Business (Growth) ----
  {
    key: 'business',
    name: 'Business',
    description: 'Scale your AI operations with advanced features',
    billingType: 'subscription',
    sortOrder: 2,
    isPopular: false,
    trialDays: 14,
    monthlyPrice: 14900,
    annualPrice: 143040,
    annualSavings: 20,
    monthlyCredits: 25000,
    oneTimeCredits: 25000,
    storageMb: 512000,
    allowedModelTypes: [],
    allowedCapabilities: [],
    limits: [
      { resource: 'team_members', limitValue: 25, label: 'Team Members' },
      { resource: 'projects', limitValue: -1, label: 'Projects' },
      { resource: 'agents', limitValue: 50, label: 'Agents' },
      { resource: 'chatbots', limitValue: 25, label: 'Chatbots' },
      { resource: 'workflows', limitValue: -1, label: 'Workflows' },
      { resource: 'api_keys', limitValue: 10, label: 'API Keys' },
      { resource: 'knowledge_bases', limitValue: 50, label: 'Knowledge Bases' },
    ],
    featureFlags: [
      { featureKey: 'api_access', label: 'API Access', enabled: true },
      { featureKey: 'team_collaboration', label: 'Team Collaboration', enabled: true },
      { featureKey: 'custom_domains', label: 'Custom Domains', enabled: true },
      { featureKey: 'advanced_analytics', label: 'Advanced Analytics', enabled: true },
      { featureKey: 'priority_support', label: 'Priority Support', enabled: true },
      { featureKey: 'white_label', label: 'White Label', enabled: false },
    ],
    features: [
      { key: 'ai_credits', label: 'AI Credits', value: '25,000/month', type: 'text' },
      { key: 'projects', label: 'Projects', value: 'Unlimited', type: 'text' },
      { key: 'storage', label: 'Storage', value: '500 GB', type: 'text' },
      { key: 'support', label: 'Support', value: 'Priority', type: 'text' },
      { key: 'basic_models', label: 'AI Models', value: true, type: 'boolean' },
      { key: 'chatbots', label: 'AI Chatbots', value: true, type: 'boolean' },
      { key: 'api', label: 'API Access', value: true, type: 'boolean' },
      { key: 'team', label: 'Team Collaboration', value: true, type: 'boolean' },
      { key: 'analytics', label: 'Advanced Analytics', value: true, type: 'boolean' },
    ],
    highlightedFeatures: [
      '25,000 AI credits/month',
      'Unlimited Projects',
      'Team collaboration',
      'Advanced analytics',
      'Custom integrations',
    ],
  },

  // ---- Enterprise ----
  {
    key: 'enterprise',
    name: 'Enterprise',
    description: 'Custom solutions for large organizations',
    billingType: 'subscription',
    sortOrder: 3,
    isPopular: false,
    trialDays: 30,
    monthlyPrice: 0,
    annualPrice: 0,
    annualSavings: 0,
    monthlyCredits: -1,
    oneTimeCredits: -1,
    storageMb: -1,
    allowedModelTypes: [],
    allowedCapabilities: [],
    limits: [
      { resource: 'team_members', limitValue: -1, label: 'Team Members' },
      { resource: 'projects', limitValue: -1, label: 'Projects' },
      { resource: 'agents', limitValue: -1, label: 'Agents' },
      { resource: 'chatbots', limitValue: -1, label: 'Chatbots' },
      { resource: 'workflows', limitValue: -1, label: 'Workflows' },
      { resource: 'api_keys', limitValue: -1, label: 'API Keys' },
      { resource: 'knowledge_bases', limitValue: -1, label: 'Knowledge Bases' },
    ],
    featureFlags: [
      { featureKey: 'api_access', label: 'API Access', enabled: true },
      { featureKey: 'team_collaboration', label: 'Team Collaboration', enabled: true },
      { featureKey: 'custom_domains', label: 'Custom Domains', enabled: true },
      { featureKey: 'advanced_analytics', label: 'Advanced Analytics', enabled: true },
      { featureKey: 'priority_support', label: 'Priority Support', enabled: true },
      { featureKey: 'white_label', label: 'White Label', enabled: true },
      { featureKey: 'sso_saml', label: 'SSO/SAML', enabled: true },
      { featureKey: 'sla_guarantee', label: 'SLA Guarantee', enabled: true },
      { featureKey: 'dedicated_support', label: 'Dedicated Support', enabled: true },
    ],
    features: [
      { key: 'ai_credits', label: 'AI Credits', value: 'Unlimited', type: 'text' },
      { key: 'projects', label: 'Projects', value: 'Unlimited', type: 'text' },
      { key: 'storage', label: 'Storage', value: 'Unlimited', type: 'text' },
      { key: 'support', label: 'Support', value: 'Dedicated', type: 'text' },
      { key: 'basic_models', label: 'AI Models', value: true, type: 'boolean' },
      { key: 'chatbots', label: 'AI Chatbots', value: true, type: 'boolean' },
      { key: 'api', label: 'API Access', value: true, type: 'boolean' },
      { key: 'team', label: 'Team Collaboration', value: true, type: 'boolean' },
      { key: 'analytics', label: 'Advanced Analytics', value: true, type: 'boolean' },
      { key: 'sso', label: 'SSO/SAML', value: true, type: 'boolean' },
      { key: 'sla', label: 'SLA Guarantee', value: true, type: 'boolean' },
    ],
    highlightedFeatures: [
      'Unlimited everything',
      'SSO/SAML',
      'Dedicated support',
      'SLA guarantee',
      'Custom integrations',
    ],
  },
];

// ---------------------------------------------------------------------------
// Global feature flags
// ---------------------------------------------------------------------------

const GLOBAL_FEATURE_FLAGS = [
  { key: 'research_v2', label: 'Research V2', enabled: true },
  { key: 'workflow_engine', label: 'Workflow Engine', enabled: true },
  { key: 'marketplace', label: 'Marketplace', enabled: true },
  { key: 'ai_employees', label: 'AI Employees', enabled: true },
  { key: 'white_label', label: 'White Label', enabled: false },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build the JSON limits object stored on the Plan model */
function buildLimitsJson(limits: PlanLimitDef[]) {
  const obj: Record<string, number> = {};
  const camelMap: Record<string, string> = {
    team_members: 'maxTeamMembers',
    projects: 'maxProjects',
    agents: 'maxAgents',
    chatbots: 'maxChatbots',
    workflows: 'maxWorkflows',
    api_keys: 'maxApiKeys',
    knowledge_bases: 'maxKnowledgeBases',
  };
  for (const l of limits) {
    const camel = camelMap[l.resource] ?? l.resource;
    obj[camel] = l.limitValue;
  }
  return JSON.stringify(obj);
}

// ---------------------------------------------------------------------------
// Seed function
// ---------------------------------------------------------------------------

export async function seedPlans() {
  const created: string[] = [];
  const skipped: string[] = [];
  let limitsCreated = 0;
  let flagsCreated = 0;
  let globalFlagsCreated = 0;

  // --- Seed plans ---
  for (const p of PLANS) {
    const existed = (await db.plan.count({ where: { key: p.key } })) > 0;

    const plan = await db.plan.upsert({
      where: { key: p.key },
      update: {},
      create: {
        key: p.key,
        name: p.name,
        description: p.description,
        billingType: p.billingType,
        sortOrder: p.sortOrder,
        isPopular: p.isPopular,
        trialDays: p.trialDays,
        monthlyPrice: p.monthlyPrice,
        annualPrice: p.annualPrice,
        annualSavings: p.annualSavings,
        monthlyCredits: p.monthlyCredits,
        oneTimeCredits: p.oneTimeCredits,
        storageMb: p.storageMb,
        allowedModelTypes: JSON.stringify(p.allowedModelTypes),
        allowedCapabilities: JSON.stringify(p.allowedCapabilities),
        limits: buildLimitsJson(p.limits),
        features: JSON.stringify(p.features),
        highlightedFeatures: JSON.stringify(p.highlightedFeatures),
      },
    });

    if (existed) {
      skipped.push(p.name);
    } else {
      created.push(p.name);
    }

    // --- Seed plan limits ---
    for (const limit of p.limits) {
      const already =
        (await db.planLimit.count({
          where: { planId: plan.id, resource: limit.resource },
        })) > 0;

      await db.planLimit.upsert({
        where: { planId_resource: { planId: plan.id, resource: limit.resource } },
        update: {},
        create: {
          planId: plan.id,
          resource: limit.resource,
          limitValue: limit.limitValue,
          label: limit.label,
        },
      });

      if (!already) limitsCreated++;
    }

    // --- Seed plan feature flags ---
    for (const flag of p.featureFlags) {
      const already =
        (await db.planFeatureFlag.count({
          where: { planId: plan.id, featureKey: flag.featureKey },
        })) > 0;

      await db.planFeatureFlag.upsert({
        where: { planId_featureKey: { planId: plan.id, featureKey: flag.featureKey } },
        update: {},
        create: {
          planId: plan.id,
          featureKey: flag.featureKey,
          label: flag.label,
          enabled: flag.enabled,
        },
      });

      if (!already) flagsCreated++;
    }
  }

  // --- Seed global feature flags ---
  for (const gf of GLOBAL_FEATURE_FLAGS) {
    const already = (await db.featureFlag.count({ where: { key: gf.key } })) > 0;

    await db.featureFlag.upsert({
      where: { key: gf.key },
      update: {},
      create: {
        key: gf.key,
        label: gf.label,
        enabled: gf.enabled,
      },
    });

    if (!already) globalFlagsCreated++;
  }

  // --- Summary ---
  const sections: string[] = [];
  sections.push('=== Seed Plans Summary ===');
  sections.push(`Plans created : ${created.length > 0 ? created.join(', ') : 'none'}`);
  sections.push(`Plans skipped : ${skipped.length > 0 ? skipped.join(', ') : 'none'}`);
  sections.push(`PlanLimits created  : ${limitsCreated}`);
  sections.push(`PlanFeatureFlags created: ${flagsCreated}`);
  sections.push(`Global FeatureFlags created: ${globalFlagsCreated}`);
  sections.push('==========================');
  console.log(sections.join('\n'));
}
