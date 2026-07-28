'use client';

import { useState, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  MessageSquare, Sparkles, X, Rocket, ChevronRight,
  LayoutDashboard, Image, FileText, Settings, Keyboard,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const TOUR_STEPS = [
  {
    title: 'Welcome to Nova AI!',
    description: 'Your all-in-one AI workspace. Let\'s take a quick tour of the key features.',
    icon: Rocket,
    highlight: null,
  },
  {
    title: 'AI Chat',
    description: 'Chat with multiple AI models including GPT-4o, Claude, Gemini, and more. Stream responses in real-time.',
    icon: MessageSquare,
    highlight: 'chat',
  },
  {
    title: 'Image Studio',
    description: 'Generate stunning images with AI. Choose from 10+ styles and customize dimensions.',
    icon: Image,
    highlight: 'images',
  },
  {
    title: 'Smart Documents',
    description: 'Create and edit documents with AI assistance. Use templates or generate from scratch.',
    icon: FileText,
    highlight: 'documents',
  },
  {
    title: 'Command Palette',
    description: 'Press Cmd+K (Mac) or Ctrl+K (Windows) to quickly navigate anywhere in the app.',
    icon: Keyboard,
    highlight: null,
  },
  {
    title: 'You\'re All Set!',
    description: 'Explore the sidebar to discover all features. Visit Settings to customize your experience.',
    icon: Sparkles,
    highlight: null,
  },
];

export function OnboardingTour() {
  const { onboardingDone, setOnboardingDone, setCurrentSection } = useAppStore();
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!onboardingDone) {
      const timer = setTimeout(() => setVisible(true), 800);
      return () => clearTimeout(timer);
    }
  }, [onboardingDone]);

  const handleNext = () => {
    if (step < TOUR_STEPS.length - 1) {
      const next = step + 1;
      setStep(next);
      const highlight = TOUR_STEPS[next].highlight;
      if (highlight) setCurrentSection(highlight as any);
    } else {
      handleDismiss();
    }
  };

  const handleDismiss = () => {
    setVisible(false);
    setTimeout(() => {
      setOnboardingDone(true);
      setCurrentSection('dashboard');
    }, 300);
  };

  if (onboardingDone || !visible) return null;

  const current = TOUR_STEPS[step];
  const progress = ((step + 1) / TOUR_STEPS.length) * 100;
  const Icon = current.icon;
  const isLast = step === TOUR_STEPS.length - 1;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4"
      >
        <Card className="shadow-xl shadow-black/10 border-border/60 overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-nova" />
          <CardContent className="p-5">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl nova-gradient flex items-center justify-center shadow-sm">
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-[10px] font-medium text-nova uppercase tracking-wider">Step {step + 1} of {TOUR_STEPS.length}</p>
                  <h3 className="text-sm font-semibold mt-0.5">{current.title}</h3>
                </div>
              </div>
              <Button variant="ghost" size="icon" className="w-7 h-7 -mt-1 -mr-1" onClick={handleDismiss}>
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed mb-5">{current.description}</p>
            <div className="space-y-3">
              <Progress value={progress} className="h-1.5" />
              <div className="flex items-center justify-between">
                <button onClick={handleDismiss} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                  Skip tour
                </button>
                <Button size="sm" onClick={handleNext} className="h-8 bg-nova hover:bg-nova/90 text-nova-foreground text-xs px-4">
                  {isLast ? 'Get Started' : 'Next'}
                  <ChevronRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </AnimatePresence>
  );
}