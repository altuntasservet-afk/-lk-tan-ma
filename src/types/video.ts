export type PlatformType =
  | 'YouTube'
  | 'YouTube Shorts'
  | 'Instagram Reels'
  | 'TikTok'
  | 'Dailymotion'
  | 'Web';

export type LevelType = 'A1 Başlangıç' | 'A2 Temel' | 'B1 Orta';

export type ScenarioType =
  | 'Günlük Tanışma'
  | 'Sokak Röportajı'
  | 'Kafede & Sosyal'
  | 'İş & Resmi';

export interface PhraseItem {
  french: string;
  phonetic: string;
  turkish: string;
  note?: string;
}

export interface DialogueLine {
  speaker: string;
  french: string;
  turkish: string;
}

export interface VideoItem {
  id: string;
  title: string;
  creator: string;
  platform: PlatformType;
  level: LevelType;
  scenario: ScenarioType;
  duration: string;
  url: string;
  embedId?: string;
  thumbnailUrl?: string;
  thumbnailPath?: string;
  summary: string;
  whyWellPrepared: string;
  keyPhrases: PhraseItem[];
  dialoguePreview?: DialogueLine[];
  isLiveResult?: boolean;
  publishedHint?: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface LiveSearchResponse {
  videos: VideoItem[];
  groundingSources: GroundingSource[];
  searchSummary: string;
}

export interface DialogueCoachFeedback {
  correctedFrench: string;
  turkishMeaning: string;
  registerNote: string;
  encouragement: string;
  suggestedNextLine: string;
}
