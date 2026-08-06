'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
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
  Users,
  MessageCircle,
  Image,
  Activity,
  Globe,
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

// ---------- Typing Animation ----------
const TYPING_PHRASES = [
  'Build websites with AI',
  'Automate customer support',
  'Generate stunning images',
  'Analyze your data',
];

type TypingPhase = 'typing' | 'pausing' | 'deleting';

function TypingTagline({ phrases }: { phrases: readonly string[] }) {
  const prefersReduced = useReducedMotion();
  const [currentPhraseIndex, setCurrentPhraseIndex] = useState(0);
  const [displayedText, setDisplayedText] = useState(() =>
    prefersReduced ? phrases[0] : ''
  );
  const [phase, setPhase] = useState<TypingPhase>(() =>
    prefersReduced ? 'pausing' : 'typing'
  );

  useEffect(() => {
    if (prefersReduced) return;

    const currentPhrase = phrases[currentPhraseIndex];
    let timeout: ReturnType<typeof setTimeout>;

    if (phase === 'typing') {
      if (displayedText.length < currentPhrase.length) {
        timeout = setTimeout(() => {
          setDisplayedText(currentPhrase.slice(0, displayedText.length + 1));
        }, 60 + Math.random() * 40);
      } else {
        timeout = setTimeout(() => setPhase('pausing'), 2000);
      }
    } else if (phase === 'pausing') {
      timeout = setTimeout(() => setPhase('deleting'), 100);
    } else if (phase === 'deleting') {
      if (displayedText.length > 0) {
        timeout = setTimeout(() => {
          setDisplayedText(displayedText.slice(0, -1));
        }, 30);
      } else {
        timeout = setTimeout(() => {
          setCurrentPhraseIndex((prev) => (prev + 1) % phrases.length);
          setPhase('typing');
        }, 0);
      }
    }

    return () => clearTimeout(timeout);
  }, [displayedText, phase, currentPhraseIndex, phrases, prefersReduced]);

  return (
    <span className="inline-flex items-center">
      <span>{displayedText}</span>
      {!prefersReduced && (
        <span className="inline-block w-0.5 h-5 bg-bh ml-0.5 animate-[blink_1s_step-end_infinite]" />
      )}
    </span>
  );
}

// ---------- Social Proof Companies ----------
const COMPANIES = [
  { name: 'Acme Corp', shape: 'pill' as const },
  { name: 'TechFlow', shape: 'circle' as const },
  { name: 'DataVerse', shape: 'rounded' as const },
  { name: 'NovaTech', shape: 'pill' as const },
  { name: 'Synthwave', shape: 'circle' as const },
  { name: 'CloudPeak', shape: 'rounded' as const },
  { name: 'Axiom AI', shape: 'pill' as const },
  { name: 'Meridian', shape: 'rounded' as const },
];

const SOCIAL_STATS = [
  { icon: Users, value: '10K+', label: 'Users' },
  { icon: MessageCircle, value: '500K+', label: 'AI Chats' },
  { icon: Image, value: '2M+', label: 'Images Generated' },
  { icon: Activity, value: '99.9%', label: 'Uptime' },
];

// ---------- Data ----------

interface FeatureItem {
  icon: LucideIcon;
  title: string;
  description: string;
  badge?: string;
}

const FEATURES: FeatureItem[] = [
  {
    icon: MessageSquare,
    title: 'AI Chat Assistants',
    description: 'Conversational AI that understands your business context and delivers expert-level responses.',
    badge: 'Popular',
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
    badge: 'New',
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
    badge: 'Beta',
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

// ---------- Company Logo Placeholder ----------
function CompanyLogo({ name, shape }: { name: string; shape: 'pill' | 'circle' | 'rounded' }) {
  const shapeClass =
    shape === 'pill'
      ? 'rounded-full'
      : shape === 'circle'
        ? 'rounded-full aspect-square'
        : 'rounded-lg';

  return (
    <div
      className={`${shapeClass} flex items-center justify-center px-5 py-2.5 bg-muted/60 border border-border/50 text-muted-foreground/50 select-none min-w-[110px]`}
      aria-hidden="true"
    >
      <Globe className="w-3.5 h-3.5 mr-2 shrink-0 opacity-40" />
      <span className="text-xs font-medium tracking-wide whitespace-nowrap">{name}</span>
    </div>
  );
}

// ---------- Animated Gradient Mesh ----------
function GradientMesh() {
  const prefersReduced = useReducedMotion();

  return (
    <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      {/* Primary mesh blob - animated */}
      <div
        className={`absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[700px] rounded-full opacity-60 ${prefersReduced ? '' : 'animate-mesh-1'}`}
        style={{
          background: 'radial-gradient(ellipse at 30% 50%, oklch(0.696 0.17 162.48 / 0.12) 0%, transparent 70%)',
        }}
      />
      {/* Secondary mesh blob - animated */}
      <div
        className={`absolute -top-10 right-1/4 w-[500px] h-[500px] rounded-full opacity-50 ${prefersReduced ? '' : 'animate-mesh-2'}`}
        style={{
          background: 'radial-gradient(ellipse at 70% 30%, oklch(0.65 0.15 200 / 0.10) 0%, transparent 70%)',
        }}
      />
      {/* Tertiary mesh blob - animated */}
      <div
        className={`absolute -bottom-20 left-1/4 w-[400px] h-[400px] rounded-full opacity-50 ${prefersReduced ? '' : 'animate-mesh-3'}`}
        style={{
          background: 'radial-gradient(ellipse at 40% 70%, oklch(0.7 0.18 140 / 0.08) 0%, transparent 70%)',
        }}
      />
      {/* Fourth accent blob */}
      <div
        className={`absolute top-1/3 left-1/4 w-[300px] h-[300px] rounded-full opacity-40 ${prefersReduced ? '' : 'animate-mesh-4'}`}
        style={{
          background: 'radial-gradient(ellipse at 50% 50%, oklch(0.75 0.12 180 / 0.06) 0%, transparent 70%)',
        }}
      />
      {/* Subtle grid pattern overlay */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `radial-gradient(oklch(0.696 0.17 162.48) 1px, transparent 1px)`,
          backgroundSize: '32px 32px',
        }}
      />
    </div>
  );
}

// ---------- Noise Overlay ----------
function NoiseOverlay() {
  return (
    <div
      className="pointer-events-none fixed inset-0 -z-[1] opacity-[0.015] mix-blend-overlay"
      aria-hidden="true"
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
        backgroundRepeat: 'repeat',
        backgroundSize: '256px 256px',
      }}
    />
  );
}

// ---------- Glow CTA Button ----------
function GlowButton({ children, onClick, className = '' }: { children: React.ReactNode; onClick: () => void; className?: string }) {
  const prefersReduced = useReducedMotion();
  return (
    <Button
      size="lg"
      className={
        `h-12 px-8 bh-gradient text-white font-semibold hover:shadow-xl hover:shadow-bh/25 active:scale-[0.98] transition-all relative ${
          prefersReduced ? '' : 'animate-[cta-pulse_3s_ease-in-out_infinite]'
        } ${className}`
      }
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

// ---------- Social Stats Counter ----------
function AnimatedCounter({ value, suffix = '' }: { value: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-40px' });
  const prefersReduced = useReducedMotion();
  const numericPart = parseFloat(value.replace(/[^0-9.]/g, ''));
  const suffixPart = value.replace(/[0-9.]/g, '');

  if (!isInView || prefersReduced) {
    return (
      <span ref={ref}>
        {value}
      </span>
    );
  }

  return (
    <motion.span
      ref={ref}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      {value}
    </motion.span>
  );
}

// ---------- Component ----------

export function LandingPage({ onGetStarted }: { onGetStarted: () => void }) {
  const handleGetStarted = useCallback(() => {
    onGetStarted();
  }, [onGetStarted]);

  return (
    <div className="min-h-screen flex flex-col bg-background" style={{ scrollBehavior: 'smooth' }}>
      {/* ========== Noise overlay ========== */}
      <NoiseOverlay />

      {/* ========== Top gradient bar ========== */}
      <div className="h-1 bh-gradient" />

      {/* ========== Hero Section ========== */}
      <header className="relative overflow-hidden">
        <GradientMesh />

        {/* Nav bar */}
        <nav className="max-w-6xl mx-auto px-4 md:px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bh-gradient">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight">{APP_NAME}</span>
          </div>
          <Button variant="ghost" size="sm" className="text-sm text-muted-foreground hover:text-foreground" onClick={handleGetStarted}>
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
              <TypingTagline phrases={TYPING_PHRASES} />
            </p>
            <p className="mt-3 text-base text-muted-foreground/80 max-w-xl mx-auto leading-relaxed">
              From chatbots to content, workflows to research — everything you need in one platform.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <GlowButton onClick={handleGetStarted}>
                Get Started Free
                <ArrowRight className="w-4 h-4 ml-2" />
              </GlowButton>
              <span className="text-sm text-muted-foreground">No credit card required</span>
            </div>
          </motion.div>
        </div>
      </header>

      {/* ========== Social Proof Section ========== */}
      <section className="border-y bg-muted/20">
        <FadeSection className="max-w-6xl mx-auto px-4 md:px-6 py-12 md:py-16">
          <FadeItem className="text-center mb-8">
            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Trusted by teams worldwide</p>
          </FadeItem>
          <FadeItem className="mb-10">
            <div className="flex flex-wrap items-center justify-center gap-4 md:gap-6">
              {COMPANIES.map((company) => (
                <CompanyLogo key={company.name} name={company.name} shape={company.shape} />
              ))}
            </div>
          </FadeItem>
          <FadeItem>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-3xl mx-auto">
              {SOCIAL_STATS.map((stat) => (
                <div key={stat.label} className="flex flex-col items-center text-center">
                  <stat.icon className="w-4.5 h-4.5 text-bh/60 mb-2" />
                  <span className="text-xl md:text-2xl font-bold tracking-tight">
                    <AnimatedCounter value={stat.value} />
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">{stat.label}</span>
                </div>
              ))}
            </div>
          </FadeItem>
        </FadeSection>
      </section>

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
              <motion.div
                whileHover={{ y: -4, transition: { duration: 0.2, ease: 'easeOut' } }}
                className="h-full"
              >
                <Card className="rounded-xl border bg-card shadow-sm hover:shadow-lg hover:shadow-bh/[0.06] hover:border-bh/30 transition-all duration-200 h-full">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-bh/10">
                        <feature.icon className="w-5 h-5 text-bh" />
                      </div>
                      {feature.badge && (
                        <Badge
                          variant="secondary"
                          className="text-[10px] font-medium px-2 py-0 h-5"
                        >
                          {feature.badge}
                        </Badge>
                      )}
                    </div>
                    <h3 className="font-semibold mb-1.5">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
                  </CardContent>
                </Card>
              </motion.div>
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
                  rounded-xl bg-card h-full flex flex-col transition-all duration-300
                  ${
                    plan.popular
                      ? 'border-bh shadow-lg shadow-bh/10 relative pricing-glow'
                      : 'border shadow-sm hover:shadow-md hover:border-border/80'
                  }
                `}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bh-gradient text-white border-0 text-xs font-semibold px-3 py-0.5 shadow-sm">
                      Most Popular
                    </Badge>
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
                      ${plan.popular ? 'bh-gradient text-white hover:shadow-lg hover:shadow-bh/25' : ''}
                    `}
                    onClick={handleGetStarted}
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
          <GlowButton onClick={handleGetStarted}>
            Get Started Free
            <ArrowRight className="w-4 h-4 ml-2" />
          </GlowButton>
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
