import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY ortam değişkeni tanımlı değil.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractYouTubeEmbedId(rawUrl: string): string | undefined {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : undefined;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const shortsMatch = u.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]{11})/);
      if (shortsMatch) return shortsMatch[1];
      const embedMatch = u.pathname.match(/^\/embed\/([a-zA-Z0-9_-]{11})/);
      if (embedMatch) return embedMatch[1];
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function detectPlatform(
  url: string,
  hint?: string
): 'YouTube' | 'YouTube Shorts' | 'Instagram Reels' | 'TikTok' | 'Dailymotion' | 'Web' {
  const lowerUrl = url.toLowerCase();
  const combined = `${url} ${hint || ''}`.toLowerCase();
  if (lowerUrl.includes('youtube.com/shorts/')) {
    return 'YouTube Shorts';
  }
  if (lowerUrl.includes('youtube.com') || lowerUrl.includes('youtu.be') || combined.includes('youtube')) {
    return hint?.toLowerCase().includes('shorts') ? 'YouTube Shorts' : 'YouTube';
  }
  if (lowerUrl.includes('instagram.com') || combined.includes('instagram')) {
    return 'Instagram Reels';
  }
  if (lowerUrl.includes('tiktok.com') || combined.includes('tiktok')) {
    return 'TikTok';
  }
  if (lowerUrl.includes('dailymotion.com') || combined.includes('dailymotion')) {
    return 'Dailymotion';
  }
  return 'Web';
}

async function resolveRedirectUrl(rawUrl: string): Promise<string> {
  try {
    if (!rawUrl.includes('vertexaisearch.cloud.google.com/grounding-api-redirect')) {
      return rawUrl;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(rawUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
    });
    clearTimeout(timer);
    const location = res.headers.get('location');
    return location || rawUrl;
  } catch {
    return rawUrl;
  }
}

interface YouTubeOEmbed {
  title: string;
  author_name: string;
  thumbnail_url: string;
}

async function verifyYouTubeVideo(videoId: string): Promise<YouTubeOEmbed | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<YouTubeOEmbed>;
    if (!data.title) return null;
    return {
      title: data.title,
      author_name: data.author_name || 'YouTube İçerik Üreticisi',
      thumbnail_url: data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };
  } catch {
    return null;
  }
}

function parseJsonFromModelText(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const startObj = candidate.indexOf('{');
    const endObj = candidate.lastIndexOf('}');
    if (startObj !== -1 && endObj > startObj) {
      return JSON.parse(candidate.slice(startObj, endObj + 1));
    }
    const startArr = candidate.indexOf('[');
    const endArr = candidate.lastIndexOf(']');
    if (startArr !== -1 && endArr > startArr) {
      return JSON.parse(candidate.slice(startArr, endArr + 1));
    }
    throw new Error('Model yanıtı JSON olarak ayrıştırılamadı.');
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Live Google Search grounded discovery for REAL, verified French first-meeting videos
  app.post('/api/videos/search', async (req, res) => {
    try {
      const { query, platform, scenario, level } = req.body as {
        query?: string;
        platform?: string;
        scenario?: string;
        level?: string;
      };

      const cleanQuery = (query || 'Fransızca ilk tanışma kendini tanıtma').trim();
      const platformFilter =
        platform && platform !== 'Tümü'
          ? `Özellikle ${platform} üzerindeki doğrudan video sayfalarını (youtube.com/watch, youtube.com/shorts, tiktok.com, instagram.com/reel) ara.`
          : 'Özellikle youtube.com/watch, youtube.com/shorts, tiktok.com ve instagram.com/reel üzerindeki gerçek video bağlantılarını ara.';
      const scenarioFilter =
        scenario && scenario !== 'Tümü' ? `Odak senaryo: ${scenario}.` : '';
      const levelFilter = level && level !== 'Tümü' ? `Hedef CEFR seviyesi: ${level}.` : '';

      const ai = getGeminiClient();

      const prompt = `Sen Fransızca dil eğitimi editörüsün. Google Arama aracını kullanarak internette gerçekten yayınlanmış, doğrudan izlenebilen "Fransızca ilk tanışma / kendini tanıtma (se présenter en français, faire connaissance, Fransızca tanışma)" videolarını ara ve en iyi 6 videoyu bul.

Kullanıcı araması: "${cleanQuery}"
${platformFilter}
${scenarioFilter}
${levelFilter}

KESİN KURALLAR:
1. Yalnızca Google Arama sonuçlarında gerçek olarak gördüğün doğrudan video URL'lerini (örneğin https://www.youtube.com/watch?v=..., https://www.youtube.com/shorts/..., https://www.tiktok.com/@.../video/...) kullan. Asla video ID'si uydurma.
2. Her video için içindeki gerçek Fransızca tanışma ifadelerini ve Türkçe anlamlarını çıkar.
3. Yanıtını SADECE geçerli bir JSON nesnesi olarak ver:

{
  "searchSummary": "Arama bulgularına dair 1-2 cümlelik Türkçe özet",
  "videos": [
    {
      "title": "Videonun başlığı",
      "creator": "Kanal veya içerik üreticisi adı",
      "platform": "YouTube" | "YouTube Shorts" | "Instagram Reels" | "TikTok" | "Dailymotion" | "Web",
      "level": "A1 Başlangıç" | "A2 Temel" | "B1 Orta",
      "scenario": "Günlük Tanışma" | "Sokak Röportajı" | "Kafede & Sosyal" | "İş & Resmi",
      "duration": "05:30 veya Kısa Video",
      "url": "Arama sonucunda bulunan doğrudan video URL'si",
      "summary": "Videoda ne öğretildiğini anlatan 2 cümlelik Türkçe özet",
      "whyWellPrepared": "Bu videoyu neden iyi hazırlanmış ve öğretici bulduğumuzu açıklayan 1 cümle",
      "keyPhrases": [
        {
          "french": "Fransızca ifade",
          "phonetic": "/fonetik okunuş/",
          "turkish": "Türkçe anlamı",
          "note": "Kısa kullanım veya Tu/Vous notu (isteğe bağlı)"
        }
      ]
    }
  ]
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const rawGroundingSources = chunks
        .map((c) => c.web)
        .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri));

      // Resolve Google grounding redirect URLs to actual YouTube / social URLs
      const groundingSources = await Promise.all(
        rawGroundingSources.map(async (w) => ({
          title: w.title || w.uri,
          uri: await resolveRedirectUrl(w.uri),
        }))
      );

      const rawText = response.text || '{}';
      const parsed = parseJsonFromModelText(rawText) as {
        searchSummary?: string;
        videos?: Array<{
          title?: string;
          creator?: string;
          platform?: string;
          level?: string;
          scenario?: string;
          duration?: string;
          url?: string;
          summary?: string;
          whyWellPrepared?: string;
          keyPhrases?: Array<{
            french?: string;
            phonetic?: string;
            turkish?: string;
            note?: string;
          }>;
        }>;
      };

      const rawVideos = Array.isArray(parsed.videos) ? parsed.videos : [];
      const allowedLevels = ['A1 Başlangıç', 'A2 Temel', 'B1 Orta'] as const;
      const allowedScenarios = [
        'Günlük Tanışma',
        'Sokak Röportajı',
        'Kafede & Sosyal',
        'İş & Resmi',
      ] as const;

      const verifiedVideos = [];
      const seenEmbedIds = new Set<string>();
      const seenUrls = new Set<string>();

      for (let index = 0; index < rawVideos.length; index++) {
        const v = rawVideos[index];
        if (!v || !v.title || !v.url) continue;

        const initialUrl = v.url.startsWith('http') ? v.url : `https://${v.url}`;
        const resolvedUrl = await resolveRedirectUrl(initialUrl);
        const detectedPlatform = detectPlatform(resolvedUrl, v.platform);
        const potentialEmbedId =
          detectedPlatform === 'YouTube' || detectedPlatform === 'YouTube Shorts'
            ? extractYouTubeEmbedId(resolvedUrl)
            : undefined;

        let verifiedTitle = v.title;
        let verifiedCreator = v.creator || 'Fransızca İçerik Üreticisi';
        let thumbnailUrl: string | undefined;
        let embedId: string | undefined;

        if (potentialEmbedId) {
          const oembed = await verifyYouTubeVideo(potentialEmbedId);
          if (!oembed) {
            // Skip hallucinated/broken YouTube IDs!
            continue;
          }
          embedId = potentialEmbedId;
          verifiedTitle = oembed.title;
          verifiedCreator = oembed.author_name;
          thumbnailUrl = oembed.thumbnail_url;
          if (seenEmbedIds.has(embedId)) continue;
          seenEmbedIds.add(embedId);
        } else {
          if (seenUrls.has(resolvedUrl)) continue;
          seenUrls.add(resolvedUrl);
        }

        const safeLevel = allowedLevels.includes(v.level as typeof allowedLevels[number])
          ? (v.level as typeof allowedLevels[number])
          : 'A1 Başlangıç';
        const safeScenario = allowedScenarios.includes(v.scenario as typeof allowedScenarios[number])
          ? (v.scenario as typeof allowedScenarios[number])
          : 'Günlük Tanışma';

        verifiedVideos.push({
          id: embedId ? `yt-${embedId}` : `live-${Date.now()}-${index}`,
          title: verifiedTitle,
          creator: verifiedCreator,
          platform: detectedPlatform,
          level: safeLevel,
          scenario: safeScenario,
          duration: v.duration || (detectedPlatform === 'YouTube Shorts' ? '00:58' : 'Video'),
          url: resolvedUrl,
          embedId,
          thumbnailUrl,
          summary: v.summary || 'Fransızca ilk tanışma ve temel iletişim ifadeleri.',
          whyWellPrepared:
            v.whyWellPrepared || 'Gerçek günlük diyalog örneği ve anlaşılır anlatım içerir.',
          keyPhrases: Array.isArray(v.keyPhrases)
            ? v.keyPhrases
                .filter((p) => p?.french && p?.turkish)
                .slice(0, 4)
                .map((p) => ({
                  french: p.french!,
                  phonetic: p.phonetic || '',
                  turkish: p.turkish!,
                  note: p.note,
                }))
            : [],
          isLiveResult: true,
          publishedHint: 'Doğrulanmış Canlı Sonuç',
        });
      }

      // Also check resolved groundingSources for any real YouTube videos missed in JSON
      for (let i = 0; i < groundingSources.length && verifiedVideos.length < 6; i++) {
        const src = groundingSources[i];
        const eid = extractYouTubeEmbedId(src.uri);
        if (eid && !seenEmbedIds.has(eid)) {
          const oembed = await verifyYouTubeVideo(eid);
          if (oembed) {
            seenEmbedIds.add(eid);
            const isShort = src.uri.includes('/shorts/');
            verifiedVideos.push({
              id: `yt-${eid}`,
              title: oembed.title,
              creator: oembed.author_name,
              platform: isShort ? ('YouTube Shorts' as const) : ('YouTube' as const),
              level: 'A1 Başlangıç' as const,
              scenario: 'Günlük Tanışma' as const,
              duration: isShort ? '00:59' : 'Video',
              url: src.uri,
              embedId: eid,
              thumbnailUrl: oembed.thumbnail_url,
              summary: `"${cleanQuery}" aramasıyla Google üzerinden bulunan gerçek Fransızca tanışma videosu.`,
              whyWellPrepared: 'Doğrudan canlı arama sonucu ve doğrulanmış YouTube kaynağı.',
              keyPhrases: [
                {
                  french: 'Bonjour, enchanté(e) !',
                  phonetic: '/bɔ̃.ʒuʁ ɑ̃.ʃɑ̃.te/',
                  turkish: 'Merhaba, tanıştığımıza memnun oldum!',
                },
              ],
              isLiveResult: true,
              publishedHint: 'Doğrulanmış Canlı Sonuç',
            });
          }
        }
      }

      res.json({
        videos: verifiedVideos,
        groundingSources,
        searchSummary:
          parsed.searchSummary ||
          `"${cleanQuery}" sorgusu için ${verifiedVideos.length} doğrulanmış video listelendi.`,
      });
    } catch (error) {
      console.error('Search error:', error);
      const message =
        error instanceof Error
          ? error.message
          : 'Video araması sırasında beklenmeyen bir hata oluştu.';
      res.status(500).json({ error: message });
    }
  });

  // Analyze & add a user-submitted social media video URL or topic
  app.post('/api/videos/analyze', async (req, res) => {
    try {
      const { urlOrTopic, notes } = req.body as { urlOrTopic?: string; notes?: string };
      if (!urlOrTopic || !urlOrTopic.trim()) {
        res.status(400).json({ error: 'Lütfen bir video bağlantısı veya başlığı girin.' });
        return;
      }

      const input = urlOrTopic.trim();
      const isUrl = /^https?:\/\//i.test(input);
      const potentialEmbedId = isUrl ? extractYouTubeEmbedId(input) : undefined;
      const oembed = potentialEmbedId ? await verifyYouTubeVideo(potentialEmbedId) : null;

      const ai = getGeminiClient();

      const prompt = `Aşağıdaki sosyal medya videosunu veya Fransızca tanışma video bilgisini incele ve kütüphaneye eklenebilecek yapılandırılmış Türkçe kürasyon kartı oluştur.

Girdi: ${input}
${oembed ? `Doğrulanmış Video Başlığı: ${oembed.title}\nDoğrulanmış Kanal: ${oembed.author_name}` : ''}
${notes ? `Kullanıcı notu: ${notes}` : ''}

Yanıtını SADECE aşağıdaki yapıda geçerli bir JSON nesnesi olarak döndür:
{
  "title": "Videonun Türkçe açıklayıcı başlığı",
  "creator": "İçerik üreticisi veya kanal adı",
  "platform": "YouTube" | "YouTube Shorts" | "Instagram Reels" | "TikTok" | "Dailymotion" | "Web",
  "level": "A1 Başlangıç" | "A2 Temel" | "B1 Orta",
  "scenario": "Günlük Tanışma" | "Sokak Röportajı" | "Kafede & Sosyal" | "İş & Resmi",
  "duration": "Tahmini süre (ör. 01:15 veya 05:20)",
  "url": "Geçerli video bağlantısı",
  "summary": "Videonun içeriğini özetleyen 2 cümle",
  "whyWellPrepared": "Neden iyi hazırlanmış bir kaynak olduğunu anlatan 1 cümle",
  "keyPhrases": [
    {
      "french": "Örnek Fransızca tanışma ifadesi",
      "phonetic": "/fonetik/",
      "turkish": "Türkçe karşılığı",
      "note": "Kısa kültürel ipucu"
    }
  ]
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: isUrl ? [{ urlContext: {} }, { googleSearch: {} }] : [{ googleSearch: {} }],
        },
      });

      const parsed = parseJsonFromModelText(response.text || '{}') as Record<string, unknown>;
      const resolvedUrl =
        typeof parsed.url === 'string' && parsed.url.startsWith('http')
          ? parsed.url
          : isUrl
            ? input
            : `https://www.youtube.com/results?search_query=${encodeURIComponent(input)}`;

      const platform = detectPlatform(resolvedUrl, String(parsed.platform || ''));
      const embedId = oembed ? potentialEmbedId : extractYouTubeEmbedId(resolvedUrl);

      const video = {
        id: embedId ? `yt-${embedId}` : `added-${Date.now()}`,
        title: oembed?.title || String(parsed.title || input),
        creator: oembed?.author_name || String(parsed.creator || 'Topluluk Önerisi'),
        platform,
        level: (['A1 Başlangıç', 'A2 Temel', 'B1 Orta'].includes(String(parsed.level))
          ? parsed.level
          : 'A1 Başlangıç') as 'A1 Başlangıç' | 'A2 Temel' | 'B1 Orta',
        scenario: (['Günlük Tanışma', 'Sokak Röportajı', 'Kafede & Sosyal', 'İş & Resmi'].includes(
          String(parsed.scenario)
        )
          ? parsed.scenario
          : 'Günlük Tanışma') as
          | 'Günlük Tanışma'
          | 'Sokak Röportajı'
          | 'Kafede & Sosyal'
          | 'İş & Resmi',
        duration: String(parsed.duration || 'Video'),
        url: resolvedUrl,
        embedId,
        thumbnailUrl: oembed?.thumbnail_url,
        summary: String(
          parsed.summary || 'Fransızca ilk tanışma ve selamlaşma kalıplarını içeren video.'
        ),
        whyWellPrepared: String(
          parsed.whyWellPrepared || 'Kullanıcı kürasyonu ile arşive eklendi.'
        ),
        keyPhrases: Array.isArray(parsed.keyPhrases)
          ? parsed.keyPhrases.slice(0, 4).map((p: Record<string, unknown>) => ({
              french: String(p.french || 'Bonjour, enchanté !'),
              phonetic: String(p.phonetic || ''),
              turkish: String(p.turkish || 'Merhaba, memnun oldum!'),
              note: p.note ? String(p.note) : undefined,
            }))
          : [],
        publishedHint: 'Arşive Eklendi',
      };

      res.json({ video });
    } catch (error) {
      console.error('Analyze error:', error);
      const message =
        error instanceof Error ? error.message : 'Video bağlantısı analiz edilemedi.';
      res.status(500).json({ error: message });
    }
  });

  // Evaluate user's French first-meeting self-introduction
  app.post('/api/dialogue/practice', async (req, res) => {
    try {
      const { userSentence, contextRegister } = req.body as {
        userSentence?: string;
        contextRegister?: 'samimi' | 'resmi';
      };

      if (!userSentence || !userSentence.trim()) {
        res.status(400).json({ error: 'Lütfen denemek istediğiniz Fransızca cümleyi yazın.' });
        return;
      }

      const ai = getGeminiClient();
      const registerDesc =
        contextRegister === 'resmi'
          ? 'Resmi / iş ortamı (Vous kullanımı)'
          : 'Günlük / samimi tanışma (Tu kullanımı)';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Bir öğrenci Fransızca ilk tanışma cümlesi kurdu. Bağlam: ${registerDesc}.
Öğrencinin cümlesi: "${userSentence.trim()}"

Cümleyi doğallık, dil bilgisi ve Tu/Vous uyumu açısından incele ve Türkçe geri bildirim ver.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              correctedFrench: {
                type: Type.STRING,
                description: 'Doğal ve düzeltilmiş Fransızca ifade',
              },
              turkishMeaning: {
                type: Type.STRING,
                description: 'Düzeltilmiş ifadenin Türkçe anlamı',
              },
              registerNote: {
                type: Type.STRING,
                description: 'Tu/Vous ve tonlama hakkında kısa Türkçe not',
              },
              encouragement: {
                type: Type.STRING,
                description: 'Öğrenciye yönelik kısa, net değerlendirme',
              },
              suggestedNextLine: {
                type: Type.STRING,
                description:
                  'Karşı tarafın veya konuşmanın devamında söyleyebileceği doğal bir sonraki Fransızca cümle',
              },
            },
            required: [
              'correctedFrench',
              'turkishMeaning',
              'registerNote',
              'encouragement',
              'suggestedNextLine',
            ],
          },
        },
      });

      const feedback = JSON.parse(response.text || '{}');
      res.json({ feedback });
    } catch (error) {
      console.error('Dialogue practice error:', error);
      const message = error instanceof Error ? error.message : 'Pratik değerlendirmesi yapılamadı.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Parlons sunucusu http://0.0.0.0:${PORT} adresinde çalışıyor`);
  });
}

startServer().catch((err) => {
  console.error('Sunucu başlatılamadı:', err);
  process.exit(1);
});
