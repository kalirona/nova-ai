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
  { id: 'cinematic', label: 'Cinematic', icon: Film, color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400' },
  { id: 'anime', label: 'Anime', icon: Palette, color: 'bg-pink-500/10 text-pink-600 dark:text-pink-400' },
  { id: 'realistic', label: 'Realistic', icon: Image, color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400' },
  { id: 'abstract', label: 'Abstract', icon: Sparkles, color: 'bg-teal-500/10 text-teal-600 dark:text-teal-400' },
  { id: '3d-render', label: '3D Render', icon: Wand2, color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  { id: 'watercolor', label: 'Watercolor', icon: Palette, color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' },
];

const SAMPLE_VIDEOS = [
  {
    id: '1',
    title: 'Sunset Over Mountains',
    prompt: 'A breathtaking sunset over snow-capped mountains with golden light reflecting off a calm lake',
    style: 'cinematic',
    duration: '0:05',
    resolution: '1080p',
    status: 'completed' as const,
    createdAt: '2025-01-15',
    credits: 50,
  },
  {
    id: '2',
    title: 'Ocean Waves',
    prompt: 'Gentle ocean waves crashing on a tropical beach with palm trees swaying in the breeze',
    style: 'realistic',
    duration: '0:05',
    resolution: '1080p',
    status: 'completed' as const,
    createdAt: '2025-01-14',
    credits: 50,
  },
  {
    id: '3',
    title: 'City Night Life',
    prompt: 'Vibrant city streets at night with neon lights, rain reflections, and bustling crowd',
    style: 'cinematic',
    duration: '0:05',
    resolution: '720p',
    status: 'completed' as const,
    createdAt: '2025-01-13',
    credits: 35,
  },
  {
    id: '4',
    title: 'Flower Bloom Timelapse',
    prompt: 'A beautiful flower blooming in timelapse with soft natural lighting',
    style: 'watercolor',
    duration: '0:05',
    resolution: '1080p',
    status: 'generating' as const,
    createdAt: '2025-01-15',
    credits: 50,
    progress: 65,
  },
];

const ASPECT_RATIOS = [
  { id: '16:9', label: '16:9 (Landscape)' },
  { id: '9:16', label: '9:16 (Portrait)' },
  { id: '1:1', label: '1:1 (Square)' },
  { id: '4:3', label: '4:3 (Standard)' },
];

export default function VideoView() {
  const [videos, setVideos] = useState(SAMPLE_VIDEOS);
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('cinematic');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [duration, setDuration] = useState([5]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewVideo, setPreviewVideo] = useState<typeof SAMPLE_VIDEOS[0] | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const handleGenerate = () => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);

    const newVideo = {
      id: Date.now().toString(),
      title: prompt.slice(0, 40) + (prompt.length > 40 ? '...' : ''),
      prompt,
      style: selectedStyle,
      duration: `0:${duration[0].toString().padStart(2, '0')}`,
      resolution: '1080p',
      status: 'generating' as const,
      createdAt: new Date().toISOString().split('T')[0],
      credits: duration[0] * 10,
      progress: 0,
    };

    setVideos((prev) => [newVideo, ...prev]);

    // Simulate progress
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
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Video Generation</h1>
          <p className="text-muted-foreground mt-1">Create AI-generated videos from text descriptions</p>
        </div>
        <Badge variant="outline" className="gap-1.5 px-3 py-1.5">
          <Video className="w-3.5 h-3.5" />
          {videos.filter((v) => v.status === 'completed').length} videos
        </Badge>
      </motion.div>

      {/* Generation Panel */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <Card className="border-2 border-dashed">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Wand2 className="w-5 h-5 text-teal-500" />
              Create New Video
            </CardTitle>
            <CardDescription>Describe the video you want to generate</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder="Describe your video in detail... e.g., 'A drone shot flying over a misty forest at dawn, with rays of sunlight piercing through the canopy'"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="min-h-[100px] resize-none"
            />

            {/* Style Selection */}
            <div>
              <p className="text-sm font-medium mb-2">Style</p>
              <div className="flex flex-wrap gap-2">
                {VIDEO_STYLES.map((style) => (
                  <Button
                    key={style.id}
                    variant={selectedStyle === style.id ? 'default' : 'outline'}
                    size="sm"
                    className={`gap-1.5 ${selectedStyle === style.id ? 'bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600' : ''}`}
                    onClick={() => setSelectedStyle(style.id)}
                  >
                    <style.icon className="w-3.5 h-3.5" />
                    {style.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Settings Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <Settings2 className="w-3.5 h-3.5" />
                  Aspect Ratio
                </label>
                <Select value={aspectRatio} onValueChange={setAspectRatio}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ASPECT_RATIOS.map((ar) => (
                      <SelectItem key={ar.id} value={ar.id}>{ar.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Duration: {duration[0]}s
                </label>
                <Slider
                  value={duration}
                  onValueChange={setDuration}
                  min={2}
                  max={10}
                  step={1}
                  className="mt-2"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>2s</span>
                  <span>10s</span>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Estimated Cost</label>
                <div className="flex items-center h-10">
                  <span className="text-lg font-bold text-teal-600 dark:text-teal-400">{duration[0] * 10}</span>
                  <span className="text-sm text-muted-foreground ml-1.5">credits</span>
                </div>
              </div>
            </div>

            <Button
              onClick={handleGenerate}
              disabled={!prompt.trim() || isGenerating}
              className="w-full bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600"
              size="lg"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate Video ({duration[0] * 10} credits)
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </motion.div>

      {/* Video Gallery */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Your Videos</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {videos.map((video, i) => {
            const styleInfo = VIDEO_STYLES.find((s) => s.id === video.style);
            return (
              <motion.div
                key={video.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.05 }}
                whileHover={{ y: -2 }}
              >
                <Card className="overflow-hidden group hover:shadow-lg transition-all">
                  {/* Video Preview Placeholder */}
                  <div
                    className="relative aspect-video bg-gradient-to-br from-muted to-muted/50 cursor-pointer flex items-center justify-center"
                    onClick={() => video.status === 'completed' && openPreview(video)}
                  >
                    {video.status === 'completed' ? (
                      <>
                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <div className="p-3 rounded-full bg-white/90 shadow-lg">
                            <Play className="w-6 h-6 text-gray-800 ml-0.5" />
                          </div>
                        </div>
                        <Film className="w-8 h-8 text-muted-foreground/40" />
                      </>
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                        <Loader2 className="w-6 h-6 text-teal-500 animate-spin" />
                        <span className="text-xs text-muted-foreground">Generating...</span>
                        {video.progress !== undefined && (
                          <div className="w-3/4">
                            <Progress value={video.progress} className="h-1.5" />
                            <p className="text-[10px] text-muted-foreground mt-1 text-center">{video.progress}%</p>
                          </div>
                        )}
                      </div>
                    )}
                    <Badge className="absolute top-2 right-2 text-[10px]">{video.duration}</Badge>
                    <Badge variant="secondary" className="absolute top-2 left-2 text-[10px] gap-1">
                      {styleInfo?.icon && <styleInfo.icon className="w-2.5 h-2.5" />}
                      {styleInfo?.label}
                    </Badge>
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
                          <Button variant="ghost" size="icon" className="h-7 w-7">
                            <Download className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(video.id)}>
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>

        {videos.length === 0 && (
          <div className="text-center py-12">
            <Video className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <h3 className="font-medium">No videos yet</h3>
            <p className="text-sm text-muted-foreground mt-1">Create your first AI-generated video above</p>
          </div>
        )}
      </div>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden">
          {previewVideo && (
            <>
              <div className="aspect-video bg-black relative flex items-center justify-center">
                <Film className="w-16 h-16 text-white/20" />
                <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/60 to-transparent">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-white text-sm font-medium">{previewVideo.title}</p>
                      <p className="text-white/60 text-xs">{previewVideo.resolution} · {previewVideo.duration}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/20">
                        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/20">
                        <Maximize2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-4">
                <p className="text-sm text-muted-foreground">{previewVideo.prompt}</p>
                <div className="flex gap-2 mt-3">
                  <Button variant="outline" size="sm">
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Download
                  </Button>
                  <Button variant="outline" size="sm">
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    Regenerate
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}