'use client';

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppStore } from '@/lib/store';
import { APP_NAME, APP_TAGLINE } from '@/lib/constants';
import { getPermissionSet, type WorkspaceRole } from '@/lib/permissions-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Loader2, Sparkles, ArrowRight, Eye, EyeOff, Github, Bot, FileText, Shield, Mail } from 'lucide-react';
import { toast } from 'sonner';

function getPasswordStrength(pwd: string): { label: string; color: string; percent: number } {
  if (!pwd) return { label: '', color: '', percent: 0 };
  let score = 0;
  if (pwd.length >= 6) score++;
  if (pwd.length >= 10) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;

  if (score <= 2) return { label: 'Weak', color: 'bg-rose-500', percent: 33 };
  if (score <= 3) return { label: 'Medium', color: 'bg-amber-500', percent: 66 };
  return { label: 'Strong', color: 'bg-emerald-500', percent: 100 };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

const FEATURES = [
  {
    icon: Bot,
    title: 'AI Chatbots',
    description: 'Build custom AI chatbots for your website',
  },
  {
    icon: Sparkles,
    title: 'AI Assistant',
    description: 'AI-powered content creation and analysis',
  },
  {
    icon: FileText,
    title: 'Website Builder',
    description: 'Create and manage business web pages',
  },
  {
    icon: Shield,
    title: 'Knowledge Base',
    description: 'Train AI with your business documents',
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.3,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: 'easeOut' as const },
  },
};

export function AuthForm() {
  const { authView, setAuthView, setView, setUser, setWorkspace, setMemberRole, setPermissions, setShowLanding } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [emailBlurred, setEmailBlurred] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotEmailTouched, setForgotEmailTouched] = useState(false);
  const [forgotEmailBlurred, setForgotEmailBlurred] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

  const passwordStrength = useMemo(() => getPasswordStrength(password), [password]);
  const emailInvalid = emailBlurred && email.length > 0 && !isValidEmail(email);
  const forgotEmailInvalid = forgotEmailBlurred && forgotEmail.length > 0 && !isValidEmail(forgotEmail);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (emailInvalid) return;
    setLoading(true);

    try {
      const endpoint = authView === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = authView === 'login' ? { email, password } : { email, password, name };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Something went wrong');
        return;
      }

      if (data.token) {
        localStorage.setItem('bh_token', data.token);
        setUser(data.user);
        setWorkspace(data.workspace);
        // On fresh login/register, the API returns user/workspace but not memberRole.
        // Page.tsx session check will populate memberRole and permissions.
        // For register, the user is always 'owner' of their new workspace.
        const role = 'owner' as WorkspaceRole;
        setMemberRole(role);
        setPermissions(getPermissionSet(role));
        setView('app');
        toast.success(authView === 'login' ? 'Welcome back!' : 'Account created!');
      }
    } catch {
      toast.error('Connection error');
    } finally {
      setLoading(false);
    }
  };

  const handleSocialLogin = (provider: string) => {
    toast.info(`${provider} login coming soon!`);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (forgotEmailInvalid || !forgotEmail) return;
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Something went wrong');
        return;
      }
      setForgotSent(true);
      toast.success('Reset link sent! Check your email.');
    } catch {
      toast.error('Connection error');
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = () => {
    setForgotSent(false);
    setForgotEmail('');
    setForgotEmailTouched(false);
    setForgotEmailBlurred(false);
    setAuthView('login');
  };

  const handleForgotClick = () => {
    setForgotSent(false);
    setForgotEmail(email);
    setForgotEmailTouched(false);
    setForgotEmailBlurred(false);
    setAuthView('forgot-password');
  };

  return (
    <div className="min-h-screen flex relative overflow-hidden">
      {/* Top gradient line */}
      <div className="absolute top-0 left-0 right-0 h-1 bh-gradient z-50" />

      {/* ========== Left branding panel – hidden on mobile ========== */}
      <div className="hidden lg:flex lg:w-1/2 relative flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-12 overflow-hidden">
        {/* Dot-pattern overlay */}
        <div className="absolute inset-0 dot-pattern opacity-30" />

        {/* Animated gradient orbs */}
        <div className="absolute -top-32 -left-32 w-[500px] h-[500px] bg-bh/8 rounded-full blur-[120px] animate-pulse-glow" />
        <div className="absolute -bottom-40 -right-40 w-[400px] h-[400px] bg-bh/5 rounded-full blur-[100px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-bh/4 rounded-full blur-[80px] animate-float" />

        {/* Top section – Logo + tagline */}
        <div className="relative z-10">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            className="flex items-center gap-3 mb-4"
          >
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bh-gradient animate-pulse-glow">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-lg font-bold text-white">{APP_NAME}</span>
              <span className="ml-2 text-xs font-medium text-bh/70 bg-bh/10 px-1.5 py-0.5 rounded-md">v0.3</span>
            </div>
          </motion.div>
          <motion.p
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-white/50 text-sm"
          >
            {APP_TAGLINE}
          </motion.p>
        </div>

        {/* Middle section – Feature cards */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="relative z-10 grid grid-cols-2 gap-4 max-w-md"
        >
          {FEATURES.map((feature) => (
            <motion.div
              key={feature.title}
              variants={itemVariants}
              whileHover={{ scale: 1.03, y: -2 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              className="bg-white/5 border border-white/10 rounded-xl p-4 group cursor-default"
            >
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-bh/10 mb-3 group-hover:bg-bh/15 transition-colors">
                <feature.icon className="w-4 h-4 text-bh" />
              </div>
              <h3 className="text-sm font-semibold text-white/90 mb-1">{feature.title}</h3>
              <p className="text-xs text-white/50 leading-relaxed">{feature.description}</p>
            </motion.div>
          ))}
        </motion.div>

        {/* Bottom section – Trust badge */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.7 }}
          className="relative z-10 flex items-center gap-3"
        >
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-4 py-2">
            <Shield className="w-3.5 h-3.5 text-bh" />
            <span className="text-xs text-white/60">Trusted by 10,000+ teams worldwide</span>
          </div>
        </motion.div>
      </div>

      {/* ========== Right form panel ========== */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12 bg-background relative">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md relative z-10"
        >
          {/* Back to landing link */}
          <button
            type="button"
            onClick={() => setShowLanding(true)}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 group"
          >
            <svg className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            Back to home
          </button>

          {/* Mobile logo – visible only on mobile/tablet */}
          <div className="lg:hidden text-center mb-8">
            <motion.div
              className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bh-gradient mb-4 animate-pulse-glow"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Sparkles className="w-6 h-6 text-white" />
            </motion.div>
            <h1 className="text-2xl font-bold tracking-tight">{APP_NAME}</h1>
            <p className="text-muted-foreground text-sm mt-1">{APP_TAGLINE}</p>
          </div>

          <Card className="border-border/50 shadow-lg shadow-black/5">
            <AnimatePresence mode="wait">
              {authView === 'forgot-password' ? (
                /* ========== Forgot Password View ========== */
                <motion.div
                  key="forgot-password"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                >
                  <CardHeader className="space-y-1 pb-4">
                    <CardTitle className="text-xl">Reset your password</CardTitle>
                    <CardDescription>
                      {forgotSent
                        ? 'Check your email for a reset link'
                        : 'Enter your email and we\'ll send you a reset link'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {forgotSent ? (
                      <div className="space-y-4">
                        <div className="flex items-center justify-center w-12 h-12 rounded-full bg-emerald-500/10 mx-auto">
                          <Mail className="w-6 h-6 text-emerald-500" />
                        </div>
                        <p className="text-sm text-center text-muted-foreground">
                          If an account exists with <span className="font-medium text-foreground">{forgotEmail}</span>, you will receive a password reset link shortly.
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full h-11 rounded-xl"
                          onClick={handleBackToLogin}
                        >
                          <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                          Back to Sign In
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-center mb-4">
                          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-bh/10">
                            <Mail className="w-6 h-6 text-bh" />
                          </div>
                        </div>
                        <form onSubmit={handleForgotPassword} className="space-y-4 relative">
                          {loading && (
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="absolute inset-0 z-10 rounded-lg bg-background/60 backdrop-blur-[1px] flex items-center justify-center"
                            >
                              <div className="flex flex-col items-center gap-3">
                                <Loader2 className="w-6 h-6 animate-spin text-bh" />
                                <span className="text-sm text-muted-foreground">Sending...</span>
                              </div>
                            </motion.div>
                          )}
                          <div className="space-y-2">
                            <Label htmlFor="forgot-email">Email address</Label>
                            <Input
                              id="forgot-email"
                              type="email"
                              placeholder="you@example.com"
                              value={forgotEmail}
                              onChange={(e) => {
                                setForgotEmail(e.target.value);
                                if (forgotEmailTouched) setForgotEmailBlurred(true);
                              }}
                              onBlur={() => {
                                setForgotEmailTouched(true);
                                setForgotEmailBlurred(true);
                              }}
                              required
                              disabled={loading}
                              autoFocus
                              className={`rounded-xl h-11 focus-visible:ring-bh/30 ${forgotEmailInvalid ? 'border-destructive focus-visible:ring-destructive' : ''}`}
                            />
                            {forgotEmailInvalid && (
                              <motion.p
                                initial={{ opacity: 0, y: -4 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="text-xs text-destructive"
                              >
                                Please enter a valid email address
                              </motion.p>
                            )}
                          </div>
                          <Button
                            type="submit"
                            className="w-full h-11 bh-gradient text-white font-medium hover:shadow-lg hover:shadow-bh/20 transition-shadow active:scale-[0.98]"
                            disabled={loading}
                          >
                            {loading ? (
                              <Loader2 className="w-4 h-4 animate-spin mr-2" />
                            ) : (
                              <Mail className="w-4 h-4 mr-2" />
                            )}
                            Send Reset Link
                          </Button>
                        </form>
                        <div className="mt-4 text-center text-sm">
                          <button
                            type="button"
                            onClick={handleBackToLogin}
                            className="text-muted-foreground hover:text-foreground transition-colors"
                            disabled={loading}
                          >
                            <svg className="w-3.5 h-3.5 inline-block mr-1 -mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                            Back to Sign In
                          </button>
                        </div>
                      </>
                    )}
                  </CardContent>
                </motion.div>
              ) : (
                /* ========== Login / Register View ========== */
              <motion.div
                key={authView}
                initial={{ opacity: 0, x: authView === 'login' ? -20 : 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: authView === 'login' ? 20 : -20 }}
                transition={{ duration: 0.2 }}
              >
                <CardHeader className="space-y-1 pb-4">
                  <CardTitle className="text-xl">
                    {authView === 'login' ? 'Welcome back' : 'Create an account'}
                  </CardTitle>
                  <CardDescription>
                    {authView === 'login'
                      ? 'Sign in to your workspace'
                      : 'Get started with BusinessHub AI for free'}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {/* Social login buttons */}
                  <div className="flex gap-3 mb-5">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 h-11 text-xs font-medium hover:bg-muted transition-colors"
                      onClick={() => handleSocialLogin('Google')}
                      disabled={loading}
                    >
                      <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                      </svg>
                      Google
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 h-11 text-xs font-medium hover:bg-muted transition-colors"
                      onClick={() => handleSocialLogin('GitHub')}
                      disabled={loading}
                    >
                      <Github className="w-4 h-4 mr-2" />
                      GitHub
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 h-11 text-xs font-medium hover:bg-muted transition-colors"
                      onClick={() => handleSocialLogin('Microsoft')}
                      disabled={loading}
                    >
                      <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24">
                        <rect x="1" y="1" width="10" height="10" fill="#F25022"/>
                        <rect x="13" y="1" width="10" height="10" fill="#7FBA00"/>
                        <rect x="1" y="13" width="10" height="10" fill="#00A4EF"/>
                        <rect x="13" y="13" width="10" height="10" fill="#FFB900"/>
                      </svg>
                      Microsoft
                    </Button>
                  </div>

                  <div className="relative mb-5">
                    <Separator />
                    <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-2 text-[11px] text-muted-foreground uppercase tracking-wider">
                      or continue with email
                    </span>
                  </div>

                  {/* No credit card badge */}
                  <div className="flex items-center justify-center gap-2 mb-4">
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/50 rounded-full px-3 py-1">
                      <Shield className="w-3 h-3 text-bh" />
                      No credit card required
                    </span>
                  </div>

                  {/* Demo accounts */}
                  <div className="mb-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-muted-foreground/70 uppercase tracking-wider font-medium">Demo Accounts</span>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await fetch('/api/seed', { method: 'POST' });
                            const data = await res.json();
                            if (data.success) toast.success(`${data.accounts.length} demo accounts ready`);
                            else toast.error('Seed failed');
                          } catch { toast.error('Connection error'); }
                        }}
                        className="text-[10px] text-bh hover:text-bh/80 font-medium transition-colors"
                      >
                        Seed all accounts
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[
                        { role: 'Owner', email: 'owner@demo.ai', color: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' },
                        { role: 'Admin', email: 'admin@demo.ai', color: 'bg-sky-500/10 text-sky-600 border-sky-500/20' },
                        { role: 'Manager', email: 'manager@demo.ai', color: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
                        { role: 'Member', email: 'member@demo.ai', color: 'bg-violet-500/10 text-violet-600 border-violet-500/20' },
                        { role: 'Guest', email: 'guest@demo.ai', color: 'bg-zinc-500/10 text-zinc-500 border-zinc-500/20' },
                      ].map((acct) => (
                        <button
                          key={acct.role}
                          type="button"
                          onClick={() => {
                            setEmail(acct.email);
                            setPassword('Demo123!');
                            if (authView === 'register') setAuthView('login');
                          }}
                          className={`flex flex-col items-center gap-0.5 rounded-lg border px-1 py-1.5 text-[10px] font-medium transition-all hover:scale-105 active:scale-95 ${acct.color}`}
                          disabled={loading}
                        >
                          <span>{acct.role}</span>
                          <span className="text-[8px] opacity-60 truncate w-full text-center">@demo.ai</span>
                        </button>
                      ))}
                    </div>
                    <p className="text-[9px] text-muted-foreground/50 text-center">
                      Password: Demo123! — Click a role above to auto-fill
                    </p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-4 relative">
                    {/* Loading shimmer overlay */}
                    {loading && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 z-10 rounded-lg bg-background/60 backdrop-blur-[1px] flex items-center justify-center"
                      >
                        <div className="flex flex-col items-center gap-3">
                          <Loader2 className="w-6 h-6 animate-spin text-bh" />
                          <span className="text-sm text-muted-foreground">Authenticating...</span>
                        </div>
                      </motion.div>
                    )}

                    {authView === 'register' && (
                      <div className="space-y-2">
                        <Label htmlFor="name">Name</Label>
                        <Input
                          id="name"
                          placeholder="Your name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          disabled={loading}
                          className="rounded-xl h-11 focus-visible:ring-bh/30"
                        />
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (emailTouched) setEmailBlurred(true);
                        }}
                        onBlur={() => {
                          setEmailTouched(true);
                          setEmailBlurred(true);
                        }}
                        required
                        disabled={loading}
                        className={`rounded-xl h-11 focus-visible:ring-bh/30 ${emailInvalid ? 'border-destructive focus-visible:ring-destructive' : ''}`}
                      />
                      {emailInvalid && (
                        <motion.p
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="text-xs text-destructive"
                        >
                          Please enter a valid email address
                        </motion.p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="password">Password</Label>
                      <div className="relative">
                        <Input
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          minLength={6}
                          disabled={loading}
                          className="rounded-xl h-11 pr-10 focus-visible:ring-bh/30"
                        />
                        <button
                          type="button"
                          tabIndex={-1}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          onClick={() => setShowPassword(!showPassword)}
                          disabled={loading}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      {/* Forgot password link — only on login */}
                      {authView === 'login' && (
                        <div className="text-right">
                          <button
                            type="button"
                            onClick={handleForgotClick}
                            className="text-xs text-bh hover:text-bh/80 font-medium transition-colors"
                            disabled={loading}
                          >
                            Forgot Password?
                          </button>
                        </div>
                      )}

                      {/* Password strength indicator */}
                      {password.length > 0 && authView === 'register' && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="space-y-1.5"
                        >
                          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                            <motion.div
                              className={`h-full rounded-full ${passwordStrength.color}`}
                              initial={{ width: 0 }}
                              animate={{ width: `${passwordStrength.percent}%` }}
                              transition={{ duration: 0.3, ease: 'easeOut' }}
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className={`text-[11px] ${
                              passwordStrength.label === 'Weak' ? 'text-rose-500' :
                              passwordStrength.label === 'Medium' ? 'text-amber-500' :
                              'text-emerald-500'
                            }`}>
                              {passwordStrength.label}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {password.length < 6 ? 'min 6 characters' : ''}
                              {!/[A-Z]/.test(password) && password.length >= 6 ? ' • add uppercase' : ''}
                              {!/[0-9]/.test(password) && password.length >= 6 ? ' • add number' : ''}
                              {!/[^A-Za-z0-9]/.test(password) && password.length >= 6 ? ' • add special char' : ''}
                            </span>
                          </div>
                        </motion.div>
                      )}
                    </div>
                    <Button
                      type="submit"
                      className="w-full h-11 bh-gradient text-white font-medium hover:shadow-lg hover:shadow-bh/20 transition-shadow active:scale-[0.98]"
                      disabled={loading}
                    >
                      {loading ? (
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      ) : (
                        <ArrowRight className="w-4 h-4 mr-2" />
                      )}
                      {authView === 'login' ? 'Sign in' : 'Create account'}
                    </Button>
                  </form>

                  <div className="mt-6 text-center text-sm">
                    <button
                      onClick={() => setAuthView(authView === 'login' ? 'register' : 'login')}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                      disabled={loading}
                    >
                      {authView === 'login' ? (
                        <>Don&apos;t have an account? <span className="text-bh font-medium">Sign up</span></>
                      ) : (
                        <>Already have an account? <span className="text-bh font-medium">Sign in</span></>
                      )}
                    </button>
                  </div>
                </CardContent>
              </motion.div>
              )}
            </AnimatePresence>
          </Card>

          {/* Footer links */}
          <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground/60 mt-6">
            <a href="#" className="hover:text-bh transition-colors cursor-pointer" onClick={(e) => { e.preventDefault(); toast.info('Page coming soon'); }}>Terms</a>
            <span>·</span>
            <a href="#" className="hover:text-bh transition-colors cursor-pointer" onClick={(e) => { e.preventDefault(); toast.info('Page coming soon'); }}>Privacy</a>
            <span>·</span>
            <a href="#" className="hover:text-bh transition-colors cursor-pointer" onClick={(e) => { e.preventDefault(); toast.info('Page coming soon'); }}>Docs</a>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
