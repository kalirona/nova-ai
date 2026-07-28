'use client';

import { useState } from 'react';
import { useAppStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Search, Sparkles, Loader2, Globe, FileText, BarChart3 } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';

function authHeaders() { return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` }; }

export function ResearchView() {
  const { user, currentModel, setCurrentSection } = useAppStore();
  const [query, setQuery] = useState('');
  const [researching, setResearching] = useState(false);
  const [result, setResult] = useState('');

  const doResearch = async () => {
    if (!query.trim()) return;
    setResearching(true);
    setResult('');
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({
          messages: [
            { role: 'system', content: 'You are a deep research assistant. Provide thorough, well-structured research with sections, key findings, and actionable insights. Use markdown formatting with headers, bullet points, and tables where appropriate.' },
            { role: 'user', content: query },
          ],
          model: currentModel,
        }),
      });
      const data = await res.json();
      setResult(data.content || JSON.stringify(data));
    } catch { setResult('Research failed. Please try again.'); } finally { setResearching(false); }
  };

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden">
      <div className="border-b border-border p-4 shrink-0">
        <div className="max-w-3xl mx-auto space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Search className="w-4 h-4 text-nova" /> Deep Research
          </h3>
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="What do you want to research?" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && doResearch()} className="pl-9" />
            </div>
            <Button onClick={doResearch} disabled={researching || !query.trim()} className="bg-nova hover:bg-nova/90 text-nova-foreground">
              {researching ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Researching...</> : <><Sparkles className="w-4 h-4 mr-2" />Research</>}
            </Button>
          </div>
          <div className="flex gap-2 flex-wrap">
            {['Market Analysis', 'Competitor Research', 'Industry Trends', 'Technology Landscape', 'Content Strategy'].map((t) => (
              <button key={t} onClick={() => setQuery(t)} className="text-xs px-2.5 py-1 rounded-full border border-border/50 text-muted-foreground hover:text-foreground hover:border-border transition-colors">{t}</button>
            ))}
          </div>
        </div>
      </div>
      <ScrollArea className="flex-1 p-6">
        <div className="max-w-3xl mx-auto">
          {researching ? (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="w-12 h-12 rounded-2xl nova-gradient flex items-center justify-center mb-4 animate-pulse">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <p className="text-sm text-muted-foreground">Researching &quot;{query}&quot;...</p>
            </div>
          ) : result ? (
            <div className="prose-nova"><ReactMarkdown>{result}</ReactMarkdown></div>
          ) : (
            <div className="text-center py-16">
              <Globe className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
              <h3 className="font-medium mb-1">Deep Research</h3>
              <p className="text-sm text-muted-foreground">Enter a topic to get comprehensive AI-powered research with insights and analysis.</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
