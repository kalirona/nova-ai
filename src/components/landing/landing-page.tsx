'use client';

import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { APP_NAME } from '@/lib/constants';
import {
  MessageSquare,
  Bot,
  BookOpen,
  LayoutTemplate,
  ImageIcon,
  Workflow,
  Search,
  Video,
  Sparkles,
  ArrowRight,
  UserPlus,
  Settings2,
  Zap,
  Check,
  Star,
} from 'lucide-react';

// ---------- Animation helpers ----------
const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' as const } },
};

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
};

function FadeSection({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.section
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-80px' }}
      variants={staggerContainer}
      className={className}
    >
      {children}
    </motion.section>
  );
}

function FadeItem({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div variants={fadeUp} className={className}>
      {children}
    </motion.div>
  );
}

// ---------- Data ----------

const FEATURES = [
  {
    icon: MessageSquare,
    title: 'AI Chat Assistants',
    description: 'Conversational AI that understands your business context and delivers expert-level responses.',
  },
  {
    icon: Bot,
    title: 'Custom Chatbots',
    description: 'Build and deploy AI chatbots for your website with custom instructions and personalities.',
  },
  {
    icon: BookOpen,
    title: 'Knowledge Base',
    description: 'Upload your documents and let AI learn from them to answer questions accurately.',
  },
  {
    icon: LayoutTemplate,
    title: 'Page Builder',
    description: 'Create professional web pages with AI-powered content generation and templates.',
  },
  {
    icon: ImageIcon,
    title: 'Media Library',
    description: 'Organize, manage, and generate images and media assets for all your business needs.',
  },
  {
    icon: Workflow,
    title: 'Workflows',
    description: 'Automate repetitive tasks with AI-powered workflow pipelines and templates.',
  },
  {
    icon: Search,
    title: 'Deep Research',
    description: 'AI research assistant that analyzes topics in depth with sourced, structured reports.',
  },
  {
    icon: Video,
    title: 'Video Studio',
    description: 'Create and edit video content with AI assistance for marketing and training.',
  },
];

const STATS = [
  { value: '10K+', label: 'Businesses' },
  { value: '50M+', label: 'AI Tasks' },
  { value: '99.9%', label: 'Uptime' },
  { value: '4.9', label: 'Rating', isStar: true },
];

const STEPS = [
  {
    number: '1',
    icon: UserPlus,
    title: 'Create Account',
    description: 'Sign up for free in seconds. No credit card required — start exploring right away.',
  },
  {
    number: '2',
    icon: Settings2,
    title: 'Set Up Your Workspace',
    description: 'Add your business details, upload documents to the knowledge base, and configure your AI tools.',
  },
  {
    number: '3',
    icon: Zap,
    title: 'Let AI Do The Work',
    description: 'Deploy chatbots, generate content, automate workflows, and watch your productivity soar.',
  },
];

const PLANS = [
  {
    name: 'Starter',
    price: '$0',
    period: '/forever',
    description: 'Perfect for trying out BusinessHub AI',
    popular: false,
    features: ['1 Business', '5 Website Pages', 'Basic AI models', '1 GB media storage'],
    cta: 'Get Started Free',
  },
  {
    name: 'Business',
    price: '$49',
    period: '/month',
    description: 'For growing teams that need more power',
    popular: true,
    features: ['Unlimited Businesses', 'All AI models', '50 GB storage', 'AI Chatbots', 'Custom domains'],
    cta: 'Start Free Trial',
  },
  {
    name: 'Growth',
    price: '$149',
    period: '/month',
    description: 'For scaling operations with advanced needs',
    popular: false,
    features: ['Unlimited everything', '500 GB storage', 'Team collaboration', 'Advanced analytics', 'Priority support'],
    cta: 'Start Free Trial',
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    description: 'Tailored solutions for large organizations',
    popular: false,
    features: ['Dedicated support', 'SLA guarantee', 'Custom integrations', 'Unlimited storage'],
    cta: 'Contact Sales',
  },
];

// ---------- Component ----------

export function LandingPage({ onGetStarted }: { onGetStarted: () => void }) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* ========== Top gradient bar ========== */}
      <div className="h-1 bh-gradient" />

      {/* ========== Hero Section ========== */}
      <header className="relative overflow-hidden">
        {/* Decorative gradient background */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-bh/5 rounded-full blur-[120px]" />
          <div className="absolute -top-20 -right-20 w-[400px] h-[400px] bg-bh/3 rounded-full blur-[100px]" />
          <div className="absolute -bottom-10 -left-20 w-[300px] h-[300px] bg-bh/3 rounded-full blur-[80px]" />
        </div>

        {/* Nav bar */}
        <nav className="max-w-6xl mx-auto px-4 md:px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bh-gradient">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight">{APP_NAME}</span>
          </div>
          <Button variant="ghost" size="sm" className="text-sm text-muted-foreground hover:text-foreground" onClick={onGetStarted}>
            Sign In
          </Button>
        </nav>

        {/* Hero content */}
        <div className="max-w-6xl mx-auto px-4 md:px-6 pt-12 pb-20 md:pt-20 md:pb-28 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' as const }}
            className="max-w-3xl mx-auto"
          >
            <Badge variant="secondary" className="mb-6 text-xs font-medium">
              <Sparkles className="w-3 h-3 mr-1.5 text-bh" />
              Trusted by 10,000+ businesses worldwide
            </Badge>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-tight">
              Your{' '}
              <span className="bg-gradient-to-r from-bh to-emerald-400 bg-clip-text text-transparent">
                AI-Powered
              </span>{' '}
              Business Hub
            </h1>
            <p className="mt-5 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              Everything you need to build, manage, and grow your business — powered by AI.
              From chatbots to content, workflows to research, all in one platform.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button
                size="lg"
                className="h-12 px-8 bh-gradient text-white font-semibold hover:shadow-lg hover:shadow-bh/20 transition-all active:scale-[0.98]"
                onClick={onGetStarted}
              >
                Get Started Free
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
              <span className="text-sm text-muted-foreground">No credit card required</span>
            </div>
          </motion.div>
        </div>
      </header>

      {/* ========== Stats Bar ========== */}
      <section className="border-y bg-muted/30">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-0">
            {STATS.map((stat, i) => (
              <div key={stat.label} className="flex flex-col items-center text-center">
                {i > 0 && <Separator orientation="vertical" className="hidden md:block absolute left-0 top-2 bottom-2" />}
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl md:text-3xl font-bold tracking-tight">{stat.value}</span>
                  {stat.isStar && <Star className="w-4 h-4 fill-amber-400 text-amber-400" />}
                </div>
                <span className="text-sm text-muted-foreground mt-1">{stat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== Features Grid ========== */}
      <FadeSection className="max-w-6xl mx-auto px-4 md:px-6 py-16 md:py-24">
        <FadeItem className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">All the tools you need, in one place</h2>
          <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
            Eight powerful AI-driven modules designed to handle every aspect of your business operations.
          </p>
        </FadeItem>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((feature) => (
            <FadeItem key={feature.title}>
              <Card className="rounded-xl border bg-card shadow-sm hover:shadow-md transition-shadow h-full">
                <CardContent className="p-5">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-bh/10 mb-4">
                    <feature.icon className="w-5 h-5 text-bh" />
                  </div>
                  <h3 className="font-semibold mb-1.5">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
                </CardContent>
              </Card>
            </FadeItem>
          ))}
        </div>
      </FadeSection>

      {/* ========== How It Works ========== */}
      <section className="bg-muted/30">
        <FadeSection className="max-w-6xl mx-auto px-4 md:px-6 py-16 md:py-24">
          <FadeItem className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">How it works</h2>
            <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
              Get up and running in minutes, not days.
            </p>
          </FadeItem>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {STEPS.map((step) => (
              <FadeItem key={step.number} className="text-center">
                <div className="relative inline-flex items-center justify-center w-12 h-12 rounded-full bh-gradient text-white font-bold text-lg mb-5">
                  {step.number}
                </div>
                <h3 className="font-semibold text-lg mb-2">{step.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed max-w-xs mx-auto">
                  {step.description}
                </p>
              </FadeItem>
            ))}
          </div>
        </FadeSection>
      </section>

      {/* ========== Pricing ========== */}
      <FadeSection className="max-w-6xl mx-auto px-4 md:px-6 py-16 md:py-24">
        <FadeItem className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Simple, transparent pricing</h2>
          <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
            Start free and scale as you grow. No hidden fees, no surprises.
          </p>
        </FadeItem>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 max-w-5xl mx-auto">
          {PLANS.map((plan) => (
            <FadeItem key={plan.name}>
              <Card
                className={`
                  rounded-xl bg-card h-full flex flex-col
                  ${plan.popular ? 'border-bh ring-2 ring-bh/20 shadow-md relative' : 'border shadow-sm hover:shadow-md transition-shadow'}
                `}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-bh text-white border-0 text-xs font-medium">Popular</Badge>
                  </div>
                )}
                <CardContent className="p-5 flex flex-col flex-1">
                  <div className="mb-4">
                    <h3 className="font-semibold">{plan.name}</h3>
                    <p className="text-xs text-muted-foreground mt-1">{plan.description}</p>
                  </div>
                  <div className="flex items-baseline gap-1 mb-5">
                    <span className="text-3xl font-bold tracking-tight">{plan.price}</span>
                    {plan.period && <span className="text-sm text-muted-foreground">{plan.period}</span>}
                  </div>
                  <ul className="space-y-2.5 mb-6 flex-1">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <Check className="w-4 h-4 text-bh mt-0.5 shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant={plan.popular ? 'default' : 'outline'}
                    className={`
                      w-full mt-auto
                      ${plan.popular ? 'bh-gradient text-white hover:shadow-md hover:shadow-bh/20' : ''}
                    `}
                    onClick={onGetStarted}
                  >
                    {plan.cta}
                  </Button>
                </CardContent>
              </Card>
            </FadeItem>
          ))}
        </div>
      </FadeSection>

      {/* ========== Final CTA ========== */}
      <section className="bg-muted/30">
        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-80px' }}
          variants={fadeUp}
          className="max-w-6xl mx-auto px-4 md:px-6 py-16 md:py-24 text-center"
        >
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">
            Ready to Transform Your Business?
          </h2>
          <p className="mt-3 text-muted-foreground max-w-xl mx-auto mb-8">
            Join thousands of businesses already using BusinessHub AI to work smarter and grow faster.
          </p>
          <Button
            size="lg"
            className="h-12 px-8 bh-gradient text-white font-semibold hover:shadow-lg hover:shadow-bh/20 transition-all active:scale-[0.98]"
            onClick={onGetStarted}
          >
            Get Started Free
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </motion.section>
      </section>

      {/* ========== Footer ========== */}
      <footer className="mt-auto border-t">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-6 h-6 rounded-md bh-gradient">
              <Sparkles className="w-3 h-3 text-white" />
            </div>
            <span className="text-sm text-muted-foreground">© {new Date().getFullYear()} {APP_NAME}. All rights reserved.</span>
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <a href="#" className="hover:text-foreground transition-colors cursor-pointer" onClick={(e) => { e.preventDefault(); toast.info('Page coming soon'); }}>Privacy</a>
            <a href="#" className="hover:text-foreground transition-colors cursor-pointer" onClick={(e) => { e.preventDefault(); toast.info('Page coming soon'); }}>Terms</a>
            <a href="#" className="hover:text-foreground transition-colors cursor-pointer" onClick={(e) => { e.preventDefault(); toast.info('Page coming soon'); }}>Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
