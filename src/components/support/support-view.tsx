'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  User,
  CreditCard,
  Sparkles,
  Wrench,
  BookOpen,
  Code2,
  Users,
  Activity,
  Send,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';

import { FAQ_ITEMS } from '@/lib/constants';
import { authHeaders } from '@/hooks/use-auth-headers';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } },
};

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  Account: User,
  Billing: CreditCard,
  Features: Sparkles,
  Technical: Wrench,
};

const QUICK_LINKS = [
  {
    title: 'Documentation',
    description: 'Comprehensive guides to help you get the most out of BusinessHub AI.',
    icon: BookOpen,
    comingSoon: false,
  },
  {
    title: 'API Reference',
    description: 'Detailed API docs for integrating BusinessHub AI into your workflows.',
    icon: Code2,
    comingSoon: true,
  },
  {
    title: 'Community Forum',
    description: 'Connect with other users, share tips, and get community-driven support.',
    icon: Users,
    comingSoon: true,
  },
  {
    title: 'Status Page',
    description: 'Real-time system status and uptime monitoring for all services.',
    icon: Activity,
    comingSoon: true,
  },
];

const SUBJECT_OPTIONS = ['General', 'Billing', 'Technical', 'Feature Request'];

export function SupportView() {
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredFAQ = FAQ_ITEMS.map((category) => {
    const filteredItems = category.items.filter(
      (faq) =>
        faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
        faq.answer.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return { ...category, items: filteredItems };
  }).filter((category) => category.items.length > 0);

  const totalResults = filteredFAQ.reduce((sum, cat) => sum + cat.items.length, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.subject || !formData.message) {
      toast.error('Please fill in all fields.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/support/contact', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(formData),
      });
      if (!res.ok) { toast.error('Failed to send message. Please try again.'); return; }
      toast.success('Your message has been sent! We\'ll get back to you shortly.');
      setFormData({ name: '', email: '', subject: '', message: '' });
    } catch {
      toast.error('Network error. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-6">
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring' as const, stiffness: 300, damping: 24 }}
      >
        <h1 className="text-2xl font-bold tracking-tight">Help & Support</h1>
        <p className="text-muted-foreground mt-1">
          Find answers to common questions, explore resources, or contact our team.
        </p>
      </motion.div>

      {/* Search Bar */}
      <motion.div
        variants={item}
        initial="hidden"
        animate="show"
        className="relative"
      >
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          placeholder="Search frequently asked questions..."
          className="pl-10 h-11"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </motion.div>

      {/* FAQ Section */}
      <section>
        <motion.div
          initial="hidden"
          animate="show"
          variants={container}
          className="space-y-6"
        >
 {searchQuery && (
            <p className="text-sm text-muted-foreground">
              {totalResults} result{totalResults !== 1 ? 's' : ''} found
              for &ldquo;{searchQuery}&rdquo;
            </p>
          )}

          {filteredFAQ.length === 0 && (
            <Card className="rounded-xl border shadow-sm">
              <CardContent className="py-10 text-center text-muted-foreground">
                <Search className="mx-auto size-8 mb-2 opacity-40" />
                <p>No FAQ items match your search.</p>
              </CardContent>
            </Card>
          )}

          {filteredFAQ.map((category) => {
            const Icon = CATEGORY_ICONS[category.category] ?? Sparkles;
            return (
              <motion.div key={category.category} variants={item}>
                <Card className="rounded-xl border shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base font-medium">
                      <Icon className="size-4 text-bh" />
                      {category.category}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Accordion type="single" collapsible className="w-full">
                      {category.items.map((faq, idx) => (
                        <AccordionItem key={idx} value={`${category.category}-${idx}`}>
                          <AccordionTrigger className="text-sm font-medium">
                            {faq.question}
                          </AccordionTrigger>
                          <AccordionContent className="text-muted-foreground">
                            {faq.answer}
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      {/* Quick Links Section */}
      <section>
        <motion.div
          initial="hidden"
          animate="show"
          variants={container}
          className="space-y-4"
        >
          <motion.h2 variants={item} className="text-lg font-medium flex items-center gap-2">
            <BookOpen className="size-4 text-bh" />
            Resources
          </motion.h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {QUICK_LINKS.map((link) => (
              <motion.div key={link.title} variants={item}>
                <Card className="rounded-xl border shadow-sm h-full transition-shadow hover:shadow-md">
                  <CardContent className="p-4 flex flex-col gap-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center justify-center size-9 rounded-lg bg-muted">
                          <link.icon className="size-4 text-bh" />
                        </div>
                        <span className="font-medium text-sm">{link.title}</span>
                      </div>
                      {link.comingSoon && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                          Coming Soon
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {link.description}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* Contact Support Section */}
      <section>
        <motion.div
          initial="hidden"
          animate="show"
          variants={container}
          className="space-y-4"
        >
          <motion.h2 variants={item} className="text-lg font-medium flex items-center gap-2">
            <Send className="size-4 text-bh" />
            Contact Support
          </motion.h2>
          <motion.div variants={item}>
            <Card className="rounded-xl border shadow-sm">
              <CardContent className="p-4 md:p-6">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="contact-name">Name</Label>
                      <Input
                        id="contact-name"
                        placeholder="Your name"
                        value={formData.name}
                        onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="contact-email">Email</Label>
                      <Input
                        id="contact-email"
                        type="email"
                        placeholder="you@example.com"
                        value={formData.email}
                        onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="contact-subject">Subject</Label>
                    <Select
                      value={formData.subject}
                      onValueChange={(val) => setFormData((prev) => ({ ...prev, subject: val }))}
                    >
                      <SelectTrigger className="w-full" id="contact-subject">
                        <SelectValue placeholder="Select a subject" />
                      </SelectTrigger>
                      <SelectContent>
                        {SUBJECT_OPTIONS.map((opt) => (
                          <SelectItem key={opt} value={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="contact-message">Message</Label>
                    <Textarea
                      id="contact-message"
                      placeholder="Describe your issue or question..."
                      rows={4}
                      className="resize-none"
                      value={formData.message}
                      onChange={(e) => setFormData((prev) => ({ ...prev, message: e.target.value }))}
                    />
                  </div>

                  <Button
                    type="submit"
                    className="bg-bh hover:bg-bh/90 text-white w-full sm:w-auto"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="size-4 animate-spin mr-2" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="size-4 mr-2" />
                        Send Message
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      </section>
    </div>
  );
}
