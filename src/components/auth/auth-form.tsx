'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppStore } from '@/lib/store';
import { APP_NAME, APP_TAGLINE } from '@/lib/constants';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Sparkles, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

export function AuthForm() {
  const { authView, setAuthView, setView, setUser, setWorkspace } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
        localStorage.setItem('nova_token', data.token);
        setUser(data.user);
        setWorkspace(data.workspace);
        setView('app');
        toast.success(authView === 'login' ? 'Welcome back!' : 'Account created!');
      }
    } catch {
      toast.error('Connection error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-nova/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-nova/3 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-nova/2 rounded-full blur-[100px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-8">
          <motion.div
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl nova-gradient mb-4"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Sparkles className="w-7 h-7 text-white" />
          </motion.div>
          <h1 className="text-2xl font-bold tracking-tight">{APP_NAME}</h1>
          <p className="text-muted-foreground text-sm mt-1">{APP_TAGLINE}</p>
        </div>

        <Card className="border-border/50 shadow-lg shadow-black/5">
          <AnimatePresence mode="wait">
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
                    : 'Get started with Nova AI for free'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  {authView === 'register' && (
                    <div className="space-y-2">
                      <Label htmlFor="name">Name</Label>
                      <Input
                        id="name"
                        placeholder="Your name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        disabled={loading}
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
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      disabled={loading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      disabled={loading}
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full bg-nova hover:bg-nova/90 text-nova-foreground font-medium"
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
                      <>Don&apos;t have an account? <span className="text-nova font-medium">Sign up</span></>
                    ) : (
                      <>Already have an account? <span className="text-nova font-medium">Sign in</span></>
                    )}
                  </button>
                </div>
              </CardContent>
            </motion.div>
          </AnimatePresence>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-6">
          By continuing, you agree to our Terms of Service and Privacy Policy
        </p>
      </motion.div>
    </div>
  );
}
