'use client';

import { useEffect, useState, useCallback } from 'react';
import Navbar from '@/src/components/Navbar';
import Footer from '@/src/components/Footer';
import { Clock, Loader2, ArrowDownCircle, Plus, X, Layers, RefreshCw } from 'lucide-react';

const DEFAULT_COMMUNITIES = [
  'cscareerquestions',
  'forhire',
  'remotejobs',
  'webdev',
  'devops',
  'MachineLearning',
];

const STORAGE_KEY = 'reddit_custom_communities';

interface Post {
  title: string;
  url: string;
  subreddit: string;
  timestamp: string;
}

function formatTimeAgo(dateString: string) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 0) return 'Just now';
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

export default function RedditCommunitiesPage() {
  const [communities, setCommunities] = useState<string[]>(DEFAULT_COMMUNITIES);
  const [selectedCommunity, setSelectedCommunity] = useState<string>('All');
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [visibleCount, setVisibleCount] = useState(20);
  const [newCommunity, setNewCommunity] = useState('');
  const [addError, setAddError] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Load saved communities from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: string[] = JSON.parse(saved);
        setCommunities(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  const saveCommunities = (list: string[]) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    setCommunities(list);
  };

  const fetchPosts = useCallback(async () => {
    setIsLoading(true);
    setPosts([]);

    const toFetch = selectedCommunity === 'All' ? communities : [selectedCommunity];

    try {
      const results = await Promise.allSettled(
        toFetch.map((sub) =>
          fetch(`/api/reddit-feed?subreddit=${encodeURIComponent(sub)}`).then((r) => r.json())
        )
      );

      const allPosts: Post[] = [];
      for (const result of results) {
        if (result.status === 'fulfilled' && Array.isArray(result.value)) {
          allPosts.push(...result.value);
        }
      }

      allPosts.sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

      setPosts(allPosts);
    } catch {
      setPosts([]);
    } finally {
      setIsLoading(false);
    }
  }, [communities, selectedCommunity, refreshKey]);

  useEffect(() => {
    setVisibleCount(20);
    fetchPosts();
  }, [fetchPosts]);

  const handleAddCommunity = async () => {
    const name = newCommunity.trim().replace(/^r\//i, '').replace(/\s+/g, '');
    if (!name) return;

    if (communities.some((c) => c.toLowerCase() === name.toLowerCase())) {
      setAddError('Already in your list.');
      return;
    }

    setIsAdding(true);
    setAddError('');

    try {
      const res = await fetch(`/api/reddit-feed?subreddit=${encodeURIComponent(name)}`);
      if (!res.ok) {
        setAddError('Community not found or private.');
        return;
      }
      const data = await res.json();
      if (!Array.isArray(data)) {
        setAddError('Community not found or private.');
        return;
      }

      const updated = [...communities, name];
      saveCommunities(updated);
      setNewCommunity('');
    } catch {
      setAddError('Failed to verify community.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemoveCommunity = (name: string) => {
    const updated = communities.filter((c) => c !== name);
    saveCommunities(updated);
    if (selectedCommunity === name) setSelectedCommunity('All');
  };

  const visiblePosts = posts.slice(0, visibleCount);

  return (
    <div className="min-h-screen bg-[#F8F3E7] font-sans text-gray-900 text-sm flex flex-col">
      <Navbar />

      <div className="container mx-auto px-4 py-10 max-w-5xl grow">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4 border-b-2 border-gray-900 pb-4 mb-8">
          <div>
            <h1 className="text-3xl font-black mb-2">My Reddit Communities</h1>
            <p className="text-base font-bold text-gray-600 max-w-2xl leading-relaxed">
              Build your own feed — add any subreddit and browse posts from your custom communities.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setRefreshKey((k) => k + 1)}
              className="flex items-center gap-2 px-3 py-1.5 bg-white border-2 border-gray-900 rounded-lg shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:translate-x-px hover:translate-y-px hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] transition-all font-bold text-xs"
            >
              <RefreshCw size={13} />
              Refresh
            </button>
            <div className="flex items-center gap-2 px-3 py-1 bg-green-100 border-2 border-gray-900 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
              </span>
              <span className="text-xs font-bold text-green-800">LIVE</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse md:grid md:grid-cols-4 gap-8 md:items-start">

          {/* Posts */}
          <div className="w-full md:col-span-3 space-y-4">
            {isLoading ? (
              <div className="p-12 flex justify-center text-gray-500">
                <Loader2 className="animate-spin" size={32} />
              </div>
            ) : visiblePosts.length === 0 ? (
              <div className="p-8 text-center text-gray-500 border-2 border-dashed border-gray-300 rounded-lg">
                {communities.length === 0
                  ? 'Add communities on the right to start browsing.'
                  : 'No posts found. Try refreshing or selecting a different community.'}
              </div>
            ) : (
              <>
                {visiblePosts.map((post, i) => (
                  <div
                    key={`${post.url}-${i}`}
                    className="p-4 border-2 border-gray-900 rounded-lg bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:translate-x-px hover:translate-y-px hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all animate-in fade-in slide-in-from-top-4 duration-300"
                  >
                    <div className="flex justify-between items-start gap-4">
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-black text-[#FF5A5F] uppercase mb-1 block tracking-wider">
                          r/{post.subreddit}
                        </span>
                        <h3 className="text-base font-bold leading-tight mb-2">
                          {post.title}
                        </h3>
                      </div>
                      <div className="min-w-fit flex items-center text-xs font-bold text-gray-500 bg-gray-100 px-2 py-1 border-2 border-gray-900 rounded shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]">
                        <Clock size={12} className="mr-1" />
                        {formatTimeAgo(post.timestamp)}
                      </div>
                    </div>

                    <div className="mt-3 flex justify-end">
                      <a
                        href={post.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-gray-900 text-white px-4 py-2 text-xs font-bold rounded border-2 border-gray-900 hover:bg-gray-700 transition flex items-center gap-2"
                      >
                        See on Reddit
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-[#FF4500]">
                          <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z"/>
                        </svg>
                      </a>
                    </div>
                  </div>
                ))}

                {visibleCount < posts.length && (
                  <div className="pt-4 flex justify-center">
                    <button
                      onClick={() => setVisibleCount((c) => c + 20)}
                      className="flex items-center gap-2 px-6 py-3 bg-white border-2 border-gray-900 rounded-lg shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:translate-x-px hover:translate-y-px hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:shadow-none active:translate-x-1 active:translate-y-1 transition-all font-bold text-sm"
                    >
                      <ArrowDownCircle size={16} />
                      Load 20 More
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Sidebar */}
          <div className="w-full md:col-span-1">
            <div className="md:sticky md:top-4 space-y-5">

              {/* Add Community */}
              <div className="bg-white border-2 border-gray-900 rounded-lg p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center gap-2 mb-3 border-b-2 border-gray-100 pb-2">
                  <Plus size={16} />
                  <h3 className="font-black text-sm uppercase">Add Community</h3>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCommunity}
                    onChange={(e) => {
                      setNewCommunity(e.target.value);
                      setAddError('');
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCommunity()}
                    placeholder="subreddit name"
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-bold border-2 border-gray-900 rounded bg-[#F8F3E7] focus:outline-none focus:bg-white transition-colors placeholder:text-gray-400"
                  />
                  <button
                    onClick={handleAddCommunity}
                    disabled={isAdding || !newCommunity.trim()}
                    className="px-3 py-2 bg-gray-900 text-white rounded border-2 border-gray-900 font-bold text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:translate-x-px hover:translate-y-px hover:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isAdding ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                  </button>
                </div>

                {addError && (
                  <p className="mt-2 text-xs font-bold text-red-600">{addError}</p>
                )}
                <p className="mt-2 text-xs text-gray-400 font-medium">
                  e.g. <span className="font-bold text-gray-600">cscareerquestions</span>
                </p>
              </div>

              {/* Community Filter */}
              <div className="bg-white border-2 border-gray-900 rounded-lg p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center gap-2 mb-3 border-b-2 border-gray-100 pb-2">
                  <Layers size={16} />
                  <h3 className="font-black text-sm uppercase">Communities</h3>
                </div>

                {communities.length === 0 ? (
                  <p className="text-xs text-gray-400 font-bold">No communities yet. Add one above!</p>
                ) : (
                  <div className="space-y-1.5">
                    {/* All */}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() => setSelectedCommunity('All')}
                        className={`flex-1 text-left text-xs font-bold px-3 py-1.5 rounded border-2 border-gray-900 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:translate-x-px hover:translate-y-px hover:shadow-none ${
                          selectedCommunity === 'All'
                            ? 'bg-gray-900 text-white'
                            : 'bg-white text-gray-900 hover:bg-gray-50'
                        }`}
                      >
                        All
                      </button>
                    </div>

                    {communities.map((sub) => (
                      <div key={sub} className="flex items-center gap-1.5">
                        <button
                          onClick={() => setSelectedCommunity(sub)}
                          className={`flex-1 min-w-0 text-left text-xs font-bold px-3 py-1.5 rounded border-2 border-gray-900 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:translate-x-px hover:translate-y-px hover:shadow-none truncate ${
                            selectedCommunity === sub
                              ? 'bg-gray-900 text-white'
                              : 'bg-white text-gray-900 hover:bg-gray-50'
                          }`}
                        >
                          r/{sub}
                        </button>
                        <button
                          onClick={() => handleRemoveCommunity(sub)}
                          title="Remove"
                          className="p-1.5 rounded border-2 border-gray-900 bg-white text-gray-500 hover:bg-red-50 hover:text-red-600 hover:border-red-400 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:translate-x-px hover:translate-y-px hover:shadow-none transition-all flex-shrink-0"
                        >
                          <X size={11} strokeWidth={3} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          </div>

        </div>
      </div>

      <Footer />
    </div>
  );
}
