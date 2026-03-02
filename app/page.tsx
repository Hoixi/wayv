"use client";

import { useState } from "react";

const CAMPAIGNS = [
  { id: "cmp_001", name: "EnergyBoost (Fitness)" },
  { id: "cmp_002", name: "LaughLab (Comedy)" },
  { id: "cmp_003", name: "TechTrend (Tech/Education)" },
];

export default function Home() {
  const [selectedCampaign, setSelectedCampaign] = useState(CAMPAIGNS[0].id);
  const [creators, setCreators] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loadingBriefs, setLoadingBriefs] = useState<{ [key: string]: boolean }>({});
  const [briefs, setBriefs] = useState<{ [key: string]: any }>({});
  const [showRawJson, setShowRawJson] = useState<{ [key: string]: boolean }>({});

  const handleMatch = async () => {
    setLoading(true);
    setExpandedId(null);
    setBriefs({});
    setShowRawJson({});
    try {
      const input = encodeURIComponent(JSON.stringify({ campaignId: selectedCampaign }));
      const res = await fetch(`/api/trpc/getTopCreators?input=${input}`);
      const json = await res.json();
      
      if (json.result?.data) {
        setCreators(json.result.data);
        const loadedBriefs: { [key: string]: any } = {};
        json.result.data.forEach((c: any) => {
          if (c.aiBrief) {
            loadedBriefs[c.creatorId] = c.aiBrief;
          }
        });
        setBriefs(loadedBriefs);
      }
    } catch (error) {
      console.error("Eşleştirme hatası:", error);
    } finally {
      setLoading(false);
    }
  };

  const toggleDetails = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const toggleRawJson = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setShowRawJson(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleGenerateBrief = async (creatorId: string, e: React.MouseEvent, isForce = false) => {
    e.stopPropagation(); 
    if (briefs[creatorId] && !isForce) return;

    setLoadingBriefs(prev => ({ ...prev, [creatorId]: true }));
    
    try {
      const res = await fetch(`/api/trpc/generateBrief`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignId: selectedCampaign, creatorId, forceRegenerate: isForce })
      });
      const json = await res.json();
      
      if (json.result?.data) {
        setBriefs(prev => ({ ...prev, [creatorId]: json.result.data }));
      }
    } catch (error) {
      console.error("AI Brief hatası:", error);
    } finally {
      setLoadingBriefs(prev => ({ ...prev, [creatorId]: false }));
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8 font-sans text-gray-800">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6 text-blue-600">Wayv - Eşleştirme & AI Brief Motoru</h1>
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 mb-8 flex gap-4 items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">Kampanya Seçin</label>
            <select 
              className="w-full border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500"
              value={selectedCampaign}
              onChange={(e) => setSelectedCampaign(e.target.value)}
            >
              {CAMPAIGNS.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <button 
            onClick={handleMatch}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-6 rounded-md transition-colors disabled:opacity-50"
          >
            {loading ? "Hesaplanıyor..." : "Eşleştir"}
          </button>
        </div>
        <div className="space-y-4">
          {creators.map((creator, index) => (
            <div key={creator.creatorId} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <div 
                className="p-5 flex justify-between items-center cursor-pointer hover:bg-gray-50 transition-colors"
                onClick={() => toggleDetails(creator.creatorId)}
              >
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <span className="bg-gray-100 text-gray-600 text-sm font-bold px-2 py-1 rounded">#{index + 1}</span>
                    <h2 className="text-xl font-semibold">@{creator.username}</h2>
                  </div>
                  <div className="text-sm text-gray-500 mt-2">
                    Detaylar için tıklayın {expandedId === creator.creatorId ? '▲' : '▼'}
                  </div>
                </div>               
                <div className="flex items-center gap-6">
                  <button 
                    onClick={(e) => handleGenerateBrief(creator.creatorId, e)}
                    disabled={loadingBriefs[creator.creatorId]}
                    className={`text-sm font-medium py-2 px-4 rounded-md transition-colors ${
                      briefs[creator.creatorId] 
                        ? "bg-green-100 text-green-700 border border-green-200 cursor-default" 
                        : "bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border border-indigo-200"
                    }`}
                  >
                    {loadingBriefs[creator.creatorId] ? "⏳ Üretiliyor..." : briefs[creator.creatorId] ? "✅ Brief Hazır" : "🤖 AI Brief Üret"}
                  </button>

                  <div className="text-right border-l pl-6 border-gray-200">
                    <div className="text-3xl font-bold text-blue-600">{creator.totalScore}</div>
                    <div className="text-xs text-gray-500 uppercase tracking-wider">Puan</div>
                  </div>
                </div>
              </div>
              {expandedId === creator.creatorId && (
                <div className="bg-gray-50 border-t border-gray-200 flex flex-col">
                  {!showRawJson[creator.creatorId] && (
                    <div className="p-5 flex flex-col gap-6">
                      <div className="text-sm">
                        <h4 className="font-semibold mb-3 text-gray-700">Puanlama Açıklaması:</h4>
                        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          <li className="flex justify-between bg-white p-2 rounded border border-gray-100"><span className="text-gray-600">{creator.scoreReasons.nicheMatch}</span><span className="font-medium text-green-600">+{creator.scoreBreakdown.nicheMatch}</span></li>
                          <li className="flex justify-between bg-white p-2 rounded border border-gray-100"><span className="text-gray-600">{creator.scoreReasons.audienceCountryMatch}</span><span className="font-medium text-green-600">+{creator.scoreBreakdown.audienceCountryMatch}</span></li>
                          <li className="flex justify-between bg-white p-2 rounded border border-gray-100"><span className="text-gray-600">{creator.scoreReasons.followerFit}</span><span className="font-medium text-green-600">+{creator.scoreBreakdown.followerFit}</span></li>
                          <li className="flex justify-between bg-white p-2 rounded border border-gray-100"><span className="text-gray-600">{creator.scoreReasons.engagementWeight}</span><span className="font-medium text-green-600">+{creator.scoreBreakdown.engagementWeight}</span></li>
                          <li className="flex justify-between bg-white p-2 rounded border border-gray-100"><span className="text-gray-600">{creator.scoreReasons.watchTimeFit}</span><span className="font-medium text-green-600">+{creator.scoreBreakdown.watchTimeFit}</span></li>
                          <li className="flex justify-between bg-white p-2 rounded border border-gray-100"><span className="text-gray-600">{creator.scoreReasons.hookMatch}</span><span className="font-medium text-green-600">+{creator.scoreBreakdown.hookMatch}</span></li>
                        </ul>
                      </div>
                      {briefs[creator.creatorId] && (
                        <div className="p-5 bg-indigo-50 border border-indigo-100 rounded-lg relative">
                          <button 
                            onClick={(e) => handleGenerateBrief(creator.creatorId, e, true)}
                            disabled={loadingBriefs[creator.creatorId]}
                            className="absolute top-5 right-5 text-xs bg-white text-indigo-600 border border-indigo-200 hover:bg-indigo-100 py-1.5 px-3 rounded shadow-sm transition-colors flex items-center gap-1 disabled:opacity-50"
                          >
                            {loadingBriefs[creator.creatorId] ? "⏳..." : "🔄 Yeniden Oluştur"}
                          </button>
                          <h3 className="text-lg font-bold text-indigo-900 mb-4">✨ Yapay Zeka Kampanya Önerisi</h3>
                          <div className="mb-5">
                            <h4 className="font-semibold text-indigo-800 mb-2">✉️ İlk Tanışma Mesajı</h4>
                            <p className="bg-white p-4 rounded text-gray-700 italic border border-indigo-100">"{briefs[creator.creatorId].outreachMessage}"</p>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                              <h4 className="font-semibold text-indigo-800 mb-2">💡 5 İçerik Fikri</h4>
                              <ul className="list-disc pl-5 space-y-2 text-gray-700 text-sm">
                                {briefs[creator.creatorId].contentIdeas.map((idea: string, i: number) => <li key={i}>{idea}</li>)}
                              </ul>
                            </div>
                            <div>
                              <h4 className="font-semibold text-indigo-800 mb-2">🎣 3 Kanca (Hook) Önerisi</h4>
                              <ul className="list-disc pl-5 space-y-2 text-gray-700 text-sm">
                                {briefs[creator.creatorId].hookSuggestions.map((hook: string, i: number) => <li key={i}>{hook}</li>)}
                              </ul>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  {showRawJson[creator.creatorId] && (
                    <div className="p-5 bg-gray-900 text-green-400 overflow-x-auto text-xs font-mono">
                      <pre>
                        {JSON.stringify({
                          matchingEngineOutput: creator,
                          aiBriefOutput: briefs[creator.creatorId] || "Henüz AI Brief üretilmedi."
                        }, null, 2)}
                      </pre>
                    </div>
                  )}
                  <div className="bg-gray-100 px-5 py-3 border-t border-gray-200 flex justify-end">
                     <button 
                        onClick={(e) => toggleRawJson(creator.creatorId, e)}
                        className="text-xs font-semibold text-gray-600 hover:text-gray-900 flex items-center gap-2"
                     >
                       {showRawJson[creator.creatorId] ? "👁️ Normal Görünüme Dön" : "🛠️ Geliştirici Ham JSON'ı Gör"}
                     </button>
                  </div>

                </div>
              )}
            </div>
          ))}

          {creators.length === 0 && !loading && (
             <div className="text-center text-gray-500 py-10">
               Eşleştirme yapmak için yukarıdan kampanya seçip butona tıklayın.
             </div>
          )}
        </div>

      </div>
    </div>
  );
}