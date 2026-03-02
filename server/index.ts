import { z } from 'zod';
import { router, publicProcedure } from './trpc';
import { supabase } from '../lib/supabase';
import { generateObject } from 'ai';
import { google } from '@ai-sdk/google';

const briefCache = new Map<string, any>();

const BriefSchema = z.object({
  outreachMessage: z.string().describe("İçerik üreticisine atılacak samimi ve ikna edici ilk tanışma mesajı."),
  contentIdeas: z.array(z.string()).length(5).describe("Kampanya ve üreticiye uygun 5 farklı içerik fikri."),
  hookSuggestions: z.array(z.string()).length(3).describe("Videonun ilk 3 saniyesinde izleyiciyi yakalayacak 3 farklı kanca (hook) cümlesi veya eylemi.")
});

export const appRouter = router({
  getTopCreators: publicProcedure
    .input(z.object({
      campaignId: z.string(),
    }))
    .query(async ({ input }) => {
      const { data: campaign, error: campError } = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', input.campaignId)
        .single();

      if (campError || !campaign) throw new Error('Kampanya bulunamadı');

      const { data: creators, error: creatorsError } = await supabase
        .from('creators')
        .select('*');

      if (creatorsError || !creators) throw new Error('İçerik üreticileri alınamadı');
      
      const { data: existingBriefs } = await supabase
        .from('ai_briefs')
        .select('*')
        .eq('campaignId', input.campaignId);

      const scoredCreators = creators.map((creator) => {
        let totalScore = 0;
        const scoreBreakdown = {
          nicheMatch: 0,
          audienceCountryMatch: 0,
          engagementWeight: 0,
          watchTimeFit: 0,
          followerFit: 0,
          hookMatch: 0,
          brandSafetyPenalty: 0,
        };
        const scoreReasons = {
          nicheMatch: "",
          audienceCountryMatch: "",
          engagementWeight: "",
          watchTimeFit: "",
          followerFit: "",
          hookMatch: "",
          brandSafetyPenalty: "",
        };


        const hasNicheMatch = creator.niches.some((n: string) => campaign.niches.includes(n));
        if (hasNicheMatch) {
          scoreBreakdown.nicheMatch = 30;
          totalScore += 30;
          scoreReasons.nicheMatch = `Niş eşleşti. (+30)`;
        } else {
          scoreReasons.nicheMatch = `Niş eşleşmedi. (0)`;
        }


        if (creator.audience.topCountries.includes(campaign.targetCountry)) {
          scoreBreakdown.audienceCountryMatch = 20;
          totalScore += 20;
          scoreReasons.audienceCountryMatch = `Hedef ülke eşleşti. (+20)`;
        } else {
          scoreReasons.audienceCountryMatch = `Hedef ülke eşleşmedi. (0)`;
        }

        const { minFollowers, maxFollowers } = campaign.budgetRange;
        const followers = creator.followers;
        const margin = minFollowers * 0.2;

        if (followers >= minFollowers && followers <= maxFollowers) {
          scoreBreakdown.followerFit = 15;
          totalScore += 15;
          scoreReasons.followerFit = `Takipçi sayısı bütçe aralığında. (+15)`;
        } else if (followers >= (minFollowers - margin) && followers <= (maxFollowers + margin)) {
          scoreBreakdown.followerFit = 10;
          totalScore += 10;
          scoreReasons.followerFit = `Takipçi sayısı hedeflenen aralığa yakın. (+10)`;
        } else if (followers > maxFollowers + margin) {
          scoreBreakdown.followerFit = 5;
          totalScore += 5;
          scoreReasons.followerFit = `Takipçi sayısı bütçe aralığının üstünde. (+5)`;
        } else {
          scoreReasons.followerFit = `Takipçi sayısı yetersiz. (0)`;
        }

        const engRate = parseFloat(creator.engagementRate);
        const engScore = Math.min(15, Math.round((engRate / 0.10) * 15));
        scoreBreakdown.engagementWeight = engScore;
        totalScore += Math.max(0, engScore);
        scoreReasons.engagementWeight = `Etkileşim oranı %${(engRate * 100).toFixed(1)}. (+${engScore})`;


        if (parseFloat(creator.avgWatchTime) >= parseFloat(campaign.minAvgWatchTime)) {
          scoreBreakdown.watchTimeFit = 10;
          totalScore += 10;
          scoreReasons.watchTimeFit = `İzlenme süresi (${creator.avgWatchTime}s) yeterli. (+10)`;
        } else {
          scoreReasons.watchTimeFit = `İzlenme süresi yetersiz. (0)`;
        }
        
        if (campaign.preferredHookTypes.includes(creator.primaryHookType)) {
          scoreBreakdown.hookMatch = 10;
          totalScore += 10;
          scoreReasons.hookMatch = `Kanca tipi eşleşti. (+10)`;
        } else {
          scoreReasons.hookMatch = `Kanca tipi eşleşmedi. (0)`;
        }


        if (creator.brandSafetyFlags && creator.brandSafetyFlags.length > 0) {
          const penalty = creator.brandSafetyFlags.length * -5;
          scoreBreakdown.brandSafetyPenalty = penalty;
          totalScore += penalty;
          scoreReasons.brandSafetyPenalty = `${creator.brandSafetyFlags.length} ihlal bulundu. (${penalty} ceza)`;
        } else {
          scoreReasons.brandSafetyPenalty = `İhlal yok.`;
        }

        const creatorBrief = existingBriefs?.find(b => b.creatorId === creator.id);

        return {
          creatorId: creator.id,
          username: creator.username,
          totalScore,
          scoreBreakdown,
          scoreReasons,
          aiBrief: creatorBrief ? creatorBrief.briefData : null
        };
      });

      return scoredCreators
        .sort((a, b) => b.totalScore - a.totalScore)
        .slice(0, 20);
    }),

    generateBrief: publicProcedure
    .input(z.object({
      campaignId: z.string(),
      creatorId: z.string(),
      forceRegenerate: z.boolean().optional().default(false)
    }))
    .mutation(async ({ input }) => {
      const cacheKey = `${input.campaignId}_${input.creatorId}`;

      if (!input.forceRegenerate) {
        const { data: cachedBrief } = await supabase
          .from('ai_briefs')
          .select('"briefData"')
          .eq('id', cacheKey)
          .single();

        if (cachedBrief && cachedBrief.briefData) {
          console.log("Supabase veritabanından (Cache) getiriliyor...");
          return cachedBrief.briefData;
        }
      }

      const { data: campaign } = await supabase.from('campaigns').select('*').eq('id', input.campaignId).single();
      const { data: creator } = await supabase.from('creators').select('*').eq('id', input.creatorId).single();

      if (!campaign || !creator) throw new Error("Kampanya veya İçerik Üreticisi bulunamadı.");
      const promptText = `
        Sen uzman bir Influencer Marketing menajerisin.
        Aşağıdaki marka kampanyası ve içerik üreticisi (creator) bilgilerini kullanarak bir brief (özet) oluştur.
        
        KAMPANYA BİLGİLERİ:
        Marka: ${campaign.brand}
        Ton: ${campaign.tone}
        Yasaklı Kelimeler: ${campaign.doNotUseWords ? campaign.doNotUseWords.join(', ') : 'Yok'}
        Amaç: ${campaign.objective}

        İÇERİK ÜRETİCİSİ BİLGİLERİ:
        Kullanıcı Adı: @${creator.username}
        Niş: ${creator.niches.join(', ')}
        Kullandığı Ana Kanca Tipi: ${creator.primaryHookType}

        GÖREV:
        1. Bu üreticiye markamız adına atılacak, tonuna uygun, samimi bir "outreachMessage" (tanışma mesajı) yaz. Kesinlikle yasaklı kelimeleri kullanma!
        2. Bu marka ve üreticinin stiline tam uyan 5 adet "contentIdeas" (içerik fikri) üret.
        3. Videonun başında izleyiciyi tutacak 3 adet "hookSuggestions" (kanca önerisi) yaz (Kendi stili olan ${creator.primaryHookType} tipini de düşünerek).
      `;

      console.log("AI API'sine istek atılıyor (Maliyet oluşuyor)...");
      const { object } = await generateObject({
        model: google('gemini-2.5-flash'),
        schema: BriefSchema,
        prompt: promptText,
      });

      await supabase.from('ai_briefs').upsert({
        id: cacheKey,
        campaignId: input.campaignId,
        creatorId: input.creatorId,
        briefData: object
      });
      
      return object;
    }),
});

export type AppRouter = typeof appRouter;