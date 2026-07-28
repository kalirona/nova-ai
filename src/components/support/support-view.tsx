'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { HelpCircle, Mail, MessageSquare, BookOpen, ExternalLink, Send, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

const RESOURCES = [
  { name: 'Documentation', desc: 'Learn how to use Nova AI', icon: BookOpen, url: '#' },
  { name: 'Community Forum', desc: 'Connect with other users', icon: MessageSquare, url: '#' },
  { name: 'Email Support', desc: 'Get help from our team', icon: Mail, url: '#' },
];

export function SupportView() {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!subject.trim() || !message.trim()) return;
    setSending(true);
    await new Promise((r) => setTimeout(r, 1000));
    toast.success('Support ticket submitted!');
    setSubject(''); setMessage(''); setSending(false);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div><h2 className="text-xl font-bold">Support</h2><p className="text-sm text-muted-foreground">Get help and learn more.</p></div>
        <div className="grid sm:grid-cols-3 gap-4">
          {RESOURCES.map((r, i) => (
            <Card key={r.name} className="border-border/50 hover:border-border transition-colors cursor-pointer">
              <CardContent className="p-4 flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-nova/10 flex items-center justify-center shrink-0"><r.icon className="w-5 h-5 text-nova" /></div>
                <div><h3 className="font-semibold text-sm">{r.name}</h3><p className="text-xs text-muted-foreground mt-0.5">{r.desc}</p></div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card className="border-border/50">
          <CardContent className="p-5 space-y-4">
            <h3 className="font-semibold text-sm">Contact Support</h3>
            <div className="space-y-2"><Label>Subject</Label><Input placeholder="How can we help?" value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
            <div className="space-y-2"><Label>Message</Label><Textarea placeholder="Describe your issue..." value={message} onChange={(e) => setMessage(e.target.value)} rows={4} /></div>
            <Button onClick={send} disabled={sending || !subject.trim() || !message.trim()} className="bg-nova hover:bg-nova/90 text-nova-foreground">
              {sending ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Sending...</> : <><Send className="w-4 h-4 mr-2" />Send Message</>}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}