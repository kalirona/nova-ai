'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAppStore } from '@/lib/store';
import { IMAGE_STYLES } from '@/lib/types';
import type { GeneratedImage } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Image as ImageIcon, Sparkles, Loader2, Download, Trash2,
  Info, X, Wand2, Calendar, Ruler, Palette, Cpu, Layers,
  ChevronRight, ZoomIn, Grid3X3, Heart, Check,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

function authHeaders() { return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` }; }

// Aspect ratio options
const ASPECT_RATIOS = [
  { id: '1:1', label: '1:1', width: 1024, height: 1024, shape: 'square' as const },
  { id: '16:9', label: '16:9', width: 1024, height: 576, shape: 'wide' as const },
  { id: '9:16', label: '9:16', width: 576, height: 1024, shape: 'tall' as const },
  { id: '4:3', label: '4:3', width: 1024, height: 768, shape: 'landscape' as const },
];

// Style gradient colors for visual cards
const STYLE_GRADIENTS: Record<string, string> = {
  'realistic': 'from-emerald-500/20 to-teal-600/20 border-emerald-500/30 hover:border-emerald-500/50',
  'digital-art': 'from-violet-500/20 to-purple-600/20 border-violet-500/30 hover:border-violet-500/50',
  'anime': 'from-pink-500/20 to-rose-600/20 border-pink-500/30 hover:border-pink-500/50',
  '3d-render': 'from-amber-500/20 to-orange-600/20 border-amber-500/30 hover:border-amber-500/50',
  'watercolor': 'from-sky-500/20 to-cyan-600/20 border-sky-500/30 hover:border-sky-500/50',
  'oil-painting': 'from-red-500/20 to-rose-600/20 border-red-500/30 hover:border-red-500/50',
  'pixel-art': 'from-lime-500/20 to-green-600/20 border-lime-500/30 hover:border-lime-500/50',
  'minimalist': 'from-gray-500/20 to-slate-600/20 border-gray-500/30 hover:border-gray-500/50',
  'cinematic': 'from-yellow-500/20 to-amber-600/20 border-yellow-500/30 hover:border-yellow-500/50',
  'illustration': 'from-indigo-500/20 to-blue-600/20 border-indigo-500/30 hover:border-indigo-500/50',
};

const STYLE_ACCENT_COLORS: Record<string, string> = {
  'realistic': 'text-emerald-400',
  'digital-art': 'text-violet-400',
  'anime': 'text-pink-400',
  '3d-render': 'text-amber-400',
  'watercolor': 'text-sky-400',
  'oil-painting': 'text-red-400',
  'pixel-art': 'text-lime-400',
  'minimalist': 'text-gray-400',
  'cinematic': 'text-yellow-400',
  'illustration': 'text-indigo-400',
};

// Shimmer progress bar component
function ShimmerProgress() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="space-y-2"
    >
      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-nova/40 via-nova to-nova/40"
          initial={{ width: '0%' }}
          animate={{ width: '100%' }}
          transition={{ duration: 12, ease: 'linear' }}
        />
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-transparent via-white/30 to-transparent -mt-1.5"
          animate={{ x: ['-100%', '200%'] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
        />
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
        >
          <Sparkles className="w-3 h-3 text-nova" />
        </motion.div>
        <span>Creating your masterpiece...</span>
      </div>
    </motion.div>
  );
}

// Empty state with gradient placeholders
function EmptyGallery() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-md"
      >
        <div className="relative w-48 h-48 mx-auto mb-6">
          {/* Gradient placeholder cards */}
          <motion.div
            className="absolute top-0 left-0 w-24 h-24 rounded-xl bg-gradient-to-br from-nova/20 to-emerald-500/20 border border-nova/10 shadow-sm"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
          />
          <motion.div
            className="absolute top-4 right-0 w-20 h-20 rounded-xl bg-gradient-to-br from-violet-500/20 to-pink-500/20 border border-violet-500/10 shadow-sm"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
          />
          <motion.div
            className="absolute bottom-0 left-8 w-28 h-20 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/10 shadow-sm"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 }}
          />
          <motion.div
            className="absolute top-12 left-12 w-16 h-16 rounded-xl bg-gradient-to-br from-sky-500/20 to-cyan-500/20 border border-sky-500/10 shadow-sm"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 }}
          />
          {/* Center sparkles icon */}
          <motion.div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-2xl nova-gradient flex items-center justify-center shadow-lg"
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Sparkles className="w-7 h-7 text-white" />
          </motion.div>
        </div>

        <motion.h3
          className="text-lg font-semibold mb-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          Your gallery is empty
        </motion.h3>
        <motion.p
          className="text-sm text-muted-foreground mb-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
        >
          Describe what you want to see and let Nova bring your vision to life.
        </motion.p>
        <motion.div
          className="flex flex-wrap justify-center gap-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
        >
          {['A serene mountain landscape', 'Futuristic city skyline', 'Abstract digital art', 'Cute robot character'].map((example, i) => (
            <button
              key={i}
              onClick={() => {
                const input = document.querySelector<HTMLTextAreaElement>('textarea[placeholder*="Describe"]');
                if (input) { input.value = example; input.dispatchEvent(new Event('input', { bubbles: true })); }
              }}
              className="px-3 py-1.5 rounded-full border border-border/50 bg-background/80 text-xs text-muted-foreground hover:text-foreground hover:border-nova/30 hover:bg-nova/5 transition-all"
            >
              {example}
            </button>
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
}

// Aspect ratio visual button
function AspectRatioButton({ ratio, selected, onClick }: { ratio: typeof ASPECT_RATIOS[number]; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-all ${
        selected
          ? 'border-nova bg-nova/10 shadow-sm shadow-nova/10'
          : 'border-border/50 hover:border-border bg-background'
      }`}
    >
      <div className="flex items-center justify-center w-8 h-8">
        {ratio.shape === 'square' && (
          <div className="w-5 h-5 rounded-sm border-2 border-current" style={{ color: selected ? 'var(--nova)' : 'currentColor' }} />
        )}
        {ratio.shape === 'wide' && (
          <div className="w-7 h-4 rounded-sm border-2 border-current" style={{ color: selected ? 'var(--nova)' : 'currentColor' }} />
        )}
        {ratio.shape === 'tall' && (
          <div className="w-4 h-6 rounded-sm border-2 border-current" style={{ color: selected ? 'var(--nova)' : 'currentColor' }} />
        )}
        {ratio.shape === 'landscape' && (
          <div className="w-6 h-[18px] rounded-sm border-2 border-current" style={{ color: selected ? 'var(--nova)' : 'currentColor' }} />
        )}
      </div>
      <span className={`text-[10px] font-medium ${selected ? 'text-nova' : 'text-muted-foreground'}`}>{ratio.label}</span>
    </button>
  );
}

// Image details panel
function ImageDetailsPanel({ image, onClose }: { image: GeneratedImage; onClose: () => void }) {
  const downloadImage = async () => {
    if (!image.url) return;
    try {
      const response = await fetch(image.url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nova-${image.id.slice(0, 8)}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success('Image downloaded!');
    } catch {
      toast.error('Failed to download image');
    }
  };

  return (
    <motion.div
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="w-full lg:w-96 border-l border-border bg-card flex flex-col h-full shrink-0"
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <h3 className="font-semibold text-sm flex items-center gap-2">
          <Info className="w-4 h-4 text-nova" />
          Image Details
        </h3>
        <Button variant="ghost" size="icon" className="w-7 h-7" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {/* Image preview */}
          <div className="aspect-square rounded-xl bg-muted overflow-hidden">
            {image.url ? (
              <img src={image.url} alt={image.prompt} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <ImageIcon className="w-12 h-12 text-muted-foreground/30" />
              </div>
            )}
          </div>

          {/* Download button */}
          <Button
            onClick={downloadImage}
            className="w-full bg-nova hover:bg-nova/90 text-nova-foreground"
            disabled={!image.url}
          >
            <Download className="w-4 h-4 mr-2" />
            Download Image
          </Button>

          <Separator />

          {/* Details */}
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Wand2 className="w-3 h-3" /> Prompt
              </p>
              <p className="text-sm leading-relaxed">{image.prompt}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Palette className="w-3 h-3" /> Style
                </p>
                <Badge variant="outline" className="text-xs">
                  {image.style}
                </Badge>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Ruler className="w-3 h-3" /> Size
                </p>
                <Badge variant="outline" className="text-xs">
                  {image.width}×{image.height}
                </Badge>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Cpu className="w-3 h-3" /> Model
                </p>
                <p className="text-xs font-medium">{image.model || 'Default'}</p>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Calendar className="w-3 h-3" /> Created
                </p>
                <p className="text-xs font-medium">{new Date(image.createdAt).toLocaleDateString()}</p>
              </div>
            </div>
          </div>
        </div>
      </ScrollArea>
    </motion.div>
  );
}

export function ImagesView() {
  const { user } = useAppStore();
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('realistic');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [generating, setGenerating] = useState(false);
  const [selectedImage, setSelectedImage] = useState<GeneratedImage | null>(null);
  const [batchCount, setBatchCount] = useState(0);
  const [promptHistory, setPromptHistory] = useState<string[]>([]);
  const [favoriteImages, setFavoriteImages] = useState<Set<string>>(new Set());
  const [imageWidth, setImageWidth] = useState(1024);
  const [imageHeight, setImageHeight] = useState(1024);

  const IMAGE_PRESETS = [
    { label: '512×512', width: 512, height: 512 },
    { label: '768×768', width: 768, height: 768 },
    { label: '1024×1024', width: 1024, height: 1024 },
    { label: '1024×1792', width: 1024, height: 1792 },
    { label: '1792×1024', width: 1792, height: 1024 },
  ];

  const isPresetActive = (preset: typeof IMAGE_PRESETS[number]) => imageWidth === preset.width && imageHeight === preset.height;

  const currentRatio = ASPECT_RATIOS.find((r) => r.id === aspectRatio) || ASPECT_RATIOS[0];

  const load = () => {
    fetch('/api/images', { headers: authHeaders() }).then((r) => r.json()).then(setImages).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const generateSingle = useCallback(async (promptText: string, styleName: string, w: number, h: number): Promise<GeneratedImage | null> => {
    try {
      const res = await fetch('/api/images', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ prompt: promptText, style: styleName, width: w, height: h }),
      });
      if (!res.ok) { const d = await res.json(); toast.error(d.error); return null; }
      return await res.json();
    } catch { toast.error('Failed'); return null; }
  }, []);

  const addToPromptHistory = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setPromptHistory((prev) => {
      const filtered = prev.filter((p) => p !== trimmed);
      return [trimmed, ...filtered].slice(0, 10);
    });
  };

  const generate = async () => {
    if (!prompt.trim()) return;
    addToPromptHistory(prompt);
    setGenerating(true);
    setBatchCount(0);
    try {
      const img = await generateSingle(prompt, style, currentRatio.width, currentRatio.height);
      if (img) {
        setImages((prev) => [img, ...prev]);
        toast.success('Image generated!');
      }
      setPrompt('');
    } catch { toast.error('Failed'); } finally { setGenerating(false); setBatchCount(0); }
  };

  const batchGenerate = async () => {
    if (!prompt.trim()) return;
    addToPromptHistory(prompt);
    setGenerating(true);
    setBatchCount(4);
    try {
      const results = await Promise.allSettled(
        Array.from({ length: 4 }, (_, i) =>
          generateSingle(`${prompt}, variation ${i + 1}`, style, currentRatio.width, currentRatio.height)
        )
      );
      const newImages = results
        .filter((r): r is PromiseFulfilledResult<GeneratedImage | null> => r.status === 'fulfilled' && r.value !== null)
        .map((r) => r.value!);
      if (newImages.length > 0) {
        setImages((prev) => [...newImages.reverse(), ...prev]);
        toast.success(`${newImages.length} images generated!`);
      }
      setPrompt('');
    } catch { toast.error('Failed'); } finally { setGenerating(false); setBatchCount(0); }
  };

  const deleteImage = async (id: string) => {
    await fetch('/api/images', { method: 'DELETE', headers: authHeaders(), body: JSON.stringify({ id }) });
    setImages((prev) => prev.filter((i) => i.id !== id));
    if (selectedImage?.id === id) setSelectedImage(null);
    toast.success('Deleted');
  };

  const toggleFavoriteImage = (id: string) => {
    setFavoriteImages((prev) => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); } else { next.add(id); }
      return next;
    });
  };

  const downloadImage = async (image: GeneratedImage) => {
    if (!image.url) return;
    try {
      const response = await fetch(image.url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nova-${image.id.slice(0, 8)}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success('Image downloaded!');
    } catch {
      toast.error('Failed to download image');
    }
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-screen overflow-hidden">
      {/* Generator panel */}
      <div className="w-full lg:w-80 border-r border-border p-4 flex flex-col gap-4 shrink-0 overflow-y-auto">
        <div>
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-nova" />
            Generate Image
          </h3>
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

            {/* Style selector - visual cards */}
            <div className="space-y-2">
              <Label className="text-xs">Style</Label>
              <div className="grid grid-cols-2 gap-1.5">
                {IMAGE_STYLES.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setStyle(s.id)}
                    className={`relative overflow-hidden rounded-lg p-2.5 text-left transition-all border ${
                      style === s.id
                        ? `bg-gradient-to-br ${STYLE_GRADIENTS[s.id]} border-current`
                        : 'border-border/50 hover:border-border bg-background'
                    }`}
                  >
                    <p className={`text-xs font-medium truncate ${style === s.id ? STYLE_ACCENT_COLORS[s.id] : 'text-foreground'}`}>
                      {s.label}
                    </p>
                    {style === s.id && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="absolute top-1.5 right-1.5"
                      >
                        <div className="w-1.5 h-1.5 rounded-full bg-current" />
                      </motion.div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Image Size Presets */}
            <div className="space-y-2">
              <Label className="text-xs">Size Presets</Label>
              <div className="flex flex-wrap gap-1.5">
                {IMAGE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => { setImageWidth(preset.width); setImageHeight(preset.height); }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-all flex items-center gap-1 ${
                      isPresetActive(preset)
                        ? 'bg-nova/10 border-nova/30 text-nova'
                        : 'border-border/50 text-muted-foreground hover:border-border hover:text-foreground'
                    }`}
                  >
                    {preset.label}
                    {isPresetActive(preset) && <Check className="w-3 h-3" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect ratio selector */}
            <div className="space-y-2">
              <Label className="text-xs">Aspect Ratio</Label>
              <div className="flex gap-2">
                {ASPECT_RATIOS.map((ratio) => (
                  <AspectRatioButton
                    key={ratio.id}
                    ratio={ratio}
                    selected={aspectRatio === ratio.id}
                    onClick={() => setAspectRatio(ratio.id)}
                  />
                ))}
              </div>
            </div>

            {/* Prompt History */}
            {promptHistory.length > 0 && (
              <div className="space-y-2">
                <Label className="text-xs">Recent Prompts</Label>
                <div className="flex flex-wrap gap-1.5">
                  {promptHistory.map((histPrompt, i) => (
                    <button
                      key={`${i}-${histPrompt.slice(0, 8)}`}
                      onClick={() => setPrompt(histPrompt)}
                      className="px-2.5 py-1 rounded-full bg-muted/50 hover:bg-muted text-[11px] text-muted-foreground hover:text-foreground transition-all max-w-[140px] truncate"
                      title={histPrompt}
                    >
                      {histPrompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Progress bar while generating */}
            {generating && <ShimmerProgress />}

            <div className="space-y-2">
              <Button onClick={generate} disabled={generating || !prompt.trim()} className="w-full bg-nova hover:bg-nova/90 text-nova-foreground">
                {generating ? (
                  <><Loader2 className="w-4 h-4 animate-spin mr-2" />Generating...</>
                ) : (
                  <><Sparkles className="w-4 h-4 mr-2" />Generate (5 credits)</>
                )}
              </Button>
              <Button
                onClick={batchGenerate}
                disabled={generating || !prompt.trim()}
                variant="outline"
                className="w-full text-sm border-border/50 hover:border-nova/30"
              >
                {generating ? (
                  <><Loader2 className="w-4 h-4 animate-spin mr-2" />Generating...</>
                ) : (
                  <><Layers className="w-4 h-4 mr-2 text-nova" />Generate 4 Variations (20 credits)</>
                )}
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground text-center">Each generation costs 5 credits. You have {user?.credits ?? 100}.</p>
          </div>
        </div>
      </div>

      {/* Gallery */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="px-6 pt-4 pb-2 flex items-center justify-between shrink-0">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-muted-foreground" />
            Gallery ({images.length})
          </h3>
        </div>
        <ScrollArea className="flex-1 px-6 pb-6">
          {images.length === 0 ? (
            <EmptyGallery />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {images.map((img, i) => (
                <motion.div key={img.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.02 }}>
                  <Card
                    className={`border-border/50 overflow-hidden group cursor-pointer hover:border-border hover:shadow-lg hover:scale-[1.02] transition-all duration-200 ${favoriteImages.has(img.id) ? 'ring-2 ring-nova/30' : ''}`}
                    onClick={() => setSelectedImage(img)}
                  >
                    <div className="aspect-square bg-muted flex items-center justify-center relative">
                      {img.url ? (
                        <img src={img.url} alt={img.prompt} className="w-full h-full object-cover" loading="lazy" />
                      ) : (
                        <ImageIcon className="w-8 h-8 text-muted-foreground/30" />
                      )}
                      {/* Hover overlay */}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); setSelectedImage(img); }}
                          className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors"
                        >
                          <ZoomIn className="w-4 h-4" />
                        </button>
                        {img.url && (
                          <button
                            onClick={(e) => { e.stopPropagation(); downloadImage(img); }}
                            className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteImage(img.id); }}
                          className="p-2 rounded-full bg-white/20 hover:bg-red-500/80 text-white transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {/* Favorite heart button */}
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleFavoriteImage(img.id); }}
                        className={`absolute top-2 left-2 p-1.5 rounded-full transition-all ${
                          favoriteImages.has(img.id)
                            ? 'bg-white/90 shadow-sm'
                            : 'bg-black/20 opacity-0 group-hover:opacity-100 hover:bg-black/30'
                        }`}
                        aria-label={favoriteImages.has(img.id) ? 'Remove from favorites' : 'Add to favorites'}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            favoriteImages.has(img.id)
                              ? 'fill-red-500 text-red-500'
                              : 'text-white'
                          }`}
                        />
                      </button>
                      {/* Download badge on card */}
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Badge variant="secondary" className="text-[9px] h-5 bg-background/80 backdrop-blur-sm border-0 shadow-sm">
                          {img.width}×{img.height}
                        </Badge>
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
        </ScrollArea>
      </div>

      {/* Image details side panel */}
      <AnimatePresence>
        {selectedImage && (
          <ImageDetailsPanel
            image={selectedImage}
            onClose={() => setSelectedImage(null)}
          />
        )}
      </AnimatePresence>

      {/* Image detail modal (lightbox) */}
      {selectedImage && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setSelectedImage(null)}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-2xl w-full bg-card rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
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
