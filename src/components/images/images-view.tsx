'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { IMAGE_STYLES } from '@/lib/types';
import type { GeneratedImage } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Image as ImageIcon, Sparkles, Loader2, Download, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

function authHeaders() { return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` }; }

export function ImagesView() {
  const { user } = useAppStore();
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('realistic');
  const [generating, setGenerating] = useState(false);
  const [selectedImage, setSelectedImage] = useState<GeneratedImage | null>(null);

  const load = () => {
    fetch('/api/images', { headers: authHeaders() }).then((r) => r.json()).then(setImages).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const generate = async () => {
    if (!prompt.trim()) return;
    setGenerating(true);
    try {
      const res = await fetch('/api/images', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ prompt, style }),
      });
      if (!res.ok) { const d = await res.json(); toast.error(d.error); return; }
      const img = await res.json();
      setImages((prev) => [img, ...prev]);
      toast.success('Image generated!');
      setPrompt('');
    } catch { toast.error('Failed'); } finally { setGenerating(false); }
  };

  const deleteImage = async (id: string) => {
    await fetch('/api/images', { method: 'DELETE', headers: authHeaders(), body: JSON.stringify({ id }) });
    setImages((prev) => prev.filter((i) => i.id !== id));
    if (selectedImage?.id === id) setSelectedImage(null);
    toast.success('Deleted');
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-screen overflow-hidden">
      {/* Generator panel */}
      <div className="w-full lg:w-80 border-r border-border p-4 flex flex-col gap-4 shrink-0 overflow-y-auto">
        <div>
          <h3 className="font-semibold text-sm mb-3">Generate Image</h3>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label className="text-xs">Prompt</Label>
              <Textarea
                placeholder="Describe the image you want to create..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                className="text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Style</Label>
              <Select value={style} onValueChange={setStyle}>
                <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {IMAGE_STYLES.map((s) => (<SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={generate} disabled={generating || !prompt.trim()} className="w-full bg-nova hover:bg-nova/90 text-nova-foreground">
              {generating ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Generating...</> : <><Sparkles className="w-4 h-4 mr-2" />Generate (5 credits)</>}
            </Button>
            <p className="text-[10px] text-muted-foreground text-center">Each generation costs 5 credits. You have {user?.credits ?? 100}.</p>
          </div>
        </div>
      </div>

      {/* Gallery */}
      <div className="flex-1 overflow-y-auto p-6">
        <h3 className="font-semibold text-sm mb-4">Gallery ({images.length})</h3>
        {images.length === 0 ? (
          <div className="text-center py-16">
            <ImageIcon className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <h3 className="font-medium">No images yet</h3>
            <p className="text-sm text-muted-foreground mt-1">Generate your first image.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {images.map((img, i) => (
              <motion.div key={img.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.02 }}>
                <Card className="border-border/50 overflow-hidden group cursor-pointer hover:border-border transition-colors" onClick={() => setSelectedImage(img)}>
                  <div className="aspect-square bg-muted flex items-center justify-center relative">
                    {img.url ? (
                      <img src={img.url} alt={img.prompt} className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-8 h-8 text-muted-foreground/30" />
                    )}
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="text-white text-xs text-center px-2 line-clamp-3">{img.prompt}</span>
                    </div>
                  </div>
                  <CardContent className="p-2">
                    <p className="text-[11px] text-muted-foreground truncate">{img.prompt}</p>
                    <div className="flex items-center gap-1 mt-1">
                      <Badge variant="outline" className="text-[9px]">{img.style}</Badge>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Image detail modal */}
      {selectedImage && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setSelectedImage(null)}>
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl w-full bg-card rounded-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="aspect-square bg-muted">
              {selectedImage.url ? (
                <img src={selectedImage.url} alt={selectedImage.prompt} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center"><ImageIcon className="w-16 h-16 text-muted-foreground/30" /></div>
              )}
            </div>
            <div className="p-4">
              <p className="text-sm">{selectedImage.prompt}</p>
              <div className="flex items-center gap-2 mt-2">
                <Badge variant="outline" className="text-xs">{selectedImage.style}</Badge>
                <Badge variant="outline" className="text-xs">{selectedImage.width}x{selectedImage.height}</Badge>
                <span className="text-xs text-muted-foreground ml-auto">{new Date(selectedImage.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
