import React, { useState, useEffect, useRef } from 'react';
import { 
  Film, 
  Search, 
  Heart, 
  Star, 
  User as UserIcon, 
  TrendingUp, 
  Compass, 
  Sparkles, 
  LogOut, 
  LogIn, 
  UserPlus, 
  ChevronRight, 
  Play, 
  ArrowLeft, 
  X, 
  Check, 
  Info,
  Sliders,
  Award,
  Globe,
  Trash2,
  Tv
} from 'lucide-react';

// Types matched with backend models
interface Movie {
  id: string;
  title: string;
  description: string;
  genres: string[];
  releaseYear: number;
  poster: string;
  backdrop: string;
  cast: string[];
  popularityScore: number;
  averageRating: number;
  trailerUrl?: string;
  matchScore?: number;
}

interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
  createdAt: string;
}

export default function App() {
  // Authentication states
  const [token, setToken] = useState<string | null>(localStorage.getItem('cinematch_token'));
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  
  // Auth Form parameters
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // App navigation
  const [activeTab, setActiveTab] = useState<'home' | 'movies' | 'watchlist' | 'recommendations' | 'oracle' | 'profile'>('home');

  // Movie collections states
  const [movies, setMovies] = useState<Movie[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  
  // Filter settings
  const [searchTerm, setSearchTerm] = useState('');
  const [searchQuery, setSearchQuery] = useState(''); // Committed search
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [selectedSort, setSelectedSort] = useState('popularity');

  // Interactive states
  const [trendingMovies, setTrendingMovies] = useState<Movie[]>([]);
  const [topRatedMovies, setTopRatedMovies] = useState<Movie[]>([]);
  const [watchlist, setWatchlist] = useState<string[]>([]); // Saved Movie IDs
  const [userRatings, setUserRatings] = useState<Record<string, number>>({}); // MovieID -> score
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [similarMovies, setSimilarMovies] = useState<Movie[]>([]);
  const [recommendedMovies, setRecommendedMovies] = useState<Movie[]>([]);
  const [recGenres, setRecGenres] = useState<string[]>([]);

  // User Profile stats
  const [profileStats, setProfileStats] = useState<{
    watchlistCount: number;
    ratingsCount: number;
    userAverageRating: number;
    favoriteGenre: string;
  } | null>(null);
  const [editName, setEditName] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  // AI Chat states
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiChatResponse, setAiChatResponse] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);
  const [chatLog, setChatLog] = useState<Array<{ role: 'user' | 'oracle'; message: string }>>([
    { role: 'oracle', message: "Greetings, film aficionado. I am the CineMatch Luxury AI Oracle, your bespoke cinematic advisor. Tell me your mood, your preferred genres, or reference another film, and I shall unveil your next masterpiece." }
  ]);

  // UI status hooks
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'info' | 'error'>('success');
  const [loadingMovies, setLoadingMovies] = useState(false);

  // Trigger brief alert Toast messages
  const triggerToast = (msg: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToastMessage(msg);
    setToastType(type);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Setup current authenticated user
  useEffect(() => {
    if (token) {
      fetchCurrentUser();
    }
  }, [token]);

  // Fetch initial collections
  useEffect(() => {
    fetchTrendingAndTopRated();
  }, []);

  // Sync movies grids when search, filters, or tab updates
  useEffect(() => {
    if (activeTab === 'movies') {
      fetchMoviesList();
    } else if (activeTab === 'watchlist' && token) {
      fetchUserWatchlist();
    } else if (activeTab === 'recommendations' && token) {
      fetchPersonalizedRecommendations();
    } else if (activeTab === 'profile' && token) {
      fetchProfileStats();
    }
  }, [activeTab, searchQuery, selectedGenre, selectedSort, currentPage, token]);

  const fetchCurrentUser = async () => {
    try {
      const response = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setUser(data.user);
        setEditName(data.user.name);
        // Load initial user ratings & watchlist identifiers
        fetchUserRatingsAndWatchlistIds();
      } else {
        // Bad session Token
        handleLogout();
      }
    } catch (err) {
      console.error('Fetch me failed', err);
    }
  };

  const fetchUserRatingsAndWatchlistIds = async () => {
    try {
      // Get ratings
      const ratRes = await fetch('/api/ratings/user', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const ratData = await ratRes.json();
      if (ratData.success) {
        const ratingsMap: Record<string, number> = {};
        ratData.ratings.forEach((r: any) => {
          ratingsMap[r.movieId] = r.rating;
        });
        setUserRatings(ratingsMap);
      }

      // Get watchlist IDs
      const watRes = await fetch('/api/watchlist', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const watData = await watRes.json();
      if (watData.success) {
        setWatchlist(watData.movies.map((m: any) => m.id));
      }
    } catch (err) {
      console.error('Fetch user ratings/watchlist ids failed', err);
    }
  };

  const fetchTrendingAndTopRated = async () => {
    try {
      const trendingRes = await fetch('/api/movies/trending');
      const trendData = await trendingRes.json();
      if (trendData.success) {
        setTrendingMovies(trendData.movies);
      }

      const topRes = await fetch('/api/movies/top-rated');
      const topData = await topRes.json();
      if (topData.success) {
        setTopRatedMovies(topData.movies);
      }
    } catch (err) {
      console.error('Fetch trending/top rated failed', err);
    }
  };

  const fetchMoviesList = async () => {
    setLoadingMovies(true);
    try {
      const url = `/api/movies?page=${currentPage}&limit=6&search=${encodeURIComponent(searchQuery)}&genre=${encodeURIComponent(selectedGenre)}&sort=${selectedSort}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setMovies(data.movies);
        setTotalPages(data.totalPages || 1);
        setTotalItems(data.totalItems || 0);
      }
    } catch (err) {
      console.error('Fetch movies list failed', err);
    } finally {
      setLoadingMovies(false);
    }
  };

  const fetchUserWatchlist = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/watchlist', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        // Hydrate full movie lists
        setMovies(data.movies);
        setWatchlist(data.movies.map((m: any) => m.id));
      }
    } catch (err) {
      console.error('Fetch watchlist failed', err);
    }
  };

  const fetchPersonalizedRecommendations = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/recommendations', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setRecommendedMovies(data.recommendedMovies);
        setRecGenres(data.favoriteGenres || []);
      }
    } catch (err) {
      console.error('Fetch recommendations failed', err);
    }
  };

  const fetchProfileStats = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/profile', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setProfileStats({
          watchlistCount: data.watchlistCount,
          ratingsCount: data.ratingsCount,
          userAverageRating: data.userAverageRating,
          favoriteGenre: data.favoriteGenre
        });
      }
    } catch (err) {
      console.error('Fetch profile stats failed', err);
    }
  };

  // Auth Operations
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);

    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const payload = authMode === 'login' 
      ? { email: authEmail, password: authPassword }
      : { name: authName, email: authEmail, password: authPassword };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.success) {
        if (authMode === 'login') {
          localStorage.setItem('cinematch_token', data.token);
          setToken(data.token);
          setUser(data.user);
          triggerToast(data.message || 'Login successful!', 'success');
          // Switch to home view
          setActiveTab('home');
          // Reset forms
          setAuthEmail('');
          setAuthPassword('');
        } else {
          setAuthSuccess(data.message || 'Registration successful! Please log in below.');
          setAuthMode('login');
          // Switch fields
          setAuthName('');
          setAuthPassword('');
        }
      } else {
        setAuthError(data.message || 'Authentication failed. Please verify credentials.');
      }
    } catch (err: any) {
      setAuthError('Unable to connect to the login servers.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('cinematch_token');
    setToken(null);
    setUser(null);
    setWatchlist([]);
    setUserRatings({});
    setMovies([]);
    setRecommendedMovies([]);
    setProfileStats(null);
    triggerToast('Logged out securely. Come back soon for more recommendations!', 'info');
    setActiveTab('home');
  };

  // Watchlist Actions
  const toggleWatchlist = async (movieId: string, event?: React.MouseEvent) => {
    if (event) event.stopPropagation();

    if (!token) {
      triggerToast('Please register or log in to curate your luxury watchlist!', 'info');
      return;
    }

    const isCurrentlySaved = watchlist.includes(movieId);
    const endpoint = `/api/watchlist${isCurrentlySaved ? `/${movieId}` : ''}`;
    const method = isCurrentlySaved ? 'DELETE' : 'POST';

    try {
      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: isCurrentlySaved ? undefined : JSON.stringify({ movieId })
      });
      const data = await res.json();

      if (data.success) {
        if (isCurrentlySaved) {
          setWatchlist(prev => prev.filter(id => id !== movieId));
          triggerToast('Movie removed from your watchlist', 'info');
        } else {
          setWatchlist(prev => [...prev, movieId]);
          triggerToast('Added to your watchlist!', 'success');
        }
        
        // Refresh appropriate lists
        if (activeTab === 'watchlist') {
          fetchUserWatchlist();
        } else if (activeTab === 'recommendations') {
          fetchPersonalizedRecommendations();
        }
        
        // If profile loaded, updates stats count
        if (activeTab === 'profile') {
          fetchProfileStats();
        }
      } else {
        triggerToast(data.message || 'Error occurred on watchlist action', 'error');
      }
    } catch (err) {
      console.error('Watchlist toggle error', err);
    }
  };

  // Star Rating Submission
  const handleRateMovie = async (movieId: string, rating: number) => {
    if (!token) {
      triggerToast('Please log in to rate movies and train your AI engine!', 'info');
      return;
    }

    try {
      const res = await fetch('/api/ratings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ movieId, rating })
      });
      const data = await res.json();

      if (data.success) {
        setUserRatings(prev => ({ ...prev, [movieId]: rating }));
        triggerToast(`You rated this masterpiece ${rating} Stars! AI Engine updated.`, 'success');

        // Dynamically adjust the average rating inside current state list so visuals update
        const updateMovieRating = (mList: Movie[]) => 
          mList.map(m => m.id === movieId ? { ...m, averageRating: data.averageRating } : m);
        
        setMovies(updateMovieRating);
        setTrendingMovies(updateMovieRating);
        setTopRatedMovies(updateMovieRating);
        setRecommendedMovies(updateMovieRating);

        if (selectedMovie && selectedMovie.id === movieId) {
          setSelectedMovie(prev => prev ? { ...prev, averageRating: data.averageRating } : null);
        }

        // Refresh recommendations if we are on that tab
        if (activeTab === 'recommendations') {
          fetchPersonalizedRecommendations();
        }
        if (activeTab === 'profile') {
          fetchProfileStats();
        }
      } else {
        triggerToast(data.message || 'Rating submission error', 'error');
      }
    } catch (err) {
      console.error('Rating failed', err);
    }
  };

  // Deep Movie Selection Details
  const viewMovieDetails = async (movie: Movie) => {
    setSelectedMovie(movie);
    // Find similar movies
    try {
      const res = await fetch(`/api/recommendations/similar/${movie.id}`);
      const data = await res.json();
      if (data.success) {
        setSimilarMovies(data.movies);
      }
    } catch (err) {
      console.error('Error fetching similar movies', err);
    }
  };

  // AI Chat Submission
  const handleOracleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;

    if (!token) {
      triggerToast('Connect to CineMatch first to unlock your custom AI Oracle!', 'info');
      return;
    }

    const currentPrompt = aiPrompt;
    setChatLog(prev => [...prev, { role: 'user', message: currentPrompt }]);
    setAiPrompt('');
    setAiLoading(true);

    try {
      const res = await fetch('/api/ai/recommend-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ prompt: currentPrompt })
      });
      const data = await res.json();

      if (data.success) {
        setChatLog(prev => [...prev, { role: 'oracle', message: data.aiMarkdown }]);
      } else {
        setChatLog(prev => [...prev, { role: 'oracle', message: data.message || "Apologies, the cinema servers are a bit hazy at the moment." }]);
      }
    } catch (err) {
      setChatLog(prev => [...prev, { role: 'oracle', message: "The luxury AI oracle is currently contemplating some masterpieces offline. Please verify server status." }]);
    } finally {
      setAiLoading(false);
    }
  };

  // Update Profile Name
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;

    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ name: editName })
      });
      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        setProfileSuccess('Your elegant profile has been updated!');
        triggerToast('Profile updated!', 'success');
        setTimeout(() => setProfileSuccess(''), 4000);
      }
    } catch (err) {
      console.error('Update profile error', err);
    }
  };

  // Profile Account deletion
  const handleDeleteProfile = async () => {
    const confirmation = window.confirm("Are you absolutely sure you wish to delete your CineMatch account? All your ratings, custom reviews, and watchlists will be permanently wiped.");
    if (!confirmation) return;

    try {
      const res = await fetch('/api/profile', {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (data.success) {
        handleLogout();
        triggerToast('Profile wiped successfully. Fare thee well!', 'info');
      }
    } catch (err) {
      console.error('Delete account failed', err);
    }
  };

  // Setup sample query links inside search screen
  const executeGenreSearch = (genreName: string) => {
    setSelectedGenre(genreName);
    setActiveTab('movies');
    setCurrentPage(1);
  };

  return (
    <div id="cinematch-lux-stage" className="min-h-screen bg-[#0A0A0A] text-[#E5E5E5] flex flex-col justify-between selection:bg-[#D4AF37] selection:text-black">
      
      {/* Toast Alert Indicator overlay */}
      {toastMessage && (
        <div id="lux-global-toast" className={`fixed top-24 right-6 z-50 px-5 py-4 rounded-xl border flex items-center gap-3 shadow-2xl transition-all duration-300 animate-bounce ${
          toastType === 'success' 
            ? 'bg-[#121c16] border-[#345c43] text-[#a7f3d0]' 
            : toastType === 'info'
            ? 'bg-[#131b2c] border-[#29426f] text-[#bfdbfe]'
            : 'bg-[#1b1212] border-[#5c2d2d] text-[#fca5a5]'
        }`}>
          <div className="w-2 h-2 rounded-full bg-[#D4AF37] animate-pulse"></div>
          <span className="font-medium text-sm">{toastMessage}</span>
        </div>
      )}

      {/* Primary Floating Luxury Navigation Pill */}
      <header id="lux-brand-header" className="sticky top-0 z-40 w-full px-4 lg:px-12 py-4 bg-[#0A0A0A]/85 backdrop-blur-md border-b border-white/5">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          
          {/* Logo Brand Brand-glow */}
          <div 
            onClick={() => { setActiveTab('home'); setSelectedMovie(null); }}
            className="flex items-center gap-2 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#D4AF37] to-[#F5E6A8] flex items-center justify-center shadow-lg shadow-[#D4AF37]/10 transition-transform group-hover:scale-105">
              <Film className="w-5 h-5 text-[#0A0A0A]" />
            </div>
            <div>
              <span className="font-heading text-xl font-bold tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-[#D4AF37] to-[#F5E6A8] group-hover:brightness-110">
                CINEMATCH
              </span>
              <span className="block text-[9px] text-[#C0C0C0] tracking-widest font-sans font-light">ROYAL DISCOVERY</span>
            </div>
          </div>

          {/* Nav Tabs List inline */}
          <nav id="lux-nav-routes" className="flex items-center gap-1 md:gap-2 px-1.5 py-1 glass-card rounded-full">
            <button
              onClick={() => { setActiveTab('home'); setSelectedMovie(null); }}
              className={`px-3 md:px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all ${
                activeTab === 'home' 
                  ? 'bg-gradient-to-r from-[#D4AF37] to-[#F5E6A8] text-black font-bold shadow-md' 
                  : 'text-[#C0C0C0] hover:text-white hover:bg-white/5'
              }`}
            >
              Home
            </button>
            <button
              onClick={() => { setActiveTab('movies'); setSelectedMovie(null); }}
              className={`px-3 md:px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all ${
                activeTab === 'movies' 
                  ? 'bg-gradient-to-r from-[#D4AF37] to-[#F5E6A8] text-black font-bold shadow-md' 
                  : 'text-[#C0C0C0] hover:text-white hover:bg-white/5'
              }`}
            >
              Browse
            </button>
            <button
              onClick={() => { setActiveTab('watchlist'); setSelectedMovie(null); }}
              className={`px-3 md:px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all ${
                activeTab === 'watchlist' 
                  ? 'bg-gradient-to-r from-[#D4AF37] to-[#F5E6A8] text-black font-bold shadow-md' 
                  : 'text-[#C0C0C0] hover:text-white hover:bg-white/5'
              }`}
            >
              Watchlist
              {watchlist.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.2 bg-[#D4AF37] text-[#0A0A0A] text-[9px] font-extrabold rounded-full">{watchlist.length}</span>
              )}
            </button>
            <button
              onClick={() => { setActiveTab('recommendations'); setSelectedMovie(null); }}
              className={`px-3 md:px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all ${
                activeTab === 'recommendations' 
                  ? 'bg-gradient-to-r from-[#D4AF37] to-[#F5E6A8] text-black font-bold shadow-md' 
                  : 'text-[#C0C0C0] hover:text-white hover:bg-white/5'
              }`}
            >
              Recs
            </button>
            <button
              onClick={() => { setActiveTab('oracle'); setSelectedMovie(null); }}
              className={`px-3 md:px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all flex items-center gap-1 ${
                activeTab === 'oracle' 
                  ? 'bg-gradient-to-r from-[#D4AF37] to-[#F5E6A8] text-black font-bold shadow-md' 
                  : 'text-[#C0C0C0] hover:text-[#F5E6A8] hover:bg-[#D4AF37]/5'
              }`}
            >
              <Sparkles className="w-3 w-3 animate-pulse" />
              Oracle
            </button>
            <button
              onClick={() => { setActiveTab('profile'); setSelectedMovie(null); }}
              className={`px-3 md:px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all ${
                activeTab === 'profile' 
                  ? 'bg-gradient-to-r from-[#D4AF37] to-[#F5E6A8] text-black font-bold shadow-md' 
                  : 'text-[#C0C0C0] hover:text-white hover:bg-white/5'
              }`}
            >
              Profile
            </button>
          </nav>

          {/* User Auth Info panel Pill */}
          <div id="lux-nav-auth" className="flex items-center gap-3">
            {token && user ? (
              <div className="flex items-center gap-3">
                <div onClick={() => setActiveTab('profile')} className="hidden sm:flex flex-col items-end cursor-pointer">
                  <span className="text-xs font-bold text-[#E5E5E5]">{user.name}</span>
                  <span className="text-[10px] text-[#D4AF37]">Premium Member</span>
                </div>
                <img 
                  src={user.avatar} 
                  alt={user.name} 
                  onClick={() => setActiveTab('profile')}
                  className="w-10 h-10 rounded-full border border-[#D4AF37]/40 p-0.5 object-cover cursor-pointer hover:border-[#D4AF37] transition-all"
                />
                <button 
                  onClick={handleLogout}
                  className="p-2 bg-white/5 hover:bg-red-500/10 text-gray-400 hover:text-red-400 rounded-lg transition-colors group"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => { setActiveTab('profile'); setSelectedMovie(null); }}
                className="btn-gold-liquid text-xs py-2 px-5 rounded-full flex items-center gap-2"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>SIGN IN</span>
              </button>
            )}
          </div>

        </div>
      </header>

      {/* Main Container Stage */}
      <main id="lux-main-container-viewport" className="flex-grow py-6">
        
        {/* DETAIL VIEW OVERLAY / MAIN DIALOG */}
        {selectedMovie ? (
          <section id="lux-movie-details-shelf" className="max-w-7xl mx-auto px-4 lg:px-8 mt-4 animate-fadeIn">
            {/* Back to previous action Button */}
            <button 
              onClick={() => setSelectedMovie(null)}
              className="mb-6 flex items-center gap-2 text-sm text-[#C0C0C0] hover:text-[#D4AF37] transition-colors group"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              <span>Back to Discovery lists</span>
            </button>

            {/* Backlit Cinematic Backdrop Banner */}
            <div className="relative w-full h-[300px] md:h-[450px] rounded-3xl overflow-hidden shadow-2xl mb-8 group">
              <img 
                src={selectedMovie.backdrop} 
                alt={selectedMovie.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-[800ms]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/40 to-transparent"></div>
              
              <div className="absolute bottom-6 left-6 lg:left-12 right-6 flex items-end justify-between flex-wrap gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    {selectedMovie.genres.map(genre => (
                      <span key={genre} className="px-2.5 py-0.5 bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F5E6A8] text-xs font-bold rounded-md">
                        {genre}
                      </span>
                    ))}
                    <span className="px-2.5 py-0.5 bg-white/10 text-xs font-semibold text-white rounded-md">
                      {selectedMovie.releaseYear}
                    </span>
                  </div>
                  <h1 className="font-heading text-3xl md:text-5xl font-extrabold text-white text-luxury-glow">
                    {selectedMovie.title}
                  </h1>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => toggleWatchlist(selectedMovie.id)}
                    className={`p-3.5 rounded-full border transition-all ${
                      watchlist.includes(selectedMovie.id)
                        ? 'bg-[#D4AF37] border-[#D4AF37] text-black'
                        : 'bg-black/50 border-white/20 text-white hover:border-[#D4AF37] hover:text-[#D4AF37]'
                    }`}
                    title={watchlist.includes(selectedMovie.id) ? 'Saved' : 'Save to Watchlist'}
                  >
                    <Heart className="w-5 h-5 fill-current" />
                  </button>
                </div>
              </div>
            </div>

            {/* Content Specifications Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Left Column: Portrait & Synopsis Card */}
              <div className="lg:col-span-8 space-y-8">
                
                {/* Frosted Glass info drawer */}
                <div className="glass-card rounded-3xl p-6 md:p-8 space-y-6">
                  <div>
                    <h3 className="font-heading text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#D4AF37] to-[#F5E6A8] mb-3">
                      The Synopsis
                    </h3>
                    <p className="text-[#C0C0C0] leading-relaxed text-sm md:text-base">
                      {selectedMovie.description}
                    </p>
                  </div>

                  {/* Cast listing slider */}
                  <div>
                    <h4 className="text-xs font-extrabold tracking-widest text-[#D4AF37] uppercase mb-3">
                      Principal Cast members
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedMovie.cast.map(actor => (
                        <div key={actor} className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-lg text-xs font-medium text-white transition-all">
                          {actor}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Star Rating Panel */}
                  <div className="pt-6 border-t border-white/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <h4 className="text-sm font-bold text-white mb-1">Your Personal Rating</h4>
                      <p className="text-xs text-gray-400">Rate this film below to train your custom recommendation engine.</p>
                    </div>
                    <div className="flex items-center gap-1.5 bg-black/40 px-4 py-2 rounded-xl border border-white/5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          onClick={() => handleRateMovie(selectedMovie.id, star)}
                          className="p-1 focus:outline-none transition-transform hover:scale-125"
                        >
                          <Star className={`w-6 h-6 ${
                            (userRatings[selectedMovie.id] || 0) >= star 
                              ? 'text-[#D4AF37] fill-[#D4AF37]' 
                              : 'text-gray-600 hover:text-[#F5E6A8]'
                          }`} />
                        </button>
                      ))}
                      {userRatings[selectedMovie.id] && (
                        <span className="ml-2 text-xs font-extrabold text-[#D4AF37]">{userRatings[selectedMovie.id]}/5 Rated</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Video Trailer Section */}
                <div className="glass-card rounded-3xl overflow-hidden p-6">
                  <h3 className="font-heading text-2xl font-bold text-white mb-4 flex items-center gap-2">
                    <Tv className="w-5 h-5 text-[#D4AF37]" />
                    <span>Teaser & Trailer</span>
                  </h3>
                  <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black/40 border border-white/5">
                    {selectedMovie.trailerUrl ? (
                      <iframe 
                        className="w-full h-full"
                        src={selectedMovie.trailerUrl} 
                        title={`${selectedMovie.title} Trailer`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                        allowFullScreen
                      ></iframe>
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-gray-500">
                        <Play className="w-12 h-12 mb-2 text-[#D4AF37]/50" />
                        <p className="text-xs">Teaser content currently loading from the cinema catalog...</p>
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* Right Column: Statistics Grid & Similar recommendations */}
              <div className="lg:col-span-4 space-y-6">
                
                {/* Metric list block */}
                <div className="glass-card rounded-3xl p-6 space-y-5">
                  <h3 className="text-sm font-extrabold tracking-widest text-[#D4AF37] uppercase">
                    Vanguard Metrics
                  </h3>
                  
                  <div className="flex justify-between items-center py-2.5 border-b border-white/5">
                    <span className="text-xs text-gray-400">Average Rating score</span>
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4 text-[#D4AF37] fill-[#D4AF37]" />
                      <span className="text-sm font-extrabold text-white">{selectedMovie.averageRating}</span>
                      <span className="text-[10px] text-gray-500">/ 5</span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center py-2.5 border-b border-white/5">
                    <span className="text-xs text-gray-400">Popularity Score index</span>
                    <span className="text-sm font-extrabold text-[#F5E6A8]">
                      {selectedMovie.popularityScore}% Match
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-2.5">
                    <span className="text-xs text-gray-400">Release Era</span>
                    <span className="text-sm font-semibold text-white">
                      Year {selectedMovie.releaseYear}
                    </span>
                  </div>
                </div>

                {/* Similar Recommendations box */}
                <div className="glass-card rounded-3xl p-6">
                  <h3 className="font-heading text-lg font-bold text-white mb-4">
                    Overlapping Masterpieces
                  </h3>
                  
                  {similarMovies.length === 0 ? (
                    <p className="text-xs text-gray-500">Consulting catalogs for matching masterworks...</p>
                  ) : (
                    <div className="space-y-4">
                      {similarMovies.map(mov => (
                        <div 
                          key={mov.id} 
                          onClick={() => viewMovieDetails(mov)}
                          className="flex items-center gap-3 p-2 bg-white/5 hover:bg-white/10 rounded-xl cursor-pointer transition-all border border-transparent hover:border-[#D4AF37]/20 group"
                        >
                          <img 
                            src={mov.poster} 
                            alt={mov.title}
                            className="w-12 h-16 object-cover rounded-lg shadow"
                          />
                          <div className="flex-grow">
                            <span className="block text-xs font-extrabold text-white group-hover:text-[#F1E5AC] transition-colors">
                              {mov.title}
                            </span>
                            <span className="text-[10px] text-gray-400">{mov.genres.slice(0, 2).join(' • ')}</span>
                          </div>
                          <div className="flex items-center gap-1 mr-1">
                            <Star className="w-3 h-3 text-[#D4AF37] fill-[#D4AF37]" />
                            <span className="text-[10px] font-bold text-white">{mov.averageRating}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
              
            </div>
          </section>
        ) : (
          
          /* VIEW ROUTER FOR APP CHUNKS */
          <div id="lux-active-tab-cabinet">
            
            {/* T-1: HOME SCREEN VIEW (ROYAL BANNER & GRID SPECIMENS) */}
            {activeTab === 'home' && (
              <div id="lux-home-view" className="space-y-12 animate-fadeIn">
                
                {/* Splendid Majestic Big Screen Hero Banner */}
                {trendingMovies.length > 0 && (
                  <section id="lux-hero-banner" className="max-w-7xl mx-auto px-4 lg:px-8 mt-2">
                    <div className="relative w-full h-[400px] md:h-[500px] rounded-[36px] overflow-hidden shadow-2xl group border border-white/5">
                      <img 
                        src={trendingMovies[0].backdrop} 
                        alt={trendingMovies[0].title}
                        className="w-full h-full object-cover brightness-90 group-hover:scale-105 transition-transform duration-[1200ms]"
                      />
                      <div className="absolute inset-x-0 bottom-0 top-1/4 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/60 to-transparent"></div>
                      
                      {/* Gold Ambient Spotlights */}
                      <div className="absolute -top-12 -left-12 w-64 h-64 bg-[#D4AF37]/10 rounded-full blur-3xl pointer-events-none"></div>

                      <div className="absolute bottom-8 left-8 lg:left-14 right-8 max-w-2xl space-y-4">
                        <div className="flex items-center gap-2">
                          <span className="px-3 py-1 bg-[#D4AF37] text-black font-extrabold text-[10px] tracking-widest uppercase rounded-full shadow-lg">
                            FEATURED MASTERPIECE
                          </span>
                          <span className="px-3 py-1 bg-white/10 text-white font-bold text-[10px] tracking-wider rounded-full backdrop-blur-md">
                            ★ {trendingMovies[0].averageRating} RATED
                          </span>
                        </div>

                        <h2 className="font-heading text-4xl md:text-6xl font-extrabold text-white leading-tight text-luxury-glow">
                          {"Interstellar"}
                        </h2>

                        <p className="text-[#C0C0C0] text-sm md:text-base font-light line-clamp-3">
                          {trendingMovies[0].description}
                        </p>

                        <div className="pt-2 flex items-center gap-4 flex-wrap">
                          <button 
                            onClick={() => viewMovieDetails(trendingMovies[0])}
                            className="btn-gold-liquid py-3 px-8 rounded-full text-xs font-bold flex items-center gap-2"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>EXPERIENCE FILMIC GUIDE</span>
                          </button>
                          
                          <button 
                            onClick={(e) => toggleWatchlist(trendingMovies[0].id, e)}
                            className="btn-gold-outline py-3 px-6 rounded-full text-xs font-bold flex items-center gap-2"
                          >
                            {watchlist.includes(trendingMovies[0].id) ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>SAVED TO WATCHLIST</span>
                              </>
                            ) : (
                              <>
                                <Heart className="w-3.5 h-3.5" />
                                <span>ADD TO WATCHLIST</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </section>
                )}

                {/* Quick Genre explore Chips panel */}
                <section id="lux-quick-genres-row" className="max-w-7xl mx-auto px-4 lg:px-8">
                  <div className="p-6 md:p-8 bg-[#111111] border border-white/5 rounded-3xl relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-[#D4AF37]/5 via-transparent to-transparent pointer-events-none"></div>
                    <div className="flex items-center gap-3 mb-6">
                      <Compass className="w-5 h-5 text-[#D4AF37] animate-spin" />
                      <h3 className="font-heading text-xl md:text-2xl font-bold text-white">
                        Discovery by Cinematic Genres
                      </h3>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {['All', 'Sci-Fi', 'Action', 'Drama', 'Adventure', 'Thriller', 'Romance', 'Comedy', 'Fantasy', 'Animation', 'Crime', 'Music'].map(genreName => (
                        <button
                          key={genreName}
                          onClick={() => executeGenreSearch(genreName)}
                          className="px-4 py-2 border border-white/5 bg-white/2 hover:bg-[#D4AF37]/10 hover:border-[#D4AF37]/40 text-xs font-medium text-white hover:text-[#F5E6A8] rounded-xl transition-all duration-300"
                        >
                          {genreName}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>

                {/* Trending Carousels list block (Widescreen Cards) */}
                <section id="lux-trending-shelf" className="max-w-7xl mx-auto px-4 lg:px-8">
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="text-[#D4AF37] w-5 h-5" />
                      <h3 className="font-heading text-2xl font-extrabold text-white">Trending Box Office Pools</h3>
                    </div>
                    <button 
                      onClick={() => { setActiveTab('movies'); setSelectedSort('popularity'); }} 
                      className="text-xs text-[#D4AF37] hover:text-[#F5E6A8] flex items-center font-bold"
                    >
                      <span>Explore all catalog</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex gap-6 overflow-x-auto pb-4 custom-scrollbar snap-x scroll-smooth">
                    {trendingMovies.map((mov) => (
                      <div 
                        key={mov.id} 
                        onClick={() => viewMovieDetails(mov)}
                        className="flex-shrink-0 w-[280px] snap-start glass-card hover:border-[#D4AF37]/40 rounded-3xl overflow-hidden shadow-lg transition-transform duration-300 hover:-translate-y-2 cursor-pointer group"
                      >
                        <div className="relative h-[340px] overflow-hidden bg-black/30">
                          <img 
                            src={mov.poster} 
                            alt={mov.title}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          <button
                            onClick={(e) => toggleWatchlist(mov.id, e)}
                            className="absolute top-4 right-4 p-2 bg-black/60 hover:bg-black/80 backdrop-blur-md rounded-full border border-white/10 text-[#C0C0C0] hover:text-red-400 group/btn transition-colors"
                          >
                            <Heart className={`w-4 h-4 ${watchlist.includes(mov.id) ? 'fill-red-500 text-red-500' : ''}`} />
                          </button>
                          
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/40 to-transparent p-4 flex flex-col justify-end">
                            <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                              {mov.genres.slice(0, 2).map(g => (
                                <span key={g} className="px-2 py-0.5 bg-black/70 text-[9px] text-luxury-glow text-[#F5E6A8] rounded border border-[#D4AF37]/20 font-bold">{g}</span>
                              ))}
                            </div>
                            <h4 className="font-semibold text-sm text-white group-hover:text-[#F1E5AC] transition-colors truncate">
                              {mov.title}
                            </h4>
                          </div>
                        </div>

                        <div className="p-4 bg-[#111111]/80 backdrop-blur flex justify-between items-center">
                          <span className="text-[11px] text-gray-400 font-medium">Year {mov.releaseYear}</span>
                          <div className="flex items-center gap-1 bg-[#D4AF37]/10 border border-[#D4AF37]/20 px-2 py-0.5 rounded-lg">
                            <Star className="w-3 h-3 text-[#D4AF37] fill-[#D4AF37]" />
                            <span className="text-[10px] font-extrabold text-[#F5E6A8]">{mov.averageRating}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Top-Rated Masterworks Section list */}
                <section id="lux-toprated-shelf" className="max-w-7xl mx-auto px-4 lg:px-8 pb-12">
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <div className="flex items-center gap-2">
                      <Award className="text-[#D4AF37] w-5 h-5" />
                      <h3 className="font-heading text-2xl font-extrabold text-white">Top-Rated Masterworks</h3>
                    </div>
                    <button 
                      onClick={() => { setActiveTab('movies'); setSelectedSort('rating'); }} 
                      className="text-xs text-[#D4AF37] hover:text-[#F5E6A8] flex items-center font-bold"
                    >
                      <span>Explore rating order</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {topRatedMovies.slice(0, 6).map((mov) => (
                      <div 
                        key={mov.id}
                        onClick={() => viewMovieDetails(mov)}
                        className="glass-card hover:border-[#D4AF37]/35 p-4 rounded-3xl flex gap-4 cursor-pointer hover:bg-white/2 transition-all duration-300 group"
                      >
                        <img 
                          src={mov.poster} 
                          alt={mov.title}
                          className="w-20 h-28 object-cover rounded-2xl shadow"
                        />
                        <div className="flex flex-col justify-between flex-grow">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-[#D4AF37] to-[#F5E6A8] tracking-widest uppercase">
                                {mov.genres[0]}
                              </span>
                              <div className="flex items-center gap-1 bg-[#D4AF37]/15 px-1.5 py-0.3 rounded border border-[#D4AF37]/30">
                                <Star className="w-2.5 h-2.5 text-[#D4AF37] fill-[#D4AF37]" />
                                <span className="text-[9px] font-bold text-[#F5E6A8]">{mov.averageRating}</span>
                              </div>
                            </div>
                            <h4 className="font-heading text-base font-bold text-white group-hover:text-[#F1E5AC] transition-colors mt-1 mb-1.5 line-clamp-1">
                              {mov.title}
                            </h4>
                            <p className="text-[11px] text-gray-400 line-clamp-2 leading-relaxed">
                              {mov.description}
                            </p>
                          </div>
                          
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] text-gray-500 font-semibold">Released {mov.releaseYear}</span>
                            <button
                              onClick={(e) => { e.stopPropagation(); toggleWatchlist(mov.id); }}
                              className="text-[10px] text-[#C0C0C0] hover:text-[#D4AF37] flex items-center gap-1 font-bold"
                            >
                              <Heart className={`w-3 h-3 ${watchlist.includes(mov.id) ? 'fill-[#D4AF37] text-[#D4AF37]' : ''}`} />
                              <span>{watchlist.includes(mov.id) ? 'Saved' : 'Save'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

              </div>
            )}

            {/* T-2: BROWSE CATALOG VIEW WITH DYNAMIC SEARCH */}
            {activeTab === 'movies' && (
              <div id="lux-browse-view" className="max-w-7xl mx-auto px-4 lg:px-8 space-y-8 animate-fadeIn">
                
                {/* Search Bar & Header Filters Drawer */}
                <div className="bg-[#111111]/80 backdrop-blur p-6 md:p-8 rounded-3xl border border-white/5 space-y-6 shadow-xl relative overflow-hidden">
                  <div className="absolute inset-y-0 right-0 w-48 bg-[#D4AF37]/2 rounded-full blur-3xl pointer-events-none"></div>

                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                      <h2 className="font-heading text-3xl font-extrabold text-white text-luxury-glow">
                        Royal Cinema Archive
                      </h2>
                      <p className="text-xs text-gray-400">Discover handpicked masterworks across global cinematic eras.</p>
                    </div>

                    {/* Integrated Search Input Form */}
                    <form 
                      onSubmit={(e) => { e.preventDefault(); setSearchQuery(searchTerm); setCurrentPage(1); }}
                      className="flex-grow max-w-lg flex items-center gap-2 bg-[#0A0A0A] p-1 border border-white/10 rounded-full focus-within:border-[#D4AF37]/50 transition-colors"
                    >
                      <div className="pl-4 text-gray-400">
                        <Search className="w-4 h-4" />
                      </div>
                      <input 
                        type="text" 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search title, description, cast..."
                        className="flex-grow bg-transparent border-none py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-0"
                      />
                      <button 
                        type="submit" 
                        className="btn-gold-liquid text-xs py-2 px-6 rounded-full font-bold"
                      >
                        SEARCH
                      </button>
                    </form>
                  </div>

                  {/* Filter Select Boxes */}
                  <div className="pt-4 border-t border-white/5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3 flex-wrap">
                      
                      {/* Genre Selector */}
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Select Genre</label>
                        <select 
                          value={selectedGenre}
                          onChange={(e) => { setSelectedGenre(e.target.value); setCurrentPage(1); }}
                          className="bg-[#0A0A0A] border border-white/10 text-xs text-white rounded-xl py-2 px-4 focus:outline-none focus:border-[#D4AF37]/50 cursor-pointer min-w-[120px]"
                        >
                          {['All', 'Sci-Fi', 'Action', 'Drama', 'Adventure', 'Thriller', 'Romance', 'Comedy', 'Fantasy', 'Animation', 'Crime', 'Music'].map(genreName => (
                            <option key={genreName} value={genreName}>{genreName}</option>
                          ))}
                        </select>
                      </div>

                      {/* Sort Selector */}
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Sort Sequence</label>
                        <select 
                          value={selectedSort}
                          onChange={(e) => { setSelectedSort(e.target.value); setCurrentPage(1); }}
                          className="bg-[#0A0A0A] border border-white/10 text-xs text-white rounded-xl py-2 px-4 focus:outline-none focus:border-[#D4AF37]/50 cursor-pointer min-w-[120px]"
                        >
                          <option value="popularity">Popularity Index</option>
                          <option value="rating">Rating Average</option>
                          <option value="year">Release Year Era</option>
                        </select>
                      </div>

                    </div>

                    {/* Reset Button */}
                    {(searchQuery || selectedGenre !== 'All' || selectedSort !== 'popularity') && (
                      <button
                        onClick={() => {
                          setSearchTerm('');
                          setSearchQuery('');
                          setSelectedGenre('All');
                          setSelectedSort('popularity');
                          setCurrentPage(1);
                        }}
                        className="px-4 py-2 border border-dashed border-red-500/30 text-red-400 rounded-xl text-xs font-semibold hover:bg-red-500/5 hover:border-red-500/50 transition-colors"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>

                </div>

                {/* Master Grid results */}
                {loadingMovies ? (
                  <div className="py-24 text-center space-y-4">
                    <div className="w-12 h-12 rounded-full border-4 border-t-[#D4AF37] border-white/10 animate-spin mx-auto"></div>
                    <p className="text-sm text-gray-400">Rummaging through the luxury cinema archive...</p>
                  </div>
                ) : movies.length === 0 ? (
                  <div className="py-24 text-center bg-[#111111]/40 border border-dashed border-white/5 rounded-[36px]">
                    <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4">
                      <Film className="w-6 h-6 text-[#D4AF37]/50" />
                    </div>
                    <h3 className="font-heading text-2xl font-bold text-white mb-2">No matching masterpieces found</h3>
                    <p className="text-xs text-gray-400 max-w-sm mx-auto">Try refining your search terms or genre specifications to locate appropriate cinematic gems.</p>
                  </div>
                ) : (
                  <div className="space-y-12">
                    
                    {/* Catalog grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                      {movies.map((mov) => (
                        <div 
                          key={mov.id} 
                          onClick={() => viewMovieDetails(mov)}
                          className="glass-card hover:border-[#D4AF37]/45 rounded-[28px] overflow-hidden shadow-lg transition-all duration-300 hover:-translate-y-2 cursor-pointer group"
                        >
                          <div className="relative h-[320px] overflow-hidden bg-black/25">
                            <img 
                              src={mov.poster} 
                              alt={mov.title}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                            {/* Watchlist toggle badge */}
                            <button
                              onClick={(e) => toggleWatchlist(mov.id, e)}
                              className="absolute top-4 right-4 p-2.5 bg-black/60 hover:bg-black/85 backdrop-blur-md rounded-full border border-white/10 text-white transition-all hover:scale-110"
                            >
                              <Heart className={`w-4 h-4 ${watchlist.includes(mov.id) ? 'fill-[#D4AF37] text-[#D4AF37]' : ''}`} />
                            </button>
                            
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0A0A0A] to-transparent p-5 flex flex-col justify-end">
                              <div className="flex flex-wrap gap-1 mb-2">
                                {mov.genres.slice(0, 2).map(gen => (
                                  <span key={gen} className="px-2 py-0.5 bg-black/50 text-[9px] text-[#F3E5A9] font-bold rounded border border-white/5">{gen}</span>
                                ))}
                              </div>
                              <h3 className="font-heading text-lg font-bold text-white group-hover:text-[#F1E5AC] transition-colors leading-tight line-clamp-1">
                                {mov.title}
                              </h3>
                            </div>
                          </div>

                          <div className="p-5 bg-white/2 backdrop-blur-md flex items-center justify-between">
                            <span className="text-xs text-gray-400 font-semibold">Released {mov.releaseYear}</span>
                            <div className="flex items-center gap-1.5 bg-[#D4AF37]/10 border border-[#D4AF37]/20 px-2.5 py-1 rounded-xl">
                              <Star className="w-3.5 h-3.5 text-[#D4AF37] fill-[#D4AF37]" />
                              <span className="text-xs font-extrabold text-[#F5E6A8]">{mov.averageRating}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Pagination Controllers */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-center gap-4 pt-4">
                        <button
                          disabled={currentPage === 1}
                          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                          className="px-5 py-2.5 rounded-full border border-white/10 bg-white/5 text-xs font-bold disabled:opacity-30 disabled:pointer-events-none hover:bg-white/10 transition-colors"
                        >
                          Previous
                        </button>
                        <span className="text-xs text-gray-400">
                          Edition <strong className="text-white">{currentPage}</strong> of {totalPages}
                        </span>
                        <button
                          disabled={currentPage === totalPages}
                          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                          className="px-5 py-2.5 rounded-full border border-white/10 bg-white/5 text-xs font-bold disabled:opacity-30 disabled:pointer-events-none hover:bg-white/10 transition-colors"
                        >
                          Next
                        </button>
                      </div>
                    )}

                  </div>
                )}

              </div>
            )}

            {/* T-3: WATCHLIST VIEW SCREEN */}
            {activeTab === 'watchlist' && (
              <div id="lux-watchlist-view" className="max-w-7xl mx-auto px-4 lg:px-8 space-y-8 animate-fadeIn">
                
                <div className="bg-[#111111]/80 border border-white/5 p-6 md:p-8 rounded-3xl relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="absolute inset-y-0 right-0 w-36 bg-[#D4AF37]/2 rounded-full blur-2xl pointer-events-none"></div>
                  <div>
                    <h2 className="font-heading text-3xl font-extrabold text-white text-luxury-glow">
                      My Private Watchlist
                    </h2>
                    <p className="text-xs text-gray-400">Your personalized reservoir of curated, premium cinema masterpieces.</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs bg-[#D4AF37]/10 px-4 py-2 border border-[#D4AF37]/20 rounded-xl">
                    <Heart className="w-3.5 h-3.5 text-[#D4AF37] fill-[#D4AF37]" />
                    <span className="font-semibold text-white">{watchlist.length} Saved masterpieces</span>
                  </div>
                </div>

                {!token ? (
                  <div className="py-24 text-center bg-[#111111]/30 border border-dashed border-white/5 rounded-[36px] max-w-2xl mx-auto p-6 space-y-6">
                    <Heart className="w-12 h-12 text-[#D4AF37]/30 mx-auto animate-pulse" />
                    <h3 className="font-heading text-2xl font-bold text-white">Join the Royal Society</h3>
                    <p className="text-xs text-gray-400 max-w-md mx-auto">Please curate a profile or sign in to save masterpieces, track rankings, and feed your luxury recommendation engine!</p>
                    <button 
                      onClick={() => setActiveTab('profile')}
                      className="btn-gold-liquid py-2.5 px-6 rounded-full text-xs font-bold"
                    >
                      SECURE MEMBER ACCESS
                    </button>
                  </div>
                ) : movies.length === 0 ? (
                  <div className="py-24 text-center bg-[#111111]/30 border border-dashed border-white/5 rounded-[36px]">
                    <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4">
                      <Heart className="w-6 h-6 text-gray-600" />
                    </div>
                    <h3 className="font-heading text-2xl font-bold text-white mb-2">Watchlist holds no relics</h3>
                    <p className="text-xs text-gray-400 max-w-sm mx-auto mb-6">Browse our bespoke cinema archive to save some premium motion pictures to your watch queue.</p>
                    <button 
                      onClick={() => setActiveTab('movies')}
                      className="btn-gold-liquid py-2.5 px-6 rounded-full text-xs font-bold"
                    >
                      BROWSE PREMIUM PILES
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                    {movies.map((mov) => (
                      <div 
                        key={mov.id}
                        onClick={() => viewMovieDetails(mov)}
                        className="glass-card hover:border-[#D4AF37]/45 rounded-[28px] overflow-hidden shadow-lg transition-all duration-300 hover:-translate-y-2 cursor-pointer group"
                      >
                        <div className="relative h-[300px] overflow-hidden bg-black/25">
                          <img 
                            src={mov.poster} 
                            alt={mov.title}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          {/* Watchlist toggle badge */}
                          <button
                            onClick={(e) => toggleWatchlist(mov.id, e)}
                            className="absolute top-4 right-4 p-2 bg-black/60 hover:bg-red-500/20 backdrop-blur-md rounded-full border border-white/10 text-red-500 hover:text-red-400 transition-all hover:scale-110"
                            title="Remove from Watchlist"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0A0A0A] to-transparent p-5 flex flex-col justify-end">
                            <h3 className="font-heading text-lg font-bold text-white truncate group-hover:text-[#F1E5AC] transition-colors">
                              {mov.title}
                            </h3>
                          </div>
                        </div>

                        <div className="p-5 bg-[#111111]/60 backdrop-blur-md flex items-center justify-between border-t border-white/5">
                          <span className="text-xs text-gray-400 font-semibold">{mov.releaseYear} • {mov.genres[0]}</span>
                          <div className="flex items-center gap-1.5 bg-[#D4AF37]/10 border border-[#D4AF37]/20 px-2.5 py-1 rounded-xl">
                            <Star className="w-3.5 h-3.5 text-[#D4AF37] fill-[#D4AF37]" />
                            <span className="text-xs font-extrabold text-[#F5E6A8]">{mov.averageRating}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

              </div>
            )}

            {/* T-4: RECOMMENDATIONS PANEL DISPLAY */}
            {activeTab === 'recommendations' && (
              <div id="lux-recommendations-view" className="max-w-7xl mx-auto px-4 lg:px-8 space-y-8 animate-fadeIn">
                
                <div className="bg-[#111111]/80 border border-white/5 p-6 md:p-8 rounded-3xl relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="absolute inset-y-0 right-0 w-36 bg-[#D4AF37]/2 rounded-full blur-2xl pointer-events-none"></div>
                  <div>
                    <h2 className="font-heading text-3xl font-extrabold text-white text-luxury-glow">
                      My Bespoke Cinema Recommendations
                    </h2>
                    <p className="text-xs text-gray-400">Our content-based system cross-examining your high ratings to unlock hidden masterworks.</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs bg-[#D4AF37]/15 px-4 py-2 border border-[#D4AF37]/35 rounded-xl text-[#F1E5AC]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span className="font-bold">Real-time update</span>
                  </div>
                </div>

                {!token ? (
                  <div className="py-24 text-center bg-[#111111]/30 border border-dashed border-white/5 rounded-[36px] max-w-2xl mx-auto p-6 space-y-6">
                    <Sparkles className="w-12 h-12 text-[#D4AF37]/30 mx-auto animate-pulse" />
                    <h3 className="font-heading text-2xl font-bold text-white">Bespoke Algorithm Locked</h3>
                    <p className="text-xs text-gray-400 max-w-md mx-auto">Access details securely below to unlock personalized recommendations generated exclusively based on your rating profile.</p>
                    <button 
                      onClick={() => setActiveTab('profile')}
                      className="btn-gold-liquid py-2.5 px-6 rounded-full text-xs font-bold"
                    >
                      AUTHENTICATE PROFILE
                    </button>
                  </div>
                ) : recommendedMovies.length === 0 ? (
                  <div className="py-24 text-center bg-[#111111]/30 border border-dashed border-white/5 rounded-[36px]">
                    <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4 animate-spin">
                      <Sparkles className="w-6 h-6 text-[#D4AF37]" />
                    </div>
                    <p className="text-sm text-gray-400">Bending algorithms to compute your personalized pool...</p>
                  </div>
                ) : (
                  <div className="space-y-8">
                    
                    {/* User profile favorites breakdown chips */}
                    {recGenres.length > 0 && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-gray-400">Your Favorite genres driving recommendations:</span>
                        {recGenres.map(g => (
                          <span key={g} className="px-3 py-1 bg-white/5 border border-white/10 text-xs text-white rounded-full font-bold">
                            {g}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                      {recommendedMovies.map((mov) => {
                        // Calculate percentage suitability representation dynamically
                        const percentMatch = mov.matchScore ? Math.min(100, Math.max(76, Math.round(mov.matchScore + 85))) : 92;
                        return (
                          <div 
                            key={mov.id} 
                            onClick={() => viewMovieDetails(mov)}
                            className="glass-card hover:border-[#D4AF37]/45 rounded-3xl overflow-hidden shadow-lg transition-all duration-300 hover:-translate-y-2 cursor-pointer group"
                          >
                            <div className="relative h-[280px] overflow-hidden bg-black/25">
                              <img 
                                src={mov.poster} 
                                alt={mov.title}
                                className="w-full h-full object-cover"
                              />
                              
                              {/* Glowing Match score badge overlay */}
                              <div className="absolute top-3 left-3 px-2.5 py-1 bg-[#121c16]/90 backdrop-blur-md text-[#34d399] border border-[#065f46]/40 text-[10px] font-extrabold rounded-full shadow-lg">
                                {percentMatch}% Match Suitability
                              </div>

                              <button
                                onClick={(e) => toggleWatchlist(mov.id, e)}
                                className="absolute top-3 right-3 p-2 bg-black/60 hover:bg-black/85 backdrop-blur-md rounded-full border border-white/10 text-white"
                              >
                                <Heart className={`w-3.5 h-3.5 ${watchlist.includes(mov.id) ? 'fill-[#D4AF37] text-[#D4AF37]' : ''}`} />
                              </button>
                              
                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0A0A0A] to-transparent p-4 flex flex-col justify-end">
                                <h4 className="font-heading text-base font-bold text-white truncate group-hover:text-[#F1E5AC] transition-colors leading-tight">
                                  {mov.title}
                                </h4>
                              </div>
                            </div>

                            <div className="p-4 bg-[#111111]/40 backdrop-blur-md flex items-center justify-between text-[11px] border-t border-white/5">
                              <span className="text-gray-400 font-semibold">{mov.releaseYear} • {mov.genres[0]}</span>
                              <div className="flex items-center gap-1">
                                <Star className="w-3.5 h-3.5 text-[#D4AF37] fill-[#D4AF37]" />
                                <span className="font-extrabold text-white">{mov.averageRating}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              </div>
            )}

            {/* T-5: AI ORACLE CHAT TERMINAL */}
            {activeTab === 'oracle' && (
              <div id="lux-oracle-view" className="max-w-4xl mx-auto px-4 space-y-8 animate-fadeIn">
                
                <div className="bg-[#111111]/80 border border-white/5 p-6 md:p-8 rounded-3xl relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="absolute inset-y-0 right-0 w-36 bg-[#D4AF37]/3 rounded-full blur-2xl pointer-events-none"></div>
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#D4AF37] to-[#F5E6A8] flex items-center justify-center shadow-lg shadow-[#D4AF37]/20">
                      <Sparkles className="w-6 h-6 text-[#0A0A0A]" />
                    </div>
                    <div>
                      <h2 className="font-heading text-3xl font-extrabold text-white text-luxury-glow">
                        Bespoke AI Cinematic Oracle
                      </h2>
                      <p className="text-xs text-gray-400">Harness Gemini 2.5 Intelligence for intelligent cinematic advisory.</p>
                    </div>
                  </div>
                  <div className="text-[10px] text-gray-500 border border-white/10 px-3 py-1 rounded-full font-light">
                    SECURED WITH SERVER PROTECTION
                  </div>
                </div>

                {!token ? (
                  <div className="py-20 text-center bg-[#111111]/30 border border-dashed border-white/5 rounded-[36px] p-6 space-y-6">
                    <Sparkles className="w-12 h-12 text-[#D4AF37]/20 mx-auto animate-pulse" />
                    <h3 className="font-heading text-2xl font-bold text-white">Dialogue Cabin Locked</h3>
                    <p className="text-xs text-gray-400 max-w-sm mx-auto">You must login to allow the AI Cinematic Oracle to access your saved lists and generate targeted references.</p>
                    <button 
                      onClick={() => setActiveTab('profile')}
                      className="btn-gold-liquid py-2.5 px-6 rounded-full text-xs font-bold animate-pulse"
                    >
                      SECURE LOG IN
                    </button>
                  </div>
                ) : (
                  <div className="glass-card rounded-3xl overflow-hidden flex flex-col h-[550px] shadow-2xl relative">
                    <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#D4AF37] via-[#F5E6A8] to-transparent"></div>
                    
                    {/* Chat Log View */}
                    <div className="flex-grow p-6 overflow-y-auto space-y-4 custom-scrollbar bg-[#0A0A0A]/40 scroll-smooth">
                      {chatLog.map((chat, idx) => (
                        <div 
                          key={idx} 
                          className={`flex gap-3 max-w-[85%] ${chat.role === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
                        >
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 border ${
                            chat.role === 'user' 
                              ? 'bg-gradient-to-br from-[#D4AF37] to-[#F5E6A8] text-black border-[#D4AF37]' 
                              : 'bg-white/5 text-[#D4AF37] border-white/10'
                          }`}>
                            {chat.role === 'user' ? <UserIcon className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                          </div>

                          <div className={`p-4 rounded-2xl text-[13px] leading-relaxed border ${
                            chat.role === 'user'
                              ? 'bg-[#111111] border-white/10 text-white font-medium'
                              : 'bg-[#111111]/80 border-transparent text-[#E5E5E5]'
                          }`}>
                            <p className="whitespace-pre-line prose prose-invert">{chat.message}</p>
                          </div>
                        </div>
                      ))}

                      {aiLoading && (
                        <div className="flex gap-3 max-w-[80%] mr-auto items-center animate-pulse">
                          <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[#D4AF37]">
                            <Sparkles className="w-4 h-4 animate-spin" />
                          </div>
                          <div className="p-4 bg-white/5 border border-white/5 rounded-2xl text-xs text-gray-400">
                            The Oracle is reviewing your history and cataloging records...
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Chat Prompt Sender Form */}
                    <form 
                      onSubmit={handleOracleSubmit}
                      className="p-4 bg-[#111111]/90 border-t border-white/5 flex gap-2 items-center"
                    >
                      <input 
                        type="text" 
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        disabled={aiLoading}
                        placeholder={aiLoading ? "Thinking..." : "Tell the Oracle your mood (e.g. 'Show me a deep space Sci-Fi movie like Interstellar')..."}
                        className="flex-grow bg-[#0A0A0A] border border-white/10 rounded-xl px-4 py-3 text-xs md:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#D4AF37]/45 tracking-widest disabled:opacity-50"
                      />
                      <button 
                        type="submit"
                        disabled={aiLoading || !aiPrompt.trim()}
                        className="btn-gold-liquid py-3 px-6 rounded-xl text-xs font-semibold disabled:opacity-50 flex items-center gap-1.5 flex-shrink-0"
                      >
                        <span>SEND</span>
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                    </form>

                  </div>
                )}

              </div>
            )}

            {/* T-6: PROFILE MANAGEMENT CABINET & AUTHENTICATION FORMS */}
            {activeTab === 'profile' && (
              <div id="lux-profile-view" className="max-w-4xl mx-auto px-4 space-y-8 animate-fadeIn">
                
                {!token ? (
                  /* GUEST LOGIN / REGISTER MODULE */
                  <div className="max-w-md mx-auto glass-card rounded-[32px] overflow-hidden p-8 md:p-10 space-y-6 shadow-2xl relative border border-white/10">
                    <div className="absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#D4AF37] to-[#F5E6A8]"></div>
                    
                    <div className="text-center">
                      <h2 className="font-heading text-3xl font-extrabold text-white text-luxury-glow mb-1">
                        {authMode === 'login' ? 'Private Salon' : 'Register Signature'}
                      </h2>
                      <p className="text-xs text-gray-400">Access your curated recommendations panel securely.</p>
                    </div>

                    {/* Alerts cabinet */}
                    {authError && (
                      <div className="p-3.5 bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-xl font-medium">
                        {authError}
                      </div>
                    )}
                    {authSuccess && (
                      <div className="p-3.5 bg-[#121c16] border border-[#345c43] text-[#a7f3d0] text-xs rounded-xl font-medium">
                        {authSuccess}
                      </div>
                    )}

                    <form onSubmit={handleAuthSubmit} className="space-y-4">
                      
                      {authMode === 'register' && (
                        <div className="space-y-1.5">
                          <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-extrabold">Name Representation</label>
                          <input 
                            type="text" 
                            value={authName}
                            onChange={(e) => setAuthName(e.target.value)}
                            placeholder="John Doe"
                            className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#D4AF37]/50 placeholder-gray-600"
                            required
                          />
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-extrabold">Email Address</label>
                        <input 
                          type="email" 
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          placeholder="johndoe@gmail.com"
                          className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#D4AF37]/50 placeholder-gray-600"
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-extrabold">Password Access</label>
                        <input 
                          type="password" 
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#D4AF37]/50 placeholder-gray-600"
                          required
                        />
                        {authMode === 'register' && (
                          <span className="block text-[10px] text-gray-500">Security standard: Minimum 8 characters.</span>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={authLoading}
                        className="w-full btn-gold-liquid py-3.5 rounded-xl font-bold text-xs mt-2"
                      >
                        {authLoading ? 'ESTABLISHING SECURE CONNECTION...' : authMode === 'login' ? 'ESTABLISH MEMBER ACCESS' : 'RECORD SIGNATURE'}
                      </button>

                    </form>

                    <div className="text-center pt-2">
                      <button
                        onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthError(''); setAuthSuccess(''); }}
                        className="text-xs text-[#D4AF37] hover:text-[#F5E6A8] hover:underline font-semibold"
                      >
                        {authMode === 'login' ? "Haven't recorded your signature? Sign up" : 'Already a registered premium member? Log in'}
                      </button>
                    </div>

                  </div>
                ) : (
                  
                  /* LOGGED IN USER PROFILE CONTROLLER Cabinet */
                  <div className="space-y-8 animate-fadeIn">
                    
                    {/* User Profile Header Card */}
                    <div className="bg-[#111111]/85 border border-white/5 p-6 md:p-8 rounded-3xl flex flex-col md:flex-row items-center gap-6 relative overflow-hidden">
                      <div className="absolute -top-12 -right-12 w-48 h-48 bg-[#D4AF37]/3 rounded-full blur-2xl pointer-events-none"></div>

                      <img 
                        src={user?.avatar} 
                        alt={user?.name} 
                        className="w-24 h-24 rounded-full border-2 border-[#D4AF37] p-1 object-cover hover:rotate-6 transition-all"
                      />

                      <div className="flex-grow text-center md:text-left space-y-1">
                        <div className="flex items-center justify-center md:justify-start gap-2">
                          <h2 className="font-heading text-3xl font-bold text-white text-luxury-glow">{user?.name}</h2>
                          <span className="px-2.5 py-0.5 bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] text-[10px] font-extrabold rounded-md uppercase tracking-wider">PREMIUM</span>
                        </div>
                        <p className="text-xs text-gray-400">{user?.email}</p>
                        <p className="text-[10px] text-gray-500 font-light">Member since {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '2026'}</p>
                      </div>

                      <button
                        onClick={handleLogout}
                        className="btn-gold-outline flex items-center gap-2 py-2 px-5 rounded-xl text-xs font-bold"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>DISCONNECT</span>
                      </button>
                    </div>

                    {/* Numeric Statistics Bento grid widgets */}
                    {profileStats && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        
                        <div className="glass-card hover:border-[#D4AF37]/30 p-5 rounded-2xl text-center space-y-1 transition-transform hover:-translate-y-1 duration-300">
                          <Heart className="w-5 h-5 text-red-400 mx-auto fill-current" />
                          <span className="block text-2xl font-extrabold text-white">{profileStats.watchlistCount}</span>
                          <span className="block text-[10px] text-gray-400 uppercase tracking-wider">Wishlisted Relics</span>
                        </div>

                        <div className="glass-card hover:border-[#D4AF37]/30 p-5 rounded-2xl text-center space-y-1 transition-transform hover:-translate-y-1 duration-300">
                          <Star className="w-5 h-5 text-[#D4AF37] mx-auto fill-current" />
                          <span className="block text-2xl font-extrabold text-white">{profileStats.ratingsCount}</span>
                          <span className="block text-[10px] text-gray-400 uppercase tracking-wider">Rated Masterworks</span>
                        </div>

                        <div className="glass-card hover:border-[#D4AF37]/30 p-5 rounded-2xl text-center space-y-1 transition-transform hover:-translate-y-1 duration-300">
                          <Award className="w-5 h-5 text-[#F5E6A8] mx-auto" />
                          <span className="block text-2xl font-extrabold text-white">{profileStats.userAverageRating}</span>
                          <span className="block text-[10px] text-gray-400 uppercase tracking-wider">Mean Star Score</span>
                        </div>

                        <div className="glass-card hover:border-[#D4AF37]/30 p-5 rounded-2xl text-center space-y-1 transition-transform hover:-translate-y-1 duration-300">
                          <Compass className="w-5 h-5 text-[#bfdbfe] mx-auto" />
                          <span className="block text-base font-extrabold text-white truncate max-w-full px-1">{profileStats.favoriteGenre}</span>
                          <span className="block text-[10px] text-gray-400 uppercase tracking-wider">Anchor Genre Preference</span>
                        </div>

                      </div>
                    )}

                    {/* Settings Form drawer */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      
                      {/* Form update */}
                      <div className="glass-card rounded-[28px] p-6 md:p-8 space-y-4">
                        <h3 className="font-heading text-xl font-bold text-white mb-2">Edit Signature representation</h3>
                        
                        {profileSuccess && (
                          <div className="p-3 bg-[#121c16] border border-[#345c43] text-[#a7f3d0] text-xs rounded-xl">
                            {profileSuccess}
                          </div>
                        )}

                        <form onSubmit={handleUpdateProfile} className="space-y-4">
                          <div className="space-y-1.5">
                            <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold">Public Name</label>
                            <input 
                              type="text" 
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl px-4 py-3 text-xs md:text-sm text-white focus:outline-none focus:border-[#D4AF37]/50"
                              required
                            />
                          </div>

                          <button
                            type="submit"
                            className="btn-gold-liquid text-xs py-2.5 px-6 rounded-xl font-bold"
                          >
                            RE-RECORD SIGNATURE
                          </button>
                        </form>
                      </div>

                      {/* Info & Account Deletion board */}
                      <div className="glass-card rounded-[28px] p-6 md:p-8 space-y-6 flex flex-col justify-between">
                        <div className="space-y-2">
                          <h3 className="font-heading text-xl font-bold text-white">Privileged Society rules</h3>
                          <p className="text-[11px] text-gray-400 leading-relaxed">
                            Welcome as a licensed cinematic explorer. Curate at least five reviews to help your collaborative recommendations logic calibrate optimally. Wiping your profile removes all logs permanently from database memory records.
                          </p>
                        </div>

                        <div className="pt-4 border-t border-white/5 flex items-center justify-between">
                          <div>
                            <span className="block text-xs font-bold text-white">Wipe account</span>
                            <span className="block text-[10px] text-gray-500">Unrecoverable database deletion</span>
                          </div>
                          <button
                            onClick={handleDeleteProfile}
                            className="bg-red-500/10 hover:bg-red-500/25 border border-red-500/30 hover:border-red-500/50 text-red-400 px-4 py-2 rounded-xl text-xs font-bold transition-all"
                          >
                            WIPE MEMBERSHIP
                          </button>
                        </div>
                      </div>

                    </div>

                  </div>
                )}

              </div>
            )}

          </div>
        )}

      </main>

      {/* Footer */}
      <footer id="lux-brand-footer" className="bg-[#080808] border-t border-white/5 py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          
          <div className="text-center sm:text-left">
            <span className="font-heading font-bold text-sm tracking-widest text-[#D4AF37]">CINEMATCH ROYALTY</span>
            <p className="text-[10px] text-gray-500 mt-1 font-light">© 2026 CineMatch Luxury Platforms Inc. Coded in accordance with premium design guidelines.</p>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-gray-400">
            <span className="font-semibold text-gray-500">SYSTEM STATUS:</span>
            <div className="flex items-center gap-1.5 bg-[#121c16] px-3 py-1 rounded-full border border-[#1b3a24] text-[#a7f3d0]">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
              <span className="font-bold text-[9px] tracking-wider uppercase">ARCHIVE SECURED</span>
            </div>
          </div>

        </div>
      </footer>

    </div>
  );
}
