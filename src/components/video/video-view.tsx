'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { useAppStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Video,
  Play,
  Download,
  Trash2,
  Clock,
  Sparkles,
  Film,
  Monitor,
  Smartphone,
  Square,
  Building2,
  Megaphone,
  Presentation,
  MessageSquareQuote,
  Award,
  BookOpen,
  Share2,
  RotateCcw,
  Loader2,
  HardDrive,
  Timer,
  Layers,
  CheckCircle2,
  XCircle,
  ChevronRight,
  Clapperboard,
} from 'lucide-react';

// --- Types ---

type VideoStyle = 'corporate' | 'social-media' | 'explainer' | 'cinematic' | 'minimal';
type VideoDuration = 15 | 30 | 60 | 120;
type VideoAspect = '16:9' | '9:16' | '1:1';
type VideoStatus = 'completed' | 'processing' | 'failed';

type GenerationStage =
  | 'Analyzing prompt...'
  | 'Generating storyboard...'
  | 'Rendering frames...'
  | 'Encoding video...'
  | 'Finalizing...';

interface VideoItem {
  id: string;
  prompt: string;
  style: VideoStyle;
  duration: VideoDuration;
  aspect: VideoAspect;
  status: VideoStatus;
  createdAt: string;
  credits: number;
  gradient: string;
  stage?: GenerationStage;
  progress?: number;
}

interface VideoTemplate {
  id: string;
  name: string;
  description: string;
  icon: React.ElementType;
  style: VideoStyle;
  duration: VideoDuration;
  aspect: VideoAspect;
  credits: number;
}

// --- Constants ---

const VIDEO_STYLES: { id: VideoStyle; label: string; icon: React.ElementType; accent: string; bg: string }[] = [
  { id: 'corporate', label: 'Corporate', icon: Building2, accent: 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400', bg: 'from-emerald-600/30 to-teal-700/20' },
  { id: 'social-media', label: 'Social Media', icon: Megaphone, accent: 'border-pink-500/50 bg-pink-500/10 text-pink-400', bg: 'from-pink-600/30 to-rose-700/20' },
  { id: 'explainer', label: 'Explainer', icon: Presentation, accent: 'border-amber-500/50 bg-amber-500/10 text-amber-400', bg: 'from-amber-600/30 to-orange-700/20' },
  { id: 'cinematic', label: 'Cinematic', icon: Film, accent: 'border-violet-500/50 bg-violet-500/10 text-violet-400', bg: 'from-violet-600/30 to-purple-700/20' },
  { id: 'minimal', label: 'Minimal', icon: Square, accent: 'border-slate-500/50 bg-slate-500/10 text-slate-300', bg: 'from-slate-600/30 to-gray-700/20' },
];

const DURATIONS: VideoDuration[] = [15, 30, 60, 120];

const ASPECTS: { id: VideoAspect; label: string; icon: React.ElementType }[] = [
  { id: '16:9', label: '16:9 Landscape', icon: Monitor },
  { id: '9:16', label: '9:16 Portrait', icon: Smartphone },
  { id: '1:1', label: '1:1 Square', icon: Square },
];

const CREDITS_PER_SECOND: Record<VideoDuration, number> = {
  15: 5,
  30: 9,
  60: 15,
  120: 25,
};

const GENERATION_STAGES: GenerationStage[] = [
  'Analyzing prompt...',
  'Generating storyboard...',
  'Rendering frames...',
  'Encoding video...',
  'Finalizing...',
];

const GRADIENTS = [
  'from-emerald-600 to-teal-500',
  'from-pink-600 to-rose-500',
  'from-amber-600 to-orange-500',
  'from-violet-600 to-purple-500',
  'from-cyan-600 to-sky-500',
  'from-lime-600 to-green-500',
  'from-red-600 to-rose-500',
  'from-teal-600 to-cyan-500',
];

const TEMPLATES: VideoTemplate[] = [
  {
    id: 'product-demo',
    name: 'Product Demo',
    description: 'Showcase your product features with a professional walkthrough',
    icon: Clapperboard,
    style: 'corporate',
    duration: 60,
    aspect: '16:9',
    credits: 15,
  },
  {
    id: 'social-ad',
    name: 'Social Media Ad',
    description: 'Eye-catching short-form content for Instagram, TikTok, or Facebook',
    icon: Megaphone,
    style: 'social-media',
    duration: 15,
    aspect: '9:16',
    credits: 5,
  },
  {
    id: 'tutorial',
    name: 'Tutorial',
    description: 'Step-by-step instructional video with clear visual flow',
    icon: BookOpen,
    style: 'explainer',
    duration: 120,
    aspect: '16:9',
    credits: 25,
  },
  {
    id: 'testimonial',
    name: 'Testimonial',
    description: 'Customer testimonial with branded intro and outro',
    icon: MessageSquareQuote,
    style: 'cinematic',
    duration: 30,
    aspect: '16:9',
    credits: 9,
  },
  {
    id: 'brand-intro',
    name: 'Brand Intro',
    description: 'Animated logo reveal and brand introduction sequence',
    icon: Award,
    style: 'minimal',
    duration: 15,
    aspect: '16:9',
    credits: 5,
  },
  {
    id: 'how-to',
    name: 'How-To Guide',
    description: 'Educational content with visual demonstrations',
    icon: Presentation,
    style: 'explainer',
    duration: 60,
    aspect: '9:16',
    credits: 15,
  },
];

const MOCK_VIDEOS: VideoItem[] = [
  {
    id: 'v1',
    prompt: 'Product overview of our new SaaS platform featuring dashboard analytics, team collaboration tools, and automated reporting',
    style: 'corporate',
    duration: 60,
    aspect: '16:9',
    status: 'completed',
    createdAt: '2025-01-15T10:30:00Z',
    credits: 15,
    gradient: GRADIENTS[0],
  },
  {
    id: 'v2',
    prompt: '15-second Instagram Reel for summer sale event with bold text overlays and dynamic transitions',
    style: 'social-media',
    duration: 15,
    aspect: '9:16',
    status: 'completed',
    createdAt: '2025-01-14T16:45:00Z',
    credits: 5,
    gradient: GRADIENTS[1],
  },
  {
    id: 'v3',
    prompt: 'How our AI-powered customer support chatbot handles inquiries with natural language understanding',
    style: 'explainer',
    duration: 120,
    aspect: '16:9',
    status: 'completed',
    createdAt: '2025-01-13T09:15:00Z',
    credits: 25,
    gradient: GRADIENTS[2],
  },
  {
    id: 'v4',
    prompt: 'Dramatic brand reveal with particle effects, lens flares, and cinematic color grading',
    style: 'cinematic',
    duration: 30,
    aspect: '16:9',
    status: 'completed',
    createdAt: '2025-01-12T14:20:00Z',
    credits: 9,
    gradient: GRADIENTS[3],
  },
  {
    id: 'v5',
    prompt: 'Minimalist onboarding walkthrough for mobile app with clean typography and smooth animations',
    style: 'minimal',
    duration: 60,
    aspect: '9:16',
    status: 'completed',
    createdAt: '2025-01-11T11:00:00Z',
    credits: 15,
    gradient: GRADIENTS[4],
  },
  {
    id: 'v6',
    prompt: 'Customer testimonial compilation with branded lower thirds, company logo watermark, and smooth fade transitions',
    style: 'corporate',
    duration: 30,
    aspect: '16:9',
    status: 'completed',
    createdAt: '2025-01-10T15:30:00Z',
    credits: 9,
    gradient: GRADIENTS[5],
  },
  {
    id: 'v7',
    prompt: 'Animated explainer showing how our payment processing works end-to-end with security features highlighted',
    style: 'explainer',
    duration: 60,
    aspect: '1:1',
    status: 'processing',
    createdAt: '2025-01-15T12:00:00Z',
    credits: 15,
    gradient: GRADIENTS[6],
    stage: 'Rendering frames...',
    progress: 55,
  },
  {
    id: 'v8',
    prompt: 'TikTok-style product unboxing video with upbeat music suggestions and text animations',
    style: 'social-media',
    duration: 15,
    aspect: '9:16',
    status: 'failed',
    createdAt: '2025-01-09T08:45:00Z',
    credits: 5,
    gradient: GRADIENTS[7],
  },
];

// --- Helpers ---

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function getStatusBadge(status: VideoStatus) {
  switch (status) {
    case 'completed':
      return <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/25 hover:bg-emerald-500/20"><CheckCircle2 className="w-3 h-3 mr-1" />Completed</Badge>;
    case 'processing':
      return <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/25 hover:bg-amber-500/20"><Loader2 className="w-3 h-3 mr-1 animate-spin" />Processing</Badge>;
    case 'failed':
      return <Badge className="bg-rose-500/15 text-rose-400 border-rose-500/25 hover:bg-rose-500/20"><XCircle className="w-3 h-3 mr-1" />Failed</Badge>;
  }
}

function getThumbnailShape(aspect: VideoAspect) {
  switch (aspect) {
    case '16:9':
      return 'aspect-video';
    case '9:16':
      return 'aspect-[9/16] max-h-48';
    case '1:1':
      return 'aspect-square';
  }
}

function getStyleLabel(style: VideoStyle): string {
  return VIDEO_STYLES.find(s => s.id === style)?.label ?? style;
}

function getStyleAccent(style: VideoStyle): string {
  return VIDEO_STYLES.find(s => s.id === style)?.bg ?? 'from-gray-600 to-gray-500';
}

// --- Animation Variants ---

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
};

// --- Component ---

export function VideoView() {
  const { user } = useAppStore();
  const credits = user?.credits ?? 100;

  // Form state
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState<VideoStyle>('corporate');
  const [selectedDuration, setSelectedDuration] = useState<VideoDuration>(30);
  const [selectedAspect, setSelectedAspect] = useState<VideoAspect>('16:9');

  // Gallery state
  const [videos, setVideos] = useState<VideoItem[]>(MOCK_VIDEOS);
  const [previewVideo, setPreviewVideo] = useState<VideoItem | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Processing simulation
  const processingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cost = CREDITS_PER_SECOND[selectedDuration];

  // Simulate processing for a new video
  const simulateGeneration = useCallback((newVideo: VideoItem) => {
    let stageIdx = 0;
    let progress = 0;

    processingRef.current = setInterval(() => {
      progress += Math.random() * 8 + 2;
      if (progress > 100) progress = 100;

      const stageIndex = Math.min(Math.floor(progress / 20), GENERATION_STAGES.length - 1);
      stageIdx = stageIndex;

      setVideos(prev =>
        prev.map(v =>
          v.id === newVideo.id
            ? { ...v, progress: Math.round(progress), stage: GENERATION_STAGES[stageIdx] }
            : v
        )
      );

      if (progress >= 100) {
        if (processingRef.current) clearInterval(processingRef.current);
        setVideos(prev =>
          prev.map(v =>
            v.id === newVideo.id
              ? { ...v, status: 'completed' as VideoStatus, progress: 100, stage: undefined }
              : v
          )
        );
        toast.success('Video generated successfully!');
      }
    }, 800);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (processingRef.current) clearInterval(processingRef.current);
    };
  }, []);

  const handleGenerate = () => {
    if (!prompt.trim()) {
      toast.error('Please enter a prompt describing your video.');
      return;
    }
    if (credits < cost) {
      toast.error('Insufficient credits for this generation.');
      return;
    }

    const newVideo: VideoItem = {
      id: `v${Date.now()}`,
      prompt: prompt.trim(),
      style: selectedStyle,
      duration: selectedDuration,
      aspect: selectedAspect,
      status: 'processing',
      createdAt: new Date().toISOString(),
      credits: cost,
      gradient: GRADIENTS[Math.floor(Math.random() * GRADIENTS.length)],
      stage: GENERATION_STAGES[0],
      progress: 0,
    };

    setVideos(prev => [newVideo, ...prev]);
    setPrompt('');
    toast.info(`Generating video... (${cost} credits)`);

    // Start simulation after a brief delay
    setTimeout(() => simulateGeneration(newVideo), 500);
  };

  const handleDelete = (id: string) => {
    setVideos(prev => prev.filter(v => v.id !== id));
    if (previewVideo?.id === id) {
      setPreviewOpen(false);
      setPreviewVideo(null);
    }
    toast.success('Video deleted.');
  };

  const handleDownload = (video: VideoItem) => {
    const info = `Video: ${video.prompt}\nStyle: ${video.style}\nDuration: ${video.duration}s\nAspect: ${video.aspect}\nCreated: ${video.createdAt}`;
    const blob = new Blob([info], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `video-${video.id}.txt`; a.click();
    URL.revokeObjectURL(url);
    toast.success('Video info downloaded');
  };

  const handleShare = async (video: VideoItem) => {
    try {
      await navigator.clipboard.writeText(`Video: ${video.prompt.slice(0, 80)}...`);
      toast.success('Video info copied to clipboard!');
    } catch {
      toast.error('Failed to copy');
    }
  };

  const handleRegenerate = (video: VideoItem) => {
    setPreviewOpen(false);
    setPrompt(video.prompt);
    setSelectedStyle(video.style);
    setSelectedDuration(video.duration);
    setSelectedAspect(video.aspect);
    toast.info('Form pre-filled. Click Generate to create a new version.');
  };

  const handleTemplateClick = (template: VideoTemplate) => {
    setPrompt(`Create a ${template.name.toLowerCase()} video: ${template.description.toLowerCase()}`);
    setSelectedStyle(template.style);
    setSelectedDuration(template.duration);
    setSelectedAspect(template.aspect);
    toast.success('Template applied to form.');
  };

  const openPreview = (video: VideoItem) => {
    if (video.status !== 'completed') return;
    setPreviewVideo(video);
    setPreviewOpen(true);
  };

  // Stats
  const totalVideos = videos.length;
  const totalDuration = videos.reduce((sum, v) => sum + v.duration, 0);
  const processingCount = videos.filter(v => v.status === 'processing').length;
  const storageUsed = videos.filter(v => v.status === 'completed').length * 24; // MB per video

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Video className="w-6 h-6 text-bh" />
            Video Studio
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Create professional AI-generated videos from text prompts
          </p>
        </div>
      </div>

      {/* Stats Bar */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="grid grid-cols-2 md:grid-cols-4 gap-3"
      >
        <Card className="bg-muted/40 border-border/50">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2 rounded-lg bg-bh/10"><Video className="w-4 h-4 text-bh" /></div>
            <div>
              <p className="text-xl font-semibold">{totalVideos}</p>
              <p className="text-xs text-muted-foreground">Total Videos</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-muted/40 border-border/50">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2 rounded-lg bg-amber-500/10"><Timer className="w-4 h-4 text-amber-400" /></div>
            <div>
              <p className="text-xl font-semibold">{totalDuration}s</p>
              <p className="text-xs text-muted-foreground">Total Duration</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-muted/40 border-border/50">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2 rounded-lg bg-pink-500/10"><Loader2 className="w-4 h-4 text-pink-400" /></div>
            <div>
              <p className="text-xl font-semibold">{processingCount}</p>
              <p className="text-xs text-muted-foreground">Processing</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-muted/40 border-border/50">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2 rounded-lg bg-emerald-500/10"><HardDrive className="w-4 h-4 text-emerald-400" /></div>
            <div>
              <p className="text-xl font-semibold">{storageUsed} MB</p>
              <p className="text-xs text-muted-foreground">Storage Used</p>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Creation Form */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
      >
        <Card className="border-border/60">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-bh" />
              Create New Video
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Prompt */}
            <div className="space-y-2">
              <Label htmlFor="video-prompt" className="text-sm font-medium">Describe your video</Label>
              <Textarea
                id="video-prompt"
                placeholder="e.g., A 30-second product walkthrough showing our dashboard analytics with smooth transitions and professional voiceover..."
                value={prompt}
                onChange={e => setPrompt(e.target.value)}
                rows={3}
                className="resize-none bg-muted/30 border-border/60 focus:border-bh/50"
              />
            </div>

            {/* Style Selector */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Style</Label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {VIDEO_STYLES.map(style => {
                  const Icon = style.icon;
                  const isSelected = selectedStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => setSelectedStyle(style.id)}
                      className={
                        'flex flex-col items-center gap-1.5 p-3 rounded-lg border text-sm transition-all ' +
                        (isSelected
                          ? style.accent + ' ring-1 ring-offset-background'
                          : 'border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/40 hover:border-border')
                      }
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-xs font-medium">{style.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Duration Selector */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Duration</Label>
              <div className="flex gap-2">
                {DURATIONS.map(d => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDuration(d)}
                    className={
                      'flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-all ' +
                      (selectedDuration === d
                        ? 'bg-bh/15 border-bh/50 text-bh ring-1 ring-bh/30'
                        : 'border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/40')
                    }
                  >
                    {d}s
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio Selector */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Aspect Ratio</Label>
              <div className="flex gap-2">
                {ASPECTS.map(a => {
                  const Icon = a.icon;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setSelectedAspect(a.id)}
                      className={
                        'flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-sm font-medium transition-all ' +
                        (selectedAspect === a.id
                          ? 'bg-bh/15 border-bh/50 text-bh ring-1 ring-bh/30'
                          : 'border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/40')
                      }
                    >
                      <Icon className="w-4 h-4" />
                      <span className="hidden sm:inline">{a.label}</span>
                      <span className="sm:hidden">{a.id}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Generate Button */}
            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-muted-foreground">
                Cost: <span className="font-semibold text-foreground">{cost} credits</span>
              </p>
              <Button
                onClick={handleGenerate}
                disabled={!prompt.trim()}
                className="bg-bh hover:bg-bh/90 text-white font-medium px-6"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                Generate Video
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Quick Templates */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2 }}
      >
        <div className="flex items-center gap-2 mb-3">
          <Layers className="w-4 h-4 text-bh" />
          <h2 className="text-base font-semibold">Quick Templates</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {TEMPLATES.map((template, idx) => {
            const Icon = template.icon;
            const styleDef = VIDEO_STYLES.find(s => s.id === template.style);
            return (
              <motion.button
                key={template.id}
                type="button"
                onClick={() => handleTemplateClick(template)}
                className="group text-left"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.25 + idx * 0.05 }}
              >
                <Card className="border-border/50 bg-muted/20 hover:bg-muted/40 hover:border-bh/30 transition-all group-hover:shadow-sm">
                  <CardContent className="flex items-start gap-3 p-4">
                    <div className={
                      'p-2 rounded-lg shrink-0 ' +
                      (styleDef ? styleDef.accent : 'bg-muted')
                    }>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{template.name}</span>
                        <ChevronRight className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{template.description}</p>
                      <div className="flex items-center gap-1.5 mt-2">
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">{template.duration}s</Badge>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">{template.aspect}</Badge>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">{template.credits}cr</Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.button>
            );
          })}
        </div>
      </motion.div>

      <Separator className="my-2" />

      {/* Video Gallery */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Film className="w-4 h-4 text-bh" />
            Video Gallery
          </h2>
          <p className="text-xs text-muted-foreground">{videos.length} videos</p>
        </div>

        {videos.length === 0 ? (
          <Card className="border-border/50 bg-muted/20">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <Video className="w-10 h-10 text-muted-foreground/50 mb-3" />
              <p className="text-sm text-muted-foreground">No videos yet. Create your first video above.</p>
            </CardContent>
          </Card>
        ) : (
          <motion.div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            <AnimatePresence mode="popLayout">
              {videos.map(video => (
                <motion.div
                  key={video.id}
                  variants={itemVariants}
                  layout
                  exit={{ opacity: 0, scale: 0.95 }}
                  className={
                    video.status === 'processing'
                      ? 'relative'
                      : ''
                  }
                >
                  <Card
                    className={
                      'border-border/50 overflow-hidden transition-all group ' +
                      (video.status === 'processing'
                        ? 'ring-1 ring-amber-500/40'
                        : 'hover:border-border hover:shadow-sm') +
                      (video.status === 'failed' ? ' opacity-75' : '')
                    }
                  >
                    {/* Thumbnail */}
                    <div
                      className={
                        'relative bg-gradient-to-br ' + video.gradient + ' ' +
                        getThumbnailShape(video.aspect) +
                        ' flex items-center justify-center cursor-pointer overflow-hidden'
                      }
                      onClick={() => openPreview(video)}
                    >
                      {/* Play overlay for completed */}
                      {video.status === 'completed' && (
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-black/30 absolute inset-0 flex items-center justify-center">
                          <div className="bg-white/20 backdrop-blur-sm rounded-full p-3">
                            <Play className="w-6 h-6 text-white fill-white" />
                          </div>
                        </div>
                      )}

                      {/* Processing overlay */}
                      {video.status === 'processing' && (
                        <motion.div
                          className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-3"
                          animate={{ opacity: [0.7, 1, 0.7] }}
                          transition={{ duration: 2, repeat: Infinity }}
                        >
                          <Loader2 className="w-8 h-8 text-white animate-spin" />
                          <span className="text-xs text-white/90 font-medium">{video.stage}</span>
                          <div className="w-32 h-1.5 bg-white/20 rounded-full overflow-hidden">
                            <motion.div
                              className="h-full bg-bh rounded-full"
                              initial={{ width: '0%' }}
                              animate={{ width: `${video.progress ?? 0}%` }}
                              transition={{ duration: 0.5 }}
                            />
                          </div>
                          <span className="text-[10px] text-white/60">{video.progress ?? 0}%</span>
                        </motion.div>
                      )}

                      {/* Failed overlay */}
                      {video.status === 'failed' && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <XCircle className="w-8 h-8 text-rose-400" />
                        </div>
                      )}

                      {/* Corner badges on thumbnail */}
                      <div className="absolute top-2 left-2 flex gap-1">
                        <Badge className="bg-black/50 text-white border-0 text-[10px] h-5 backdrop-blur-sm">
                          <Clock className="w-2.5 h-2.5 mr-0.5" />
                          {video.duration}s
                        </Badge>
                      </div>
                      <div className="absolute top-2 right-2">
                        <Badge className={
                          'text-[10px] h-5 backdrop-blur-sm border-0 ' +
                          (video.status === 'completed'
                            ? 'bg-emerald-500/70 text-white'
                            : video.status === 'processing'
                              ? 'bg-amber-500/70 text-white'
                              : 'bg-rose-500/70 text-white')
                        }>
                          {video.aspect}
                        </Badge>
                      </div>
                    </div>

                    {/* Card Body */}
                    <CardContent className="p-3 space-y-2">
                      <p className="text-sm font-medium line-clamp-2 leading-snug">
                        {video.prompt}
                      </p>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal">
                          {getStyleLabel(video.style)}
                        </Badge>
                        {getStatusBadge(video.status)}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-muted-foreground">
                          {formatDate(video.createdAt)} · {formatTime(video.createdAt)}
                        </span>

                        {/* Quick Actions */}
                        <div className="flex items-center gap-0.5">
                          {video.status === 'completed' && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                onClick={() => openPreview(video)}
                              >
                                <Play className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                onClick={() => handleDownload(video)}
                              >
                                <Download className="w-3.5 h-3.5" />
                              </Button>
                            </>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-rose-400"
                            onClick={() => handleDelete(video.id)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* Preview Modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Play className="w-5 h-5 text-bh" />
              Video Preview
            </DialogTitle>
            <DialogDescription className="text-xs">
              {previewVideo ? formatDate(previewVideo.createdAt) : ''}
            </DialogDescription>
          </DialogHeader>

          {previewVideo && (
            <div className="space-y-4">
              {/* Large Placeholder */}
              <div className={
                'relative w-full bg-gradient-to-br ' + previewVideo.gradient + ' rounded-lg overflow-hidden ' +
                (previewVideo.aspect === '16:9'
                  ? 'aspect-video'
                  : previewVideo.aspect === '9:16'
                    ? 'aspect-[9/16] max-h-80 mx-auto'
                    : 'aspect-square max-w-sm mx-auto')
              }>
                <div className="absolute inset-0 flex items-center justify-center">
                  <motion.div
                    className="bg-white/15 backdrop-blur-md rounded-full p-5 cursor-pointer hover:bg-white/25 transition-colors"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <Play className="w-10 h-10 text-white fill-white" />
                  </motion.div>
                </div>
              </div>

              {/* Details */}
              <div className="space-y-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Prompt</Label>
                  <p className="text-sm mt-1">{previewVideo.prompt}</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-muted/40 rounded-lg p-2.5 text-center">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Style</p>
                    <p className="text-sm font-medium mt-0.5">{getStyleLabel(previewVideo.style)}</p>
                  </div>
                  <div className="bg-muted/40 rounded-lg p-2.5 text-center">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Duration</p>
                    <p className="text-sm font-medium mt-0.5">{previewVideo.duration}s</p>
                  </div>
                  <div className="bg-muted/40 rounded-lg p-2.5 text-center">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Aspect</p>
                    <p className="text-sm font-medium mt-0.5">{previewVideo.aspect}</p>
                  </div>
                  <div className="bg-muted/40 rounded-lg p-2.5 text-center">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Created</p>
                    <p className="text-sm font-medium mt-0.5">{formatDate(previewVideo.createdAt)}</p>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <DialogFooter className="flex gap-2 sm:justify-between">
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDownload(previewVideo)}
                  >
                    <Download className="w-4 h-4 mr-1.5" />
                    Download
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleShare(previewVideo)}
                  >
                    <Share2 className="w-4 h-4 mr-1.5" />
                    Share
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRegenerate(previewVideo)}
                  >
                    <RotateCcw className="w-4 h-4 mr-1.5" />
                    Regenerate
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 border-rose-500/30"
                    onClick={() => handleDelete(previewVideo.id)}
                  >
                    <Trash2 className="w-4 h-4 mr-1.5" />
                    Delete
                  </Button>
                </div>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
