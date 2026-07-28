'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  HelpCircle,
  Search,
  MessageCircle,
  BookOpen,
  FileText,
  Video,
 ChevronRight,
  Mail,
  Clock,
  Send,
  Bot,
  Loader2,
  ThumbsUp,
  ThumbsDown,
  Copy,
  Sparkles,
  Headphones,
  Bug,
  Lightbulb,
  Shield,
  Zap,
  Code,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const FAQ_ITEMS = [
  {
    question: 'How do AI credits work?',
    answer: 'AI credits are consumed based on the model and complexity of each request. Simple text generation uses fewer credits than complex tasks like image generation or deep analysis. Each plan includes a monthly credit allocation that resets on your billing date.',
  },
  {
    question: 'Can I upgrade or downgrade my plan?',
    answer: 'Yes! You can change your plan at any time from the Billing page. When upgrading, you get immediate access to new features. When downgrading, changes take effect at the start of your next billing cycle.',
  },
  {
    question: 'How do I invite team members?',
    answer: 'Navigate to Settings → Workspace → Members and click "Invite Member". Enter their email address and select a role (Admin, Editor, or Viewer). They\'ll receive an email invitation to join your workspace.',
  },
  {
    question: 'What AI models are available?',
    answer: 'We support multiple AI models including GPT-4o, GPT-4o-mini, Claude 3.5 Sonnet, Claude 3 Haiku, Gemini 1.5 Pro, and Gemini 1.5 Flash. Each model has different strengths — GPT-4o excels at complex reasoning, Claude at long-form writing, and Gemini at multi-modal tasks.',
  },
  {
    question: 'Is my data secure?',
    answer: 'Absolutely. All data is encrypted at rest and in transit. We use industry-standard security practices and your data is never used to train AI models. Enterprise plans include additional security features like SSO and audit logs.',
  },
  {
    question: 'How does the Knowledge Base work?',
    answer: 'The Knowledge Base allows you to upload documents and create a searchable knowledge repository. You can then chat with your knowledge using AI, which retrieves relevant information and provides contextual answers based on your uploaded content.',
  },
];

const HELP_CATEGORIES = [
  { id: 'getting-started', label: 'Getting Started', icon: Zap, count: 8, color: 'text-teal-500' },
  { id: 'chat-ai', label: 'Chat & AI', icon: Bot, count: 12, color: 'text-blue-500' },
  { id: 'documents', label: 'Documents', icon: FileText, count: 6, color: 'text-emerald-500' },
  { id: 'images', label: 'Image Generation', icon: Sparkles, count: 9, color: 'text-purple-500' },
  { id: 'agents', label: 'Agents', icon: Bot, count: 7, color: 'text-amber-500' },
  { id: 'billing', label: 'Billing & Plans', icon: Shield, count: 5, color: 'text-pink-500' },
  { id: 'api', label: 'API & Integrations', icon: Code, count: 4, color: 'text-orange-500' },
  { id: 'troubleshooting', label: 'Troubleshooting', icon: Bug, count: 11, color: 'text-red-500' },
] as const;

const SAMPLE_CHAT_MESSAGES = [
  { role: 'assistant', content: 'Hello! I\'m Nova Support AI. How can I help you today? I can answer questions about features, billing, troubleshooting, and more.' },
];

const QUICK_ACTIONS: { label: string; icon: typeof BookOpen; description: string }[] = [
  { label: 'Getting Started Guide', icon: BookOpen, description: 'Learn the basics of Nova AI Workspace' },
  { label: 'API Documentation', icon: FileText, description: 'Integrate Nova AI into your applications' },
  { label: 'Video Tutorials', icon: Video, description: 'Watch step-by-step walkthrough videos' },
  { label: 'Community Forum', icon: MessageCircle, description: 'Connect with other Nova users' },
];

export default function SupportView() {
  const [activeTab, setActiveTab] = useState('help');
  const [search, setSearch] = useState('');
  const [chatMessages, setChatMessages] = useState(SAMPLE_CHAT_MESSAGES);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });

  const handleSendChat = () => {
    if (!chatInput.trim() || isChatLoading) return;
    const userMsg = { role: 'user', content: chatInput };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsChatLoading(true);

    setTimeout(() => {
      const responses = [
        'Great question! Based on your query, I\'d recommend checking out our documentation section on that topic. You can also try the interactive tutorial for a hands-on learning experience.',
        'I understand you\'re looking for help with that. Here\'s what I suggest: First, check your workspace settings to make sure the feature is enabled. If that doesn\'t resolve it, try clearing your browser cache.',
        'That\'s a common question! The feature you\'re asking about is available on Pro plans and above. You can upgrade from the Billing page, and the new features will be available immediately.',
        'I can help with that! Let me walk you through the steps: 1) Navigate to the relevant section in the sidebar, 2) Click the create button, 3) Follow the on-screen instructions. Would you like more details on any specific step?',
      ];
      const aiMsg = { role: 'assistant', content: responses[Math.floor(Math.random() * responses.length)] };
      setChatMessages((prev) => [...prev, aiMsg]);
      setIsChatLoading(false);
    }, 1500);
  };

  const filteredCategories = HELP_CATEGORIES.filter(
    (cat) => cat.label.toLowerCase().includes(search.toLowerCase())
  );

  const filteredFaqs = FAQ_ITEMS.filter(
    (faq) =>
      faq.question.toLowerCase().includes(search.toLowerCase()) ||
      faq.answer.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Help & Support</h1>
          <p className="text-muted-foreground mt-1">Get help, browse documentation, or contact our team</p>
        </div>
        <Button onClick={() => setShowContact(true)} className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600">
          <Headphones className="w-4 h-4 mr-2" />
          Contact Us
        </Button>
      </motion.div>

      {/* Search */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <Card>
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search help articles, FAQs, and documentation..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-11"
              />
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Quick Actions */}
      {!search && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {QUICK_ACTIONS.map((action, i) => (
              <motion.div
                key={action.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + i * 0.05 }}
                whileHover={{ y: -2 }}
              >
                <Card className="cursor-pointer hover:shadow-md transition-all h-full">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-muted">
                        <action.icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-medium text-sm">{action.label}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">{action.description}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Tabs */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="help" className="gap-1.5">
              <HelpCircle className="w-3.5 h-3.5" />
              Help Center
            </TabsTrigger>
            <TabsTrigger value="faq" className="gap-1.5">
              <Lightbulb className="w-3.5 h-3.5" />
              FAQ
            </TabsTrigger>
            <TabsTrigger value="chat" className="gap-1.5">
              <Bot className="w-3.5 h-3.5" />
              AI Support
            </TabsTrigger>
          </TabsList>

          {/* Help Center Tab */}
          <TabsContent value="help" className="mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {filteredCategories.map((cat, i) => (
                <motion.div
                  key={cat.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 + i * 0.03 }}
                  whileHover={{ y: -2 }}
                >
                  <Card className="cursor-pointer hover:shadow-md transition-all h-full group">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3">
                        <cat.icon className={`w-5 h-5 ${cat.color}`} />
                        <div className="flex-1">
                          <h3 className="font-medium text-sm group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                            {cat.label}
                          </h3>
                          <p className="text-xs text-muted-foreground">{cat.count} articles</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </TabsContent>

          {/* FAQ Tab */}
          <TabsContent value="faq" className="mt-4">
            <Card>
              <CardHeader>
            <CardTitle className="text-lg">Frequently Asked Questions</CardTitle>
                <CardDescription>Find quick answers to common questions</CardDescription>
              </CardHeader>
              <CardContent>
                <Accordion type="single" collapsible className="w-full">
                  {filteredFaqs.map((faq, i) => (
                    <AccordionItem key={i} value={`faq-${i}`}>
                      <AccordionTrigger className="text-left text-sm">{faq.question}</AccordionTrigger>
                      <AccordionContent className="text-sm text-muted-foreground">{faq.answer}</AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
                {filteredFaqs.length === 0 && (
                  <div className="text-center py-8">
                    <Search className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No FAQs match your search</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* AI Support Chat Tab */}
          <TabsContent value="chat" className="mt-4">
            <Card className="flex flex-col h-[500px]">
              <CardHeader className="pb-3 border-b">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-gradient-to-r from-teal-500 to-emerald-500">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <CardTitle className="text-sm">Nova Support AI</CardTitle>
                    <CardDescription className="text-xs">Always ready to help</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-4 space-y-4">
                {chatMessages.map((msg, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                        msg.role === 'user'
                          ? 'bg-teal-500 text-white rounded-br-md'
                          : 'bg-muted rounded-bl-md'
                      }`}
                    >
                      {msg.content}
                      {msg.role === 'assistant' && (
                        <div className="flex gap-1 mt-2">
                          <Button variant="ghost" size="icon" className="h-6 w-6">
                            <ThumbsUp className="w-3 h-3" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-6 w-6">
                            <ThumbsDown className="w-3 h-3" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-6 w-6">
                            <Copy className="w-3 h-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
                {isChatLoading && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
                    <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
                      <div className="flex gap-1">
                        <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                    </div>
                  </motion.div>
                )}
              </CardContent>
              <div className="p-3 border-t">
                <div className="flex gap-2">
                  <Input
                    placeholder="Type your question..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                    disabled={isChatLoading}
                  />
                  <Button
                    onClick={handleSendChat}
                    disabled={!chatInput.trim() || isChatLoading}
                    className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 shrink-0"
                  >
                    {isChatLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </Button>
                </div>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </motion.div>

      {/* Contact Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card className="hover:shadow-md transition-shadow">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-teal-500/10">
                <Mail className="w-5 h-5 text-teal-500" />
              </div>
              <div>
                <p className="text-sm font-medium">Email Support</p>
                <p className="text-xs text-muted-foreground">support@nova-ai.com</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
          <Card className="hover:shadow-md transition-shadow">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10">
                <Clock className="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <p className="text-sm font-medium">Response Time</p>
                <p className="text-xs text-muted-foreground">Usually within 2 hours</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card className="hover:shadow-md transition-shadow">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/10">
                <BookOpen className="w-5 h-5 text-amber-500" />
              </div>
              <div>
                <p className="text-sm font-medium">Knowledge Base</p>
                <p className="text-xs text-muted-foreground">200+ help articles</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Contact Dialog */}
      <Dialog open={showContact} onOpenChange={setShowContact}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Contact Support</DialogTitle>
            <DialogDescription>Describe your issue and we'll get back to you shortly</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Name</label>
              <Input
                placeholder="Your name"
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Email</label>
              <Input
                type="email"
                placeholder="you@example.com"
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Subject</label>
              <Input
                placeholder="Brief description of your issue"
                value={contactForm.subject}
                onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Message</label>
              <Textarea
                placeholder="Please describe your issue in detail..."
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                className="min-h-[100px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowContact(false)}>Cancel</Button>
            <Button
              className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600"
              onClick={() => {
                setContactForm({ name: '', email: '', subject: '', message: '' });
                setShowContact(false);
              }}
            >
              <Send className="w-4 h-4 mr-2" />
              Send Message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}