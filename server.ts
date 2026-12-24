import 'dotenv/config';
import express, {type Request, type Response, type NextFunction} from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import {WebSocketServer, WebSocket} from 'ws';
import {fileURLToPath} from 'url';
import {
  REPORT_CATEGORIES,
  type ReportCategory,
  type FieldReport,
  type DriverLocationRecord,
  type FleetNotification,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'fleetsync_drivers_db.json');

fs.mkdirSync(UPLOADS_DIR, {recursive: true});

interface DriverAccountRecord {
  username: string;
  driverId: string;
  driverName: string;
  vehicleNumber: string;
  contact: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

interface PasswordResetRecord {
  id: string;
  username: string;
  contact: string;
  requestedAt: string;
}

interface StoredDb {
  drivers: Record<string, DriverAccountRecord>;
  reports: FieldReport[];
  locations: Record<string, DriverLocationRecord>;
  notifications: FleetNotification[];
  passwordResetRequests: PasswordResetRecord[];
}

interface ActiveSession {
  tokenHash: string;
  role: 'driver';
  username: string;
  driverId: string;
  driverName: string;
  vehicleNumber: string;
  contact: string;
  loginAt: string;
  expiresAt: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const sessions = new Map<string, ActiveSession>();

const EMPTY_DB: StoredDb = {
  drivers: {},
  reports: [],
  locations: {},
  notifications: [],
  passwordResetRequests: [],
};

function loadDb(): StoredDb {
  try {
    if (!fs.existsSync(DB_FILE)) return structuredClone(EMPTY_DB);
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredDb>;
    return {
      drivers: parsed.drivers && typeof parsed.drivers === 'object' ? parsed.drivers : {},
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      locations: parsed.locations && typeof parsed.locations === 'object' ? parsed.locations : {},
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      passwordResetRequests: Array.isArray(parsed.passwordResetRequests) ? parsed.passwordResetRequests : [],
    };
  } catch {
    return structuredClone(EMPTY_DB);
  }
}

let db: StoredDb = loadDb();

function saveDb(): void {
  const tmpFile = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), {encoding: 'utf8', mode: 0o600});
  fs.renameSync(tmpFile, DB_FILE);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function hashPassword(password: string, saltHex: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, Buffer.from(saltHex, 'hex'), 64, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

async function verifyPassword(password: string, saltHex: string, expectedHex: string): Promise<boolean> {
  const derived = await hashPassword(password, saltHex);
  const a = Buffer.from(derived, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidUsername(u: string): boolean {
  return /^[a-zA-Z0-9._@-]{3,40}$/.test(u);
}

function deriveDriverId(username: string): string {
  const digest = crypto.createHash('sha256').update(username.toLowerCase()).digest('hex').slice(0, 6).toUpperCase();
  return `DRV-${digest}`;
}

function generateReferenceNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `FS-${y}${m}${d}-${rand}`;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length >= 24 ? token : null;
}

function getSessionFromToken(token: string | null): ActiveSession | null {
  if (!token) return null;
  const key = hashToken(token);
  const sess = sessions.get(key);
  if (!sess) return null;
  if (Date.now() > sess.expiresAt) {
    sessions.delete(key);
    return null;
  }
  return sess;
}

function createSession(account: DriverAccountRecord): {token: string; session: ActiveSession} {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const session: ActiveSession = {
    tokenHash,
    role: 'driver',
    username: account.username,
    driverId: account.driverId,
    driverName: account.driverName,
    vehicleNumber: account.vehicleNumber,
    contact: account.contact,
    loginAt: new Date().toISOString(),
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
  sessions.set(tokenHash, session);
  return {token, session};
}

function publicSession(token: string, sess: ActiveSession) {
  return {
    token,
    role: sess.role,
    username: sess.username,
    driverId: sess.driverId,
    driverName: sess.driverName,
    vehicleNumber: sess.vehicleNumber,
    contact: sess.contact,
    accountStatus: 'Active' as const,
    loginAt: sess.loginAt,
  };
}

interface AuthedRequest extends Request {
  session?: ActiveSession;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = getSessionFromToken(extractBearerToken(req));
  if (!session) {
    res.status(401).json({error: 'Authentication required.'});
    return;
  }
  req.session = session;
  next();
}

function saveValidatedPhoto(dataUrl: string, originalName: string): {filename: string; originalName: string} | {error: string} {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    return {error: 'Only JPEG, PNG, or WebP images are supported.'};
  }
  const mime = match[1];
  const base64 = match[2];
  const buf = Buffer.from(base64, 'base64');
  const MAX_BYTES = 5 * 1024 * 1024;
  if (buf.length === 0 || buf.length > MAX_BYTES) {
    return {error: 'Photo attachment must be smaller than 5 MB.'};
  }
  const isJpeg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isWebp =
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP';

  let ext = '';
  if (mime === 'image/jpeg' && isJpeg) ext = '.jpg';
  else if (mime === 'image/png' && isPng) ext = '.png';
  else if (mime === 'image/webp' && isWebp) ext = '.webp';
  else return {error: 'Photo file content does not match the declared image type.'};

  const filename = `${crypto.randomUUID()}${ext}`;
  const target = path.resolve(UPLOADS_DIR, filename);
  if (!target.startsWith(UPLOADS_DIR + path.sep)) {
    return {error: 'Invalid upload path.'};
  }
  fs.writeFileSync(target, buf, {mode: 0o600});
  const safeOriginal = path.basename(sanitizeText(originalName, 120)) || `evidence${ext}`;
  return {filename, originalName: safeOriginal};
}

// WebSocket real-time hub for authenticated drivers
interface AuthedWs extends WebSocket {
  session?: ActiveSession;
}

const wsClients = new Set<AuthedWs>();

function broadcastToDriver(recipientUsername: string | 'ALL', payload: unknown): void {
  const msg = JSON.stringify(payload);
  for (const client of wsClients) {
    if (client.readyState !== WebSocket.OPEN || !client.session) continue;
    if (
      recipientUsername === 'ALL' ||
      client.session.username.toLowerCase() === recipientUsername.toLowerCase()
    ) {
      client.send(msg);
    }
  }
}

function addNotification(notif: Omit<FleetNotification, 'id' | 'createdAt' | 'readBy'>): FleetNotification {
  const entry: FleetNotification = {
    ...notif,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    readBy: [],
  };
  db.notifications.unshift(entry);
  if (db.notifications.length > 500) {
    db.notifications = db.notifications.slice(0, 500);
  }
  saveDb();
  broadcastToDriver(entry.recipientUsername, {type: 'notification:new', notification: entry});
  return entry;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '8mb'}));
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Create a new driver account in the app's own database
  app.post('/api/auth/signup', async (req, res) => {
    const driverName = sanitizeText(req.body?.driverName, 80);
    const username = sanitizeText(req.body?.username, 40);
    const vehicleNumber = sanitizeText(req.body?.vehicleNumber, 32).toUpperCase();
    const contact = sanitizeText(req.body?.contact, 120);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (driverName.length < 2) {
      res.status(400).json({error: 'Please enter your full name.'});
      return;
    }
    if (!isValidUsername(username)) {
      res.status(400).json({
        error: 'Username must be 3-40 characters using letters, numbers, dots, underscores, or hyphens.',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({error: 'Password must be between 6 and 128 characters.'});
      return;
    }

    const key = username.toLowerCase();
    if (db.drivers[key]) {
      res.status(409).json({error: 'That username is already registered in FleetSync Driver App.'});
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = await hashPassword(password, salt);
    const now = new Date().toISOString();

    const account: DriverAccountRecord = {
      username,
      driverId: deriveDriverId(username),
      driverName,
      vehicleNumber,
      contact,
      passwordSalt: salt,
      passwordHash,
      createdAt: now,
      updatedAt: now,
    };

    db.drivers[key] = account;
    saveDb();

    addNotification({
      recipientUsername: account.username,
      type: 'announcement',
      title: 'Welcome to FleetSync Driver App',
      message: `Your driver account (${account.driverId}) is active. You can submit field reports, attach photos, and share foreground GPS when on duty.`,
      relatedReportId: null,
      relatedRef: null,
    });

    const {token, session} = createSession(account);
    res.status(201).json({session: publicSession(token, session)});
  });

  // Authenticate strictly against the app's own driver database
  app.post('/api/auth/login', async (req, res) => {
    const username = sanitizeText(req.body?.username, 40);
    const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 128) : '';
    const vehicleNumber = sanitizeText(req.body?.vehicleNumber, 32).toUpperCase();

    if (!isValidUsername(username) || password.length === 0) {
      res.status(400).json({error: 'Please enter a valid username and password.'});
      return;
    }

    const key = username.toLowerCase();
    const account = db.drivers[key];
    if (!account) {
      res.status(401).json({error: 'Invalid username or password.'});
      return;
    }

    const valid = await verifyPassword(password, account.passwordSalt, account.passwordHash);
    if (!valid) {
      res.status(401).json({error: 'Invalid username or password.'});
      return;
    }

    if (vehicleNumber) {
      account.vehicleNumber = vehicleNumber;
      account.updatedAt = new Date().toISOString();
      saveDb();
    }

    const {token, session} = createSession(account);
    res.json({session: publicSession(token, session)});
  });

  // Uniform forgot-password request logging (no user enumeration)
  app.post('/api/auth/forgot-password', (req, res) => {
    const username = sanitizeText(req.body?.username, 40);
    const contact = sanitizeText(req.body?.contact, 120);
    if (!username || !contact) {
      res.status(400).json({error: 'Please enter your username and phone or email.'});
      return;
    }
    db.passwordResetRequests.unshift({
      id: crypto.randomUUID(),
      username,
      contact,
      requestedAt: new Date().toISOString(),
    });
    if (db.passwordResetRequests.length > 200) {
      db.passwordResetRequests = db.passwordResetRequests.slice(0, 200);
    }
    saveDb();
    res.json({
      ok: true,
      message: 'Your reset request has been saved. Please contact your fleet administrator for assistance.',
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    const sess = req.session!;
    const existing = db.locations[sess.username.toLowerCase()];
    if (existing) {
      existing.trackingStatus = 'Offline';
      existing.receivedAt = new Date().toISOString();
      saveDb();
    }
    sessions.delete(sess.tokenHash);
    res.json({ok: true});
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const sess = req.session!;
    res.json({
      session: {
        role: sess.role,
        username: sess.username,
        driverId: sess.driverId,
        driverName: sess.driverName,
        vehicleNumber: sess.vehicleNumber,
        contact: sess.contact,
        accountStatus: 'Active',
        loginAt: sess.loginAt,
      },
    });
  });

  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const sess = req.session!;
    const key = sess.username.toLowerCase();
    const account = db.drivers[key];
    if (!account) {
      res.status(404).json({error: 'Driver account not found.'});
      return;
    }
    const driverName = sanitizeText(req.body?.driverName, 80) || account.driverName;
    const vehicleNumber = sanitizeText(req.body?.vehicleNumber, 32).toUpperCase();
    const contact = sanitizeText(req.body?.contact, 120);

    account.driverName = driverName;
    account.vehicleNumber = vehicleNumber;
    account.contact = contact;
    account.updatedAt = new Date().toISOString();
    saveDb();

    sess.driverName = driverName;
    sess.vehicleNumber = vehicleNumber;
    sess.contact = contact;

    res.json({
      driverId: account.driverId,
      driverName: account.driverName,
      vehicleNumber: account.vehicleNumber,
      contact: account.contact,
    });
  });

  // Driver's own reports
  app.get('/api/reports', requireAuth, (req: AuthedRequest, res) => {
    const uname = req.session!.username.toLowerCase();
    const list = db.reports.filter((r) => r.driverUsername.toLowerCase() === uname);
    res.json({reports: list});
  });

  app.get('/api/reports/:id', requireAuth, (req: AuthedRequest, res) => {
    const report = db.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({error: 'Report not found.'});
      return;
    }
    if (report.driverUsername.toLowerCase() !== req.session!.username.toLowerCase()) {
      res.status(403).json({error: 'Access denied.'});
      return;
    }
    res.json({report});
  });

  app.post('/api/reports', requireAuth, (req: AuthedRequest, res) => {
    const sess = req.session!;
    const key = sess.username.toLowerCase();
    const vehicleNumber = sanitizeText(req.body?.vehicleNumber, 32).toUpperCase() || sess.vehicleNumber;
    const categoryRaw = sanitizeText(req.body?.category, 64);
    const title = sanitizeText(req.body?.title, 120);
    const description = sanitizeText(req.body?.description, 2000);

    if (!vehicleNumber) {
      res.status(400).json({error: 'Truck / Vehicle Number is required.'});
      return;
    }
    if (!(REPORT_CATEGORIES as readonly string[]).includes(categoryRaw)) {
      res.status(400).json({error: 'Please select a valid report category.'});
      return;
    }
    if (title.length < 3) {
      res.status(400).json({error: 'Please enter a report title (at least 3 characters).'});
      return;
    }
    if (description.length < 10) {
      res.status(400).json({error: 'Please provide a detailed description (at least 10 characters).'});
      return;
    }

    sess.vehicleNumber = vehicleNumber;
    if (db.drivers[key]) {
      db.drivers[key].vehicleNumber = vehicleNumber;
      db.drivers[key].updatedAt = new Date().toISOString();
    }

    let photoFilename: string | null = null;
    let photoOriginalName: string | null = null;
    if (req.body?.photoDataUrl) {
      if (typeof req.body.photoDataUrl !== 'string') {
        res.status(400).json({error: 'Invalid photo attachment format.'});
        return;
      }
      const saved = saveValidatedPhoto(req.body.photoDataUrl, req.body.photoOriginalName || 'photo.jpg');
      if ('error' in saved) {
        res.status(400).json({error: saved.error});
        return;
      }
      photoFilename = saved.filename;
      photoOriginalName = saved.originalName;
    }

    let location: FieldReport['location'] = null;
    if (req.body?.location && typeof req.body.location === 'object') {
      const lat = Number(req.body.location.latitude);
      const lng = Number(req.body.location.longitude);
      const acc = Number(req.body.location.accuracy);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        location = {
          latitude: lat,
          longitude: lng,
          accuracy: Number.isFinite(acc) && acc >= 0 ? Math.round(acc) : 0,
          timestamp: typeof req.body.location.timestamp === 'string' ? req.body.location.timestamp : new Date().toISOString(),
        };
      }
    }

    const now = new Date().toISOString();
    const report: FieldReport = {
      id: crypto.randomUUID(),
      referenceNumber: generateReferenceNumber(),
      driverUsername: sess.username,
      driverId: sess.driverId,
      driverName: sess.driverName,
      vehicleNumber,
      category: categoryRaw as ReportCategory,
      title,
      description,
      location,
      photoFilename,
      photoOriginalName,
      status: 'Pending',
      managementResponse: '',
      respondedBy: null,
      createdAt: now,
      updatedAt: now,
    };

    db.reports.unshift(report);
    saveDb();

    addNotification({
      recipientUsername: sess.username,
      type: 'report_received',
      title: `Report submitted (${report.referenceNumber})`,
      message: `Your ${report.category} report "${report.title}" has been saved to your FleetSync history.`,
      relatedReportId: report.id,
      relatedRef: report.referenceNumber,
    });

    res.status(201).json({report});
  });

  // Protected photo retrieval (owning driver only, strict path confinement)
  app.get('/api/uploads/:filename', requireAuth, (req: AuthedRequest, res) => {
    const rawName = path.basename(String(req.params.filename || ''));
    if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/i.test(rawName)) {
      res.status(400).json({error: 'Invalid filename.'});
      return;
    }
    const report = db.reports.find((r) => r.photoFilename === rawName);
    if (!report) {
      res.status(404).json({error: 'Attachment not found.'});
      return;
    }
    if (report.driverUsername.toLowerCase() !== req.session!.username.toLowerCase()) {
      res.status(403).json({error: 'Access denied.'});
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({error: 'Attachment file missing.'});
      return;
    }
    res.sendFile(resolved);
  });

  // GPS Location Tracking
  app.post('/api/location', requireAuth, (req: AuthedRequest, res) => {
    const sess = req.session!;
    const lat = Number(req.body?.latitude);
    const lng = Number(req.body?.longitude);
    const acc = Number(req.body?.accuracy);
    const vehicleNumber = sanitizeText(req.body?.vehicleNumber, 32).toUpperCase() || sess.vehicleNumber || 'UNASSIGNED';
    const trackingStatusRaw = sanitizeText(req.body?.trackingStatus, 16);
    const trackingStatus: DriverLocationRecord['trackingStatus'] =
      trackingStatusRaw === 'Paused' ? 'Paused' : trackingStatusRaw === 'Offline' ? 'Offline' : 'Active';

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({error: 'Valid GPS coordinates are required.'});
      return;
    }

    const record: DriverLocationRecord = {
      driverUsername: sess.username,
      driverId: sess.driverId,
      driverName: sess.driverName,
      vehicleNumber,
      latitude: lat,
      longitude: lng,
      accuracy: Number.isFinite(acc) && acc >= 0 ? Math.round(acc) : 0,
      timestamp: typeof req.body?.timestamp === 'string' ? req.body.timestamp : new Date().toISOString(),
      trackingStatus,
      receivedAt: new Date().toISOString(),
    };

    db.locations[sess.username.toLowerCase()] = record;
    saveDb();
    res.json({location: record});
  });

  app.post('/api/location/stop', requireAuth, (req: AuthedRequest, res) => {
    const existing = db.locations[req.session!.username.toLowerCase()];
    if (existing) {
      existing.trackingStatus = 'Offline';
      existing.receivedAt = new Date().toISOString();
      saveDb();
    }
    res.json({ok: true});
  });

  app.get('/api/locations', requireAuth, (req: AuthedRequest, res) => {
    const mine = db.locations[req.session!.username.toLowerCase()];
    res.json({locations: mine ? [mine] : []});
  });

  // Notifications
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    const uname = req.session!.username.toLowerCase();
    const list = db.notifications.filter(
      (n) => n.recipientUsername === 'ALL' || n.recipientUsername.toLowerCase() === uname
    );
    res.json({notifications: list});
  });

  app.post('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const uname = req.session!.username.toLowerCase();
    const notif = db.notifications.find((n) => n.id === req.params.id);
    if (!notif) {
      res.status(404).json({error: 'Notification not found.'});
      return;
    }
    if (!notif.readBy.includes(uname)) {
      notif.readBy.push(uname);
      saveDb();
    }
    res.json({ok: true});
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
    const uname = req.session!.username.toLowerCase();
    for (const notif of db.notifications) {
      const visible =
        notif.recipientUsername === 'ALL' || notif.recipientUsername.toLowerCase() === uname;
      if (visible && !notif.readBy.includes(uname)) {
        notif.readBy.push(uname);
      }
    }
    saveDb();
    res.json({ok: true});
  });

  // Frontend middleware
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({server, path: '/ws'});

  wss.on('connection', (socket: AuthedWs) => {
    const authTimeout = setTimeout(() => {
      if (!socket.session) {
        socket.close(4001, 'Auth timeout');
      }
    }, 10000);

    socket.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as {type?: string; token?: string};
        if (msg.type === 'auth' && typeof msg.token === 'string') {
          const sess = getSessionFromToken(msg.token);
          if (!sess) {
            socket.close(4003, 'Unauthorized');
            return;
          }
          clearTimeout(authTimeout);
          socket.session = sess;
          wsClients.add(socket);
          socket.send(JSON.stringify({type: 'auth:ok', role: sess.role}));
        }
      } catch {
        socket.close(4002, 'Invalid message');
      }
    });

    socket.on('close', () => {
      clearTimeout(authTimeout);
      wsClients.delete(socket);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`FleetSync Driver App server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FleetSync Driver App server:', err);
  process.exit(1);
});
