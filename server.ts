import express, { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'cinematch_absolute_luxury_secret_key_2026';
const DB_FILE = path.join(__dirname, 'database.json');

// Interface structures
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
}

interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  avatar: string;
  createdAt: string;
}

interface Rating {
  id: string;
  userId: string;
  movieId: string;
  rating: number; // 1 to 5
  updatedAt: string;
}

interface WatchlistItem {
  userId: string;
  movieId: string;
  addedAt: string;
}

interface DBStructure {
  users: User[];
  ratings: Rating[];
  watchlist: WatchlistItem[];
  movies: Movie[];
}

// Global Seed Movies list
const SEED_MOVIES: Movie[] = [
  {
    id: "m-1",
    title: "Inception",
    description: "A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O., but his tragic past may doom the project.",
    genres: ["Sci-Fi", "Action", "Thriller"],
    releaseYear: 2010,
    poster: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&q=80&w=1200",
    cast: ["Leonardo DiCaprio", "Joseph Gordon-Levitt", "Elliot Page", "Tom Hardy"],
    popularityScore: 98.4,
    averageRating: 4.8,
    trailerUrl: "https://www.youtube.com/embed/YoHD9XEInc0"
  },
  {
    id: "m-2",
    title: "Interstellar",
    description: "When Earth becomes uninhabitable, a team of explorers undertakes the most important mission in human history: traveling beyond this galaxy to discover whether mankind has a future among the stars.",
    genres: ["Sci-Fi", "Adventure", "Drama"],
    releaseYear: 2014,
    poster: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&q=80&w=1200",
    cast: ["Matthew McConaughey", "Anne Hathaway", "Jessica Chastain", "Michael Caine"],
    popularityScore: 99.1,
    averageRating: 4.9,
    trailerUrl: "https://www.youtube.com/embed/zSWdZVtXT7E"
  },
  {
    id: "m-3",
    title: "The Dark Knight",
    description: "When the menace known as the Joker wreaks havoc and chaos on the people of Gotham, Batman must accept one of the greatest psychological and physical tests of his ability to fight injustice.",
    genres: ["Action", "Crime", "Drama"],
    releaseYear: 2008,
    poster: "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1509281373149-e957c6296406?auto=format&fit=crop&q=80&w=1200",
    cast: ["Christian Bale", "Heath Ledger", "Aaron Eckhart", "Maggie Gyllenhaal"],
    popularityScore: 99.5,
    averageRating: 4.9,
    trailerUrl: "https://www.youtube.com/embed/EXeTwQWrcwY"
  },
  {
    id: "m-4",
    title: "Dune: Part Two",
    description: "Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family. Facing a choice between the love of his life and the fate of the universe, he endeavors to prevent a terrible future.",
    genres: ["Sci-Fi", "Adventure", "Action"],
    releaseYear: 2024,
    poster: "https://images.unsplash.com/photo-1509114397022-ed747cca3f65?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1547483238-f400e65ccd56?auto=format&fit=crop&q=80&w=1200",
    cast: ["Timothée Chalamet", "Zendaya", "Rebecca Ferguson", "Austin Butler"],
    popularityScore: 97.8,
    averageRating: 4.7,
    trailerUrl: "https://www.youtube.com/embed/Way9Dexny3w"
  },
  {
    id: "m-5",
    title: "Blade Runner 2049",
    description: "A new blade runner, LAPD Officer K, unearths a long-buried secret that has the potential to plunge what's left of society into chaos. K's discovery leads him on a quest to find Rick Deckard, a former blade runner who has been missing for thirty years.",
    genres: ["Sci-Fi", "Mystery", "Thriller"],
    releaseYear: 2017,
    poster: "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1481142889578-dda440959d45?auto=format&fit=crop&q=80&w=1200",
    cast: ["Ryan Gosling", "Harrison Ford", "Ana de Armas", "Sylvia Hoeks"],
    popularityScore: 94.2,
    averageRating: 4.6,
    trailerUrl: "https://www.youtube.com/embed/gCcx8MXUM3I"
  },
  {
    id: "m-6",
    title: "La La Land",
    description: "While navigating their careers in Los Angeles, a pianist and an actress fall in love while attempting to reconcile their aspirations for the future with their deepening connection.",
    genres: ["Romance", "Music", "Drama"],
    releaseYear: 2016,
    poster: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1465847899084-d164df4dedc6?auto=format&fit=crop&q=80&w=1200",
    cast: ["Ryan Gosling", "Emma Stone", "John Legend", "Rosemarie DeWitt"],
    popularityScore: 92.5,
    averageRating: 4.5,
    trailerUrl: "https://www.youtube.com/embed/0pdqf4P9MB8"
  },
  {
    id: "m-7",
    title: "Parasite",
    description: "Greed and class discrimination threaten the newly formed symbiotic relationship between the wealthy Park family and the destitute Kim clan.",
    genres: ["Drama", "Thriller", "Comedy"],
    releaseYear: 2019,
    poster: "https://images.unsplash.com/photo-1594909122845-11baa439b7bf?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&q=80&w=1200",
    cast: ["Song Kang-ho", "Lee Sun-kyun", "Cho Yeo-jeong", "Choi Woo-shik"],
    popularityScore: 96.0,
    averageRating: 4.8,
    trailerUrl: "https://www.youtube.com/embed/5xH0HfJHsaY"
  },
  {
    id: "m-8",
    title: "Whiplash",
    description: "A promising young drummer enrolls at a cut-throat music conservatory where his dreams of greatness are mentored by an instructor who will stop at nothing to realize a student's potential.",
    genres: ["Drama", "Music"],
    releaseYear: 2014,
    poster: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?auto=format&fit=crop&q=80&w=1200",
    cast: ["Miles Teller", "J.K. Simmons", "Paul Reiser", "Melissa Benoist"],
    popularityScore: 93.8,
    averageRating: 4.7,
    trailerUrl: "https://www.youtube.com/embed/7d_jQPpqOI0"
  },
  {
    id: "m-9",
    title: "Spirited Away",
    description: "During her family's move to the suburbs, a sullen 10-year-old girl wanders into a world ruled by gods, witches, and spirits, where humans are changed into beasts.",
    genres: ["Animation", "Fantasy", "Adventure"],
    releaseYear: 2001,
    poster: "https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=1200",
    cast: ["Rumi Hiiragi", "Miyu Irino", "Mari Natsuki", "Takashi Naito"],
    popularityScore: 95.7,
    averageRating: 4.9,
    trailerUrl: "https://www.youtube.com/embed/ByXuk9QqQkk"
  },
  {
    id: "m-10",
    title: "The Matrix",
    description: "When a beautiful stranger leads computer hacker Neo to a forbidding underworld, he discovers the shocking truth--the life he knows is the elaborate deception of an evil cyber-intelligence.",
    genres: ["Sci-Fi", "Action"],
    releaseYear: 1999,
    poster: "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&q=80&w=1200",
    cast: ["Keanu Reeves", "Laurence Fishburne", "Carrie-Anne Moss", "Hugo Weaving"],
    popularityScore: 96.8,
    averageRating: 4.8,
    trailerUrl: "https://www.youtube.com/embed/vKQi3bBA1y8"
  },
  {
    id: "m-11",
    title: "Pulp Fiction",
    description: "The lives of two mob hitmen, a boxer, a gangster and his wife, and a pair of diner bandits intertwine in four tales of violence and redemption.",
    genres: ["Crime", "Thriller", "Comedy"],
    releaseYear: 1994,
    poster: "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1492446845049-9c50cc313f00?auto=format&fit=crop&q=80&w=1200",
    cast: ["John Travolta", "Uma Thurman", "Samuel L. Jackson", "Bruce Willis"],
    popularityScore: 97.0,
    averageRating: 4.8,
    trailerUrl: "https://www.youtube.com/embed/s7Eg04E_fps"
  },
  {
    id: "m-12",
    title: "Spider-Man: Into the Spider-Verse",
    description: "Teen Miles Morales becomes the Spider-Man of his universe, and must join with five spider-powered individuals from other dimensions to stop a threat for all realities.",
    genres: ["Animation", "Action", "Adventure"],
    releaseYear: 2018,
    poster: "https://images.unsplash.com/photo-1635805737707-575885ab0820?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1534802046520-4f27db7f3ae5?auto=format&fit=crop&q=80&w=1200",
    cast: ["Shameik Moore", "Jake Johnson", "Hailee Steinfeld", "Mahershala Ali"],
    popularityScore: 95.2,
    averageRating: 4.7,
    trailerUrl: "https://www.youtube.com/embed/g4HbzofgWQA"
  },
  {
    id: "m-13",
    title: "Everything Everywhere All at Once",
    description: "A middle-aged Chinese immigrant is swept up into an insane adventure in which she alone can save existence by exploring other universes and connecting with the lives she could have led.",
    genres: ["Action", "Sci-Fi", "Comedy", "Drama"],
    releaseYear: 2022,
    poster: "https://images.unsplash.com/photo-1478720143022-9099477e86e8?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1535016120720-40c646be5580?auto=format&fit=crop&q=80&w=1200",
    cast: ["Michelle Yeoh", "Ke Huy Quan", "Stephanie Hsu", "Jamie Lee Curtis"],
    popularityScore: 96.5,
    averageRating: 4.6,
    trailerUrl: "https://www.youtube.com/embed/wxN1T1UxQ2A"
  },
  {
    id: "m-14",
    title: "The Shawshank Redemption",
    description: "Over the course of several years, two convicts form a friendship, seeking consolation and, eventually, redemption through basic compassion.",
    genres: ["Drama"],
    releaseYear: 1994,
    poster: "https://images.unsplash.com/photo-1543536448-d209d2d13a1c?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1505686994434-e3cc5abf1330?auto=format&fit=crop&q=80&w=1200",
    cast: ["Tim Robbins", "Morgan Freeman", "Bob Gunton", "William Sadler"],
    popularityScore: 99.6,
    averageRating: 4.9,
    trailerUrl: "https://www.youtube.com/embed/PLl99DlL6b4"
  },
  {
    id: "m-15",
    title: "The Godfather",
    description: "The aging patriarch of an organized crime dynasty transfers control of his clandestine empire to his reluctant son.",
    genres: ["Crime", "Drama"],
    releaseYear: 1972,
    poster: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&q=80&w=1200",
    cast: ["Marlon Brando", "Al Pacino", "James Caan", "Diane Keaton"],
    popularityScore: 98.9,
    averageRating: 4.9,
    trailerUrl: "https://www.youtube.com/embed/UaVTIH8mujA"
  },
  {
    id: "m-16",
    title: "Gladiator",
    description: "A former Roman General sets out to exact vengeance against the corrupt emperor who murdered his family and sent him into slavery.",
    genres: ["Action", "Adventure", "Drama"],
    releaseYear: 2000,
    poster: "https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1518364538800-6bcb3f25da49?auto=format&fit=crop&q=80&w=1200",
    cast: ["Russell Crowe", "Joaquin Phoenix", "Connie Nielsen", "Oliver Reed"],
    popularityScore: 94.8,
    averageRating: 4.7,
    trailerUrl: "https://www.youtube.com/embed/P5ieIbInFpg"
  },
  {
    id: "m-17",
    title: "Amélie",
    description: "Amélie is an innocent and naive girl in Paris with her own sense of justice. She decides to help those around her and, along the way, discovers love.",
    genres: ["Romance", "Comedy"],
    releaseYear: 2001,
    poster: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&q=80&w=1200",
    cast: ["Audrey Tautou", "Mathieu Kassovitz", "Rufus", "Lorella Cravotta"],
    popularityScore: 91.0,
    averageRating: 4.5,
    trailerUrl: "https://www.youtube.com/embed/HUECWi5pX7o"
  },
  {
    id: "m-18",
    title: "Your Name",
    description: "Two strangers find themselves linked in a bizarre way. When a connection is formed, will distance be the only thing to keep them apart?",
    genres: ["Animation", "Romance", "Drama", "Fantasy"],
    releaseYear: 2016,
    poster: "https://images.unsplash.com/photo-1501854140801-50d01698950b?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1475924156734-496f6cac6ec1?auto=format&fit=crop&q=80&w=1200",
    cast: ["Ryunosuke Kamiki", "Mone Kamishiraishi", "Ryo Narita", "Aoi Yuki"],
    popularityScore: 94.5,
    averageRating: 4.8,
    trailerUrl: "https://www.youtube.com/embed/xU47nhruN-Q"
  },
  {
    id: "m-19",
    title: "Mad Max: Fury Road",
    description: "In a post-apocalyptic wasteland, a woman rebels against a tyrannical ruler in search for her homeland with the aid of a group of female prisoners, a psychotic worshiper, and a drifter named Max.",
    genres: ["Action", "Sci-Fi", "Adventure"],
    releaseYear: 2015,
    poster: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1509114397022-ed747cca3f65?auto=format&fit=crop&q=80&w=1200",
    cast: ["Tom Hardy", "Charlize Theron", "Nicholas Hoult", "Hugh Keays-Byrne"],
    popularityScore: 95.8,
    averageRating: 4.7,
    trailerUrl: "https://www.youtube.com/embed/hEJnMQG96mg"
  },
  {
    id: "m-20",
    title: "Grand Budapest Hotel",
    description: "A writer relates his adventures at a renowned resort hotel between the first and second World Wars with a concierge who is wrongly accused of murder.",
    genres: ["Comedy", "Drama"],
    releaseYear: 2014,
    poster: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&q=80&w=1200",
    cast: ["Ralph Fiennes", "F. Murray Abraham", "Mathieu Amalric", "Adrien Brody"],
    popularityScore: 92.0,
    averageRating: 4.6,
    trailerUrl: "https://www.youtube.com/embed/1Fg5iWmQjwk"
  },
  {
    id: "m-21",
    title: "Knives Out",
    description: "A detective investigates the death of a patriarch of an eccentric, combative family.",
    genres: ["Comedy", "Mystery", "Thriller"],
    releaseYear: 2019,
    poster: "https://images.unsplash.com/photo-1585647347483-22b66260dfff?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&q=80&w=1200",
    cast: ["Daniel Craig", "Chris Evans", "Ana de Armas", "Jamie Lee Curtis"],
    popularityScore: 94.0,
    averageRating: 4.5,
    trailerUrl: "https://www.youtube.com/embed/qGqiHJTsRkQ"
  },
  {
    id: "m-22",
    title: "Casablanca",
    description: "A cynical American expatriate struggles to decide whether or not he should help his former lover and her fugitive husband escape French Morocco.",
    genres: ["Romance", "Drama", "War"],
    releaseYear: 1942,
    poster: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=600",
    backdrop: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&q=80&w=1200",
    cast: ["Humphrey Bogart", "Ingrid Bergman", "Paul Henreid", "Claude Rains"],
    popularityScore: 93.4,
    averageRating: 4.8,
    trailerUrl: "https://www.youtube.com/embed/BkL9l7q568c"
  }
];

// Local JSON Database initialization
function loadDatabase(): DBStructure {
  if (!fs.existsSync(DB_FILE)) {
    const initialDB: DBStructure = {
      users: [],
      ratings: [],
      watchlist: [],
      movies: SEED_MOVIES
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialDB, null, 2), 'utf-8');
    return initialDB;
  }
  try {
    const data = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    // Ensure movies list is always synchronized with our high quality seed items
    if (!parsed.movies || parsed.movies.length === 0) {
      parsed.movies = SEED_MOVIES;
      fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
    }
    return parsed;
  } catch (error) {
    console.error('Database load error, resetting db structure:', error);
    const fallbackDB = { users: [], ratings: [], watchlist: [], movies: SEED_MOVIES };
    fs.writeFileSync(DB_FILE, JSON.stringify(fallbackDB, null, 2), 'utf-8');
    return fallbackDB;
  }
}

function saveDatabase(db: DBStructure) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

// Instantiate database immediately
let db = loadDatabase();

const app = express();
app.use(express.json());

// Logger middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Authentication middleware
interface AuthenticatedRequest extends Request {
  user?: User;
}

const authMiddleware = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Authorization token required' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    const user = db.users.find(u => u.id === decoded.userId);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid or deactivated user account' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired authorization token' });
  }
};

/* --- API ROUTE ENDPOINTS --- */

// US-01: Account Creation (Register)
app.post('/api/auth/register', async (req: Request, res: Response) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ success: false, message: 'Name, email, and password are required fields' });
  }

  if (password.length < 8) {
    return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long' });
  }

  db = loadDatabase();
  const emailExists = db.users.some(u => u.email.toLowerCase() === email.toLowerCase());
  if (emailExists) {
    return res.status(400).json({ success: false, message: 'This email is already registered.' });
  }

  try {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Pick a luxury-themed background avatar dynamically from dicebear / ui-avatars
    const avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=D4AF37&color=0A0A0A&bold=true`;

    const newUser: User = {
      id: `u-${Date.now()}`,
      name,
      email: email.toLowerCase(),
      passwordHash,
      avatar,
      createdAt: new Date().toISOString()
    };

    db.users.push(newUser);
    saveDatabase(db);

    return res.status(201).json({ success: true, message: 'Account created successfully! Welcome to CineMatch.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Critical internal registration failure' });
  }
});

// US-02: Login
app.post('/api/auth/login', async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required fields' });
  }

  db = loadDatabase();
  const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    return res.status(401).json({ success: false, message: 'Invalid email or password' });
  }

  try {
    const matched = await bcrypt.compare(password, user.passwordHash);
    if (!matched) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });

    // Exclude passwordHash in output response
    const { passwordHash: _, ...safeUser } = user;

    return res.status(200).json({
      success: true,
      token,
      user: safeUser,
      message: `Welcome back, ${user.name}!`
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server authentication exception occurred' });
  }
});

// FR2: Get profile of active logged-in user
app.get('/api/auth/me', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Unauthenticated status' });
  }
  const { passwordHash: _, ...safeUser } = req.user;
  return res.status(200).json({ success: true, user: safeUser });
});

// FR3: Movies endpoint (supports pagination, search, genre filtering, and sorting)
app.get('/api/movies', (req: Request, res: Response) => {
  db = loadDatabase();
  let results = [...db.movies];

  const search = req.query.search as string;
  const genre = req.query.genre as string;
  const sort = req.query.sort as string; // 'rating', 'popularity', 'year'
  const page = parseInt(req.query.page as string || '1');
  const limit = parseInt(req.query.limit as string || '6');

  // Search filter
  if (search) {
    const q = search.toLowerCase();
    results = results.filter(m => 
      m.title.toLowerCase().includes(q) || 
      m.description.toLowerCase().includes(q) ||
      m.cast.some(actor => actor.toLowerCase().includes(q))
    );
  }

  // Genre filter
  if (genre && genre !== 'All') {
    results = results.filter(m => m.genres.some(g => g.toLowerCase() === genre.toLowerCase()));
  }

  // Sorting
  if (sort === 'rating') {
    results.sort((a, b) => b.averageRating - a.averageRating);
  } else if (sort === 'popularity') {
    results.sort((a, b) => b.popularityScore - a.popularityScore);
  } else if (sort === 'year') {
    results.sort((a, b) => b.releaseYear - a.releaseYear);
  } else {
    // Default fallback: popularity
    results.sort((a, b) => b.popularityScore - a.popularityScore);
  }

  // Paginated calculations
  const totalItems = results.length;
  const totalPages = Math.ceil(totalItems / limit);
  const offset = (page - 1) * limit;
  const paginatedResult = results.slice(offset, offset + limit);

  return res.status(200).json({
    success: true,
    movies: paginatedResult,
    totalPages,
    currentPage: page,
    totalItems
  });
});

// FR3: Trending endpoint (highest popularity scores)
app.get('/api/movies/trending', (req: Request, res: Response) => {
  db = loadDatabase();
  const trending = [...db.movies]
    .sort((a, b) => b.popularityScore - a.popularityScore)
    .slice(0, 5);
  return res.status(200).json({ success: true, movies: trending });
});

// FR3: Top-Rated endpoint (highest average scores)
app.get('/api/movies/top-rated', (req: Request, res: Response) => {
  db = loadDatabase();
  const topRated = [...db.movies]
    .sort((a, b) => b.averageRating - a.averageRating)
    .slice(0, 6);
  return res.status(200).json({ success: true, movies: topRated });
});

// FR3: Get single movie details
app.get('/api/movies/:movieId', (req: Request, res: Response) => {
  const { movieId } = req.params;
  db = loadDatabase();
  const movie = db.movies.find(m => m.id === movieId);
  if (!movie) {
    return res.status(404).json({ success: false, message: 'Movie not found' });
  }

  // Compute live user average rating from rating collection if any is recorded
  const movieRatings = db.ratings.filter(r => r.movieId === movieId);
  let liveAverage = movie.averageRating;
  if (movieRatings.length > 0) {
    const total = movieRatings.reduce((sum, r) => sum + r.rating, 0);
    liveAverage = parseFloat((total / movieRatings.length).toFixed(1));
  }

  return res.status(200).json({ 
    success: true, 
    movie: { ...movie, averageRating: liveAverage, ratingCount: movieRatings.length } 
  });
});

// FR4: Record or update a user rating
app.post('/api/ratings', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { movieId, rating } = req.body;
  const user = req.user!;

  if (!movieId || rating === undefined) {
    return res.status(400).json({ success: false, message: 'MovieId and rating are required fields' });
  }

  const ratingVal = parseInt(rating);
  if (isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
    return res.status(400).json({ success: false, message: 'Rating value must be an integer between 1 and 5' });
  }

  db = loadDatabase();
  const movieExists = db.movies.some(m => m.id === movieId);
  if (!movieExists) {
    return res.status(404).json({ success: false, message: 'Target movie for rating does not exist' });
  }

  // Check if user already submitted rating, if yes overwrite, otherwise insert
  const existingRatingIndex = db.ratings.findIndex(r => r.userId === user.id && r.movieId === movieId);
  
  if (existingRatingIndex >= 0) {
    db.ratings[existingRatingIndex].rating = ratingVal;
    db.ratings[existingRatingIndex].updatedAt = new Date().toISOString();
  } else {
    const newRating: Rating = {
      id: `r-${Date.now()}`,
      userId: user.id,
      movieId,
      rating: ratingVal,
      updatedAt: new Date().toISOString()
    };
    db.ratings.push(newRating);
  }

  // Recalculate average rating in movies store
  const movieRatings = db.ratings.filter(r => r.movieId === movieId);
  const sumRating = movieRatings.reduce((acc, r) => acc + r.rating, 0);
  const mathAvg = parseFloat((sumRating / movieRatings.length).toFixed(1));

  const movieIdx = db.movies.findIndex(m => m.id === movieId);
  if (movieIdx >= 0) {
    db.movies[movieIdx].averageRating = mathAvg;
  }

  saveDatabase(db);

  return res.status(200).json({ 
    success: true, 
    message: 'Your rating has been recorded successfully!',
    averageRating: mathAvg,
    ratingCount: movieRatings.length
  });
});

// FR4: Get all ratings submitted by active login user
app.get('/api/ratings/user', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  db = loadDatabase();
  const userRatings = db.ratings.filter(r => r.userId === user.id);
  return res.status(200).json({ success: true, ratings: userRatings });
});

// FR4: Retrieve movie average metrics
app.get('/api/ratings/movie/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  db = loadDatabase();
  const movieRatings = db.ratings.filter(r => r.movieId === id);
  if (movieRatings.length === 0) {
    const movie = db.movies.find(m => m.id === id);
    return res.status(200).json({ 
      success: true, 
      averageRating: movie ? movie.averageRating : 0, 
      totalRatings: 0 
    });
  }

  const sum = movieRatings.reduce((acc, curr) => acc + curr.rating, 0);
  const averageRating = parseFloat((sum / movieRatings.length).toFixed(1));

  return res.status(200).json({
    success: true,
    averageRating,
    totalRatings: movieRatings.length
  });
});

// FR5: Watchlist addition
app.post('/api/watchlist', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { movieId } = req.body;
  const user = req.user!;

  if (!movieId) {
    return res.status(400).json({ success: false, message: 'MovieId is required to save to watchlist' });
  }

  db = loadDatabase();
  const movieExists = db.movies.some(m => m.id === movieId);
  if (!movieExists) {
    return res.status(404).json({ success: false, message: 'Target movie not found' });
  }

  // Deduplicate watchlist entries
  const alreadyInWatchlist = db.watchlist.some(item => item.userId === user.id && item.movieId === movieId);
  if (alreadyInWatchlist) {
    return res.status(200).json({ success: true, message: 'Movie is already on your watchlist' });
  }

  db.watchlist.push({
    userId: user.id,
    movieId,
    addedAt: new Date().toISOString()
  });

  saveDatabase(db);
  return res.status(201).json({ success: true, message: 'Saved to your watchlist' });
});

// FR5: Watchlist deletion
app.delete('/api/watchlist/:movieId', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { movieId } = req.params;
  const user = req.user!;

  db = loadDatabase();
  const beforeLen = db.watchlist.length;
  db.watchlist = db.watchlist.filter(item => !(item.userId === user.id && item.movieId === movieId));
  
  if (db.watchlist.length === beforeLen) {
    return res.status(404).json({ success: false, message: 'Movie was not in your watchlist' });
  }

  saveDatabase(db);
  return res.status(200).json({ success: true, message: 'Removed from your watchlist' });
});

// FR5: Get active user's saved wishlist movies
app.get('/api/watchlist', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  db = loadDatabase();
  
  const userWatchlistIds = db.watchlist
    .filter(item => item.userId === user.id)
    .map(item => item.movieId);

  const movies = db.movies.filter(m => userWatchlistIds.includes(m.id));

  return res.status(200).json({ success: true, movies });
});

// FR5: Check if movie is currently wishlisted
app.get('/api/watchlist/check/:movieId', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { movieId } = req.params;
  const user = req.user!;
  db = loadDatabase();

  const isSaved = db.watchlist.some(item => item.userId === user.id && item.movieId === movieId);
  return res.status(204).json({ success: true, isSaved });
});

// FR6: Smart Personalized Recommendations
app.get('/api/recommendations', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  db = loadDatabase();

  // Find user's ratings and saved movies to isolate top favorite genres
  const userRatings = db.ratings.filter(r => r.userId === user.id);
  const userWatchlistIds = db.watchlist.filter(w => w.userId === user.id).map(w => w.movieId);

  const ratedOrSavedIds = new Set([
    ...userRatings.map(r => r.movieId),
    ...userWatchlistIds
  ]);

  // Aggregate user's rating profile
  // High rated is rated 4 or 5.
  const positiveRatings = userRatings.filter(r => r.rating >= 4);
  const genreFavMap: Record<string, number> = {};

  // Score genres based on high-rated movies
  positiveRatings.forEach(rating => {
    const movie = db.movies.find(m => m.id === rating.movieId);
    if (movie) {
      movie.genres.forEach(g => {
        genreFavMap[g] = (genreFavMap[g] || 0) + (rating.rating === 5 ? 3 : 2); // 5 star rates count heavier
      });
    }
  });

  // Score genres based on watchlist entries (weight = 1.5 per entry)
  userWatchlistIds.forEach(mId => {
    const movie = db.movies.find(m => m.id === mId);
    if (movie) {
      movie.genres.forEach(g => {
        genreFavMap[g] = (genreFavMap[g] || 0) + 1.5;
      });
    }
  });

  const favoredGenres = Object.keys(genreFavMap).sort((a,b) => genreFavMap[b] - genreFavMap[a]);

  // Generate recommendation list
  let recommendations: Array<Movie & { matchScore: number }> = [];

  // Filter movies that user has NOT already rated highly (can suggest movies they saved on watchlist but haven't rated, 
  // or completely fresh unseen movies)
  const candidateMovies = db.movies.filter(m => {
    const hasRatedHigh = userRatings.some(r => r.movieId === m.id && r.rating >= 4);
    return !hasRatedHigh; // exclude movies they already loved
  });

  candidateMovies.forEach(movie => {
    let matchScore = 0;
    
    // Check genre overlaps
    movie.genres.forEach(g => {
      if (genreFavMap[g]) {
        matchScore += genreFavMap[g]; // accumulate score based on user preference weight
      }
    });

    // Boost score slightly for overall highly rated / popular masterpieces
    matchScore += (movie.averageRating * 0.5) + (movie.popularityScore * 0.05);

    // If movie is on watchlist but not rated yet, boost its recommendation priority so it stays highly visible
    if (userWatchlistIds.includes(movie.id)) {
      matchScore += 8;
    }

    recommendations.push({
      ...movie,
      matchScore: parseFloat(matchScore.toFixed(1))
    });
  });

  // Sort by calculated suitability matches
  recommendations.sort((a,b) => b.matchScore - a.matchScore);

  // If the user has no history yet, supply our highest-rated trending pool as the recommended base
  if (favoredGenres.length === 0) {
    const defaultRecs = [...db.movies]
      .sort((a, b) => b.averageRating - a.averageRating)
      .slice(0, 6)
      .map(m => ({ ...m, matchScore: 90 }));
    return res.status(200).json({ success: true, recommendedMovies: defaultRecs });
  }

  // Take top 8 matching options
  const topRecommendations = recommendations.slice(0, 8);

  return res.status(200).json({ 
    success: true, 
    recommendedMovies: topRecommendations,
    favoriteGenres: favoredGenres.slice(0, 3) 
  });
});

// FR6: Similar movies endpoint
app.get('/api/recommendations/similar/:movieId', (req: Request, res: Response) => {
  const { movieId } = req.params;
  db = loadDatabase();

  const originalMovie = db.movies.find(m => m.id === movieId);
  if (!originalMovie) {
    return res.status(404).json({ success: false, message: 'Movie not found' });
  }

  // Find other movies sharing at least one same genre
  const similar = db.movies
    .filter(m => m.id !== movieId)
    .map(m => {
      const intersectingGenres = m.genres.filter(g => originalMovie.genres.includes(g));
      const overlapCount = intersectingGenres.length;
      const score = (overlapCount * 10) + m.averageRating;
      return { movie: m, score };
    })
    .filter(item => item.score > 10) // must overlap at least one genre
    .sort((a, b) => b.score - a.score)
    .map(item => item.movie)
    .slice(0, 5);

  return res.status(200).json({ success: true, movies: similar });
});

// FR7: User profile stats info summary
app.get('/api/profile', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  db = loadDatabase();

  const userRatings = db.ratings.filter(r => r.userId === user.id);
  const userWatchlistCount = db.watchlist.filter(w => w.userId === user.id).length;

  const totalRatingSum = userRatings.reduce((sum, r) => sum + r.rating, 0);
  const userAverageRating = userRatings.length > 0 ? parseFloat((totalRatingSum / userRatings.length).toFixed(1)) : 0;

  // Favorite Genre analysis
  const genreCount: Record<string, number> = {};
  userRatings.forEach(rating => {
    const m = db.movies.find(movie => movie.id === rating.movieId);
    if (m) {
      m.genres.forEach(g => {
        genreCount[g] = (genreCount[g] || 0) + 1;
      });
    }
  });

  let topGenre = 'None yet';
  let maxCount = 0;
  Object.entries(genreCount).forEach(([genre, count]) => {
    if (count > maxCount) {
      maxCount = count;
      topGenre = genre;
    }
  });

  const { passwordHash: _, ...safeUser } = user;

  return res.status(200).json({
    success: true,
    user: safeUser,
    watchlistCount: userWatchlistCount,
    ratingsCount: userRatings.length,
    userAverageRating,
    favoriteGenre: topGenre
  });
});

// FR7: Update name or avatar selection
app.put('/api/profile', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { name, avatar } = req.body;
  const user = req.user!;

  if (!name && !avatar) {
    return res.status(400).json({ success: false, message: 'Please provide name or avatar to update' });
  }

  db = loadDatabase();
  const userIndex = db.users.findIndex(u => u.id === user.id);
  if (userIndex < 0) {
    return res.status(404).json({ success: false, message: 'User record not found' });
  }

  if (name) {
    db.users[userIndex].name = name;
    // Update dynamic avatar if user hasn't explicitly supplied one
    if (!avatar) {
      db.users[userIndex].avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=D4AF37&color=0A0A0A&bold=true`;
    }
  }

  if (avatar) {
    db.users[userIndex].avatar = avatar;
  }

  saveDatabase(db);

  const { passwordHash: _, ...updatedUser } = db.users[userIndex];

  return res.status(200).json({
    success: true,
    message: 'Profile updated successfully!',
    user: updatedUser
  });
});

// FR7: Complete account deletion
app.delete('/api/profile', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;

  db = loadDatabase();
  
  // Wipe all ratings, watchlists, and user profiles associated
  db.users = db.users.filter(u => u.id !== user.id);
  db.ratings = db.ratings.filter(r => r.userId !== user.id);
  db.watchlist = db.watchlist.filter(w => w.userId !== user.id);

  saveDatabase(db);
  return res.status(200).json({ success: true, message: 'Your CineMatch account and associated records have been wiped.' });
});

// Custom AI movie search grounding or smart Chat helper using @google/genai SDK
app.post('/api/ai/recommend-chat', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const { prompt } = req.body;
  const user = req.user!;

  if (!prompt) {
    return res.status(400).json({ success: false, message: 'Prompt statement is required for AI advice.' });
  }

  // Use the API key safely (lazy check)
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return res.status(200).json({
      success: true,
      aiMarkdown: `*CineMatch AI Oracle is offline — GEMINI_API_KEY environment variable is not configured yet.*\n\n**Quick Recommendation Recommendation from database based on your request:** "Try exploring **Interstellar** if you love mind-bending journeys or **Gladiator** for beautiful epic history! Check the tabs on top to see curated recommendation lists."`
    });
  }

  try {
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey });
    
    db = loadDatabase();
    
    // Pick the user's high-rated or saved list for smart personalization in the system instructions
    const userWatchlistIds = db.watchlist.filter(w => w.userId === user.id).map(w => w.movieId);
    const userRatings = db.ratings.filter(r => r.userId === user.id);
    
    const favoritesSummary = userRatings.map(r => {
      const m = db.movies.find(movie => movie.id === r.movieId);
      return m ? `Rated "${m.title}" a score of ${r.rating}/5` : '';
    }).filter(Boolean).join(', ');

    const savedSummary = db.movies.filter(m => userWatchlistIds.includes(m.id)).map(m => m.title).join(', ');

    const systemInstruction = `You are the CineMatch Luxury AI Oracle, an expert cinematic advisor speaking inside our Midnight Gold luxury-themed application. 
    The user's brand name is ${user.name}.
    We have the following high-quality cinematic masterpiece database catalog: ${JSON.stringify(db.movies.map(m => ({ title: m.title, genres: m.genres, description: m.description, releaseYear: m.releaseYear, averageRating: m.averageRating })))}.
    User's Watchlist is: [${savedSummary}].
    User's rated history: [${favoritesSummary}].
    Give highly tailored, sophisticated, filmic, and beautiful movie recommendation advisory. Support with standard elegant markdown formatting. Suggest films that can be found in our database first, but you can also suggest other world masterpieces! Speak politely and beautifully. Keep response around 3-4 paragraphs maximum.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { role: 'user', parts: [{ text: `User request prompt: "${prompt}"` }] }
      ],
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      }
    });

    return res.status(200).json({
      success: true,
      aiMarkdown: response.text || 'The oracle stays silent...'
    });
  } catch (error: any) {
    console.error('AI generate content error:', error);
    return res.status(500).json({ success: false, message: 'AI generation service failed temporarily:' + error.message });
  }
});


/* --- VITE DEVELOPMENT MIDDLEWARE SETUP OR STATIC BUILDING SERVING --- */

const isProd = process.env.NODE_ENV === 'production';

if (!isProd) {
  // Integrate Vite dynamically in development mode!
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  // In production, serve the built static `/dist` frontend files
  const distPath = path.join(__dirname, 'dist');
  app.use(express.static(distPath));

  app.get('*', (req: Request, res: Response) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Global Exception handler middleware
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('Express Error Handler:', err);
  res.status(500).json({
    success: false,
    message: 'An unexpected internal luxury server error occurred.'
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`CineMatch Unified Luxury Server listening at http://0.0.0.0:${PORT}`);
});
