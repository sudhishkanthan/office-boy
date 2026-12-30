import React, { useState } from 'react';
import { Newspaper, X, ExternalLink, Search, RefreshCw, Calendar, Clock, ShieldAlert } from 'lucide-react';
import { NewsArticle } from '../../services/newsService';
import { cn } from '../../lib/utils';

interface IndustryNewsModalProps {
  isOpen: boolean;
  onClose: () => void;
  articles: NewsArticle[];
  onRefresh: () => void;
  isLoading?: boolean;
}

export const IndustryNewsModal: React.FC<IndustryNewsModalProps> = ({
  isOpen,
  onClose,
  articles,
  onRefresh,
  isLoading = false
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  if (!isOpen) return null;

  const categories = ['All', 'GST', 'Income Tax', 'MCA', 'RBI', 'ICAI'];

  const filteredArticles = articles.filter(art => {
    const matchesCategory = selectedCategory === 'All' || art.category === selectedCategory;
    const matchesSearch = !searchQuery.trim() || 
      art.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
      art.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      art.source.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="bg-white border border-slate-200 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 text-slate-900">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-[#215893] text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-[#ffd133] shadow-md">
              <Newspaper className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight font-display text-white">Daily Statutory & Industry News Hub</h2>
                <span className="bg-[#ffd133] text-slate-900 text-[9px] font-black uppercase px-2 py-0.5 rounded-md tracking-wider">LIVE FEED</span>
              </div>
              <p className="text-[11px] text-white/80 font-medium mt-0.5">
                Real-time official CBDT, GSTN, MCA, RBI & ICAI statutory notifications for tax professionals.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onRefresh}
              disabled={isLoading}
              className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border border-white/10 active:scale-95 disabled:opacity-50"
              title="Refresh News Feed"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", isLoading && "animate-spin")} />
              <span>{isLoading ? 'Updating...' : 'Refresh'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/10 text-white/80 hover:text-white rounded-xl transition-all cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter bar & Search */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/60 flex flex-col md:flex-row items-center justify-between gap-3 shrink-0">
          {/* Category Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto w-full md:w-auto no-scrollbar">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer",
                  selectedCategory === cat
                    ? "bg-[#215893] text-white shadow-sm"
                    : "bg-white text-slate-600 hover:bg-slate-200/60 border border-slate-200/80"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Search circulars..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#215893]/20 focus:border-[#215893] transition-all"
            />
          </div>
        </div>

        {/* News Feed List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/30">
          {filteredArticles.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <Newspaper className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="text-xs font-bold text-slate-600">No industry updates found</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Try adjusting your search query or selecting 'All' categories.</p>
            </div>
          ) : (
            filteredArticles.map(art => (
              <div
                key={art.id}
                className="bg-white border border-slate-200 hover:border-[#215893]/40 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all group flex flex-col md:flex-row items-start justify-between gap-4"
              >
                {/* News Article Image */}
                <div className="w-full md:w-28 h-28 md:h-24 rounded-xl overflow-hidden shrink-0 border border-slate-200 shadow-sm bg-slate-100 relative group-hover:scale-[1.02] transition-transform">
                  <img
                    src={art.image || 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=400&q=80'}
                    alt="Article thumbnail"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.src = 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=400&q=80';
                    }}
                  />
                </div>
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn(
                      "px-2.5 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider",
                      art.category === 'GST' && "bg-blue-50 text-blue-700 border border-blue-100",
                      art.category === 'Income Tax' && "bg-emerald-50 text-emerald-700 border border-emerald-100",
                      art.category === 'MCA' && "bg-amber-50 text-amber-700 border border-amber-100",
                      art.category === 'RBI' && "bg-violet-50 text-violet-700 border border-violet-100",
                      art.category === 'ICAI' && "bg-rose-50 text-rose-700 border border-rose-100"
                    )}>
                      {art.category}
                    </span>

                    <span className={cn(
                      "px-2.5 py-0.5 rounded-lg text-[9px] font-extrabold uppercase tracking-wider flex items-center gap-1",
                      art.urgency === 'Critical Circular' && "bg-rose-100 text-rose-700",
                      art.urgency === 'Compliance Alert' && "bg-amber-100 text-amber-800",
                      art.urgency === 'Notice' && "bg-slate-100 text-slate-700"
                    )}>
                      <ShieldAlert className="w-3 h-3" />
                      <span>{art.urgency}</span>
                    </span>

                    <span className="text-[10px] text-slate-400 font-semibold flex items-center gap-1 ml-auto font-mono">
                      <Calendar className="w-3 h-3" />
                      <span>{art.date}</span>
                    </span>
                  </div>

                  <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-[#215893] transition-colors leading-snug">
                    {art.title}
                  </h3>

                  <p className="text-xs text-slate-600 font-medium leading-relaxed">
                    {art.summary}
                  </p>

                  <div className="pt-1 flex items-center justify-between border-t border-slate-100 text-[10px] text-slate-400 font-medium">
                    <span className="font-bold text-slate-500">Source: {art.source}</span>
                    {art.readTime && <span className="flex items-center gap-1"><Clock className="w-2.5 h-2.5" />{art.readTime}</span>}
                  </div>
                </div>

                <a
                  href={art.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 bg-slate-50 hover:bg-[#215893] hover:text-white text-slate-700 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shrink-0 cursor-pointer self-end md:self-center"
                >
                  <span>Official Circular</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-white flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span className="text-[10px] font-semibold text-slate-400">
            Showing {filteredArticles.length} active statutory updates
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
