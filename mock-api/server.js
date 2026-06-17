const http = require('http');
const PORT = 3001;

// ── Seed data ─────────────────────────────────────────────────────────────────

const SEED_USERS = [
  { email: 'jake@jake.jake', password: 'jakejake', username: 'jake', bio: 'I work at statefarm', image: 'https://api.dicebear.com/7.x/initials/svg?seed=JK' },
  { email: 'john@john.john', password: 'johnjohn', username: 'john', bio: 'I love writing about tech', image: 'https://api.dicebear.com/7.x/initials/svg?seed=JN' },
];

const SEED_ARTICLES = [
  {
    slug: 'how-to-train-your-dragon',
    title: 'How to train your dragon',
    description: 'Ever wonder how?',
    body: '# Training Dragons\n\nIt takes a Jacobian matrix and a lot of patience.\n\n## Step 1: Find a dragon\n\nThis is the hardest part — dragons are elusive creatures.\n\n## Step 2: Train it\n\nApply gradient descent to its behavior function until loss converges.',
    tagList: ['dragons', 'training'],
    createdAt: '2024-01-15T10:00:00.000Z',
    updatedAt: '2024-01-15T10:00:00.000Z',
    favoritesCount: 29,
    authorUsername: 'jake',
  },
  {
    slug: 'learn-react-in-15-minutes',
    title: 'Learn React in 15 Minutes',
    description: 'A quick intro to React components and state',
    body: '# React Basics\n\nReact is a JavaScript library for building user interfaces.\n\n## Components\n\n```jsx\nfunction Hello({ name }) {\n  return <h1>Hello, {name}!</h1>;\n}\n```\n\n## State\n\nUse `useState` to manage local state:\n\n```jsx\nconst [count, setCount] = useState(0);\n```\n\n## Props\n\nProps flow down from parent to child — they are read-only.',
    tagList: ['react', 'javascript', 'programming'],
    createdAt: '2024-01-17T12:00:00.000Z',
    updatedAt: '2024-01-17T12:00:00.000Z',
    favoritesCount: 42,
    authorUsername: 'jake',
  },
  {
    slug: 'redux-for-beginners',
    title: 'Redux for Beginners',
    description: 'Understanding predictable state management',
    body: '# Redux\n\nRedux is a predictable state container for JavaScript apps.\n\n## Core Concepts\n\n- **Store**: The single source of truth\n- **Actions**: Plain objects describing what happened\n- **Reducers**: Pure functions that calculate the next state\n\n## Example\n\n```js\nconst reducer = (state = 0, action) => {\n  switch (action.type) {\n    case \'INCREMENT\': return state + 1;\n    case \'DECREMENT\': return state - 1;\n    default: return state;\n  }\n};\n```\n\nCombine multiple reducers with `combineReducers` to manage complex state.',
    tagList: ['redux', 'javascript', 'programming'],
    createdAt: '2024-01-18T09:00:00.000Z',
    updatedAt: '2024-01-18T09:00:00.000Z',
    favoritesCount: 31,
    authorUsername: 'jake',
  },
  {
    slug: 'writing-good-code',
    title: 'Writing Good Code',
    description: 'Practical tips for maintainable software',
    body: '# Clean Code Principles\n\n## Naming\n\nUse descriptive, intention-revealing names:\n\n```js\n// Bad\nconst d = new Date();\n\n// Good  \nconst currentDate = new Date();\n```\n\n## Functions\n\nFunctions should do one thing and do it well. If you need the word "and" to describe a function, split it.\n\n## Comments\n\nThe best code is self-documenting. Only comment the *why*, never the *what*.',
    tagList: ['programming', 'best-practices'],
    createdAt: '2024-01-19T14:00:00.000Z',
    updatedAt: '2024-01-19T14:00:00.000Z',
    favoritesCount: 18,
    authorUsername: 'john',
  },
  {
    slug: 'the-poetry-of-silence',
    title: 'The Poetry of Silence',
    description: 'Finding meaning in quiet moments',
    body: '# On Silence\n\nIn a world of constant noise, silence has become the rarest luxury.\n\nTrue creativity often emerges not from stimulation, but from stillness — the space between thoughts where new ideas can take root.\n\n> "In the attitude of silence the soul finds the path in a clearer light." — Mahatma Gandhi\n\nLearn to sit with discomfort. Learn to be bored. Your best ideas live there.',
    tagList: ['philosophy', 'creativity'],
    createdAt: '2024-01-20T08:30:00.000Z',
    updatedAt: '2024-01-20T08:30:00.000Z',
    favoritesCount: 15,
    authorUsername: 'john',
  },
];

// ── Mutable state ─────────────────────────────────────────────────────────────

let users = SEED_USERS.map(u => ({ ...u }));
let articles = SEED_ARTICLES.map(a => ({ ...a }));
let commentsBySlug = {};
let favoritesByUser = {};  // username -> Set<slug>
let followingByUser = {};  // username -> Set<username>
let nextCommentId = 1;

// ── Helpers ───────────────────────────────────────────────────────────────────

const makeToken = username => Buffer.from(username).toString('base64');
const decodeToken = token => { try { return Buffer.from(token, 'base64').toString('utf8'); } catch { return null; } };

function getCurrentUser(req) {
  const auth = req.headers['authorization'];
  if (!auth || !auth.startsWith('Token ')) return null;
  const username = decodeToken(auth.slice(6));
  return users.find(u => u.username === username) || null;
}

function formatUser(user) {
  return { email: user.email, token: makeToken(user.username), username: user.username, bio: user.bio || null, image: user.image || null };
}

function formatAuthor(username, currentUser) {
  const user = users.find(u => u.username === username) || { username, bio: null, image: null };
  const isFollowing = currentUser && (followingByUser[currentUser.username] || new Set()).has(username);
  return { username: user.username, bio: user.bio || null, image: user.image || null, following: !!isFollowing };
}

function formatArticle(article, currentUser) {
  const favs = currentUser ? (favoritesByUser[currentUser.username] || new Set()) : new Set();
  return {
    slug: article.slug,
    title: article.title,
    description: article.description,
    body: article.body,
    tagList: article.tagList,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
    favorited: favs.has(article.slug),
    favoritesCount: article.favoritesCount,
    author: formatAuthor(article.authorUsername, currentUser),
  };
}

function formatComment(comment, currentUser) {
  return {
    id: comment.id,
    body: comment.body,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    author: formatAuthor(comment.authorUsername, currentUser),
  };
}

function slugify(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now();
}

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

// ── Request handler ───────────────────────────────────────────────────────────

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') { res.writeHead(200); res.end(); return; }

  let rawBody = '';
  req.on('data', chunk => rawBody += chunk);
  req.on('end', () => {
    let body = {};
    try { body = rawBody ? JSON.parse(rawBody) : {}; } catch {}

    const url = new URL(req.url, `http://localhost:${PORT}`);
    const p = url.pathname;
    const q = url.searchParams;
    const m = req.method;
    const cu = getCurrentUser(req);

    // GET /api/tags
    if (m === 'GET' && p === '/api/tags') {
      const tags = [...new Set(articles.flatMap(a => a.tagList))];
      return send(res, 200, { tags });
    }

    // GET /api/articles
    if (m === 'GET' && p === '/api/articles') {
      let filtered = [...articles];
      if (q.get('tag'))       filtered = filtered.filter(a => a.tagList.includes(q.get('tag')));
      if (q.get('author'))    filtered = filtered.filter(a => a.authorUsername === q.get('author'));
      if (q.get('favorited')) {
        const favs = favoritesByUser[q.get('favorited')] || new Set();
        filtered = filtered.filter(a => favs.has(a.slug));
      }
      filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const total = filtered.length;
      const offset = parseInt(q.get('offset') || 0);
      const limit  = parseInt(q.get('limit')  || 20);
      return send(res, 200, { articles: filtered.slice(offset, offset + limit).map(a => formatArticle(a, cu)), articlesCount: total });
    }

    // GET /api/articles/feed
    if (m === 'GET' && p === '/api/articles/feed') {
      if (!cu) return send(res, 401, { errors: { body: ['Unauthorized'] } });
      const followed = followingByUser[cu.username] || new Set();
      const filtered = articles.filter(a => followed.has(a.authorUsername));
      filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const offset = parseInt(q.get('offset') || 0);
      const limit  = parseInt(q.get('limit')  || 20);
      return send(res, 200, { articles: filtered.slice(offset, offset + limit).map(a => formatArticle(a, cu)), articlesCount: filtered.length });
    }

    // POST /api/articles
    if (m === 'POST' && p === '/api/articles') {
      if (!cu) return send(res, 401, { errors: { body: ['Unauthorized'] } });
      const { title, description, body: articleBody, tagList } = body.article || {};
      if (!title) return send(res, 422, { errors: { title: ["can't be blank"] } });
      const newArticle = {
        slug: slugify(title),
        title,
        description: description || '',
        body: articleBody || '',
        tagList: tagList || [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        favoritesCount: 0,
        authorUsername: cu.username,
      };
      articles.unshift(newArticle);
      return send(res, 201, { article: formatArticle(newArticle, cu) });
    }

    const articleSlugMatch = p.match(/^\/api\/articles\/([^/]+)$/);

    // GET /api/articles/:slug
    if (m === 'GET' && articleSlugMatch) {
      const article = articles.find(a => a.slug === articleSlugMatch[1]);
      if (!article) return send(res, 404, { errors: { body: ['Article not found'] } });
      return send(res, 200, { article: formatArticle(article, cu) });
    }

    // PUT /api/articles/:slug
    if (m === 'PUT' && articleSlugMatch) {
      if (!cu) return send(res, 401, { errors: { body: ['Unauthorized'] } });
      const idx = articles.findIndex(a => a.slug === articleSlugMatch[1]);
      if (idx === -1) return send(res, 404, { errors: { body: ['Article not found'] } });
      const updates = body.article || {};
      articles[idx] = { ...articles[idx], ...updates, updatedAt: new Date().toISOString() };
      return send(res, 200, { article: formatArticle(articles[idx], cu) });
    }

    // DELETE /api/articles/:slug
    if (m === 'DELETE' && articleSlugMatch) {
      if (!cu) return send(res, 401, { errors: { body: ['Unauthorized'] } });
      articles = articles.filter(a => a.slug !== articleSlugMatch[1]);
      return send(res, 200, {});
    }

    // POST/DELETE /api/articles/:slug/favorite
    const favMatch = p.match(/^\/api\/articles\/([^/]+)\/favorite$/);
    if (favMatch) {
      if (!cu) return send(res, 401, { errors: { body: ['Unauthorized'] } });
      const slug = favMatch[1];
      const article = articles.find(a => a.slug === slug);
      if (!article) return send(res, 404, { errors: { body: ['Article not found'] } });
      if (!favoritesByUser[cu.username]) favoritesByUser[cu.username] = new Set();
      if (m === 'POST' && !favoritesByUser[cu.username].has(slug)) {
        favoritesByUser[cu.username].add(slug);
        article.favoritesCount++;
      } else if (m === 'DELETE' && favoritesByUser[cu.username].has(slug)) {
        favoritesByUser[cu.username].delete(slug);
        article.favoritesCount--;
      }
      return send(res, 200, { article: formatArticle(article, cu) });
    }

    // GET /api/articles/:slug/comments
    const commentsMatch = p.match(/^\/api\/articles\/([^/]+)\/comments$/);
    if (m === 'GET' && commentsMatch) {
      const list = commentsBySlug[commentsMatch[1]] || [];
      return send(res, 200, { comments: list.map(c => formatComment(c, cu)) });
    }

    // POST /api/articles/:slug/comments
    if (m === 'POST' && commentsMatch) {
      if (!cu) return send(res, 401, { errors: { body: ['Unauthorized'] } });
      const slug = commentsMatch[1];
      if (!commentsBySlug[slug]) commentsBySlug[slug] = [];
      const newComment = { id: nextCommentId++, body: body.comment?.body || '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), authorUsername: cu.username };
      commentsBySlug[slug].push(newComment);
      return send(res, 200, { comment: formatComment(newComment, cu) });
    }

    // DELETE /api/articles/:slug/comments/:id
    const commentDeleteMatch = p.match(/^\/api\/articles\/([^/]+)\/comments\/(\d+)$/);
    if (m === 'DELETE' && commentDeleteMatch) {
      const slug = commentDeleteMatch[1];
      const id = parseInt(commentDeleteMatch[2]);
      if (commentsBySlug[slug]) commentsBySlug[slug] = commentsBySlug[slug].filter(c => c.id !== id);
      return send(res, 200, {});
    }

    // POST /api/users/login
    if (m === 'POST' && p === '/api/users/login') {
      const { email, password } = body.user || {};
      const user = users.find(u => u.email === email && u.password === password);
      if (!user) return send(res, 422, { errors: { 'email or password': ['is invalid'] } });
      return send(res, 200, { user: formatUser(user) });
    }

    // POST /api/users  (register)
    if (m === 'POST' && p === '/api/users') {
      const { username, email, password } = body.user || {};
      const errors = {};
      if (!username) errors.username = ["can't be blank"];
      if (!email)    errors.email    = ["can't be blank"];
      if (!password) errors.password = ["can't be blank"];
      if (users.find(u => u.email === email))       errors.email    = ['has already been taken'];
      if (users.find(u => u.username === username)) errors.username = ['has already been taken'];
      if (Object.keys(errors).length) return send(res, 422, { errors });
      const newUser = { email, password, username, bio: null, image: null };
      users.push(newUser);
      return send(res, 201, { user: formatUser(newUser) });
    }

    // GET /api/user
    if (m === 'GET' && p === '/api/user') {
      if (!cu) return send(res, 401, { errors: { body: ['Unauthorized'] } });
      return send(res, 200, { user: formatUser(cu) });
    }

    // PUT /api/user
    if (m === 'PUT' && p === '/api/user') {
      if (!cu) return send(res, 401, { errors: { body: ['Unauthorized'] } });
      Object.assign(cu, body.user || {});
      return send(res, 200, { user: formatUser(cu) });
    }

    // GET /api/profiles/:username
    const profileMatch = p.match(/^\/api\/profiles\/([^/]+)$/);
    if (m === 'GET' && profileMatch) {
      return send(res, 200, { profile: formatAuthor(profileMatch[1], cu) });
    }

    // POST/DELETE /api/profiles/:username/follow
    const followMatch = p.match(/^\/api\/profiles\/([^/]+)\/follow$/);
    if (followMatch) {
      if (!cu) return send(res, 401, { errors: { body: ['Unauthorized'] } });
      const target = followMatch[1];
      if (!followingByUser[cu.username]) followingByUser[cu.username] = new Set();
      if (m === 'POST')   followingByUser[cu.username].add(target);
      if (m === 'DELETE') followingByUser[cu.username].delete(target);
      return send(res, 200, { profile: formatAuthor(target, cu) });
    }

    send(res, 404, { errors: { body: ['Not found'] } });
  });
});

server.listen(PORT, () => {
  console.log(`\nMock Conduit API → http://localhost:${PORT}\n`);
  console.log('Test accounts:');
  SEED_USERS.forEach(u => console.log(`  ${u.email}  /  ${u.password}`));
  console.log('');
});
