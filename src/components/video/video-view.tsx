'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Video,
  Play,
  Download,
  Clock,
  Sparkles,
  Film,
  Wand2,
  Settings2,
  Loader2,
  X,
  Maximize2,
  Volume2,
  VolumeX,
  RefreshCw,
  Image,
  Palette,
  Monitor,
  Smartphone,
  Square,
  Clapperboard,
  BookOpen,
  GraduationCap,
  MonitorPlay,
  SkipBack,
  SkipForward,
  Pause,
  ChevronDown,
  Presentation,
  Share2,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const VIDEO_STYLES = [
  { id: 'cinematic', label: 'Cinematic', icon: Clapperboard, color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400', gradient: 'from-purple-500/20 to-purple-900/20' },
  { id: 'animation', label: 'Animation', icon: Palette, color: 'bg-pink-500/10 text-pink-600 dark:text-pink-400', gradient: 'from-pink-500/20 to-pink-900/20' },
  { id: 'documentary', label: 'Documentary', icon: BookOpen, color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', gradient: 'from-emerald-500/20 to-emerald-900/20' },
  { id: 'tutorial', label: 'Tutorial', icon: GraduationCap, color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400', gradient: 'from-amber-500/20 to-amber-900/20' },
  { id: 'realistic', label: 'Realistic', icon: Image, color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400', gradient: 'from-blue-500/20 to-blue-900/20' },
  { id: 'abstract', label: 'Abstract', icon: Sparkles, color: 'bg-teal-500/10 text-teal-600 dark:text-teal-400', gradient: 'from-teal-500/20 to-teal-900/20' },
  { id: '3d-render', label: '3D Render', icon: Wand2, color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400', gradient: 'from-rose-500/20 to-rose-900/20' },
  { id: 'watercolor', label: 'Watercolor', icon: Palette, color: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400', gradient: 'from-indigo-500/20 to-indigo-900/20' },
];

const ASPECT_RATIOS = [
  { id: '16:9', label: '16:9', sublabel: 'Landscape', icon: Monitor, preview: 'aspect-video' },
  { id: '9:16', label: '9:16', sublabel: 'Portrait', icon: Smartphone, preview: 'aspect-[9/16]' },
  { id: '1:1', label: '1:1', sublabel: 'Square', icon: Square, preview: 'aspect-square' },
];

const DURATION_OPTIONS = [15, 30, 60, 120];

const PRESETS = [
  { label: 'Product Demo', icon: Presentation, prompt: 'A sleek product showcase video with smooth camera movements, dramatic lighting, and clean background. The product rotates slowly revealing all angles with subtle particle effects.' },
  { label: 'Social Clip', icon: Share2, prompt: 'A short-form vertical video optimized for social media with dynamic transitions, trendy text overlays, vibrant colors, and engaging motion graphics.' },
  { label: 'Explainer', icon: BookOpen, prompt: 'An animated explainer video with clean illustrations, smooth transitions between scenes, clear visual metaphors, and professional narration-style pacing.' },
  { label: 'Presentation', icon: MonitorPlay, prompt: 'A professional presentation-style video with clean slide transitions, data visualizations, corporate color scheme, and polished motion design.' },
];

const SAMPLE_VIDEOS = [
  {
    id: '1', title: 'Sunset Over Mountains',
    prompt: 'A breathtaking sunset over snow-capped mountains with golden light reflecting off a calm lake',
    style: 'cinematic', aspectRatio: '16:9', duration: '0:05', resolution: '1080p',
    status: 'completed' as const, createdAt: '2025-01-15', credits: 50,
  },
  {
    id: '2', title: 'Ocean Waves',
    prompt: 'Gentle ocean waves crashing on a tropical beach with palm trees swaying in the breeze',
    style: 'documentary', aspectRatio: '16:9', duration: '0:08', resolution: '1080p',
    status: 'completed' as const, createdAt: '2025-01-14', credits: 80,
  },
  {
    id: '3', title: 'City Night Life',
    prompt: 'Vibrant city streets at night with neon lights, rain reflections, and bustling crowd',
    style: 'cinematic', aspectRatio: '9:16', duration: '0:05', resolution: '1080p',
    status: 'completed' as const, createdAt: '2025-01-13', credits: 50,
  },
  {
    id: '4', title: 'Flower Bloom Timelapse',
    prompt: 'A beautiful flower blooming in timelapse with soft natural lighting',
    style: 'animation', aspectRatio: '1:1', duration: '0:10', resolution: '1080p',
    status: 'completed' as const, createdAt: '2025-01-12', credits: 100,
  },
  {
    id: '5', title: 'Abstract Particles',
    prompt: 'Swirling abstract particles forming geometric patterns with vivid colors',
    style: 'abstract', aspectRatio: '16:9', duration: '0:05', resolution: '720p',
    status: 'generating' as const, createdAt: '2025-01-15', credits: 50, progress: 65,
  },
];

const GRADIENT_PREVIEWS: Record<string, string> = {
  cinematic: 'from-purple-600/40 via-blue-900/40 to-black/60',
  animation: 'from-pink-500/40 via-orange-400/40 to-yellow-300/40',
  documentary: 'from-emerald-600/40 via-teal-700/40 to-slate-800/40',
  tutorial: 'from-amber-500/40 via-orange-600/40 to-red-700/40',
  realistic: 'from-blue-400/40 via-sky-600/40 to-slate-700/40',
  abstract: 'from-teal-400/40 via-emerald-500/40 to-violet-600/40',
  '3d-render': 'from-rose-500/40 via-pink-600/40 to-fuchsia-700/40',
  watercolor: 'from-indigo-300/40 via-blue-400/40 to-purple-500/40',
};

function TimelineScrubber({ duration, className }: { duration: string; className?: string }) {
  const [position, setPosition] = useState(0);
  const totalSeconds = parseInt(duration.split(':')[1]) || 5;

  return (
    <div className={`space-y-1 ${className}`}>
      <div className="relative h-2 bg-muted rounded-full cursor-pointer group" onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPosition(Math.round(((e.clientX - rect.left) / rect.width) * totalSeconds));
      }}>
        <div className="h-full bg-nova/60 rounded-full transition-all" style={{ width: `${(position / totalSeconds) * 100}%` }} />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-nova rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
          style={{ left: `${(position / totalSeconds) * 100}%`, transform: 'translate(-50%, -50%)' }}
        />
        <div className="absolute inset-0 flex justify-between px-0.5 pointer-events-none">
          {Array.from({ length: totalSeconds }).map((_, i) => (
            <div key={i} className="w-px h-full bg-foreground/10" />
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
        <span>0:00</span>
        <span className="font-mono">{position}:{(totalSeconds - position).toString().padStart(2, '0')}</span>
        <span>{duration}</span>
      </div>
    </div>
  );
}

export default function VideoView() {
  const [videos, setVideos] = useState(SAMPLE_VIDEOS);
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('cinematic');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [selectedDuration, setSelectedDuration] = useState(15);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewVideo, setPreviewVideo] = useState<typeof SAMPLE_VIDEOS[0] | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [filter, setFilter] = useState('all');
  const [duration, setDuration] = useState([5]);
  const [selectedResolution, setSelectedResolution] = useState('1080p');

  const handleGenerate = () => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);

    const newVideo = {
      id: Date.now().toString(),
      title: prompt.slice(0, 40) + (prompt.length > 40 ? '...' : ''),
      prompt,
      style: selectedStyle,
      aspectRatio,
      duration: `0:${Math.min(selectedDuration, 59).toString().padStart(2, '0')}`,
      resolution: '1080p',
      status: 'generating' as const,
      createdAt: new Date().toISOString().split('T')[0],
      credits: selectedDuration,
      progress: 0,
    };

    setVideos((prev) => [newVideo, ...prev]);

    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 15 + 5;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setVideos((prev) =>
          prev.map((v) => (v.id === newVideo.id ? { ...v, status: 'completed' as const, progress: undefined } : v))
        );
        setIsGenerating(false);
      } else {
        setVideos((prev) =>
          prev.map((v) => (v.id === newVideo.id ? { ...v, progress: Math.round(progress) } : v))
        );
      }
    }, 800);
  };

  const handleDelete = (id: string) => {
    setVideos((prev) => prev.filter((v) => v.id !== id));
  };

  const openPreview = (video: typeof SAMPLE_VIDEOS[0]) => {
    setPreviewVideo(video);
    setShowPreview(true);
    setIsPlaying(false);
  };

  const filteredVideos = filter === 'all' ? videos : filter === 'completed' ? videos.filter(v => v.status === 'completed') : videos.filter(v => v.status === 'generating');

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Video Studio</h1>
          <p className="text-muted-foreground mt-1">Create AI-generated videos from text descriptions</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="gap-1.5 px-3 py-1.5">
            <Video className="w-3.5 h-3.5" />
            {videos.filter((v) => v.status === 'completed').length} videos
          </Badge>
        </div>
      </motion.div>

      {/* Generation Panel */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Wand2 className="w-5 h-5 text-nova" />
              Create New Video
            </CardTitle>
            <CardDescription>Describe the video you want to generate</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <Textarea
              placeholder="Describe your video in detail... e.g., 'A drone shot flying over a misty forest at dawn, with rays of sunlight piercing through the canopy'"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="min-h-[100px] resize-none"
            />

            {/* Video Presets */}
            <div>
              <p className="text-sm font-medium mb-2">Quick Presets</p>
              <div className="flex gap-2 flex-wrap">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => setPrompt(preset.prompt)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border/50 hover:border-nova/40 hover:bg-nova/5 text-xs font-medium transition-colors"
                  >
                    <preset.icon className="w-3.5 h-3.5 text-muted-foreground" />
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Video Styles Selector */}
            <div>
              <p className="text-sm font-medium mb-3">Video Style</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {VIDEO_STYLES.map((style) => {
                  const isSelected = selectedStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      onClick={() => setSelectedStyle(style.id)}
                      className={`relative rounded-lg border p-3 text-left transition-all ${
                        isSelected
                          ? 'border-nova/50 bg-nova/5 ring-1 ring-nova/30'
                          : 'border-border/50 hover:border-border'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <style.icon className={`w-4 h-4 ${isSelected ? 'text-nova' : 'text-muted-foreground'}`} />
                        <span className={`text-xs font-medium ${isSelected ? 'text-nova' : ''}`}>{style.label}</span>
                      </div>
                      <div className={`h-1 rounded-full bg-gradient-to-r ${style.gradient} opacity-60`} />
                      {isSelected && (
                        <div className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-nova" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Settings Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Format Toggle */}
              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <MonitorPlay className="w-3.5 h-3.5" />
                  Format
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setAspectRatio('16:9')}
                    className={`flex-1 flex items-center justify-center gap-2 rounded-lg border p-3 transition-all ${
                      aspectRatio === '16:9'
                        ? 'border-nova/50 bg-nova/5 text-nova'
                        : 'border-border/50 hover:border-border text-muted-foreground'
                    }`}
                  >
                    <Monitor className="w-4 h-4" />
                    <span className="text-xs font-medium">Landscape 16:9</span>
                  </button>
                  <button
                    onClick={() => setAspectRatio('9:16')}
                    className={`flex-1 flex items-center justify-center gap-2 rounded-lg border p-3 transition-all ${
                      aspectRatio === '9:16'
                        ? 'border-nova/50 bg-nova/5 text-nova'
                        : 'border-border/50 hover:border-border text-muted-foreground'
                    }`}
                  >
                    <Smartphone className="w-4 h-4" />
                    <span className="text-xs font-medium">Portrait 9:16</span>
                  </button>
                </div>
              </div>

              {/* Duration Pills */}
              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Duration
                </label>
                <div className="flex gap-2">
                  {DURATION_OPTIONS.map((d) => (
                    <button
                      key={d}
                      onClick={() => setSelectedDuration(d)}
                      className={`flex-1 rounded-lg px-3 py-2.5 text-xs font-medium transition-all ${
                        selectedDuration === d
                          ? 'bg-nova text-nova-foreground'
                          : 'border border-border/50 hover:border-border text-muted-foreground'
                      }`}
                    >
                      {d >= 60 ? `${d / 60}min` : `${d}s`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cost */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Estimated Cost</label>
                <div className="flex items-center h-10">
                  <span className="text-2xl font-bold text-nova">{selectedDuration}</span>
                  <span className="text-sm text-muted-foreground ml-2">credits</span>
                </div>
              </div>
            </div>

            {/* Resolution Selector + Estimated Time */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1 space-y-2">
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <Monitor className="w-3.5 h-3.5" />
                  Resolution
                </label>
                <div className="flex gap-2">
                  {['720p', '1080p', '4K'].map((res) => (
                    <button
                      key={res}
                      onClick={() => setSelectedResolution(res)}
                      className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
                        selectedResolution === res
                          ? 'bg-nova text-nova-foreground'
                          : 'border border-border/50 hover:border-border text-muted-foreground'
                      }`}
                    >
                      {res}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex-1 space-y-2">
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Est. Time
                </label>
                <div className="flex items-center h-10">
                  <span className="text-lg font-bold text-nova">~{selectedDuration <= 15 ? '30s' : selectedDuration <= 30 ? '1m' : selectedDuration <= 45 ? '2m' : '3m'}</span>
                  <span className="text-xs text-muted-foreground ml-2">generation</span>
                </div>
              </div>
            </div>

            {/* Video Templates */}
            <div>
              <p className="text-sm font-medium mb-3">Templates</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {[
                  { id: 'product-demo', label: 'Product Demo', icon: MonitorPlay, desc: 'Showcase your product', duration: '30s', promptText: 'A sleek product showcase video with smooth camera movements, dramatic lighting, and clean background. The product rotates slowly revealing all angles.' },
                  { id: 'social-media', label: 'Social Media', icon: Share2, desc: 'Engaging short clips', duration: '15s', promptText: 'A short-form vertical video optimized for social media with dynamic transitions, trendy text overlays, vibrant colors, and engaging motion graphics.' },
                  { id: 'tutorial', label: 'Tutorial', icon: GraduationCap, desc: 'Step-by-step guide', duration: '60s', promptText: 'An animated tutorial video with clean illustrations, smooth transitions between scenes, clear visual metaphors, and professional pacing.' },
                  { id: 'presentation', label: 'Presentation', icon: Presentation, desc: 'Professional slides', duration: '45s', promptText: 'A professional presentation-style video with clean slide transitions, data visualizations, corporate color scheme, and polished motion design.' },
                ].map((tmpl) => (
                  <button
                    key={tmpl.id}
                    onClick={() => { setPrompt(tmpl.promptText); setSelectedStyle('cinematic'); }}
                    className="border border-border/50 rounded-lg p-3 hover:border-nova/30 hover:bg-nova/5 cursor-pointer transition-all text-left"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <tmpl.icon className="w-4 h-4 text-nova" />
                      <span className="text-xs font-medium">{tmpl.label}</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground">{tmpl.desc}</p>
                    <span className="inline-block mt-1.5 text-[9px] bg-muted rounded px-1.5">{tmpl.duration}</span>
                  </button>
                ))}
              </div>
            </div>

            <Button
              onClick={handleGenerate}
              disabled={!prompt.trim() || isGenerating}
              className="w-full bg-nova hover:bg-nova/90 text-nova-foreground"
              size="lg"
            >
              {isGenerating ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Generating...</>
              ) : (
                <><Sparkles className="w-4 h-4 mr-2" />Generate Video ({selectedDuration} credits)</>
              )}
            </Button>
          </CardContent>
        </Card>
      </motion.div>

      {/* Video Gallery */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Your Videos</h2>
          <div className="flex gap-1">
            {['all', 'completed', 'generating'].map((f) => (
              <Button
                key={f}
                variant={filter === f ? 'default' : 'ghost'}
                size="sm"
                className={`text-xs h-7 ${filter === f ? 'bg-nova hover:bg-nova/90 text-nova-foreground' : ''}`}
                onClick={() => setFilter(f)}
              >
                {f === 'all' ? 'All' : f === 'completed' ? 'Completed' : 'Processing'}
              </Button>
            ))}
          </div>
        </div>
        {filteredVideos.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredVideos.map((video, i) => {
              const styleInfo = VIDEO_STYLES.find((s) => s.id === video.style);
              const ratioInfo = ASPECT_RATIOS.find((ar) => ar.id === video.aspectRatio);
              const aspectClass = video.aspectRatio === '9:16' ? 'aspect-[9/14]' : video.aspectRatio === '1:1' ? 'aspect-square' : 'aspect-video';
              return (
                <motion.div key={video.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }} whileHover={{ y: -2 }}>
                  <Card className="overflow-hidden group hover:shadow-lg transition-all">
                    <div
                      className={`relative ${aspectClass} bg-gradient-to-br ${GRADIENT_PREVIEWS[video.style] || 'from-muted to-muted/50'} cursor-pointer flex items-center justify-center`}
                      onClick={() => video.status === 'completed' && openPreview(video)}
                    >
                      {video.status === 'completed' ? (
                        <>
                          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <motion.div className="p-4 rounded-full bg-white/90 shadow-lg" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}>
                              <Play className="w-6 h-6 text-gray-800 ml-0.5" />
                            </motion.div>
                          </div>
                          <Film className="w-8 h-8 text-white/20" />
                          <Badge className="absolute bottom-2 right-2 text-[10px] bg-black/60 text-white border-0 hover:bg-black/70">
                            <Clock className="w-2.5 h-2.5 mr-1" />{video.duration}
                          </Badge>
                        </>
                      ) : (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                          <Loader2 className="w-6 h-6 text-nova animate-spin" />
                          <span className="text-xs text-white/80 font-medium">Generating...</span>
                          {video.progress !== undefined && (
                            <div className="w-3/4">
                              <Progress value={video.progress} className="h-1.5" />
                              <p className="text-[10px] text-white/60 mt-1 text-center">{video.progress}%</p>
                            </div>
                          )}
                        </div>
                      )}
                      <Badge variant="secondary" className="absolute top-2 left-2 text-[10px] gap-1 bg-black/50 text-white border-0">
                        {styleInfo?.icon && <styleInfo.icon className="w-2.5 h-2.5" />}{styleInfo?.label}
                      </Badge>
                      {ratioInfo && (
                        <Badge variant="secondary" className="absolute top-2 right-2 text-[10px] bg-black/50 text-white border-0">
                          {ratioInfo.label}
                        </Badge>
                      )}
                    </div>
                    <CardContent className="p-3">
                      <h3 className="font-medium text-sm truncate">{video.title}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{video.prompt}</p>
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span>{video.resolution}</span>
                          <span>·</span>
                          <span>{video.credits} credits</span>
                          <span>·</span>
                          <span>{video.createdAt}</span>
                        </div>
                        <div className="flex gap-1">
                          {video.status === 'completed' && (
                            <Button variant="ghost" size="icon" className="h-7 w-7"><Download className="w-3.5 h-3.5" /></Button>
                          )}
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(video.id)}><X className="w-3.5 h-3.5" /></Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16">
            <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
              <Video className="w-8 h-8 text-muted-foreground/50" />
            </div>
            <h3 className="font-medium">No videos yet</h3>
            <p className="text-sm text-muted-foreground mt-1 mb-4">Generate your first video</p>
            <Button className="bg-nova hover:bg-nova/90 text-nova-foreground" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              <Sparkles className="w-4 h-4 mr-2" />
              Generate your first video
            </Button>
          </div>
        )}
      </div>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden">
          {previewVideo && (
            <>
              <div className="aspect-video bg-black relative flex items-center justify-center">
                <Film className="w-16 h-16 text-white/20" />
                {!isPlaying && (
                  <button className="absolute inset-0 flex items-center justify-center group/play" onClick={() => setIsPlaying(true)}>
                    <div className="p-5 rounded-full bg-white/20 backdrop-blur-sm group-hover/play:bg-white/30 transition-colors">
                      <Play className="w-8 h-8 text-white ml-1" />
                    </div>
                  </button>
                )}
                <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
                  <TimelineScrubber duration={previewVideo.duration} className="mb-3" />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <button className="text-white hover:bg-white/10 rounded-full p-1.5 transition-colors" onClick={() => setIsPlaying(!isPlaying)}>
                        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>
                      <button className="text-white hover:bg-white/10 rounded-full p-1.5 transition-colors"><SkipBack className="w-4 h-4" /></button>
                      <button className="text-white hover:bg-white/10 rounded-full p-1.5 transition-colors"><SkipForward className="w-4 h-4" /></button>
                      <div className="flex items-center gap-2 ml-2">
                        <p className="text-white text-sm font-medium">{previewVideo.title}</p>
                        <p className="text-white/50 text-xs">{previewVideo.resolution} · {previewVideo.duration}</p>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/20" onClick={() => setIsMuted(!isMuted)}>
                        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/20"><Maximize2 className="w-4 h-4" /></Button>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-4">
                <p className="text-sm text-muted-foreground">{previewVideo.prompt}</p>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant="outline" className="text-[10px]">{previewVideo.style}</Badge>
                  <Badge variant="outline" className="text-[10px]">{previewVideo.aspectRatio}</Badge>
                  <Badge variant="outline" className="text-[10px]">{previewVideo.credits} credits</Badge>
                </div>
                <div className="flex gap-2 mt-3">
                  <Button variant="outline" size="sm"><Download className="w-3.5 h-3.5 mr-1.5" />Download</Button>
                  <Button variant="outline" size="sm"><RefreshCw className="w-3.5 h-3.5 mr-1.5" />Regenerate</Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
