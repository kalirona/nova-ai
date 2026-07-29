'use client';

import { useState, useMemo } from 'react';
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
  CheckCircle2,
  Activity,
  Server,
  Database,
  Cpu,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { FAQ_ITEMS } from '@/lib/constants';
import { toast } from 'sonner';

const HELP_CATEGORIES = [
  { id: 'getting-started', label: 'Getting Started', icon: Zap, count: 8, color: 'text-emerald-500' },
  { id: 'chat-ai', label: 'Chat & AI', icon: Bot, count: 12, color: 'text-violet-500' },
  { id: 'documents', label: 'Documents', icon: FileText, count: 6, color: 'text-amber-500' },
  { id: 'images', label: 'Image Generation', icon: Sparkles, count: 9, color: 'text-pink-500' },
  { id: 'agents', label: 'Agents', icon: Bot, count: 7, color: 'text-amber-500' },
  { id: 'billing', label: 'Billing & Plans', icon: Shield, count: 5, color: 'text-rose-500' },
  { id: 'api', label: 'API & Integrations', icon: Code, count: 4, color: 'text-orange-500' },
  { id: 'troubleshooting', label: 'Troubleshooting', icon: Bug, count: 11, color: 'text-red-500' },
] as const;

const SUBJECT_OPTIONS = [
  { value: 'bug-report', label: 'Bug Report' },
  { value: 'feature-request', label: 'Feature Request' },
  { value: 'billing', label: 'Billing' },
  { value: 'account', label: 'Account' },
  { value: 'other', label: 'Other' },
];

const SYSTEM_STATUS = [
  { name: 'API', status: 'Operational', icon: Server },
  { name: 'AI Models', status: 'Operational', icon: Cpu },
  { name: 'Storage', status: 'Operational', icon: Database },
];

const SAMPLE_CHAT_MESSAGES = [
  { role: 'assistant', content: "Hello! I'm Nova Support AI. How can I help you today? I can answer questions about features, billing, troubleshooting, and more." },
];

const QUICK_ACTIONS: { label: string; icon: typeof BookOpen; description: string }[] = [
  { label: 'Getting Started Guide', icon: BookOpen, description: 'Learn the basics of Nova AI Workspace' },
  { label: 'API Documentation', icon: FileText, description: 'Integrate Nova AI into your applications' },
  { label: 'Video Tutorials', icon: Video, description: 'Watch step-by-step walkthrough videos' },
  { label: 'Community Forum', icon: MessageCircle, description: 'Connect with other Nova users' },
];

const POPULAR_ARTICLES = [
  { title: 'Getting Started', readTime: '5 min read' },
  { title: 'API Keys Guide', readTime: '5 min read' },
  { title: 'Credits Explained', readTime: '5 min read' },
  { title: 'Team Collaboration', readTime: '5 min read' },
];

export default function SupportView() {
  const [activeTab, setActiveTab] = useState('help');
  const [search, setSearch] = useState('');
  const [faqSearch, setFaqSearch] = useState('');
  const [chatMessages, setChatMessages] = useState(SAMPLE_CHAT_MESSAGES);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [contactSent, setContactSent] = useState(false);

  const handleSendChat = () => {
    if (!chatInput.trim() || isChatLoading) return;
    const userMsg = { role: 'user' as const, content: chatInput };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsChatLoading(true);

    setTimeout(() => {
      const responses = [
        "Great question! Based on your query, I'd recommend checking out our documentation section on that topic. You can also try the interactive tutorial for a hands-on learning experience.",
        "I understand you're looking for help with that. Here's what I suggest: First, check your workspace settings to make sure the feature is enabled. If that doesn't resolve it, try clearing your browser cache.",
        "That's a common question! The feature you're asking about is available on Pro plans and above. You can upgrade from the Billing page, and the new features will be available immediately.",
        "I can help with that! Let me walk you through the steps: 1) Navigate to the relevant section in the sidebar, 2) Click the create button, 3) Follow the on-screen instructions. Would you like more details on any specific step?",
      ];
      const aiMsg = { role: 'assistant' as const, content: responses[Math.floor(Math.random() * responses.length)] };
      setChatMessages((prev) => [...prev, aiMsg]);
      setIsChatLoading(false);
    }, 1500);
  };

  const filteredCategories = HELP_CATEGORIES.filter(
    (cat) => cat.label.toLowerCase().includes(search.toLowerCase())
  );

  const filteredFaqCategories = useMemo(() => {
    if (!faqSearch.trim()) return FAQ_ITEMS;
    return FAQ_ITEMS.map((cat) => ({
      ...cat,
      items: cat.items.filter(
        (item) =>
          item.question.toLowerCase().includes(faqSearch.toLowerCase()) ||
          item.answer.toLowerCase().includes(faqSearch.toLowerCase())
      ),
    })).filter((cat) => cat.items.length > 0);
  }, [faqSearch]);

  const totalFaqCount = filteredFaqCategories.reduce((sum, cat) => sum + cat.items.length, 0);

  const openContact = () => {
    setContactSent(false);
    setContactForm({ name: '', email: '', subject: '', message: '' });
    setShowContact(true);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Help & Support</h1>
          <p className="text-muted-foreground mt-1">Get help, browse documentation, or contact our team</p>
        </div>
        <Button onClick={openContact} className="bg-nova hover:bg-nova/90 text-nova-foreground">
          <Headphones className="w-4 h-4 mr-2" />
          Contact Us
        </Button>
      </motion.div>

      {/* System Status Card */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.02 }}>
        <Card className="border-border/50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-3">
              <Activity className="w-4 h-4 text-emerald-500" />
              <span className="text-sm font-medium">System Status</span>
              <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-200">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                All Systems Operational
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {SYSTEM_STATUS.map((service) => (
                <div key={service.name} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <service.icon className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{service.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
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

      {/* Tabs + Sidebar Layout */}
      <div className="flex flex-col lg:flex-row gap-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="flex-1 min-w-0">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="help" className="gap-1.5">
                <HelpCircle className="w-3.5 h-3.5" />
                Help Center
              </TabsTrigger>
              <TabsTrigger value="faq" className="gap-1.5">
                <Lightbulb className="w-3.5 h-3.5" />
                FAQ
                <Badge variant="secondary" className="ml-1 text-[10px] px-1.5">{totalFaqCount}</Badge>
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
                            <h3 className="font-medium text-sm group-hover:text-nova transition-colors">{cat.label}</h3>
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
            <TabsContent value="faq" className="mt-4 space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input placeholder="Search questions..." value={faqSearch} onChange={(e) => setFaqSearch(e.target.value)} className="pl-10 h-10" />
              </div>
              <div className="flex gap-2 flex-wrap">
                {['Account', 'Billing', 'API Keys', 'Integrations', 'Security'].map((chip) => (
                  <Badge key={chip} variant="outline" className="cursor-pointer hover:bg-nova/10 hover:text-nova hover:border-nova/30 transition-colors text-xs" onClick={() => setFaqSearch(chip)}>
                    {chip}
                  </Badge>
                ))}
              </div>
              {filteredFaqCategories.length === 0 ? (
                <div className="text-center py-12">
                  <Search className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No FAQs match your search</p>
                </div>
              ) : (
                filteredFaqCategories.map((category) => (
                  <Card key={category.category}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">{category.category}</Badge>
                        <span className="text-xs text-muted-foreground">{category.items.length} questions</span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <Accordion type="single" collapsible className="w-full">
                        {category.items.map((faq, i) => (
                          <AccordionItem key={`${category.category}-${i}`} value={`${category.category}-faq-${i}`}>
                            <AccordionTrigger className="text-left text-sm">{faq.question}</AccordionTrigger>
                            <AccordionContent className="text-sm text-muted-foreground">{faq.answer}</AccordionContent>
                          </AccordionItem>
                        ))}
                      </Accordion>
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>

            {/* AI Support Chat Tab */}
            <TabsContent value="chat" className="mt-4">
              <Card className="flex flex-col h-[500px]">
                <CardHeader className="pb-3 border-b">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-gradient-to-r from-nova to-teal-500">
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
                    <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${msg.role === 'user' ? 'bg-nova text-white rounded-br-md' : 'bg-muted rounded-bl-md'}`}>
                        {msg.content}
                        {msg.role === 'assistant' && (
                          <div className="flex gap-1 mt-2">
                            <Button variant="ghost" size="icon" className="h-6 w-6"><ThumbsUp className="w-3 h-3" /></Button>
                            <Button variant="ghost" size="icon" className="h-6 w-6"><ThumbsDown className="w-3 h-3" /></Button>
                            <Button variant="ghost" size="icon" className="h-6 w-6"><Copy className="w-3 h-3" /></Button>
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
                    <Input placeholder="Type your question..." value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSendChat()} disabled={isChatLoading} />
                    <Button onClick={handleSendChat} disabled={!chatInput.trim() || isChatLoading} className="bg-nova hover:bg-nova/90 text-nova-foreground shrink-0">
                      {isChatLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </motion.div>

        {/* Popular Articles Sidebar */}
        <div className="w-full lg:w-72 shrink-0 space-y-4">
          <h3 className="text-sm font-semibold">Popular Articles</h3>
          <div className="space-y-2">
            {POPULAR_ARTICLES.map((article, i) => (
              <motion.div key={article.title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.05 }}>
                <Card className="hover:shadow-md hover:border-nova/30 transition-all cursor-pointer group">
                  <CardContent className="p-3">
                    <div className="flex items-start gap-2.5">
                      <div className="p-2 rounded-lg bg-nova/10 shrink-0">
                        <FileText className="w-4 h-4 text-nova" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-medium group-hover:text-nova transition-colors">{article.title}</h4>
                        <Badge variant="secondary" className="text-[10px] mt-1">{article.readTime}</Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
          <Separator className="my-3" />
          <h3 className="text-sm font-semibold">Contact Info</h3>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-nova/10"><Mail className="w-5 h-5 text-nova" /></div>
                <div><p className="text-sm font-medium">Email Support</p><p className="text-xs text-muted-foreground">support@nova-ai.com</p></div>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/10"><Clock className="w-5 h-5 text-emerald-500" /></div>
                <div><p className="text-sm font-medium">Response Time</p><p className="text-xs text-muted-foreground">Usually within 2 hours</p></div>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/10"><BookOpen className="w-5 h-5 text-amber-500" /></div>
                <div><p className="text-sm font-medium">Knowledge Base</p><p className="text-xs text-muted-foreground">200+ help articles</p></div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>

      {/* Contact Dialog */}
      <Dialog open={showContact} onOpenChange={(v) => { setShowContact(v); if (!v) setContactSent(false); }}>
        <DialogContent className="max-w-md">
          {contactSent ? (
            <div className="py-8 flex flex-col items-center text-center space-y-4">
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }} className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center">
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 15, delay: 0.15 }}>
                  <CheckCircle2 className="w-10 h-10 text-emerald-500" />
                </motion.div>
              </motion.div>
              <div className="space-y-1">
                <h3 className="text-lg font-semibold">Message sent!</h3>
                <p className="text-sm text-muted-foreground">We&apos;ll respond within 24h</p>
              </div>
              <Button variant="outline" onClick={() => { setContactSent(false); setContactForm({ name: '', email: '', subject: '', message: '' }); }}>
                Send Another
              </Button>
            </div>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Contact Support</DialogTitle>
                <DialogDescription>Describe your issue and we&apos;ll get back to you shortly</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="contact-name">Name</Label>
                  <Input id="contact-name" placeholder="Your name" value={contactForm.name} onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-email">Email</Label>
                  <Input id="contact-email" type="email" placeholder="you@example.com" value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-subject">Subject</Label>
                  <Select value={contactForm.subject} onValueChange={(v) => setContactForm({ ...contactForm, subject: v })}>
                    <SelectTrigger id="contact-subject"><SelectValue placeholder="Select a subject" /></SelectTrigger>
                    <SelectContent>{SUBJECT_OPTIONS.map((opt) => (<SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>))}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-message">Message</Label>
                  <Textarea id="contact-message" placeholder="Please describe your issue in detail..." value={contactForm.message} onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })} className="min-h-[100px]" />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowContact(false)}>Cancel</Button>
                <Button className="bg-nova hover:bg-nova/90 text-nova-foreground" onClick={() => { setContactSent(true); toast.success('Message sent!'); }}>
                  <Send className="w-4 h-4 mr-2" />Send Message
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
