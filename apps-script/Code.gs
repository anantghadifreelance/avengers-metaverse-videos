/************************************************************
 * Avengers Metaverse: Social Media Content Factory
 * "Original AI superheroes, multiverse battles and future worlds"
 *   Instagram  @avengers_metaverse  (https://www.instagram.com/avengers_metaverse/)
 *   Facebook   https://www.facebook.com/Avengermetaverse
 *   YouTube    OFF (no YouTube upload of any kind)
 *
 * Cloned from the DailyBeatClips v14 factory (Buffered Agnes Admission
 * Architecture v12 + multi-key Agnes v12-mk + v14 SEO). Fully independent:
 * own Drive root folder, own GitHub repo, own AVM_* state/property keys.
 *
 * NICHE
 *  Original AI-generated 12-second 9:16 cinematic clips from an ORIGINAL
 *  fan-made universe: brand-new heroes and villains, multiverse battles,
 *  futuristic worlds and satisfying armor / energy effects.
 *  No Marvel, DC, Disney or other copyrighted characters, suits, logos or
 *  props. No real actors or celebrities. No copyrighted music. No text.
 *  Every caption carries AVM_DISCLAIMER (not affiliated with Marvel/Disney).
 *
 * ROUTES
 *  SLOTS 1-3: Agnes AI 12-second 9:16 master MP4
 *          + Instagram Reel   (18:10 / 19:10 / 20:10 IST)
 *          + Instagram Story  (same times)
 *          + Facebook Reel    (18:10 / 19:10 / 20:10 IST)
 *          + Facebook Story   (same times)
 *          (Threads is disabled: THREADS_ENABLED_DEFAULT=false.)
 *          (YouTube is disabled: YOUTUBE_UPLOAD_FROM_EXISTING_SLOTS=false,
 *           STANDALONE_YOUTUBE_ENABLED=false. The YouTube code paths are kept
 *           but never run, and the YouTube advanced service is not needed.)
 *
 * SCHEDULER
 *  One watchdog trigger (FACTORY_WATCHDOG, every 5 minutes) plus a daily
 *  maintenance trigger near 00:05 IST, both installed by SCHEDULE_FOREVER().
 *  Production (Agnes generation) runs from the start of the IST day, so all
 *  three clips are normally READY many hours before 18:10 IST.
 *
 * IMPORTANT
 *  - Never put secrets directly in this file.
 *  - Script Properties (see SETUP.md for the full list):
 *      GEMINI_API_KEY
 *      AGNES_API_KEYS       (comma / space / newline separated list)
 *      AGNES_API_KEY        (optional, legacy single key = key #1)
 *      AGNES_API_KEY_1 ... AGNES_API_KEY_10   (optional)
 *      META_ACCESS_TOKEN    (Facebook-Login user token with instagram_content_publish)
 *      IG_USER_ID           (Instagram business account ID of @avengers_metaverse)
 *      FACEBOOK_PAGE_ID     (Page ID of facebook.com/Avengermetaverse)
 *      FACEBOOK_PAGE_ACCESS_TOKEN
 *      INSTAGRAM_API_MODE   (FACEBOOK_LOGIN)
 *      GITHUB_TOKEN
 *      GITHUB_OWNER         (default anantghadifreelance)
 *      GITHUB_REPO          (default avengers-metaverse-videos)
 *      GITHUB_BRANCH        (default main)
 *      PUBLIC_VIDEO_URL_BASE (default derived from owner/repo/branch)
 *
 * MULTI-KEY AGNES BEHAVIOUR
 *  - Keys are de-duplicated. The legacy AGNES_API_KEY is always key #1.
 *  - startAgnesGeneration() stops key failover on queue-full because the
 *    queue may be shared; rate/auth errors can still fail over.
 *  - Queue backoff is bounded at 30 min; rate limit 15 min; auth/quota 6 h.
 *  - Each slot remembers the key that created its job (state.agnesKeyId)
 *    and polls with that same key.
 *  - Helpers: AGNES_KEYS_STATUS(), AGNES_KEYS_RESET_COOLDOWNS().
 *  - If the same Agnes keys are also used by the DailyBeatClips project,
 *    both projects draw on one provider quota (6 videos/day in total).
 ************************************************************/


/* =========================================================
 * GLOBAL CONFIGURATION
 * ========================================================= */

const OPERATING_MODE = 'AGNES_AI';
const DRY_RUN = false;

// Brand identity (non-secret).
const BRAND_NAME = 'Avengers Metaverse';
const BRAND_TAGLINE = 'Original AI superheroes, multiverse battles and future worlds';
const BRAND_INSTAGRAM_HANDLE = '@avengers_metaverse';
const BRAND_INSTAGRAM_URL = 'https://www.instagram.com/avengers_metaverse/';
const BRAND_YOUTUBE_HANDLE = ''; // YouTube is not used by this factory.
const BRAND_FACEBOOK_URL = 'https://www.facebook.com/Avengermetaverse';

// Shown in every Instagram / Facebook caption and description. The page is
// an original fan-made universe and must never present itself as official.
const AVM_DISCLAIMER = 'Original AI fan-made universe. Not affiliated with Marvel or Disney.';

// Drive IDs are optional hints. Left blank on purpose: the Drive repair
// path (getContentRootFolder_ / getDriveYearFolder_) finds the folders by
// name, or creates them, and saves the IDs to Script Properties
// (AVM_CONTENT_ROOT_FOLDER_ID / AVM_YEAR_2026_FOLDER_ID).
const CONTENT_ROOT_FOLDER_ID = '';
const YEAR_2026_FOLDER_ID = '';
const CONTENT_ROOT_FOLDER_NAME = 'AvengersMetaverse';
// Year sub-folder follows the current IST year (2026, 2027, ...).
const YEAR_FOLDER_NAME = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy');

// YouTube is OFF for this factory. Left blank so no channel check applies.
const YOUTUBE_CHANNEL_ID = '';
// 1 = Film & Animation (only used if YouTube is ever re-enabled).
const YOUTUBE_CATEGORY_ID = '1';

// GitHub video hosting defaults (non-secret). Script Properties
// GITHUB_OWNER / GITHUB_REPO / GITHUB_BRANCH / PUBLIC_VIDEO_URL_BASE override.
const DEFAULT_GITHUB_OWNER = 'anantghadifreelance';
const DEFAULT_GITHUB_REPO = 'avengers-metaverse-videos';
const DEFAULT_GITHUB_BRANCH = 'main';

const TIMEZONE = 'Asia/Kolkata';


/* =========================================================
 * DAILY SLOT TIMES
 * ========================================================= */

/*
 * GENERATION SLOT TARGETS (IST).
 * Production does not wait for these: the watchdog's production worker
 * starts Agnes jobs from the beginning of the IST day (00:00), one new
 * submission per tick per usable key, so clips are READY well before the
 * first 18:10 publish. These targets only feed diagnostics (TEST_SCHEDULER)
 * and the unused YouTube fallback. Generation is "due" SLOT_LEAD_MINUTES
 * before each target (15 h), i.e. from about 03:10 / 04:10 / 05:10 IST.
 */
const SLOT_1_HOUR = 18;
const SLOT_1_MINUTE = 10;

const SLOT_2_HOUR = 19;
const SLOT_2_MINUTE = 10;

const SLOT_3_HOUR = 20;
const SLOT_3_MINUTE = 10;

/* Generation STARTS this many minutes before the publish window. */
const SLOT_LEAD_MINUTES = 900;

/* A publish within this many minutes after the window is still on-time. */
const PUBLISH_GRACE_MINUTES = 150;

/* Minimum lead the platforms need before a scheduled timestamp. */
const PUBLISH_MIN_LEAD_MINUTES = 12;


/* =========================================================
 * SCHEDULER
 * ========================================================= */

const WATCHDOG_MINUTES = 5; // v14: 1-min watchdog exhausted the 90-min daily trigger quota
const SLOT_GRACE_MINUTES = 180;
const MAX_SLOT_RETRIES_PER_DAY = 120;

// Agnes rate limits are provider-side and should not permanently fail a slot.
const AGNES_RATE_LIMIT_RETRY_MINUTES = 1;

// Agnes video queue saturation is temporary. Never consume the normal
// per-slot retry budget for this provider-side condition.
const AGNES_QUEUE_RETRY_MINUTES = 5;

// Growth / publishing controls.
// YouTube is fully OFF for Avengers Metaverse.
const YOUTUBE_SCHEDULE_ENABLED = false;

// YouTube is now published once per day from a dedicated fourth pipeline.
// Existing three slots continue generating and publishing to their other
// configured destinations, but they no longer upload to YouTube.
const YOUTUBE_UPLOAD_FROM_EXISTING_SLOTS = false;
const STANDALONE_YOUTUBE_ENABLED = false; // YouTube is OFF for Avengers Metaverse
const STANDALONE_YOUTUBE_SLOT = 4;
const STANDALONE_YOUTUBE_POST_HOUR = 8;
const STANDALONE_YOUTUBE_POST_MINUTE = 0;
const STANDALONE_YOUTUBE_IDEA_RETRY_MINUTES = 15;
const STANDALONE_YOUTUBE_IDEA_BUDGET_MS = 90000;

const FACEBOOK_ENABLED_DEFAULT = true;
const FORCE_FACEBOOK_DISABLED = false;
const FACEBOOK_STORY_ENABLED_DEFAULT = true;
const ALLOW_LIVE_TEST_POSTS = false;
// Threads is OFF for Avengers Metaverse. Set Script Property THREADS_ENABLED=true
// (plus THREADS_USER_ID / THREADS_ACCESS_TOKEN) only if you add Threads later.
const THREADS_ENABLED_DEFAULT = false;

// Threads long-lived user tokens are valid for 60 days. The factory uses
// the existing 5-minute watchdog to keep the token alive automatically.
const THREADS_TOKEN_LIFETIME_DAYS = 60;
const THREADS_TOKEN_REFRESH_LEAD_DAYS = 7;
const THREADS_TOKEN_MIN_REFRESH_AGE_HOURS = 24;
const THREADS_TOKEN_CHECK_INTERVAL_HOURS = 12;
const INSTAGRAM_ENABLED_DEFAULT = true;
const INSTAGRAM_STORY_ENABLED_DEFAULT = true;
const ENABLE_ANALYTICS_LEARNING = true;

const INSTAGRAM_CAPTION_MAX = 2200;
const FACEBOOK_CAPTION_MAX = 63206;
const THREADS_TEXT_MAX = 500;
const YOUTUBE_TITLE_MAX = 100;
const YOUTUBE_DESCRIPTION_MAX_BYTES = 5000;
const YOUTUBE_TAGS_MAX_BYTES = 500;

/*
 * Platform-specific publishing times (IST).
 * Instagram Reels (and the Story derived from each Reel) are kept strictly
 * inside the 18:10-20:10 IST window (inclusive). Facebook Reels and Stories
 * use the same three times and are pinned to them (no analytics override).
 * YouTube / Threads values are kept only for completeness; both are off.
 */
const INSTAGRAM_WINDOW_START = '18:10';
const INSTAGRAM_WINDOW_END = '20:10';

const FALLBACK_PUBLISH_TIMES = {
  1: { youtube: '18:10', instagram: '18:10', facebook: '18:10', threads: '18:10' },
  2: { youtube: '19:10', instagram: '19:10', facebook: '19:10', threads: '19:10' },
  3: { youtube: '20:10', instagram: '20:10', facebook: '20:10', threads: '20:10' }
};

/*
 * Instagram posting mode.
 *   'REEL'  — publish one normal Reel (default, recommended)
 *   'TRIAL' — publish as a Trial Reel only (non-followers first)
 *   'BOTH'  — legacy: publishes the same video twice (not recommended)
 */
const INSTAGRAM_POST_MODE = 'REEL';
const INSTAGRAM_TRIAL_ENABLED = false;
const POST_STORY_FROM_REEL = true;

/* Soft daily guard so the account never approaches Meta's publishing throttle. */
const INSTAGRAM_MAX_PUBLISH_PER_DAY = 8;
const INSTAGRAM_PUBLISH_COUNT_KEY = 'AVM_IG_PUBLISH_COUNT';

const RECENT_CONTENT_HISTORY_KEY = 'AVM_CONTENT_HISTORY';
const TIME_PERFORMANCE_KEY = 'AVM_TIME_PERFORMANCE';


/* =========================================================
 * AI CONFIGURATION
 * ========================================================= */

const GEMINI_TEXT_MODEL = 'gemini-3.6-flash';

const AGNES_BASE_URL = 'https://apihub.agnes-ai.com/v1';
const AGNES_MODEL = 'agnes-video-2.5-flash';

/*
 * IMPORTANT: Agnes expects `seconds` to be a STRING ("12", not 12).
 */
const AGNES_SECONDS = '12';


/* =========================================================
 * META / INSTAGRAM
 * ========================================================= */

const GRAPH_API_VERSION = 'v26.0';

// Instagram publishing auth path.
const INSTAGRAM_API_MODE = 'FACEBOOK_LOGIN'; // token comes from Facebook Login (graph.facebook.com)

const INSTAGRAM_TRIAL_GRADUATION = 'SS_PERFORMANCE';


/* =========================================================
 * RETRY / POLLING
 * ========================================================= */

const MAX_RETRIES = 3;
const INSTAGRAM_MIN_CALL_INTERVAL_MS = 2500;
const INSTAGRAM_AUTH_COOLDOWN_MINUTES = 60;
const INSTAGRAM_RATE_LIMIT_COOLDOWN_MINUTES = 30;

const AGNES_POLL_SECONDS = 5;
const AGNES_POLL_ATTEMPTS_PER_RUN = 1;


/* =========================================================
 * GITHUB
 * ========================================================= */

const MAX_GITHUB_FILE_BYTES = 35 * 1024 * 1024;


/* =========================================================
 * SCRIPT PROPERTY KEYS
 * ========================================================= */

const P = {
  GEMINI_API_KEY: 'GEMINI_API_KEY',
  AGNES_API_KEY: 'AGNES_API_KEY',
  AGNES_API_KEYS: 'AGNES_API_KEYS',
  AGNES_BASE_URL: 'AGNES_BASE_URL',
  AGNES_MODEL: 'AGNES_MODEL',
  META_ACCESS_TOKEN: 'META_ACCESS_TOKEN',
  IG_USER_ID: 'IG_USER_ID',
  GRAPH_API_VERSION: 'GRAPH_API_VERSION',
  INSTAGRAM_API_MODE: 'INSTAGRAM_API_MODE',
  GITHUB_TOKEN: 'GITHUB_TOKEN',
  GITHUB_OWNER: 'GITHUB_OWNER',
  GITHUB_REPO: 'GITHUB_REPO',
  GITHUB_BRANCH: 'GITHUB_BRANCH',
  PUBLIC_VIDEO_URL_BASE: 'PUBLIC_VIDEO_URL_BASE',
  OPERATING_MODE: 'OPERATING_MODE',
  CONTENT_ROOT_FOLDER_ID: 'AVM_CONTENT_ROOT_FOLDER_ID',
  YEAR_2026_FOLDER_ID: 'AVM_YEAR_2026_FOLDER_ID',
  YOUTUBE_PLAYLIST_ID: 'YOUTUBE_PLAYLIST_ID',
  SCHEDULER_VERSION: 'AVM_SCHEDULER_VERSION',
  SCHEDULER_INSTALLED_AT: 'AVM_SCHEDULER_INSTALLED_AT',
  INSTAGRAM_PAUSED_UNTIL: 'AVM_INSTAGRAM_PAUSED_UNTIL',
  INSTAGRAM_LAST_CALL_AT: 'AVM_INSTAGRAM_LAST_CALL_AT',
  FACEBOOK_ENABLED: 'FACEBOOK_ENABLED',
  FACEBOOK_PAGE_ID: 'FACEBOOK_PAGE_ID',
  FACEBOOK_PAGE_ACCESS_TOKEN: 'FACEBOOK_PAGE_ACCESS_TOKEN',
  FACEBOOK_STORY_ENABLED: 'FACEBOOK_STORY_ENABLED',
  THREADS_ENABLED: 'THREADS_ENABLED',
  THREADS_USER_ID: 'THREADS_USER_ID',
  THREADS_ACCESS_TOKEN: 'THREADS_ACCESS_TOKEN',
  THREADS_TOKEN_EXPIRES_AT: 'AVM_THREADS_TOKEN_EXPIRES_AT',
  THREADS_TOKEN_LAST_REFRESH_AT: 'AVM_THREADS_TOKEN_LAST_REFRESH_AT',
  THREADS_TOKEN_NEXT_CHECK_AT: 'AVM_THREADS_TOKEN_NEXT_CHECK_AT',
  THREADS_TOKEN_REFRESH_STATUS: 'AVM_THREADS_TOKEN_REFRESH_STATUS',
  INSTAGRAM_ENABLED: 'INSTAGRAM_ENABLED',
  YOUTUBE_SCHEDULE_ENABLED: 'YOUTUBE_SCHEDULE_ENABLED',
  ENABLE_ANALYTICS_LEARNING: 'ENABLE_ANALYTICS_LEARNING',
  CONTENT_HISTORY: RECENT_CONTENT_HISTORY_KEY,
  TIME_PERFORMANCE: TIME_PERFORMANCE_KEY
};

const STATE_PREFIX = 'AVM_STATE_';
const IDEAS_PREFIX = 'AVM_IDEAS_';
const RECENT_CONCEPTS_KEY = 'AVM_RECENT_CONCEPTS';


/* =========================================================
 * LOGGING
 * ========================================================= */

/* =========================================================
 * GLOBAL LOGGING STATE — ARCHITECTURE 13-OPT
 * ========================================================= */

// Buffered log entries for the current execution.
var __LOG_BUF = [];

// Prevent recursive or overlapping flushes within this execution.
var __LOG_FLUSHING = false;

// Buffer normal logs until the watchdog finishes.
var __LOG_DEFER = false;

/*
 * Logging goes to a Drive text file, not Script Properties.
 * Existing LOG_* properties are removed by CLEANUP_OLD_PROPERTIES().
 */
function logFile_() {
  const folder = getDriveYearFolder_();
  const name = 'avm-factory-log-' + getISTDate() + '.txt';
  const it = folder.getFilesByName(name);
  return it.hasNext() ? it.next() : folder.createFile(name, '', MimeType.PLAIN_TEXT);
}

function log(level, message, context) {
  const line =
    '[' + new Date().toISOString() + '] [' + level + '] ' +
    (context ? '[' + context + '] ' : '') + message;

  console.log(line);
  __LOG_BUF.push(line);

  if (__LOG_FLUSHING) return;
  if (!__LOG_DEFER || level === 'ERROR' || level === 'WARN' || __LOG_BUF.length >= 40) {
    flushLogs_();
  }
}
/* =========================================================
 * TIME HELPERS
 * ========================================================= */

function getISTDate() {
  return Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
}

function nowISTMinutes() {
  const s = Utilities.formatDate(new Date(), TIMEZONE, 'HH:mm');
  return Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
}

function slotTargetMinutes(slot) {
  if (slot === 1) return SLOT_1_HOUR * 60 + SLOT_1_MINUTE;
  if (slot === 2) return SLOT_2_HOUR * 60 + SLOT_2_MINUTE;
  return SLOT_3_HOUR * 60 + SLOT_3_MINUTE;
}

function slotDue_(slot) {
  return nowISTMinutes() >= (slotTargetMinutes(slot) - SLOT_LEAD_MINUTES);
}

function slotPassed_(slot) {
  // Clamped to the end of the IST day.
  const limit = Math.min(slotTargetMinutes(slot) + SLOT_GRACE_MINUTES, 1439);
  return nowISTMinutes() > limit;
}


/* =========================================================
 * CONFIGURATION
 * ========================================================= */

function loadConfig() {

  const props = PropertiesService.getScriptProperties();

  const cfg = {

    geminiKey: String(props.getProperty(P.GEMINI_API_KEY) || '').trim(),

    // Overwritten below with the first key of the multi-key pool.
    agnesKey: String(props.getProperty(P.AGNES_API_KEY) || '').trim(),

    agnesBaseUrl: String(props.getProperty(P.AGNES_BASE_URL) || AGNES_BASE_URL).trim().replace(/\/$/, ''),

    agnesModel: String(props.getProperty(P.AGNES_MODEL) || AGNES_MODEL).trim(),

    metaToken: String(props.getProperty(P.META_ACCESS_TOKEN) || '').trim(),

    igUserId: String(props.getProperty(P.IG_USER_ID) || '').trim(),

    graphVersion: String(props.getProperty(P.GRAPH_API_VERSION) || GRAPH_API_VERSION).trim(),

    instagramApiMode: INSTAGRAM_API_MODE,

    githubToken: String(props.getProperty(P.GITHUB_TOKEN) || '').trim(),

    githubOwner: String(props.getProperty(P.GITHUB_OWNER) || DEFAULT_GITHUB_OWNER).trim(),

    githubRepo: String(props.getProperty(P.GITHUB_REPO) || DEFAULT_GITHUB_REPO).trim(),

    githubBranch: String(props.getProperty(P.GITHUB_BRANCH) || DEFAULT_GITHUB_BRANCH).trim(),

    // Filled below from PUBLIC_VIDEO_URL_BASE or derived from owner/repo/branch.
    publicVideoBase: String(props.getProperty(P.PUBLIC_VIDEO_URL_BASE) || '').trim(),

    mode: String(props.getProperty(P.OPERATING_MODE) || OPERATING_MODE).trim(),

    contentRootFolderId: String(props.getProperty(P.CONTENT_ROOT_FOLDER_ID) || '').trim(),

    year2026FolderId: String(props.getProperty(P.YEAR_2026_FOLDER_ID) || '').trim(),

    youtubePlaylistId: String(props.getProperty(P.YOUTUBE_PLAYLIST_ID) || '').trim(),

    instagramEnabled:
      String(props.getProperty(P.INSTAGRAM_ENABLED) || String(INSTAGRAM_ENABLED_DEFAULT)).toLowerCase() === 'true',

    facebookEnabled:
      FORCE_FACEBOOK_DISABLED ? false :
      String(props.getProperty(P.FACEBOOK_ENABLED) || String(FACEBOOK_ENABLED_DEFAULT)).toLowerCase() === 'true',

    facebookPageId: String(props.getProperty(P.FACEBOOK_PAGE_ID) || '').trim(),

    facebookPageAccessToken: String(props.getProperty(P.FACEBOOK_PAGE_ACCESS_TOKEN) || '').trim(),

    facebookStoryEnabled:
      FORCE_FACEBOOK_DISABLED ? false :
      String(props.getProperty(P.FACEBOOK_STORY_ENABLED) || String(FACEBOOK_STORY_ENABLED_DEFAULT)).toLowerCase() === 'true',

    threadsEnabled:
      String(props.getProperty(P.THREADS_ENABLED) || String(THREADS_ENABLED_DEFAULT)).toLowerCase() === 'true',

    threadsUserId: String(props.getProperty(P.THREADS_USER_ID) || '').trim(),

    threadsAccessToken: String(props.getProperty(P.THREADS_ACCESS_TOKEN) || '').trim(),

    youtubeScheduleEnabled:
      String(props.getProperty(P.YOUTUBE_SCHEDULE_ENABLED) || String(YOUTUBE_SCHEDULE_ENABLED)).toLowerCase() === 'true',

    analyticsLearningEnabled:
      String(props.getProperty(P.ENABLE_ANALYTICS_LEARNING) || String(ENABLE_ANALYTICS_LEARNING)).toLowerCase() === 'true'
  };

  // Multi-key Agnes pool. cfg.agnesKey stays populated (first key) so any
  // code that still reads it keeps working.
  cfg.agnesKeys = loadAgnesKeys_();
  cfg.agnesKey = cfg.agnesKeys.length ? cfg.agnesKeys[0].key : '';

  if (!cfg.publicVideoBase) {
    cfg.publicVideoBase = defaultPublicVideoBase_(cfg.githubOwner, cfg.githubRepo, cfg.githubBranch);
  }

  if (cfg.publicVideoBase && !cfg.publicVideoBase.endsWith('/')) {
    cfg.publicVideoBase += '/';
  }

  return cfg;
}


/* Raw GitHub URL base for the videos/ folder of owner/repo@branch. */
function defaultPublicVideoBase_(owner, repo, branch) {
  owner = String(owner || '').trim();
  repo = String(repo || '').trim();
  branch = String(branch || DEFAULT_GITHUB_BRANCH).trim();
  if (!owner || !repo) return '';
  return 'https://raw.githubusercontent.com/' + owner + '/' + repo + '/' + branch + '/videos/';
}


function validateConfiguration(cfg) {
  const missing = [];

  if (!cfg.geminiKey) missing.push(P.GEMINI_API_KEY);
  if (!DRY_RUN && !cfg.agnesKey) missing.push(P.AGNES_API_KEY + ' / ' + P.AGNES_API_KEYS);
  if (!DRY_RUN && !cfg.githubToken) missing.push(P.GITHUB_TOKEN);
  if (!DRY_RUN && !cfg.githubOwner) missing.push(P.GITHUB_OWNER);
  if (!DRY_RUN && !cfg.githubRepo) missing.push(P.GITHUB_REPO);

  if (cfg.instagramEnabled) {
    if (!cfg.metaToken) missing.push(P.META_ACCESS_TOKEN);
    if (!cfg.igUserId) missing.push(P.IG_USER_ID);
  }

  if (cfg.facebookEnabled) {
    if (!cfg.facebookPageId) missing.push(P.FACEBOOK_PAGE_ID);
    if (!cfg.facebookPageAccessToken) missing.push(P.FACEBOOK_PAGE_ACCESS_TOKEN);
  }

  // Threads props are only required when Threads is explicitly enabled
  // (default is OFF for Avengers Metaverse).
  if (cfg.threadsEnabled) {
    if (!cfg.threadsUserId) missing.push(P.THREADS_USER_ID);
    if (!cfg.threadsAccessToken) missing.push(P.THREADS_ACCESS_TOKEN);
  }

  if (cfg.mode !== 'AGNES_AI') {
    throw new Error('OPERATING_MODE must be AGNES_AI.');
  }

  if (missing.length) {
    throw new Error('Missing config: ' + missing.join(', '));
  }

  return cfg;
}


/* =========================================================
 * GENERIC HTTP
 * ========================================================= */

function apiFetch(url, options, serviceName) {

  options = options || {};
  options.muteHttpExceptions = true;

  let r;

  try {
    r = UrlFetchApp.fetch(url, options);
  } catch (e) {
    e.retryable = true;
    throw new Error(serviceName + ' network error: ' + e.message);
  }

  const code = r.getResponseCode();
  const body = r.getContentText();

  if (code >= 200 && code < 300) {

    let json = null;

    try {
      json = JSON.parse(body);
    } catch (e) {
      // Some successful APIs return non-JSON.
    }

    return { code: code, text: body, json: json, headers: r.getHeaders() };
  }

  const err = new Error(serviceName + ' HTTP ' + code + ': ' + body.slice(0, 1500));

  err.status = code;
  err.retryable = [408, 425, 429, 500, 502, 503, 504].indexOf(code) >= 0;

  throw err;
}


function withRetry(fn) {

  for (let i = 0; ; i++) {

    try {
      return fn();
    } catch (e) {

      if (!e.retryable || i >= MAX_RETRIES) {
        throw e;
      }

      Utilities.sleep(Math.min(1500 * Math.pow(2, i), 15000));
    }
  }
}


/* =========================================================
 * GEMINI
 * ========================================================= */

function parseJSON_(text) {

  const c = String(text || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  try {
    return JSON.parse(c);
  } catch (e) {}

  const a = c.indexOf('{');
  const b = c.lastIndexOf('}');

  if (a >= 0 && b > a) {
    try {
      return JSON.parse(c.slice(a, b + 1));
    } catch (e) {}
  }

  throw new Error('Gemini JSON parse failed.');
}


function geminiText(prompt, cfg, opts) {
  opts = opts || {};

  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(GEMINI_TEXT_MODEL) +
    ':generateContent?key=' +
    encodeURIComponent(cfg.geminiKey);

  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: opts.temperature != null ? opts.temperature : 0.8,
      maxOutputTokens: opts.maxOutputTokens || 8192,
      responseMimeType: 'application/json'
    }
  };

  const r = withRetry(
    () => apiFetch(
      url,
      { method: 'post', contentType: 'application/json', payload: JSON.stringify(payload) },
      'Gemini'
    )
  );

  const cand = r.json && r.json.candidates && r.json.candidates[0];
  const parts = (cand && cand.content && cand.content.parts) || [];
  const p = parts.find(x => typeof x.text === 'string');

  if (!p) {
    throw new Error('Gemini returned no text. finishReason=' + (cand && cand.finishReason || 'unknown'));
  }
  if (cand && cand.finishReason === 'MAX_TOKENS') {
    throw new Error('Gemini output truncated (MAX_TOKENS).');
  }

  return p.text;
}
/* =========================================================
 * CONTENT SAFETY / SANITIZATION
 * ========================================================= */

const FORBIDDEN = [
  'destruction', 'crushing', 'smashing', 'flattening', 'slamming', 'sinking',
  'breaking', 'flooding', 'explosions', 'collisions', 'burns', 'destroys', 'crushes'
];

const FORBIDDEN_REPLACEMENTS = {
  destruction: 'transformation',
  crushing: 'pressing',
  smashing: 'pressing',
  flattening: 'smoothing',
  slamming: 'closing',
  sinking: 'settling',
  breaking: 'separating',
  flooding: 'filling',
  explosions: 'bursts of light',
  collisions: 'contacts',
  burns: 'warms',
  destroys: 'reshapes',
  crushes: 'presses'
};

function sanitizeText(text) {

  let out = String(text || '');

  FORBIDDEN.forEach(w => {
    out = out.replace(
      new RegExp('\\b' + w + '\\b', 'gi'),
      FORBIDDEN_REPLACEMENTS[w] || 'gently arranged'
    );
  });

  return out;
}

/*
 * Sanitisation is applied to GENERATION PROMPTS only, so finished titles,
 * descriptions and captions are never rewritten.
 */
function safeIdea_(idea) {

  idea = idea || {};

  if (idea.videoPrompt) idea.videoPrompt = sanitizeText(idea.videoPrompt);
  if (idea.imagePrompt) idea.imagePrompt = sanitizeText(idea.imagePrompt);

  return idea;
}


/* =========================================================
 * IDEA NORMALIZATION
 * ========================================================= */

/* =========================================================
 * MULTILINGUAL SEO / GEO / AEO
 *
 * Generate one localized search phrase + one natural search query per
 * supported text language. These are metadata/search signals, not 37
 * translations to be pasted into one public caption.
 * ========================================================= */

const MULTILINGUAL_SEO_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'Hindi' },
  { code: 'bn', name: 'Bengali' },
  { code: 'ta', name: 'Tamil' },
  { code: 'te', name: 'Telugu' },
  { code: 'mr', name: 'Marathi' },
  { code: 'gu', name: 'Gujarati' },
  { code: 'kn', name: 'Kannada' },
  { code: 'ml', name: 'Malayalam' },
  { code: 'pa', name: 'Punjabi' },
  { code: 'ur', name: 'Urdu' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'it', name: 'Italian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'nl', name: 'Dutch' },
  { code: 'ru', name: 'Russian' },
  { code: 'pl', name: 'Polish' },
  { code: 'tr', name: 'Turkish' },
  { code: 'ar', name: 'Arabic' },
  { code: 'he', name: 'Hebrew' },
  { code: 'el', name: 'Greek' },
  { code: 'sv', name: 'Swedish' },
  { code: 'no', name: 'Norwegian' },
  { code: 'da', name: 'Danish' },
  { code: 'fi', name: 'Finnish' },
  { code: 'cs', name: 'Czech' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'zh-CN', name: 'Chinese (Simplified)' },
  { code: 'zh-TW', name: 'Chinese (Traditional)' },
  { code: 'id', name: 'Indonesian' },
  { code: 'ms', name: 'Malay' },
  { code: 'fil', name: 'Filipino' },
  { code: 'th', name: 'Thai' },
  { code: 'vi', name: 'Vietnamese' }
];

// Meta AI Reels voice dubbing/lip-sync language coverage supplied by the user.
const META_REELS_AUDIO_LANGUAGE_CODES = [
  'en','hi','bn','ta','te','mr','kn','es','pt','fr','de','it','ja','ko'
];

// India first, then the wider global audience.
const SEO_GEO_TARGET_MARKETS = [
  'India', 'United States', 'United Kingdom', 'United Arab Emirates', 'Bangladesh',
  'Indonesia', 'Philippines', 'Brazil', 'Mexico', 'Nepal'
];

function normalizeMultilingualSEO_(source) {
  source = source && typeof source === 'object' ? source : {};
  const out = {};
  MULTILINGUAL_SEO_LANGUAGES.forEach(function (lang) {
    const item = source[lang.code] || {};
    const keyword = String(item.keyword || '').trim().slice(0, 100);
    const query = String(item.query || '').trim().slice(0, 140);
    if (keyword || query) out[lang.code] = { keyword: keyword, query: query };
  });
  return out;
}

function getMultilingualYouTubeTagCandidates_(idea) {
  const packs = normalizeMultilingualSEO_(idea && idea.multilingualSEO);
  const available = MULTILINGUAL_SEO_LANGUAGES.filter(function (lang) {
    return packs[lang.code] && packs[lang.code].keyword;
  });
  if (!available.length) return [];

  // YouTube allows only 500 UTF-8 bytes for all tags. Rotate a compact
  // locale subset by slot/day so repeated daily posts broaden language
  // coverage without stuffing one video's tag field.
  const limit = 12;
  const day = new Date().getDate();
  const slot = Math.max(1, Number(idea && idea.slot || 1));
  const start = ((day - 1) * 3 + (slot - 1) * limit) % available.length;
  const out = [];
  for (let i = 0; i < Math.min(limit, available.length); i++) {
    const lang = available[(start + i) % available.length];
    out.push(packs[lang.code].keyword);
  }
  return out;
}

function multilingualSEOStatus_(idea) {
  const packs = normalizeMultilingualSEO_(idea && idea.multilingualSEO);
  const covered = Object.keys(packs);
  return {
    supportedTextLanguages: MULTILINGUAL_SEO_LANGUAGES.length,
    generatedLanguagePacks: covered.length,
    missingLanguageCodes: MULTILINGUAL_SEO_LANGUAGES.map(x => x.code).filter(x => !packs[x]),
    reelsAudioLanguageCodes: META_REELS_AUDIO_LANGUAGE_CODES.slice(),
    geoTargetMarkets: SEO_GEO_TARGET_MARKETS.slice()
  };
}

/*
 * Hook patterns for the original superhero universe. Pattern KEYS are
 * unchanged from the original architecture (state / analytics
 * compatibility); triggers, phrases and templates are rewritten.
 */
const HOOK_MATRIX = {
  SCALE_SHOCK: {
    trigger: 'scale surprise',
    phrase: 'Look how big',
    templates: [
      'This hero is taller than the whole city skyline.',
      'Watch how far this portal actually opens.',
      'The power level keeps rising every single second.'
    ]
  },
  MYSTERY: {
    trigger: 'curiosity',
    phrase: 'Wait for it',
    templates: [
      'Wait for the last second.',
      'Something steps out of the portal at the very end.',
      'Nobody expected what was inside this armor.'
    ]
  },
  CHALLENGE: {
    trigger: 'participation',
    phrase: 'Who wins?',
    templates: [
      'Who wins this one? Comment your pick.',
      'Spot the exact moment the armor locks in.',
      'Name this hero\'s power before the clip ends.'
    ]
  },
  TRANSFORMATION: {
    trigger: 'completion',
    phrase: 'Watch the change',
    templates: [
      'Watch an ordinary pilot become a full-armor hero.',
      'One pulse of energy and the whole suit assembles.',
      'This city rebuilds itself in twelve seconds.'
    ]
  },
  DETAIL: {
    trigger: 'discovery',
    phrase: 'Look closely',
    templates: [
      'Look closely at the visor right before the blast.',
      'One tiny glow gives away the villain\'s plan.',
      'Watch the energy core, not the hero.'
    ]
  },
  PREDICTION: {
    trigger: 'prediction',
    phrase: 'What happens next?',
    templates: [
      'Which dimension do you think opens next?',
      'Guess who comes through the portal.',
      'Hero or villain: what do you think happens next?'
    ]
  },
  MECHANISM: {
    trigger: 'how it works',
    phrase: 'Watch this',
    templates: [
      'Every plate of this armor snaps in on its own.',
      'Watch the energy flow from the core to the hands.',
      'This portal opens one ring at a time.'
    ]
  },
  LOOP: {
    trigger: 'completion and replay',
    phrase: 'Watch it loop',
    templates: [
      'This loop never ends. Watch it twice.',
      'The last frame opens the portal all over again.',
      'Watch the final strike line up with the first frame.'
    ]
  }
};

function chooseHookPattern_(slot, idea) {
  const patterns = ['SCALE_SHOCK','MYSTERY','CHALLENGE','TRANSFORMATION','DETAIL','PREDICTION','MECHANISM','LOOP'];
  const idx = ((Number(slot) - 1) + Math.floor(new Date().getDate() / 1)) % patterns.length;
  return patterns[idx];
}

function buildHookPackage_(idea, slot) {
  const subject = String(idea.concept || 'original AI hero').replace(/^(a|an|the)\s+/i, '').trim();
  let pattern = String(idea.hookPattern || '').toUpperCase();
  if (!HOOK_MATRIX[pattern]) pattern = chooseHookPattern_(slot, idea);
  const m = HOOK_MATRIX[pattern];
  const n = Math.abs((String(idea.concept || '').length + Number(slot || 1))) % m.templates.length;
  let text = m.templates[n].replace(/\{subject\}/g, subject);
  if (text.length > 120) text = text.slice(0, 117).replace(/\s+$/, '') + '...';
  return {
    hookPattern: pattern,
    hookText: text,
    hookVisual: String(idea.visualHook || 'In the first second the hero\'s energy core ignites and the scene reacts.'),
    psychologicalTrigger: m.trigger,
    powerPhrase: m.phrase,
    curiosityGap: String(idea.curiosityGap || 'The viewer wants to see what happens when the power peaks.'),
    engagementPrompt: String(idea.engagementPrompt || 'Hero or villain: who would you follow? Comment below.'),
    payoff: String(idea.visualPayoff || 'One cinematic power moment at full scale.'),
    loopMechanism: String(idea.loopPotential || 'The final frame matches the opening so the loop restarts seamlessly.'),
    hookVariationId: pattern + '_' + String((n + 1)).padStart(2, '0')
  };
}

function validateHookPackage_(idea) {
  const h = idea && idea.hookText;
  if (!h || h.length < 12 || h.length > 140) return false;
  if (!HOOK_MATRIX[String(idea.hookPattern || '').toUpperCase()]) return false;
  if (!idea.psychologicalTrigger || !idea.curiosityGap || !idea.visualPayoff) return false;
  if (/\b(follow|like|share) for guaranteed|guaranteed viral|will go viral\b/i.test(h)) return false;
  return true;
}

function normalizeIdea(idea, slot) {
  idea = safeIdea_(idea || {});
  idea.slot = slot;
  idea.contentType = 'VIDEO';
  idea.youtubeType = 'SHORT';
  idea.concept = String(idea.concept || 'Original AI Superhero Power Reveal').trim();
  idea.hookPattern = String(idea.hookPattern || '').trim().toUpperCase();
  const hookPackage = buildHookPackage_(idea, slot);
  idea.hookPattern = hookPackage.hookPattern;
  idea.hookText = String(idea.hookText || hookPackage.hookText).trim();
  idea.psychologicalTrigger = String(idea.psychologicalTrigger || hookPackage.psychologicalTrigger).trim();
  idea.powerPhrase = String(idea.powerPhrase || hookPackage.powerPhrase).trim();
  idea.engagementPrompt = String(idea.engagementPrompt || hookPackage.engagementPrompt).trim();
  idea.hookVariationId = String(idea.hookVariationId || hookPackage.hookVariationId).trim();
  idea.contentAngle = String(idea.contentAngle || 'one original hero, one escalating power moment').trim();
  idea.primaryKeyword = String(idea.primaryKeyword || 'ai superhero').trim();
  if (!avmIpSafe_(idea.primaryKeyword)) idea.primaryKeyword = 'ai superhero';
  idea.instagramHashtags = avmFilterIpSafe_(idea.instagramHashtags);
  idea.secondaryKeywords = Array.isArray(idea.secondaryKeywords) ? idea.secondaryKeywords.slice(0, 8) : [];
  idea.longTailKeywords = Array.isArray(idea.longTailKeywords) ? idea.longTailKeywords.slice(0, 8) : [];
  idea.semanticKeywords = Array.isArray(idea.semanticKeywords) ? idea.semanticKeywords.slice(0, 12) : [];
  idea.multilingualSEO = normalizeMultilingualSEO_(idea.multilingualSEO);
  idea.geoKeywords = Array.isArray(idea.geoKeywords) ? idea.geoKeywords.slice(0, 8) : [];
  idea.aeoQuestions = Array.isArray(idea.aeoQuestions) ? idea.aeoQuestions.slice(0, 5) : [];
  idea.searchIntent = String(idea.searchIntent || 'discovery').trim();
  idea.visualHook = String(idea.visualHook || 'In the first second the hero\'s visor ignites and the whole scene reacts.').trim();
  idea.visualHook = String(idea.hookVisual || idea.visualHook).trim();
  idea.curiosityGap = String(idea.curiosityGap || 'The viewer wants to see what happens when the power peaks.').trim();
  idea.payoffIsPlaceholder = idea.payoffIsPlaceholder === true || !String(idea.visualPayoff || '').trim();
  idea.visualPayoff = String(idea.visualPayoff || 'One cinematic power moment at full scale, then a seamless loop.').trim();
  idea.topicCategory = String(idea.topicCategory || '').trim();
  idea.seoSentence = String(idea.seoSentence || '').trim();
  idea.sendPrompt = String(idea.sendPrompt || '').trim();
  idea.source = String(idea.source || '').trim();
  idea.loopPotential = String(idea.loopPotential || 'The final frame matches the opening frame, so the loop restarts seamlessly.').trim();
  idea.retentionMechanism = String(idea.retentionMechanism || 'continuous escalation building to one big power moment').trim();
  idea.noveltyReason = String(idea.noveltyReason || 'Different action and visual structure from recent posts.').trim();
  idea.audienceReason = String(idea.audienceReason || 'Strong fit for superhero, sci-fi and cinematic AI fans in India and worldwide.').trim();
  idea.monetizationSafety = String(idea.monetizationSafety || 'brand-safe, original characters, original AI visuals and audio, no copyrighted characters or music').trim();
  idea.repetitionRisk = Number(idea.repetitionRisk || 0);
  idea.copyrightRisk = Number(idea.copyrightRisk || 0);
  idea.platformFit = idea.platformFit || {};
  idea.hookScore = Number(idea.hookScore || 7);
  idea.curiosityScore = Number(idea.curiosityScore || 7);
  idea.visualPayoffScore = Number(idea.visualPayoffScore || 7);
  idea.noveltyScore = Number(idea.noveltyScore || 7);
  idea.searchIntentScore = Number(idea.searchIntentScore || 7);
  idea.retentionScore = Number(idea.retentionScore || 7);
  idea.monetizationSafetyScore = Number(idea.monetizationSafetyScore || 8);
  idea.creativeVariationScore = Number(idea.creativeVariationScore || 7);
  idea.scenes = Array.isArray(idea.scenes) ? idea.scenes.slice(0, 5) : [];
  while (idea.scenes.length < 5) idea.scenes.push('The action keeps escalating with glowing energy and continuous motion.');
  idea.videoPrompt = buildTwelveSecondVideoPrompt_(idea);
  idea.imagePrompt = String(idea.imagePrompt || 'Cinematic vertical still of an original AI superhero in emblem-free armor, glowing energy, dramatic sky, no real people, no existing characters, no text, no logos.');
  idea.youtubeTitle = String(idea.youtubeTitle || idea.concept).trim();
  idea.youtubeDescription = String(idea.youtubeDescription || idea.visualHook + '\n\n' + idea.concept + ': a 12-second original AI-generated cinematic clip with original audio.').trim();
  idea.youtubeTags = Array.isArray(idea.youtubeTags) ? idea.youtubeTags : [];
  idea.youtubeHashtags = Array.isArray(idea.youtubeHashtags) ? idea.youtubeHashtags : [];
  idea.instagramReelCaption = String(idea.instagramReelCaption || idea.visualHook).trim();
  idea.instagramTrialCaption = String(idea.instagramTrialCaption || 'Hero or villain? Tell us below.').trim();
  idea.instagramStoryText = String(idea.instagramStoryText || 'Wait for the last second ⚡').trim();
  idea.instagramImageCaption = String(idea.instagramImageCaption || idea.visualHook).trim();
  idea.instagramHashtags = Array.isArray(idea.instagramHashtags) ? idea.instagramHashtags : [];
  idea.facebookCaption = String(idea.facebookCaption || idea.instagramReelCaption).trim();
  idea.threadsCaption = String(idea.threadsCaption || idea.instagramReelCaption).trim();
  idea.instagramAltText = String(idea.instagramAltText || idea.concept).trim();
  idea.facebookDescription = String(idea.facebookDescription || idea.facebookCaption).trim();
  idea.threadsAltText = String(idea.threadsAltText || idea.concept).trim();
  // This pipeline always creates the video with generative AI. Keep the
  // disclosure enabled for every generated upload; do not let model output
  // switch it off.
  idea.aiGenerated = true;
  idea.aiDisclosureRequired = true;
  idea.hashtags = idea.instagramHashtags;
  // v14 SEO: demand-validated keyword + rebuilt metadata (V14_SEO.gs).
  if (typeof seoOptimizeIdea_ === 'function' && !idea._seoApplied) {
    try { idea = seoOptimizeIdea_(idea); }
    catch (e) { log('WARN', 'v14 SEO skipped: ' + e.message, 'seo'); }
  }
  return safeIdea_(idea);
}


/* =========================================================
 * FALLBACK IDEAS
 * ========================================================= */

function fallbackIdea(slot) {
  const d = new Date();
  const dayOfYear = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
  const seed = FALLBACK_BANK[(dayOfYear * 3 + Number(slot || 1) - 1) % FALLBACK_BANK.length];

  const localized = {};
  ['hi', 'bn', 'ta', 'te', 'mr', 'ar', 'es', 'fr', 'pt', 'id', 'fil', 'tr', 'vi'].forEach(function (c) {
    if (GENERIC_LOCALIZED_KEYWORDS[c]) {
      localized[c] = { keyword: GENERIC_LOCALIZED_KEYWORDS[c], query: GENERIC_LOCALIZED_KEYWORDS[c] };
    }
  });
  localized.en = { keyword: seed.kw, query: seed.query || (seed.kw + ' video') };

  const idea = normalizeIdea(
    {
      contentType: 'VIDEO',
      youtubeType: 'SHORT',
      topicCategory: seed.cat,
      concept: seed.concept,
      contentAngle: seed.angle,
      primaryKeyword: seed.kw,
      secondaryKeywords: seed.secondary,
      longTailKeywords: seed.longTail,
      semanticKeywords: seed.secondary.concat(seed.longTail),
      multilingualSEO: localized,
      visualHook: seed.hook,
      visualPayoff: seed.payoff,
      scenes: seed.scenes,
      seoSentence: seed.sentence,
      sendPrompt: seed.send,
      imagePrompt: 'Cinematic vertical still of ' + seed.concept.toLowerCase() + ', original characters, emblem-free design, glowing energy, no real people, no text, no logos.',
      youtubeTitle: seed.ytTitle,
      youtubeDescription: seed.sentence + ' A 12-second original AI-generated cinematic clip with original audio.',
      youtubeTags: [seed.kw].concat(seed.secondary).concat(['original superhero', 'ai universe', 'cinematic ai', 'sci fi animation']),
      youtubeHashtags: seed.tags.slice(0, 3),
      instagramReelCaption: seed.caption,
      instagramTrialCaption: seed.caption,
      instagramStoryText: seed.concept,
      instagramImageCaption: seed.caption,
      instagramHashtags: seed.tags,
      facebookCaption: seed.caption,
      facebookDescription: seed.sentence,
      threadsCaption: 'Would you watch a full story about this ' + seed.kw + '? What happens next?'
    },
    slot
  );
  idea.source = 'FALLBACK';
  return idea;
}
/* =========================================================
 * RECENT CONCEPTS
 * ========================================================= */

function getRecentConceptHistory_() {
  try {
    return JSON.parse(PropertiesService.getScriptProperties().getProperty(RECENT_CONTENT_HISTORY_KEY) || '[]');
  } catch (e) {
    return [];
  }
}

function getRecentConcepts() {
  return getRecentConceptHistory_().map(x => typeof x === 'string' ? x : x.concept).filter(Boolean).slice(0, 60);
}

function saveContentHistory_(idea, date, slot, state) {
  const history = getRecentConceptHistory_();
  history.unshift({
    date: date,
    slot: slot,
    concept: String(idea.concept || '').slice(0, 180),
    contentAngle: String(idea.contentAngle || '').slice(0, 180),
    primaryKeyword: String(idea.primaryKeyword || '').slice(0, 100),
    hook: String(idea.visualHook || '').slice(0, 180),
    hookPattern: String(idea.hookPattern || '').slice(0, 40),
    visualPayoff: String(idea.visualPayoff || '').slice(0, 180),
    hashtags: (idea.instagramHashtags || []).slice(0, 5),
    topicCategory: String(idea.topicCategory || '').slice(0, 30),
    source: String(idea.source || '').slice(0, 10),
    instagramReelId: String((state && state.instagramReelId) || ''),
    savedAt: new Date().toISOString()
  });
  writeHistory_(history);
}
function textSimilarity_(a, b) {
  const wa = String(a || '').toLowerCase().match(/[a-z0-9]+/g) || [];
  const wb = String(b || '').toLowerCase().match(/[a-z0-9]+/g) || [];
  const A = {}; const B = {};
  wa.forEach(x => A[x] = 1); wb.forEach(x => B[x] = 1);
  const keys = Object.keys(A);
  const union = Object.keys(Object.assign({}, A, B)).length || 1;
  const inter = keys.filter(x => B[x]).length;
  return inter / union;
}

function maxRecentSimilarity_(idea) {
  let max = 0;
  getRecentConceptHistory_().slice(0, 30).forEach(x => {
    const score = textSimilarity_(idea.concept + ' ' + idea.contentAngle + ' ' + idea.visualHook, x.concept + ' ' + x.contentAngle + ' ' + x.hook);
    if (score > max) max = score;
  });
  return max;
}

function contentQualityGateIdea_(idea) {
  return !contentQualityGateReason_(idea, []);
}
/*
 * IP guard used by the video prompt. Naming the banned franchises makes the
 * instruction explicit; set to false if Agnes ever starts drifting TOWARD
 * the named characters (some video models are primed by negative names).
 */
const AVM_NAME_BANNED_CHARACTERS_IN_VIDEO_PROMPT = true;

function buildTwelveSecondVideoPrompt_(idea) {
  const scenes = (idea.scenes || []).slice(0, 5);
  const cat = String(idea.topicCategory || '');
  // NOTE: the brand name is deliberately NOT put in the video prompt, so the
  // video model is not nudged toward the real franchise.
  const lines = [
    'Create a 12-second original AI-generated vertical 9:16 cinematic clip for an ORIGINAL superhero and sci-fi universe. Every character, suit, creature, vehicle and world is newly invented for this clip.',
    'SUBJECT: ' + idea.concept,
    'ANGLE: ' + idea.contentAngle,
    'VISUAL HOOK: ' + idea.visualHook,
    'CAMERA: cinematic vertical framing; heroic low angles, smooth push-ins, orbits and one clear reveal; camera motion supports the action instead of replacing it.',
    'LIGHTING: cinematic high-contrast lighting with glowing energy effects, volumetric light and strong rim light; colours stay readable on a phone screen.',
    'AUDIO: ORIGINAL cinematic sound design and an original score (energy hums, whooshes, portal rumble, armor clicks, one big impact); no vocals, no dialogue, no lyrics, no recognizable theme, melody or sample from any film, game, series or song.',
    'TIMELINE 0.0-1.0s: immediate hook; the main subject visibly reacts in the very first second (eyes or visor ignite, portal cracks, armor plate snaps, city lights switch on).',
    'TIMELINE 1.0-4.0s: build; energy, scale or motion escalates visibly.',
    'TIMELINE 4.0-8.0s: PEAK MOMENT; the biggest visual beat (power release, portal fully open, clash, full transformation) at its largest scale.',
    'TIMELINE 8.0-11.0s: payoff; the result is clearly shown and the subject keeps moving.',
    'TIMELINE 11.0-12.0s: seamless loop; the final frame matches the first frame (same framing and lighting) so the replay is continuous.'
  ];
  if (cat === 'ai_superhero_universe') {
    lines.push('CHARACTER DESIGN: invent a brand-new hero or villain with an original silhouette, original colour scheme and emblem-free armor or costume; prefer a helmet, mask or stylised face so the character does not resemble any real person; the design must not resemble any existing comic-book, movie, game or anime character.');
  } else if (cat === 'multiverse_battles') {
    lines.push('BATTLE STYLE: stylised, non-graphic sci-fi action only: energy clashes, force fields, portals and alternate dimensions; no blood, no gore, no injury close-ups, no real-world guns or weapons, no civilians in danger.');
  } else if (cat === 'future_worlds') {
    lines.push('WORLD DESIGN: original futuristic architecture, vehicles and landscapes; no real-world landmarks, no real brands, no existing franchise locations, ships or cities.');
  } else if (cat === 'satisfying_ai_effects') {
    lines.push('EFFECT: one continuous, satisfying transformation or loop (armor plates assembling, energy looping, mechanical morph) with precise detail, smooth timing and a clean finish.');
  }
  lines.push('SCENE BEATS: ' + scenes.join(' | '));
  lines.push('PHYSICAL MOTION: believable, continuous motion for the full 12 seconds; no static posing, frozen frames or premature ending.');
  lines.push('PHOTOSENSITIVITY: avoid sustained full-screen flashing faster than 3 flashes per second.');
  lines.push(
    'IP SAFETY: do not depict any Marvel, DC, Disney, Star Wars or other copyrighted or trademarked characters, costumes, suits, emblems, logos or props' +
    (AVM_NAME_BANNED_CHARACTERS_IN_VIDEO_PROMPT
      ? ' (for example no Iron Man style red-and-gold armor or chest reactor, no Captain America star shield, no Thor hammer, no Spider-Man web suit, no Hulk, no Batman or Superman symbols, no lightsabers, no glowing infinity gems or gauntlet).'
      : '.') +
    ' No real actors, celebrities or identifiable real people.'
  );
  lines.push('NEGATIVE CONSTRAINTS: no copyrighted music or recognizable themes, no logos, chest emblems or brand names, no watermarks, no text, letters, numbers, subtitles or UI overlays, no blood or gore, no real-world weapons, no deformed anatomy or extra limbs, no unnecessary scene cuts, no empty camera movement.');
  lines.push('The result must run for the full 12 seconds and feel like one coherent cinematic shot with a clear hook, peak moment and loop.');
  return lines.join('\n');
}
/* =========================================================
 * DAILY IDEA GENERATION
 * ========================================================= */

function generateDailyIdeas(cfg) {
  const startedAt = Date.now();
  const plans = pickTopicPlans_();
  const avoid = getRecentConcepts();
  const ideas = [];

  for (let slot = 1; slot <= 3; slot++) {
    const plan = plans[slot - 1];
    let idea = tryGenerateSlotIdea_(slot, plan, cfg, avoid.slice(), startedAt);

    if (idea) {
      avoid.unshift(idea.concept);
      const status = multilingualSEOStatus_(idea);
      const missingPriority = PRIORITY_SEO_LANGUAGE_CODES.filter(c => status.missingLanguageCodes.indexOf(c) >= 0);
      if (missingPriority.length) {
        log('WARN', 'Slot ' + slot + ' missing priority language packs: ' + missingPriority.join(','), 'seo-i18n');
      }
    } else {
      idea = fallbackIdea(slot);
      log('WARN', 'Slot ' + slot + ' is using the FALLBACK bank (will be retried every ' + IDEA_RETRY_MINUTES + ' min until its video is submitted).', 'ideas');
    }
    ideas.push(idea);
  }
  return ideas;
}
/* =========================================================
 * STATE
 * ========================================================= */

function stateKey(date, slot) {
  return STATE_PREFIX + date + '_SLOT_' + slot;
}

function defaultState(date, slot) {
  return {
    date: date,
    slot: slot,
    status: 'NEW',
    stage: 'NEW',
    retryCount: 0,
    errors: [],
    updatedAt: new Date().toISOString()
  };
}

function loadSlotState(date, slot) {

  const raw = PropertiesService.getScriptProperties().getProperty(stateKey(date, slot));

  if (!raw) {
    return defaultState(date, slot);
  }

  try {
    const s = JSON.parse(raw);
    s.errors = Array.isArray(s.errors) ? s.errors : [];
    return s;
  } catch (e) {
    return defaultState(date, slot);
  }
}

function saveSlotState(s) {
  s.updatedAt = new Date().toISOString();
  PropertiesService.getScriptProperties().setProperty(stateKey(s.date, s.slot), JSON.stringify(s));
}

function addError(s, stage, e) {

  const msg = stage + ': ' + (e && e.message ? e.message : String(e));

  if (s.errors.indexOf(msg) < 0) s.errors.push(msg);
  if (s.errors.length > 12) s.errors = s.errors.slice(-12);
}

function terminal_(s) {

  // FAILED is deliberately NOT terminal. A slot may contain a partially
  // completed pipeline and must be resumable by the watchdog. BLOCKED is
  // also recoverable.
  return [
    'PUBLISHED',
    'COMPLETED',
    'PARTIALLY_PUBLISHED',
    'SKIPPED_NO_IMAGE_PROVIDER',
    'FAILED_METADATA',
    'FAILED_TERMINAL'
  ].indexOf(String(s && s.status || '')) >= 0;
}

function isPermanentYouTubeMetadataError_(e) {
  if (!e) return false;
  if (Number(e.status) !== 400) return false;
  const msg = String(e.message || e);
  return /invalidTags/i.test(msg) ||
         /invalid video keywords/i.test(msg) ||
         /body\.snippet\.tags/i.test(msg);
}

/**
 * Re-queues a slot whose YouTube upload was parked after invalidTags.
 * Run manually after deploying the metadata fix:
 *   RETRY_FAILED_YOUTUBE_METADATA(3)
 * Optional date argument: 'yyyy-MM-dd' (IST).
 */
function RETRY_FAILED_YOUTUBE_METADATA(slot, date) {
  if (!YOUTUBE_UPLOAD_FROM_EXISTING_SLOTS) {
    throw new Error('YouTube uploads from slots 1-3 are disabled. The standalone daily YouTube-only pipeline owns YouTube publishing.');
  }
  slot = Number(slot);
  if ([1, 2, 3].indexOf(slot) < 0) {
    throw new Error('Slot must be 1, 2, or 3.');
  }

  date = String(date || getISTDate());
  const state = loadSlotState(date, slot);

  if (state.youtubeId) {
    throw new Error('This slot already has a YouTube video ID; refusing to upload a duplicate.');
  }

  if (state.status !== 'FAILED_METADATA' &&
      state.stage !== 'YT_METADATA_FAILED') {
    throw new Error('Slot is not parked for a YouTube metadata failure. Current status=' +
      state.status + ', stage=' + state.stage);
  }

  // Preserve the generated video and downstream state; retry only YouTube.
  state.status = 'RUNNING';
  state.stage = 'YT_UPLOAD';
  state.retryCount = Number(state.retryCount || 0);
  state.nextRetryAt = '';
  state.youtubeMetadataRetryAt = new Date().toISOString();
  saveSlotState(state);

  log('WARN', 'Manually re-queued YouTube metadata upload for date=' + date +
    ' slot=' + slot + '. Existing video assets were preserved.', 'youtube');

  return { date: date, slot: slot, status: state.status, stage: state.stage };
}

function isAgnesVideoQueueFullError_(e) {
  if (!e) return false;
  const msg = String(e.message || e);
  return /video_queue_full/i.test(msg) ||
         /video queue is full/i.test(msg) ||
         (/\b503\b/.test(msg) && /queue.*full/i.test(msg));
}

function isRateLimitError_(e) {
  if (!e) return false;
  if (Number(e.status) === 429) return true;
  return /\b429\b|rate.?limit|too many requests/i.test(String(e.message || e));
}

function isInstagramAuthBlockedError_(e) {
  if (!e) return false;
  if (e.instagramBlocked) return true;
  const msg = String(e.message || e);
  return /INSTAGRAM_API_PAUSED/i.test(msg) || /API access blocked/i.test(msg) || /Invalid OAuth access token/i.test(msg) || (/OAuthException/i.test(msg) && /code["']*\s*[:=]\s*(190|200)/i.test(msg));
}

function retryDue_(state) {
  if (!state || !state.nextRetryAt) return true;
  const t = Date.parse(String(state.nextRetryAt));
  return !isFinite(t) || Date.now() >= t;
}

function resumeStage_(state) {
  if (!state) return;
  if (state.facebookStoryId || state.facebookStoryStatus === 'FAILED') { state.stage = 'DONE'; state.status = 'PUBLISHED'; return; }
  if (state.facebookVideoId || state.facebookStatus === 'FAILED') { state.stage = 'META_WAIT'; state.status = 'RUNNING'; return; }
  if (state.instagramStoryId || state.instagramStoryStatus === 'FAILED') { state.stage = 'META_WAIT'; state.status = 'RUNNING'; return; }
  if (state.instagramTrialReelId || state.instagramTrialReelStatus === 'FAILED' || state.instagramTrialReelStatus === 'SKIPPED_DISABLED') { state.stage = 'IG_STORY'; state.status = 'RUNNING'; return; }
  if (state.instagramReelId || state.instagramReelStatus === 'FAILED') { state.stage = INSTAGRAM_TRIAL_ENABLED ? 'IG_TRIAL_REEL' : 'IG_STORY'; state.status = 'RUNNING'; return; }
  if (state.youtubeId) { state.stage = 'IG_REEL'; state.status = 'RUNNING'; return; }
  if (state.youtubePublicUrl || state.igPublicUrl) { state.stage = 'YT_UPLOAD'; state.status = 'RUNNING'; return; }
  if (state.youtubeDriveFileId) { state.stage = 'VIDEO_GITHUB'; state.status = 'RUNNING'; return; }
  if (state.youtubeSourceUrl) { state.stage = 'VIDEO_DOWNLOAD'; state.status = 'RUNNING'; return; }
  if (state.youtubeVideoId) { state.stage = 'AGNES_POLL'; state.status = 'RUNNING'; return; }
  state.stage = 'NEW'; state.status = 'RUNNING';
}

function prepareStateForExecution_(state) {
  if (!state) return;

  if (String(state.status) === 'FAILED' || String(state.status) === 'BLOCKED') {
    if (Number(state.retryCount || 0) >= MAX_SLOT_RETRIES_PER_DAY) {
      state.status = 'FAILED_TERMINAL';
      state.stage = 'TERMINAL';
      state.nextRetryAt = '';
      saveSlotState(state);
      log('ERROR', 'Slot ' + state.slot + ' reached the daily retry cap (' + MAX_SLOT_RETRIES_PER_DAY + ') and is now terminal.', 'scheduler');
      return;
    }

    log('WARN', 'Recovering slot ' + state.slot + ' from ' + state.status + ' at stage=' + state.stage, 'scheduler');
    resumeStage_(state);
    state.recoveryCount = (state.recoveryCount || 0) + 1;
    delete state.nextRetryAt;
    saveSlotState(state);
  }
}


/* =========================================================
 * DAILY IDEAS CACHE
 * ========================================================= */

function dailyIdeasFileName_(date) {
  return 'daily-ideas-' + date + '.json';
}

function loadDailyIdeasFromDrive_(date) {
  try {
    const folder = getDriveDayFolder_();
    const it = folder.getFilesByName(dailyIdeasFileName_(date));
    if (!it.hasNext()) return null;
    const raw = it.next().getBlob().getDataAsString();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch (e) {
    log('WARN', 'Could not load daily ideas from Drive: ' + e.message, 'ideas');
    return null;
  }
}

function saveDailyIdeasToDrive_(date, ideas) {
  const folder = getDriveDayFolder_();
  const name = dailyIdeasFileName_(date);
  const json = JSON.stringify(ideas);
  const it = folder.getFilesByName(name);
  if (it.hasNext()) {
    const old = it.next();
    old.setTrashed(true);
  }
  return folder.createFile(name, json, MimeType.PLAIN_TEXT);
}

function getDailyIdeas_(cfg) {
  const date = getISTDate();
  const cache = CacheService.getScriptCache();
  const cacheKey = 'AVM_IDEAS_CACHE_' + date;

  // 1) in-memory cache: avoids a Drive lookup on every 1-minute tick
  try {
    const hit = cache.get(cacheKey);
    if (hit) {
      const arr = JSON.parse(hit);
      if (Array.isArray(arr) && arr.length >= 3) {
        return arr.slice(0, 3).map((x, i) => normalizeIdea(x, i + 1));
      }
    }
  } catch (e) {}

  let ideas = null;
  let fromDrive = false;
  const d = loadDailyIdeasFromDrive_(date);
  if (d && d.length >= 3) { ideas = d.slice(0, 3); fromDrive = true; }

  if (!ideas) {
    ideas = generateDailyIdeas(cfg);
    saveDailyIdeasToDrive_(date, ideas);
    const props = PropertiesService.getScriptProperties();
    props.setProperty(RECENT_CONCEPTS_KEY, JSON.stringify(
      ideas.map(x => x.concept).concat(getRecentConcepts()).slice(0, 30)
    ));
  } else if (fromDrive) {
    ideas = refreshFallbackIdeas_(ideas, cfg, date);
  }

  const out = ideas.slice(0, 3).map((x, i) => normalizeIdea(x, i + 1));

  try {
    const json = JSON.stringify(out);
    if (json.length < 90000) cache.put(cacheKey, json, IDEAS_CACHE_TTL_SECONDS);
  } catch (e) {}

  return out;
}
/* =========================================================
 * AGNES
 * ========================================================= */

function agnesHeaders(cfg, apiKey) {
  return {
    Authorization: 'Bearer ' + String(apiKey || cfg.agnesKey),
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };
}


/* =========================================================
 * AGNES MULTI-KEY POOL
 * ========================================================= */

const AGNES_KEY_POOL_STATE_KEY = 'AVM_AGNES_KEY_POOL';
const AGNES_KEY_AUTH_DISABLE_MINUTES = 360;
const AGNES_MAX_PARALLEL_SUBMISSIONS = 3;

function agnesKeyFingerprint_(key) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(key),
    Utilities.Charset.UTF_8
  );
  return bytes.slice(0, 4).map(function (b) {
    return ('0' + (b & 0xff).toString(16)).slice(-2);
  }).join('');
}

function loadAgnesKeys_() {
  const props = PropertiesService.getScriptProperties();
  const raw = [];

  const push = function (v) {
    String(v || '').split(/[\s,;]+/).forEach(function (x) {
      x = x.trim();
      if (x) raw.push(x);
    });
  };

  push(props.getProperty(P.AGNES_API_KEY));     // legacy single key = key #1
  push(props.getProperty(P.AGNES_API_KEYS));    // comma/newline list
  for (let i = 1; i <= 10; i++) push(props.getProperty('AGNES_API_KEY_' + i));

  const seen = {};
  const out = [];
  raw.forEach(function (k) {
    if (seen[k]) return;
    seen[k] = 1;
    out.push({
      id: agnesKeyFingerprint_(k),
      key: k,
      mask: '…' + k.slice(-4)
    });
  });
  return out;
}

function loadAgnesPoolState_() {
  try {
    const s = JSON.parse(
      PropertiesService.getScriptProperties().getProperty(AGNES_KEY_POOL_STATE_KEY) || '{}'
    );
    s.keys = s.keys || {};
    return s;
  } catch (e) {
    return { keys: {} };
  }
}

function saveAgnesPoolState_(s) {
  // Drop entries for keys that no longer exist so the property stays small.
  const valid = {};
  loadAgnesKeys_().forEach(function (k) { valid[k.id] = 1; });
  Object.keys(s.keys || {}).forEach(function (id) {
    if (!valid[id]) delete s.keys[id];
  });
  PropertiesService.getScriptProperties()
    .setProperty(AGNES_KEY_POOL_STATE_KEY, JSON.stringify(s));
}

function agnesKeyAvailableAt_(poolState, id) {
  const e = poolState.keys[id];
  const t = e && e.until ? Date.parse(e.until) : 0;
  return isFinite(t) ? t : 0;
}

function agnesAvailableKeys_(cfg) {
  const s = loadAgnesPoolState_();
  const now = Date.now();
  return (cfg.agnesKeys || []).filter(function (k) {
    return agnesKeyAvailableAt_(s, k.id) <= now;
  });
}

function agnesMaxNewSubmissionsPerTick_(cfg) {
  return Math.max(
    1,
    Math.min(AGNES_MAX_PARALLEL_SUBMISSIONS, agnesAvailableKeys_(cfg).length)
  );
}

// Usable keys, rotated so consecutive submissions spread across accounts.
function agnesKeyCandidates_(cfg) {
  const ready = agnesAvailableKeys_(cfg);
  if (ready.length < 2) return ready;

  const last = loadAgnesPoolState_().last;
  const idx = ready.findIndex(function (k) { return k.id === last; });
  const start = idx >= 0 ? (idx + 1) % ready.length : 0;
  return ready.slice(start).concat(ready.slice(0, start));
}

function agnesKeyForJob_(cfg, keyId) {
  const keys = cfg.agnesKeys || [];
  if (keyId) {
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].id === keyId) return keys[i].key;
    }
  }
  // Legacy jobs (created before multi-key) used the original single key,
  // which is always key #1 in the pool.
  return keys.length ? keys[0].key : cfg.agnesKey;
}

function agnesKeyCooldown_(id, minutes, reason) {
  const s = loadAgnesPoolState_();
  const e = s.keys[id] || {};
  const proposed = Date.now() + minutes * 60000;
  const current = Date.parse(e.until || '') || 0;
  e.until = new Date(Math.max(proposed, current)).toISOString();
  e.reason = String(reason || '').slice(0, 200);
  e.failures = Number(e.failures || 0) + 1;
  e.lastFailureAt = new Date().toISOString();
  s.keys[id] = e;
  saveAgnesPoolState_(s);
}

function agnesKeySuccess_(id) {
  const s = loadAgnesPoolState_();
  s.last = id;
  if (s.keys[id]) {
    s.keys[id].failures = 0;
    s.keys[id].lastSuccessAt = new Date().toISOString();
  }
  saveAgnesPoolState_(s);
}

// QUEUE / RATE / AUTH -> try the next key. TRANSIENT / FATAL -> surface it.
function agnesKeyFailureKind_(e) {
  const msg = String(e && e.message || e);
  const st = Number(e && e.status) || 0;

  if (isAgnesVideoQueueFullError_(e)) return 'QUEUE';
  if (isRateLimitError_(e)) return 'RATE';
  if (st === 401 || st === 402 || st === 403 ||
      /invalid.{0,20}api.?key|unauthori[sz]ed|insufficient|quota|credit|balance|billing/i.test(msg)) {
    return 'AUTH';
  }
  if (e && e.retryable) return 'TRANSIENT';
  return 'FATAL';
}

/*
 * Public entry point. Same signature and return shape as before, plus
 * job.keyId. Tries each usable key once, in rotation.
 */
function startAgnesGeneration(prompt, aspect, cfg) {
  const candidates = agnesKeyCandidates_(cfg);

  if (!candidates.length) {
    const e = new Error(
      'video_queue_full (no Agnes API key currently available; all keys are cooling down or disabled)'
    );
    e.status = 503;
    e.retryable = true;
    throw e;
  }

  let lastErr = null;

  for (let i = 0; i < candidates.length; i++) {
    const k = candidates[i];
    try {
      const job = startAgnesGenerationWithKey_(prompt, aspect, cfg, k);
      agnesKeySuccess_(k.id);
      job.keyId = k.id;
      return job;
    } catch (e) {
      const kind = agnesKeyFailureKind_(e);
      lastErr = e;

      if (kind === 'QUEUE') {
        // Queue saturation is usually shared provider capacity, not a bad key.
        // Do not submit the same job repeatedly through other keys.
        log(
          'WARN',
          'Agnes reported queue saturation for key ' + k.mask +
            '; stopping key failover to avoid duplicate queue probes.',
          'agnes'
        );
        throw e;
      } else if (kind === 'RATE') {
        agnesKeyCooldown_(k.id, AGNES_RATE_LIMIT_COOLDOWN_MINUTES, 'rate_limit');
      } else if (kind === 'AUTH') {
        agnesKeyCooldown_(k.id, AGNES_KEY_AUTH_DISABLE_MINUTES, 'auth_or_quota: ' + String(e.message || e).slice(0, 120));
      } else {
        throw e; // not a key problem; don't burn through the pool
      }

      log(
        'WARN',
        'Agnes key ' + k.mask + ' (' + k.id + ') failed with ' + kind +
          (i < candidates.length - 1 ? '; failing over to next key.' : '; no keys left this attempt.'),
        'agnes'
      );
    }
  }

  throw lastErr;
}

/* Diagnostics (read-only, never prints keys) */

function agnesPoolSummary_() {
  const keys = loadAgnesKeys_();
  const s = loadAgnesPoolState_();
  const now = Date.now();
  return keys.map(function (k) {
    const e = s.keys[k.id] || {};
    const at = agnesKeyAvailableAt_(s, k.id);
    return {
      id: k.id,
      key: k.mask,
      available: at <= now,
      cooldownUntil: at > now ? new Date(at).toISOString() : '',
      reason: at > now ? (e.reason || '') : '',
      consecutiveFailures: Number(e.failures || 0),
      lastSuccessAt: e.lastSuccessAt || '',
      lastUsed: s.last === k.id
    };
  });
}

function AGNES_KEYS_STATUS() {
  const out = agnesPoolSummary_();
  const report = 'Agnes keys configured: ' + out.length + '\n' + JSON.stringify(out, null, 2);
  console.log(report);
  return out;
}

// Clears every per-key cooldown, e.g. after fixing a key or adding credit.
function AGNES_KEYS_RESET_COOLDOWNS() {
  PropertiesService.getScriptProperties().deleteProperty(AGNES_KEY_POOL_STATE_KEY);
  log('INFO', 'Agnes key pool cooldowns reset.', 'agnes');
  return { ok: true };
}


/*
 * IMPORTANT AGNES FIX
 *
 * Agnes expects seconds: "12" (STRING), NOT 12. String() is applied at the
 * final payload boundary so the API can never receive a numeric value.
 *
 * Per-key worker. Call startAgnesGeneration() (the multi-key wrapper above),
 * not this function directly.
 */
function startAgnesGenerationWithKey_(prompt, aspect, cfg, keyInfo) {

  const seconds = String(AGNES_SECONDS);

  const payload = {
    model: String(cfg.agnesModel),
    prompt: sanitizeText(prompt),
    seconds: seconds,       // CRITICAL: must be a string
    mode: 'text',
    size: '720P',
    aspect_ratio: String(aspect),
    n: 1
  };

  log(
    'INFO',
    'Agnes request prepared: seconds=' + payload.seconds +
      ' type=' + typeof payload.seconds +
      ' aspect=' + payload.aspect_ratio,
    'agnes'
  );

  // IMPORTANT: Do not wrap the initial Agnes job creation request in the
  // generic retry helper. If the provider is slow or rate-limiting, repeated
  // long HTTP attempts can consume the entire Apps Script execution window.
  // The saved state machine will retry the stage on the next watchdog run.
  const createStartedAt = Date.now();
  log('INFO', 'Agnes POST /videos starting (single attempt) key=' + keyInfo.mask + ' id=' + keyInfo.id, 'agnes');
  const r = apiFetch(
    cfg.agnesBaseUrl + '/videos',
    {
      method: 'post',
      headers: agnesHeaders(cfg, keyInfo.key),
      contentType: 'application/json',
      payload: JSON.stringify(payload)
    },
    'AgnesCreate'
  );
  log('INFO', 'Agnes POST /videos returned HTTP ' + r.code + ' in ' +
      ((Date.now() - createStartedAt) / 1000).toFixed(1) + 's', 'agnes');

  if (!r.json) {
    throw new Error('Agnes returned non-JSON.');
  }

  const id = r.json.video_id || r.json.videoId;

  if (!id) {
    throw new Error('Agnes returned no video_id.');
  }

  return {
    videoId: String(id),
    taskId: r.json.task_id || r.json.taskId || r.json.id || ''
  };
}


/* =========================================================
 * AGNES RESPONSE PARSING
 * ========================================================= */

function extractAgnesVideoUrl(o) {

  if (!o || typeof o !== 'object') {
    return '';
  }

  const direct = [o.video_url, o.videoUrl, o.url, o.download_url, o.downloadUrl];

  for (let i = 0; i < direct.length; i++) {
    if (typeof direct[i] === 'string' && /^https?:\/\//i.test(direct[i])) {
      return direct[i];
    }
  }

  const c = [o.output, o.result, o.data, o.video, o.videos];

  for (let j = 0; j < c.length; j++) {

    if (typeof c[j] === 'string' && /^https?:\/\//i.test(c[j])) {
      return c[j];
    }

    if (Array.isArray(c[j])) {
      for (let k = 0; k < c[j].length; k++) {
        const u = extractAgnesVideoUrl(c[j][k]);
        if (u) return u;
      }
    }

    if (c[j] && typeof c[j] === 'object') {
      const u2 = extractAgnesVideoUrl(c[j]);
      if (u2) return u2;
    }
  }

  return '';
}

function agnesStatusText(o) {
  return String(
    o && (o.status || o.state || o.task_status || o.taskStatus || '')
  ).toLowerCase();
}


/* =========================================================
 * AGNES POLLING
 * ========================================================= */

function pollAgnes_(job, cfg) {

  let last = null;

  // Poll with the key that created the job (a video_id belongs to one account).
  const pollKey = agnesKeyForJob_(cfg, job.keyId);

  for (let i = 0; i < AGNES_POLL_ATTEMPTS_PER_RUN; i++) {

    const url =
      cfg.agnesBaseUrl.replace(/\/v1$/, '') +
      '/agnesapi?video_id=' + encodeURIComponent(job.videoId) +
      '&model_name=' + encodeURIComponent(cfg.agnesModel);

    last = withRetry(
      () => apiFetch(
        url,
        {
          method: 'get',
          headers: {
            Authorization: 'Bearer ' + pollKey,
            Accept: 'application/json'
          }
        },
        'AgnesStatus'
      )
    ).json;

    const status = agnesStatusText(last);
    const videoUrl = extractAgnesVideoUrl(last);

    if (videoUrl) {
      return { done: true, url: videoUrl, raw: last };
    }

    if (['failed', 'error', 'cancelled', 'canceled', 'expired'].indexOf(status) >= 0) {
      throw new Error('Agnes failed: ' + JSON.stringify(last).slice(0, 1600));
    }

    if (i < AGNES_POLL_ATTEMPTS_PER_RUN - 1) {
      Utilities.sleep(AGNES_POLL_SECONDS * 1000);
    }
  }

  return { done: false, raw: last };
}


/* =========================================================
 * VIDEO DOWNLOAD
 * ========================================================= */

function downloadVideo_(url) {

  const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });

  if (r.getResponseCode() !== 200) {
    throw new Error('Video download HTTP ' + r.getResponseCode());
  }

  return r.getBlob();
}


/* =========================================================
 * GITHUB
 * ========================================================= */

function githubApiBase(cfg) {
  return 'https://api.github.com/repos/' +
    encodeURIComponent(cfg.githubOwner) + '/' + encodeURIComponent(cfg.githubRepo);
}

function githubHeaders(cfg) {
  return {
    Authorization: 'Bearer ' + cfg.githubToken,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
}

function uploadToGitHub(fileName, blob, cfg) {

  const bytes = blob.getBytes();

  if (bytes.length > MAX_GITHUB_FILE_BYTES) {
    throw new Error(
      'Video too large for safe Apps Script/GitHub upload: ' +
      (bytes.length / 1048576).toFixed(1) + ' MB'
    );
  }

  const path = 'videos/' + fileName;

  const url =
    githubApiBase(cfg) + '/contents/' +
    path.split('/').map(encodeURIComponent).join('/');

  let sha = null;

  const lookup = UrlFetchApp.fetch(
    url + '?ref=' + encodeURIComponent(cfg.githubBranch),
    { headers: githubHeaders(cfg), muteHttpExceptions: true }
  );

  if (lookup.getResponseCode() === 200) {
    sha = JSON.parse(lookup.getContentText()).sha;
  } else if (lookup.getResponseCode() !== 404) {
    throw new Error('GitHub lookup HTTP ' + lookup.getResponseCode());
  }

  const payload = {
    message: 'Upload ' + fileName,
    content: Utilities.base64Encode(bytes),
    branch: cfg.githubBranch
  };

  if (sha) payload.sha = sha;

  const r = UrlFetchApp.fetch(url, {
    method: 'put',
    contentType: 'application/json',
    headers: githubHeaders(cfg),
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  if ([200, 201].indexOf(r.getResponseCode()) < 0) {
    throw new Error('GitHub upload HTTP ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 1200));
  }

  return 'https://raw.githubusercontent.com/' +
    cfg.githubOwner + '/' + cfg.githubRepo + '/' + cfg.githubBranch + '/' + path;
}


/* =========================================================
 * INSTAGRAM — SAFE / LOW-FREQUENCY API CLIENT
 * ========================================================= */

function igBase(cfg) {
  const mode = PropertiesService.getScriptProperties().getProperty('INSTAGRAM_API_MODE') || INSTAGRAM_API_MODE;
  const host = mode === 'INSTAGRAM_LOGIN' ? 'https://graph.instagram.com/' : 'https://graph.facebook.com/';
  return host + cfg.graphVersion;
}

function instagramPauseUntil_() {
  const raw = PropertiesService.getScriptProperties().getProperty(P.INSTAGRAM_PAUSED_UNTIL);
  const t = raw ? Date.parse(raw) : 0;
  return isFinite(t) ? t : 0;
}

function instagramIsPaused_() { return Date.now() < instagramPauseUntil_(); }

function instagramPause_(minutes, reason) {
  const until = new Date(Date.now() + minutes * 60000).toISOString();
  PropertiesService.getScriptProperties().setProperty(P.INSTAGRAM_PAUSED_UNTIL, until);
  log('WARN', 'Instagram API paused until ' + until + '. Reason=' + reason, 'instagram');
  return until;
}

function instagramClearPause() {
  const p = PropertiesService.getScriptProperties();
  p.deleteProperty(P.INSTAGRAM_PAUSED_UNTIL);
  p.deleteProperty(P.INSTAGRAM_LAST_CALL_AT);
}

function instagramFetchOnce_(url, options, serviceName) {
  if (instagramIsPaused_()) {
    const until = PropertiesService.getScriptProperties().getProperty(P.INSTAGRAM_PAUSED_UNTIL);
    const e = new Error('INSTAGRAM_API_PAUSED until ' + until + '. No retry call will be made.');
    e.instagramBlocked = true;
    throw e;
  }
  const props = PropertiesService.getScriptProperties();
  const last = Number(props.getProperty(P.INSTAGRAM_LAST_CALL_AT) || 0);
  const wait = INSTAGRAM_MIN_CALL_INTERVAL_MS - (Date.now() - last);
  if (wait > 0) Utilities.sleep(wait);
  props.setProperty(P.INSTAGRAM_LAST_CALL_AT, String(Date.now()));
  try {
    return apiFetch(url, options, serviceName);
  } catch (e) {
    const msg = String(e && e.message || e);
    const authBlocked = /API access blocked/i.test(msg) || /Invalid OAuth access token/i.test(msg) || (/OAuthException/i.test(msg) && /code["']?\s*[:=]\s*(190|200)/i.test(msg));
    if (authBlocked) { e.instagramBlocked = true; instagramPause_(INSTAGRAM_AUTH_COOLDOWN_MINUTES, msg.slice(0, 300)); }
    else if (Number(e.status) === 429) { e.instagramRateLimited = true; instagramPause_(INSTAGRAM_RATE_LIMIT_COOLDOWN_MINUTES, 'HTTP 429'); }
    throw e;
  }
}

function createIGContainer_(payload, cfg) {
  payload.access_token = cfg.metaToken;
  const r = instagramFetchOnce_(igBase(cfg) + '/' + cfg.igUserId + '/media', {method:'post', payload:payload}, 'InstagramContainer');
  if (!r.json || !r.json.id) throw new Error('Instagram container ID missing.');
  return String(r.json.id);
}

function createInstagramReelContainer(videoUrl, caption, cfg, opt) {
  opt = opt || {};
  const p = {media_type:'REELS', video_url:videoUrl, caption:caption || '', share_to_feed:opt.trial ? 'false' : 'true'};
  if (opt.trial) p.trial_params = JSON.stringify({graduation_strategy:INSTAGRAM_TRIAL_GRADUATION});
  return createIGContainer_(p, cfg);
}

function createInstagramImageContainer(imageUrl, caption, cfg) { return createIGContainer_({media_type:'IMAGE', image_url:imageUrl, caption:caption || ''}, cfg); }

function createInstagramStoryContainer(videoUrl, cfg, storyText) {
  const p = { media_type: 'STORIES', video_url: videoUrl };
  if (storyText) {
    const v = validateInstagramCaption_(String(storyText));
    if (v.correctedText) p.caption = v.correctedText;
  }
  return createIGContainer_(p, cfg);
}

function igContainerStatus_(id, cfg) {
  const r = instagramFetchOnce_(igBase(cfg) + '/' + id + '?fields=id,status,status_code&access_token=' + encodeURIComponent(cfg.metaToken), {method:'get'}, 'IGStatus');
  return r.json || {};
}

// Exactly one status request per watchdog execution.
function waitIG_(id, cfg) {
  const x = igContainerStatus_(id, cfg);
  log('INFO', 'Instagram container ' + id + ' status=' + (x.status || '') + ' code=' + (x.status_code || ''), 'instagram');
  if (x.status_code === 'FINISHED') return true;
  if (x.status_code === 'ERROR' || x.status_code === 'EXPIRED') throw new Error('Instagram container failed: ' + JSON.stringify(x));
  return false;
}

function publishIG_(id, cfg) {
  if (!instagramPublishAllowed_()) {
    const e = new Error('Instagram daily publish guard reached (' +
      INSTAGRAM_MAX_PUBLISH_PER_DAY + '). Not calling media_publish.');
    e.instagramRateLimited = true;
    throw e;
  }
  const r = instagramFetchOnce_(igBase(cfg) + '/' + cfg.igUserId + '/media_publish', {method:'post', payload:{creation_id:id, access_token:cfg.metaToken}}, 'IGPublish');
  if (!r.json || !r.json.id) throw new Error('Instagram publish ID missing.');
  instagramNotePublish_();
  return String(r.json.id);
}

/* =========================================================
 * FACEBOOK + THREADS OPTIONAL PUBLISHERS
 * ========================================================= */

function facebookGraphBase_(cfg) { return 'https://graph.facebook.com/' + cfg.graphVersion; }

function publishFacebookReel_(videoUrl, caption, idea, state, cfg) {

  if (!cfg.facebookEnabled) {
    return { skipped: true, reason: 'disabled' };
  }

  if (!cfg.facebookPageId) {
    throw new Error('FACEBOOK_PAGE_ID is missing.');
  }

  if (!cfg.facebookPageAccessToken) {
    throw new Error('FACEBOOK_PAGE_ACCESS_TOKEN is missing.');
  }

  if (!videoUrl) {
    throw new Error('Facebook Reel requires a public video URL.');
  }

  const cap = validateFacebookCaption_(caption);

  if (!cap.valid) {
    throw new Error('Facebook caption exceeds configured limit.');
  }

  const pageId = String(cfg.facebookPageId).trim();
  const token = String(cfg.facebookPageAccessToken).trim();
  const base = facebookGraphBase_(cfg);

  const authQuery = 'access_token=' + encodeURIComponent(token);

  log(
    'INFO',
    'Facebook Reel START page=' + pageId + ' graph=' + base +
      ' videoUrl=' + String(videoUrl).slice(0, 180),
    'facebook'
  );

  // STEP 1 — CREATE REEL UPLOAD SESSION
  const start = apiFetch(
    base + '/' + encodeURIComponent(pageId) + '/video_reels?upload_phase=start&' + authQuery,
    { method: 'post', contentType: 'application/x-www-form-urlencoded', payload: '' },
    'FacebookReelStart'
  );

  log('INFO', 'Facebook Reel START response=' + JSON.stringify(start.json || start.text).slice(0, 2000), 'facebook');

  const videoId = start.json && (start.json.video_id || start.json.id);
  const uploadUrl = start.json && start.json.upload_url;

  if (!videoId || !uploadUrl) {
    throw new Error(
      'Facebook Reel upload session missing video_id/upload_url. Response=' +
      String(start.text || '').slice(0, 1200)
    );
  }

  // STEP 2 — HOSTED VIDEO UPLOAD
  const upload = UrlFetchApp.fetch(uploadUrl, {
    method: 'post',
    headers: { Authorization: 'OAuth ' + token, file_url: String(videoUrl) },
    muteHttpExceptions: true
  });

  const uploadCode = upload.getResponseCode();
  const uploadBody = upload.getContentText();

  log('INFO', 'Facebook Reel UPLOAD response HTTP ' + uploadCode + ': ' + uploadBody.slice(0, 2000), 'facebook');

  if (uploadCode < 200 || uploadCode >= 300) {
    const e = new Error('Facebook Reel hosted upload HTTP ' + uploadCode + ': ' + uploadBody.slice(0, 1500));
    e.status = uploadCode;
    e.retryable = [408, 425, 429, 500, 502, 503, 504].indexOf(uploadCode) >= 0;
    throw e;
  }

  // STEP 3 — PUBLISH REEL
  const finishUrl =
    base + '/' + encodeURIComponent(pageId) + '/video_reels?' +
    'upload_phase=finish' +
    '&video_id=' + encodeURIComponent(String(videoId)) +
    '&video_state=PUBLISHED' +
    '&description=' + encodeURIComponent(cap.correctedText) +
    '&' + authQuery;

  const finish = apiFetch(
    finishUrl,
    { method: 'post', contentType: 'application/x-www-form-urlencoded', payload: '' },
    'FacebookReelPublish'
  );

  log('INFO', 'Facebook Reel FINISH response=' + JSON.stringify(finish.json || finish.text).slice(0, 2000), 'facebook');

  const finishJson = finish.json || {};

  const success =
    finishJson.success === true ||
    finishJson.success === 'true' ||
    !!finishJson.id ||
    !!finishJson.post_id;

  if (!success) {
    throw new Error(
      'Facebook Reel publish was not confirmed. HTTP=' + finish.code +
      ' response=' + String(finish.text || '').slice(0, 1500)
    );
  }

  // SAVE REEL STATE (kept separate from Story state so a Story failure
  // never causes this successful Reel to be republished).
  state.facebookVideoId = String(videoId);
  state.facebookStatus = 'PUBLISHED';
  state.facebookPublishedAt = new Date().toISOString();
  state.facebookCaptionLength = cap.length;
  state.facebookError = '';
  state.facebookLastResponse = JSON.stringify(finishJson).slice(0, 1800);

  saveSlotState(state);

  log('INFO', 'Facebook Reel PUBLISHED video_id=' + videoId + ' page=' + pageId, 'facebook');

  return {
    id: String(videoId),
    postId: String(finishJson.post_id || finishJson.id || ''),
    response: finishJson
  };
}


function publishFacebookStory_(videoUrl, state, cfg) {

  if (!cfg.facebookEnabled) {
    return { skipped: true, reason: 'facebook_disabled' };
  }

  if (!cfg.facebookStoryEnabled) {
    return { skipped: true, reason: 'facebook_story_disabled' };
  }

  if (!cfg.facebookPageId) {
    throw new Error('FACEBOOK_PAGE_ID is missing.');
  }

  if (!cfg.facebookPageAccessToken) {
    throw new Error('FACEBOOK_PAGE_ACCESS_TOKEN is missing.');
  }

  if (!videoUrl) {
    throw new Error('Facebook Story requires a public video URL.');
  }

  const pageId = String(cfg.facebookPageId).trim();
  const token = String(cfg.facebookPageAccessToken).trim();
  const base = facebookGraphBase_(cfg);
  const authQuery = 'access_token=' + encodeURIComponent(token);

  log('INFO', 'Facebook Story START page=' + pageId + ' videoUrl=' + String(videoUrl).slice(0, 180), 'facebook');

  // STEP 1 — CREATE STORY UPLOAD SESSION
  const start = apiFetch(
    base + '/' + encodeURIComponent(pageId) + '/video_stories?upload_phase=start&' + authQuery,
    { method: 'post', contentType: 'application/x-www-form-urlencoded', payload: '' },
    'FacebookStoryStart'
  );

  log('INFO', 'Facebook Story START response=' + JSON.stringify(start.json || start.text).slice(0, 2000), 'facebook');

  const videoId = start.json && (start.json.video_id || start.json.id);
  const uploadUrl = start.json && start.json.upload_url;

  if (!videoId || !uploadUrl) {
    throw new Error(
      'Facebook Story upload session missing video_id/upload_url. Response=' +
      String(start.text || '').slice(0, 1200)
    );
  }

  // STEP 2 — HOSTED VIDEO UPLOAD
  const upload = UrlFetchApp.fetch(uploadUrl, {
    method: 'post',
    headers: { Authorization: 'OAuth ' + token, file_url: String(videoUrl) },
    muteHttpExceptions: true
  });

  const uploadCode = upload.getResponseCode();
  const uploadBody = upload.getContentText();

  log('INFO', 'Facebook Story UPLOAD response HTTP ' + uploadCode + ': ' + uploadBody.slice(0, 2000), 'facebook');

  if (uploadCode < 200 || uploadCode >= 300) {
    const e = new Error('Facebook Story hosted upload HTTP ' + uploadCode + ': ' + uploadBody.slice(0, 1500));
    e.status = uploadCode;
    e.retryable = [408, 425, 429, 500, 502, 503, 504].indexOf(uploadCode) >= 0;
    throw e;
  }

  // STEP 3 — PUBLISH STORY
  const finishUrl =
    base + '/' + encodeURIComponent(pageId) + '/video_stories?' +
    'upload_phase=finish' +
    '&video_id=' + encodeURIComponent(String(videoId)) +
    '&' + authQuery;

  const finish = apiFetch(
    finishUrl,
    { method: 'post', contentType: 'application/x-www-form-urlencoded', payload: '' },
    'FacebookStoryPublish'
  );

  log('INFO', 'Facebook Story FINISH response=' + JSON.stringify(finish.json || finish.text).slice(0, 2000), 'facebook');

  const finishJson = finish.json || {};
  const postId = finishJson.post_id || finishJson.id || '';

  const success =
    finishJson.success === true ||
    finishJson.success === 'true' ||
    !!postId;

  if (!success) {
    throw new Error(
      'Facebook Story publish was not confirmed. HTTP=' + finish.code +
      ' response=' + String(finish.text || '').slice(0, 1200)
    );
  }

  // SAVE STORY STATE SEPARATELY
  state.facebookStoryId = String(postId || videoId);
  state.facebookStoryVideoId = String(videoId);
  state.facebookStoryStatus = 'PUBLISHED';
  state.facebookStoryPublishedAt = new Date().toISOString();
  state.facebookStoryError = '';
  state.facebookStoryLastResponse = JSON.stringify(finishJson).slice(0, 1800);

  saveSlotState(state);

  log(
    'INFO',
    'Facebook Story PUBLISHED storyVideoId=' + videoId +
      ' postId=' + (postId || '(none)') + ' page=' + pageId,
    'facebook'
  );

  return { id: String(postId || videoId), videoId: String(videoId), response: finishJson };
}


/* =========================================================
 * THREADS LONG-LIVED TOKEN AUTO-REFRESH
 * ========================================================= */

function threadsTokenProps_() {
  return PropertiesService.getScriptProperties();
}

function threadsTokenRefreshUrl_(token) {
  return 'https://graph.threads.net/refresh_access_token' +
    '?grant_type=th_refresh_token' +
    '&access_token=' + encodeURIComponent(token);
}

function threadsTokenRefreshDue_(props) {
  const now = Date.now();
  const nextCheck = Date.parse(props.getProperty(P.THREADS_TOKEN_NEXT_CHECK_AT) || '');
  if (nextCheck && now < nextCheck) return false;

  const expiresAt = Date.parse(props.getProperty(P.THREADS_TOKEN_EXPIRES_AT) || '');
  if (expiresAt) {
    const refreshAt = expiresAt - THREADS_TOKEN_REFRESH_LEAD_DAYS * 86400000;
    return now >= refreshAt;
  }

  // No expiry metadata exists yet. Try once now; if the token is less than
  // 24 hours old Meta will reject the refresh, and we will retry later.
  return true;
}

function scheduleThreadsTokenCheck_(props, whenMs) {
  props.setProperty(P.THREADS_TOKEN_NEXT_CHECK_AT, new Date(whenMs).toISOString());
}

function refreshThreadsAccessToken_(cfg) {
  if (!cfg || !cfg.threadsAccessToken) {
    throw new Error('THREADS_ACCESS_TOKEN is missing.');
  }

  const r = apiFetch(threadsTokenRefreshUrl_(cfg.threadsAccessToken), { method: 'get' }, 'ThreadsTokenRefresh');

  const token = r.json && String(r.json.access_token || '').trim();
  const expiresIn = Number(r.json && r.json.expires_in || 0);
  if (!token) {
    throw new Error('Threads token refresh returned no access_token: ' + String(r.text || '').slice(0, 500));
  }

  const props = threadsTokenProps_();
  const now = Date.now();
  const expiresAt = now + (expiresIn > 0 ? expiresIn * 1000 : THREADS_TOKEN_LIFETIME_DAYS * 86400000);

  props.setProperty(P.THREADS_ACCESS_TOKEN, token);
  props.setProperty(P.THREADS_TOKEN_LAST_REFRESH_AT, new Date(now).toISOString());
  props.setProperty(P.THREADS_TOKEN_EXPIRES_AT, new Date(expiresAt).toISOString());
  props.setProperty(P.THREADS_TOKEN_REFRESH_STATUS, 'REFRESHED');
  scheduleThreadsTokenCheck_(props, Math.max(now + THREADS_TOKEN_CHECK_INTERVAL_HOURS * 3600000, expiresAt - THREADS_TOKEN_REFRESH_LEAD_DAYS * 86400000));

  cfg.threadsAccessToken = token;
  log('INFO', 'Threads long-lived token refreshed successfully. New expiry=' + new Date(expiresAt).toISOString(), 'threads-auth');
  return cfg;
}

function ensureThreadsAccessTokenFresh_(cfg) {
  if (!cfg || !cfg.threadsEnabled || !cfg.threadsAccessToken) return cfg;

  const props = threadsTokenProps_();
  if (!threadsTokenRefreshDue_(props)) return cfg;

  const now = Date.now();

  try {
    return refreshThreadsAccessToken_(cfg);
  } catch (e) {
    const msg = String(e && e.message || e);
    props.setProperty(P.THREADS_TOKEN_REFRESH_STATUS, 'RETRY_PENDING');

    // Do not retry every 5-minute watchdog tick. A fresh token may simply be
    // under Meta's 24-hour minimum refresh age.
    scheduleThreadsTokenCheck_(props, now + THREADS_TOKEN_CHECK_INTERVAL_HOURS * 3600000);
    log('WARN', 'Threads token refresh not completed: ' + msg, 'threads-auth');
    return cfg;
  }
}

/**
 * Run once after placing your current 60-day Threads token in
 * THREADS_ACCESS_TOKEN. Lets the watchdog establish the real expiry by
 * calling Meta's refresh endpoint when eligible.
 */
function INIT_THREADS_TOKEN_AUTO_REFRESH() {
  const props = threadsTokenProps_();
  const token = String(props.getProperty(P.THREADS_ACCESS_TOKEN) || '').trim();
  if (!token) throw new Error('Set Script Property THREADS_ACCESS_TOKEN first.');

  const now = Date.now();
  props.deleteProperty(P.THREADS_TOKEN_EXPIRES_AT);
  props.setProperty(P.THREADS_TOKEN_REFRESH_STATUS, 'INITIALIZED');
  scheduleThreadsTokenCheck_(props, now);

  log('INFO', 'Threads token auto-refresh initialized. The watchdog will immediately test the current unexpired token and then maintain its 60-day lifetime automatically.', 'threads-auth');
  return {
    ok: true,
    nextCheckAt: props.getProperty(P.THREADS_TOKEN_NEXT_CHECK_AT),
    status: props.getProperty(P.THREADS_TOKEN_REFRESH_STATUS)
  };
}

function TEST_THREADS_TOKEN_AUTO_REFRESH() {
  const cfg = loadConfig();
  if (!cfg.threadsEnabled) throw new Error('THREADS_ENABLED is false.');
  if (!cfg.threadsAccessToken) throw new Error('THREADS_ACCESS_TOKEN is missing.');
  const before = PropertiesService.getScriptProperties().getProperty(P.THREADS_TOKEN_EXPIRES_AT) || '';
  const result = ensureThreadsAccessTokenFresh_(cfg);
  const props = PropertiesService.getScriptProperties();
  const report = {
    enabled: result.threadsEnabled,
    tokenPresent: !!result.threadsAccessToken,
    previousExpiresAt: before || null,
    expiresAt: props.getProperty(P.THREADS_TOKEN_EXPIRES_AT) || null,
    lastRefreshAt: props.getProperty(P.THREADS_TOKEN_LAST_REFRESH_AT) || null,
    nextCheckAt: props.getProperty(P.THREADS_TOKEN_NEXT_CHECK_AT) || null,
    status: props.getProperty(P.THREADS_TOKEN_REFRESH_STATUS) || null
  };
  console.log(JSON.stringify(report, null, 2));
  return report;
}

function threadsBase_(cfg) { return 'https://graph.threads.net'; }

function publishThreadsVideo_(videoUrl, caption, idea, state, cfg) {
  if (!cfg.threadsEnabled) return { skipped: true, reason: 'disabled' };
  const cap = validateThreadsText_(caption);
  if (!cap.valid) throw new Error('Threads caption exceeds 500-character limit.');

  const createUrl = threadsBase_(cfg) + '/' + encodeURIComponent(cfg.threadsUserId) + '/threads?media_type=VIDEO&video_url=' + encodeURIComponent(videoUrl) + '&text=' + encodeURIComponent(cap.correctedText) + '&alt_text=' + encodeURIComponent(idea.threadsAltText || idea.concept) + '&access_token=' + encodeURIComponent(cfg.threadsAccessToken);
  const c = apiFetch(createUrl, { method: 'post' }, 'ThreadsContainer');
  const containerId = c.json && c.json.id;
  if (!containerId) throw new Error('Threads container ID missing.');
  state.threadsContainerId = String(containerId);
  saveSlotState(state);

  let status = {};
  for (let i = 0; i < 6; i++) {
    status = apiFetch(threadsBase_(cfg) + '/' + encodeURIComponent(containerId) + '?fields=id,status&access_token=' + encodeURIComponent(cfg.threadsAccessToken), { method: 'get' }, 'ThreadsStatus').json || {};
    if (status.status === 'FINISHED') break;
    if (status.status === 'ERROR' || status.status === 'EXPIRED') throw new Error('Threads container failed: ' + JSON.stringify(status));
    Utilities.sleep(5000);
  }
  if (status.status !== 'FINISHED') throw new Error('Threads container did not reach FINISHED state.');

  const pub = apiFetch(threadsBase_(cfg) + '/' + encodeURIComponent(cfg.threadsUserId) + '/threads_publish?creation_id=' + encodeURIComponent(containerId) + '&access_token=' + encodeURIComponent(cfg.threadsAccessToken), { method: 'post' }, 'ThreadsPublish');
  if (!pub.json || !pub.json.id) throw new Error('Threads publish ID missing.');
  state.threadsPostId = String(pub.json.id);
  state.threadsStatus = 'PUBLISHED';
  state.threadsPublishedAt = new Date().toISOString();
  state.threadsCaptionLength = cap.length;
  saveSlotState(state);
  return { id: String(pub.json.id) };
}

function publishOptionalMetaPlatforms_(state, idea, cfg) {
  if (!state.igPublicUrl) return true;
  const now = Date.now();
  const due = [];

  if (cfg.facebookEnabled && !state.facebookVideoId) {
    const at = state.facebookPublishAt ? Date.parse(state.facebookPublishAt) : Date.parse(getBestPublishTime_('facebook', state.slot, state.date));
    state.facebookPublishAt = new Date(at).toISOString();
    if (now >= at) due.push('facebook'); else state.facebookStatus = 'SCHEDULED';
  }
  if (cfg.facebookEnabled && cfg.facebookStoryEnabled && !state.facebookStoryId) {
    const at = state.facebookStoryPublishAt ? Date.parse(state.facebookStoryPublishAt) : Date.parse(getBestPublishTime_('facebook', state.slot, state.date));
    state.facebookStoryPublishAt = new Date(at).toISOString();
    if (now >= at) due.push('facebookStory'); else state.facebookStoryStatus = 'SCHEDULED';
  }
  if (cfg.threadsEnabled && !state.threadsPostId) {
    const at = state.threadsPublishAt ? Date.parse(state.threadsPublishAt) : Date.parse(getBestPublishTime_('threads', state.slot, state.date));
    state.threadsPublishAt = new Date(at).toISOString();
    if (now >= at) due.push('threads'); else state.threadsStatus = 'SCHEDULED';
  }

  saveSlotState(state);

  if (due.indexOf('facebook') >= 0 && cfg.facebookEnabled && !state.facebookVideoId) {
    try {
      publishFacebookReel_(state.igPublicUrl, seoBuildFacebookCaption_(idea), idea, state, cfg);
    } catch (e) {
      state.facebookStatus = 'FAILED'; addError(state, 'facebook', e); saveSlotState(state);
      log('WARN', 'Facebook Reel failed without blocking other destinations: ' + e.message, 'facebook');
    }
  }

  if (due.indexOf('facebookStory') >= 0 && cfg.facebookEnabled && cfg.facebookStoryEnabled && !state.facebookStoryId) {
    try {
      publishFacebookStory_(state.igPublicUrl, state, cfg);
    } catch (e) {
      state.facebookStoryStatus = 'FAILED'; addError(state, 'facebook_story', e); saveSlotState(state);
      log('WARN', 'Facebook Story failed without blocking other destinations: ' + e.message, 'facebook-story');
    }
  }

  if (due.indexOf('threads') >= 0 && cfg.threadsEnabled && !state.threadsPostId) {
    try { publishThreadsVideo_(state.igPublicUrl, seoBuildThreadsText_(idea), idea, state, cfg); }
    catch (e) { state.threadsStatus = 'FAILED'; addError(state, 'threads', e); saveSlotState(state); log('WARN', 'Threads publish failed without blocking other platforms: ' + e.message, 'threads'); }
  }

  const facebookDone = !cfg.facebookEnabled || !!state.facebookVideoId || state.facebookStatus === 'FAILED';
  const facebookStoryDone = !cfg.facebookEnabled || !cfg.facebookStoryEnabled || !!state.facebookStoryId || state.facebookStoryStatus === 'FAILED';
  const threadsDone = !cfg.threadsEnabled || !!state.threadsPostId || state.threadsStatus === 'FAILED';
  return facebookDone && facebookStoryDone && threadsDone;
}


/* =========================================================
 * YOUTUBE METADATA
 * ========================================================= */

function utf8Bytes_(text) {
  return Utilities.newBlob(String(text || '')).getBytes().length;
}

function trimUtf8Bytes_(text, maxBytes) {
  let s = String(text || '').trim();
  if (utf8Bytes_(s) <= maxBytes) return s;
  while (s && utf8Bytes_(s + '…') > maxBytes) s = s.slice(0, -1);
  return s.trim() + '…';
}

function youtubeText_(text, max) {
  return trimUtf8Bytes_(String(text || '').replace(/\r/g, ''), max || YOUTUBE_DESCRIPTION_MAX_BYTES);
}

function youtubeTags_(tags) {
  // Keep a conservative, API-safe tag list. YouTube's total tag field is
  // limited to 500 characters; we deliberately target 450 UTF-8 bytes.
  const fallback = ['ai superhero', 'original superhero', 'multiverse', 'futuristic city', 'cinematic ai'];
  const input = Array.isArray(tags) ? tags : String(tags || '').split(',');
  const out = [];
  const seen = Object.create(null);
  const maxTagLength = 100;
  const maxTagCount = 30;
  const safeByteBudget = Math.min(Number(YOUTUBE_TAGS_MAX_BYTES) || 500, 450);

  avmFilterIpSafe_(input).forEach(function(value) {
    if (value === null || value === undefined) return;

    let tag = String(value);
    try {
      if (typeof tag.normalize === 'function') tag = tag.normalize('NFC');
    } catch (e) {}

    // Remove control/format characters, markup delimiters and commas
    // (commas are separators in legacy tag strings and are unsafe in a tag).
    tag = tag.replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ');
    tag = tag.replace(/[<>`,"]/g, ' ');
    tag = tag.replace(/\s+/g, ' ').trim();
    tag = tag.replace(/^#+/, '').trim();

    // Retain letters (including non-English scripts), numbers, spaces and
    // a small set of ordinary keyword punctuation.
    tag = tag.replace(/[^\p{L}\p{N}\s&'-]/gu, ' ');
    tag = tag.replace(/\s+/g, ' ').trim();
    if (!tag) return;

    // Avoid a tag ending in punctuation or consisting only of punctuation.
    tag = tag.replace(/^[&'-]+|[&'-]+$/g, '').trim();
    if (!tag) return;

    if (tag.length > maxTagLength) tag = tag.substring(0, maxTagLength).trim();
    if (!tag) return;

    const key = tag.toLocaleLowerCase();
    if (seen[key] || out.length >= maxTagCount) return;

    const candidate = out.concat([tag]).join(',');
    if (utf8Bytes_(candidate) > safeByteBudget) return;

    seen[key] = true;
    out.push(tag);
  });

  // Use known-good English fallback tags if all generated tags were rejected.
  if (!out.length) return fallback;
  return out;
}
function validateYouTubeTags_(tags) {
  const clean = youtubeTags_(tags);
  const bytes = utf8Bytes_(clean.join(','));

  return {
    valid: clean.length > 0 && bytes <= YOUTUBE_TAGS_MAX_BYTES,
    tags: clean,
    bytes: bytes,
    maxBytes: Math.min(Number(YOUTUBE_TAGS_MAX_BYTES) || 500, 450),
    count: clean.length,
    reason: clean.length === 0
      ? 'No valid YouTube tags.'
      : (bytes <= YOUTUBE_TAGS_MAX_BYTES ? 'OK' : 'YouTube tags exceed byte limit.')
  };
}

function youtubeHashtags_(a) {
  const out = [], seen = {};
  (Array.isArray(a) ? a : []).forEach(h => {
    h = String(h || '').trim().replace(/\s+/g, '');
    if (h.charAt(0) !== '#') h = '#' + h;
    if (!/^#[A-Za-z0-9_]+$/.test(h)) return;
    const k = h.toLowerCase();
    if (!seen[k]) { seen[k] = 1; out.push(h); }
  });
  return out.slice(0, 5);
}

function validateTextLimit_(text, max, name) {
  const value = String(text || '').trim();
  return { valid: value.length <= max, length: value.length, maxLength: max, remaining: max - value.length, reason: value.length <= max ? 'OK' : name + ' exceeds limit', correctedText: value.length <= max ? value : value.slice(0, max).trim() };
}

function validateInstagramCaption_(caption) { return validateTextLimit_(caption, INSTAGRAM_CAPTION_MAX, 'Instagram caption'); }
function validateFacebookCaption_(caption) { return validateTextLimit_(caption, FACEBOOK_CAPTION_MAX, 'Facebook description'); }
function validateThreadsText_(text) { return validateTextLimit_(text, THREADS_TEXT_MAX, 'Threads text'); }
function validateYouTubeTitle_(title) { return validateTextLimit_(title, YOUTUBE_TITLE_MAX, 'YouTube title'); }
function validateYouTubeDescription_(description) {
  const v = String(description || '').trim();
  return { valid: utf8Bytes_(v) <= YOUTUBE_DESCRIPTION_MAX_BYTES, length: v.length, bytes: utf8Bytes_(v), maxBytes: YOUTUBE_DESCRIPTION_MAX_BYTES, correctedText: trimUtf8Bytes_(v, YOUTUBE_DESCRIPTION_MAX_BYTES) };
}

/*
 * Generic mega-tags. They put the post into feeds with millions of
 * competing items and drag watch time down. They are never used.
 */
const HASHTAG_BLOCKLIST = {
  '#fyp': 1, '#fypage': 1, '#foryou': 1, '#foryoupage': 1, '#viral': 1,
  '#viralvideo': 1, '#trending': 1, '#explore': 1, '#explorepage': 1,
  '#instagood': 1, '#instadaily': 1, '#love': 1, '#photooftheday': 1,
  '#follow': 1, '#followforfollow': 1, '#f4f': 1, '#l4l': 1,
  '#like4like': 1, '#likeforlike': 1, '#reels': 1, '#reel': 1,
  '#reelsinstagram': 1, '#video': 1, '#youtube': 1, '#shorts': 1,
  '#ai': 1, '#art': 1, '#satisfying': 1, '#asmr': 1,
  '#trendingreels': 1, '#viralreels': 1,
  '#superhero': 1, '#superheroes': 1, '#scifi': 1, '#animation': 1,
  '#aiart': 1, '#aivideo': 1, '#aigenerated': 1, '#fanart': 1, '#fanmade': 1,
  '#marvel': 1, '#avengers': 1, '#mcu': 1, '#dc': 1, '#dccomics': 1,
  '#disney': 1, '#marvelstudios': 1, '#avengersmetaverse': 1
};

/* Niche anchors. Used only to top up, never to lead. */
// No franchise or brand-name tags: the page handle is promoted in the CTA.
const HASHTAG_NICHE_ANCHORS = [
  '#AISuperhero', '#OriginalSuperhero', '#AIUniverse',
  '#Multiverse', '#CinematicAI', '#SciFiArt',
  '#FuturisticCity', '#SatisfyingAI'
];

const INSTAGRAM_HASHTAG_TARGET = 5;


function keywordToHashtag_(keyword) {
  const parts = String(keyword || '').match(/[A-Za-z0-9]+/g) || [];
  // A 6-word long-tail phrase makes an unreadable hashtag nobody searches,
  // so only short phrases are converted.
  if (!parts.length || parts.length > 3) return '';
  return '#' + parts.map(function (w) {
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }).join('');
}

function titleCaseKeyword_(keyword) {
  const small = { a:1, an:1, the:1, of:1, in:1, on:1, at:1, and:1, or:1, to:1, with:1, for:1 };
  return String(keyword || '').trim().split(/\s+/).map(function (w, i) {
    if (i > 0 && small[w.toLowerCase()]) return w.toLowerCase();
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
}


/*
 * Tiered hashtag selection.
 *   Tier A  the AI's concept-specific tags        (highest relevance)
 *   Tier B  tags derived from the SEO keywords    (search intent)
 *   Tier C  niche anchors                         (category placement)
 * Generic mega-tags are dropped, and any tag used 3+ times in the recent
 * window is held back so the account does not publish the same hashtag
 * fingerprint every day.
 */
function normalizeHashtags_(hashtags, primaryKeyword, extraKeywords) {
  const out = [], seen = {}, deferred = [];

  const recent = getRecentConceptHistory_().slice(0, 21);
  const recentCounts = {};
  recent.forEach(item => ((item && item.hashtags) || []).forEach(h => {
    const k = String(h || '').toLowerCase();
    recentCounts[k] = (recentCounts[k] || 0) + 1;
  }));

  const push = function (h, allowRepeat) {
    h = String(h || '').trim().replace(/\s+/g, '');
    if (!h) return;
    if (h.charAt(0) !== '#') h = '#' + h;
    if (!/^#[A-Za-z0-9_]{3,60}$/.test(h)) return;
    const k = h.toLowerCase();
    if (seen[k] || HASHTAG_BLOCKLIST[k]) return;
    if (!avmIpSafe_(h)) return; // never a franchise / character tag
    if (!allowRepeat && recentCounts[k] >= 3) { deferred.push(h); return; }
    seen[k] = 1;
    out.push(h);
  };

  // The primary-keyword tag leads, so the 5-tag cap can never cut it.
  push(keywordToHashtag_(primaryKeyword), true);

  (Array.isArray(hashtags) ? hashtags : []).forEach(function (h) { push(h, false); });

  (Array.isArray(extraKeywords) ? extraKeywords : []).slice(0, 6)
    .forEach(function (k) { push(keywordToHashtag_(k), false); });

  const anchorOffset = new Date().getDate() % HASHTAG_NICHE_ANCHORS.length;
  for (let i = 0; i < HASHTAG_NICHE_ANCHORS.length && out.length < INSTAGRAM_HASHTAG_TARGET; i++) {
    push(HASHTAG_NICHE_ANCHORS[(anchorOffset + i) % HASHTAG_NICHE_ANCHORS.length], false);
  }

  deferred.forEach(function (h) {
    if (out.length < INSTAGRAM_HASHTAG_TARGET) { seen[h.toLowerCase()] = 1; out.push(h); }
  });

  return out.slice(0, INSTAGRAM_HASHTAG_TARGET);
}
/* ---------------------------------------------------------------
 * SEO COPY BUILDERS
 * ------------------------------------------------------------- */

function stripCaps_(text) {
  return String(text || '').replace(/\b[A-Z]{4,}\b/g, function (w) {
    return w.charAt(0) + w.slice(1).toLowerCase();
  });
}

function containsKeyword_(text, keyword) {
  if (!keyword) return true;
  return String(text || '').toLowerCase().indexOf(String(keyword).toLowerCase()) >= 0;
}

/*
 * YouTube title. Real limit is 100 characters. The primary keyword is
 * placed in the title if the model left it out, ALL-CAPS shouting is
 * normalised, and ' #Shorts' is only appended when it genuinely fits.
 */
function seoBuildYouTubeTitle_(idea, short) {
  // Lead with the actual topic keyword. Do not append #Shorts: YouTube
  // classifies Shorts from the video format and the hashtag wastes title space.
  const kw = String(idea.primaryKeyword || '').trim();
  let modelTitle = stripCaps_(String(idea.youtubeTitle || idea.concept || '').trim().replace(/\s+/g, ' '));
  const kwDisplay = titleCaseKeyword_(kw);

  if (kw && !containsKeyword_(modelTitle, kw)) {
    modelTitle = kwDisplay + ' | ' + modelTitle;
  } else if (kw) {
    // Move the primary keyword to the beginning when the generated title
    // contains it later, while preserving the useful remainder.
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(escaped, 'i');
    const match = modelTitle.match(re);
    if (match && match.index > 0) {
      const remainder = (modelTitle.slice(0, match.index) + modelTitle.slice(match.index + match[0].length))
        .replace(/^[\s|:\u2014\u2013-]+|[\s|:\u2014\u2013-]+$/g, '').trim();
      modelTitle = kwDisplay + (remainder ? ' | ' + remainder : '');
    }
  }

  return trimUtf8Bytes_(modelTitle || kwDisplay || 'AI Superhero', YOUTUBE_TITLE_MAX);
}

/*
 * YouTube description. The first ~150 characters are what YouTube shows
 * in search results, so the hook and the primary keyword go there.
 */
function seoBuildYouTubeDescription_(idea, hashtags) {
  const kw = String(idea.primaryKeyword || '').trim();
  const concept = String(idea.concept || '').trim();
  const lines = [];

  // First 1–2 lines are written for people, with the primary search phrase
  // naturally present. Avoid artificial regional-search/AEO keyword blocks.
  let opener = String(idea.visualHook || idea.youtubeTitle || concept).trim();
  if (kw && !containsKeyword_(opener, kw)) {
    opener = opener.replace(/[.!?\s]+$/, '') + ' — ' + kw + '.';
  }
  if (opener) lines.push(opener);

  const body = usableSentence_(idea.seoSentence, opener) ||
    usableSentence_(idea.youtubeDescription, opener);
  if (body && body.toLowerCase() !== opener.toLowerCase()) {
    lines.push('');
    lines.push(body);
  }

  const payoff = String(idea.visualPayoff || '').trim();
  if (payoff && !idea.payoffIsPlaceholder && !containsKeyword_(opener + ' ' + body, payoff)) {
    lines.push('');
    lines.push('Watch for: ' + payoff.replace(/[.!?]+$/, '') + '.');
  }

  lines.push('');
  lines.push('A short, original AI-generated clip for fans of superheroes, multiverse battles, future worlds and satisfying AI effects.');
  lines.push('Original characters, visuals and audio. No real actors, no copyrighted characters or music.');
  lines.push(AVM_DISCLAIMER);
  lines.push('Follow ' + BRAND_INSTAGRAM_HANDLE + ' for a new hero every day.');

  if (hashtags && hashtags.length) {
    lines.push('');
    lines.push(hashtags.slice(0, 3).join(' '));
  }

  return trimUtf8Bytes_(lines.join('\n'), YOUTUBE_DESCRIPTION_MAX_BYTES);
}

/*
 * CTA variant banks. A single fixed CTA on every video trains viewers to
 * skip it and gives platforms an identical string to key off. pickCTA_
 * rotates deterministically by concept + slot + day.
 */
const INSTAGRAM_CTA_VARIANTS = [
  'Save this and follow @avengers_metaverse for a new hero every day.',
  'Hero or villain? Tell us in the comments, then follow for more.',
  'Share this with the friend who would join this team.',
  'Save this before it scrolls away. The multiverse keeps growing.',
  'Which power would you take? Comment below and follow @avengers_metaverse.',
  'A new original hero lands here every day. Tap follow so you don\'t miss one.'
];

const FACEBOOK_CTA_VARIANTS = [
  'Follow Avengers Metaverse for a new original AI hero every day.',
  'Comment your pick: hero or villain? Then follow for more.',
  'Share this with the friend who would join this team.',
  'Follow along. A new world opens here every day.'
];

function pickCTA_(list, idea, slot) {
  const seed = Math.abs(String(idea && idea.concept || '').length * 7 + Number(slot || 1) * 3 + new Date().getDate());
  return list[seed % list.length];
}
/*
 * Instagram Reel caption. Instagram indexes caption text for in-app search,
 * so the primary keyword goes in line one — the only line visible before
 * "more". Hashtags sit at the bottom, separated.
 */
function seoBuildInstagramCaption_(idea, captionOverride) {
  if (idea && idea._seoApplied && !captionOverride && idea.instagramReelCaption) {
    return String(idea.instagramReelCaption);
  }
  const kw = String(idea.primaryKeyword || '').trim();

  let first = String(captionOverride || idea.instagramReelCaption || idea.visualHook || '')
    .trim().split('\n')[0].trim();
  first = ensureKeywordEarly_(first, kw, 125);

  const parts = [first];

  let body = usableSentence_(idea.seoSentence, first);
  if (!body && !idea.payoffIsPlaceholder) body = usableSentence_(idea.visualPayoff, first);
  if (body) parts.push(body);

  const send = String(idea.sendPrompt || '').trim();
  parts.push(send.length >= 10 ? send : pickCTA_(INSTAGRAM_CTA_VARIANTS, idea, idea.slot));

  const loc = localizedKeywordLine_(idea, 5);
  if (loc) parts.push(loc);

  if (idea.aiDisclosureRequired !== false) parts.push('Made with AI.');
  parts.push(AVM_DISCLAIMER);

  const tags = normalizeHashtags_(
    idea.instagramHashtags,
    kw,
    [].concat(idea.secondaryKeywords || [], idea.longTailKeywords || [])
  );

  const caption = parts.join('\n\n') + (tags.length ? '\n\n' + tags.join(' ') : '');
  return validateInstagramCaption_(caption).correctedText;
}
/*
 * Facebook Page caption. Deliberately NOT the Instagram caption reused:
 * Facebook's limit is 63,206 characters, hashtag blocks read as spam there,
 * and readers engage with more context per post.
 */
function seoBuildFacebookCaption_(idea) {
  if (idea && idea._seoApplied && idea.facebookCaption) return String(idea.facebookCaption);
  const kw = String(idea.primaryKeyword || '').trim();

  let first = String(idea.facebookCaption || idea.visualHook || idea.concept)
    .trim().split('\n')[0].trim();
  first = ensureKeywordEarly_(first, kw, 200);

  const parts = [first];

  const body = usableSentence_(idea.facebookDescription, first) || usableSentence_(idea.seoSentence, first);
  if (body) parts.push(body);

  parts.push(pickCTA_(FACEBOOK_CTA_VARIANTS, idea, idea.slot));

  const loc = localizedKeywordLine_(idea, 5);
  if (loc) parts.push(loc);

  if (idea.aiDisclosureRequired !== false) parts.push('Made with AI.');
  parts.push(AVM_DISCLAIMER);

  const tag = keywordToHashtag_(kw);
  if (tag && avmIpSafe_(tag)) parts.push(tag);

  const caption = parts.join('\n\n');
  return validateFacebookCaption_(caption).correctedText;
}
/*
 * Threads text. Threads ranks on reply depth and engagement velocity, not
 * hashtag volume. Conversational tone, one tag maximum, ends on a question.
 */
function seoBuildThreadsText_(idea) {
  const kw = String(idea.primaryKeyword || '').trim();

  let first = String(idea.threadsCaption || idea.visualHook || idea.concept)
    .trim().split('\n')[0].trim();

  if (kw && !containsKeyword_(first, kw)) {
    first = first.replace(/[.!?\s]+$/, '') + ' — ' + kw + '.';
  }

  const parts = [first];

  const prompt = String(idea.engagementPrompt || '').trim();
  if (prompt && !containsKeyword_(first, prompt)) parts.push(prompt);

  if (idea.aiDisclosureRequired !== false) parts.push('Made with AI.');

  const tag = keywordToHashtag_(kw);
  if (tag) parts.push(tag);

  return validateThreadsText_(parts.join('\n\n')).correctedText;
}


/* ---------------------------------------------------------------
 * INSTAGRAM DAILY PUBLISH GUARD
 * ------------------------------------------------------------- */

function instagramPublishCount_() {
  const props = PropertiesService.getScriptProperties();
  let data = {};
  try { data = JSON.parse(props.getProperty(INSTAGRAM_PUBLISH_COUNT_KEY) || '{}'); } catch (e) {}
  return (data.date === getISTDate()) ? Number(data.count || 0) : 0;
}

function instagramNotePublish_() {
  PropertiesService.getScriptProperties().setProperty(
    INSTAGRAM_PUBLISH_COUNT_KEY,
    JSON.stringify({ date: getISTDate(), count: instagramPublishCount_() + 1 })
  );
}

function instagramPublishAllowed_() {
  return instagramPublishCount_() < INSTAGRAM_MAX_PUBLISH_PER_DAY;
}


/* =========================================================
 * CONTENT ROUTING
 * ========================================================= */

function getContentRoute_(idea, slot) {
  return {
    slot: Number(slot),
    contentType: 'VIDEO',
    youtubeType: 'SHORT',
    youtubeAspect: '9:16',
    instagram: 'REEL+STORY',
    facebook: 'REEL'
  };
}


/* =========================================================
 * YOUTUBE METADATA BUILDER
 * ========================================================= */

const YOUTUBE_GENERIC_TAG_BLOCKLIST_ = {
  'ai': 1, 'ai video': 1, 'ai art': 1, 'superhero': 1, 'animation': 1,
  'cinematic': 1, 'satisfying': 1, 'sci fi': 1, 'scifi': 1,
  'asmr': 1, 'shorts': 1, 'youtube shorts': 1, 'viral': 1, 'trending': 1
};

function filterYouTubeSpecificTags_(tags) {
  return (Array.isArray(tags) ? tags : []).filter(function (tag) {
    const key = String(tag || '').toLowerCase().replace(/\s+/g, ' ').trim();
    return key && !YOUTUBE_GENERIC_TAG_BLOCKLIST_[key] && avmIpSafe_(key);
  });
}

function buildYouTubeMetadata_(idea, slot, scheduledAt) {
  const short = slot === 2 || String(idea.youtubeType).toUpperCase() === 'SHORT';
  const v14 = idea._seoApplied === true;

  const title = v14 ? String(idea.youtubeTitle) : seoBuildYouTubeTitle_(idea, short);

  // YouTube surfaces the first three hashtags above the title.
  const hs = v14 && idea.youtubeHashtags && idea.youtubeHashtags.length
    ? idea.youtubeHashtags.slice(0, 3)
    : youtubeHashtags_(
    (idea.youtubeHashtags && idea.youtubeHashtags.length
      ? idea.youtubeHashtags
      : normalizeHashtags_(idea.instagramHashtags, idea.primaryKeyword,
          [].concat(idea.secondaryKeywords || [])))
  ).slice(0, 3);

  const desc = v14 ? String(idea.youtubeDescription) : seoBuildYouTubeDescription_(idea, hs);

  // Keep tags tightly related to this video's subject. Do not append broad
  // semantic or rotating multilingual keyword packs: tags are secondary
  // discovery metadata, not a place to stuff every market/language.
  const tagSource = v14 ? (idea.youtubeTags || []).slice() : []
    .concat(idea.primaryKeyword ? [idea.primaryKeyword] : [])
    .concat(Array.isArray(idea.secondaryKeywords) ? idea.secondaryKeywords.slice(0, 5) : [])
    .concat(Array.isArray(idea.longTailKeywords) ? idea.longTailKeywords.slice(0, 3) : [])
    .concat(filterYouTubeSpecificTags_(Array.isArray(idea.youtubeTags) ? idea.youtubeTags.slice(0, 8) : []));

  const tagCheck = validateYouTubeTags_(tagSource);
  if (!tagCheck.valid) {
    throw new Error('YouTube metadata tags validation failed: ' + tagCheck.reason);
  }
  const tags = tagCheck.tags;

  const titleCheck = validateYouTubeTitle_(title);
  const descCheck = validateYouTubeDescription_(desc);
  if (!titleCheck.valid || !descCheck.valid) throw new Error('YouTube metadata validation failed.');

  return {
    title: title, description: desc, tags: tags, hashtags: hs,
    categoryId: YOUTUBE_CATEGORY_ID, defaultLanguage: 'en', defaultAudioLanguage: 'en',
    privacyStatus: (scheduledAt && YOUTUBE_SCHEDULE_ENABLED) ? 'private' : 'public',
    publishAt: scheduledAt && YOUTUBE_SCHEDULE_ENABLED ? scheduledAt : null,
    license: 'youtube', embeddable: true, publicStatsViewable: true,
    selfDeclaredMadeForKids: false, containsSyntheticMedia: true,
    notifySubscribers: true, youtubeType: short ? 'SHORT' : 'VIDEO',
    seoPrimaryKeyword: idea.primaryKeyword || '',
    seoSecondaryKeywords: idea.secondaryKeywords || [],
    seoLongTailKeywords: idea.longTailKeywords || [],
    validation: { title: titleCheck, description: descCheck, tags: tagCheck, tagsBytes: tagCheck.bytes }
  };
}


/* =========================================================
 * YOUTUBE SERVICE
 * ========================================================= */

function getYouTubeService_() {

  if (typeof YouTube === 'undefined' || !YouTube.Videos || !YouTube.Videos.insert) {
    throw new Error('Enable Apps Script Advanced Service: YouTube Data API v3.');
  }

  return YouTube;
}


/* =========================================================
 * YOUTUBE PLAYLIST AUTO-ROUTING + PAID PROMOTION DECLARATION
 * ========================================================= */

// This is the requested default. Change to true only for a video that really
// includes paid product placement, sponsorship, endorsement, or other
// branded content covered by YouTube's disclosure rules.
const YOUTUBE_HAS_PAID_PROMOTION = false;
const YOUTUBE_AUTO_PLAYLIST_CACHE_KEY = 'AVM_YOUTUBE_AUTO_PLAYLIST_MAP_V1';
const YOUTUBE_AUTO_PLAYLIST_CACHE_SECONDS = 21600;

// YouTube is OFF for Avengers Metaverse. Playlist names are kept only so
// the routing code stays consistent if YouTube is ever re-enabled.
const YOUTUBE_AUTO_PLAYLIST_NAMES = {
  new: 'New This Week',
  heroes: 'Original AI Heroes & Villains',
  multiverse: 'Multiverse Battles',
  worlds: 'Future Worlds',
  effects: 'Satisfying AI Effects'
};

function normalizeYouTubePlaylistName_(value) {
  return String(value || '').toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Retrieve all playlists owned by the authenticated channel. The YouTube
 * Data API requires mine=true for this account-owned playlist lookup.
 */
function getOwnedYouTubePlaylistMap_() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get(YOUTUBE_AUTO_PLAYLIST_CACHE_KEY);
  if (cached) {
    try { return JSON.parse(cached); } catch (e) {}
  }

  const yt = getYouTubeService_();
  const byTitle = {};
  let pageToken = '';
  let pageCount = 0;

  do {
    const args = { mine: true, maxResults: 50 };
    if (pageToken) args.pageToken = pageToken;
    const response = yt.Playlists.list('snippet', args);
    (response && response.items ? response.items : []).forEach(function (item) {
      const title = item && item.snippet && item.snippet.title;
      const id = item && item.id;
      if (!title || !id) return;
      byTitle[normalizeYouTubePlaylistName_(title)] = {
        id: String(id),
        title: String(title)
      };
    });
    pageToken = response && response.nextPageToken ? response.nextPageToken : '';
    pageCount++;
  } while (pageToken && pageCount < 20);

  cache.put(YOUTUBE_AUTO_PLAYLIST_CACHE_KEY, JSON.stringify(byTitle), YOUTUBE_AUTO_PLAYLIST_CACHE_SECONDS);
  return byTitle;
}

function RESET_YOUTUBE_AUTO_PLAYLIST_CACHE() {
  CacheService.getScriptCache().remove(YOUTUBE_AUTO_PLAYLIST_CACHE_KEY);
  log('INFO', 'YouTube auto-playlist cache cleared.', 'youtube-playlist');
  return { ok: true, message: 'Playlist list will be fetched fresh on the next lookup.' };
}

function TEST_YOUTUBE_AUTO_PLAYLIST_LOOKUP() {
  const map = getOwnedYouTubePlaylistMap_();
  const result = Object.keys(YOUTUBE_AUTO_PLAYLIST_NAMES).map(function (key) {
    const title = YOUTUBE_AUTO_PLAYLIST_NAMES[key];
    const item = map[normalizeYouTubePlaylistName_(title)];
    return { key: key, title: title, found: !!item, playlistId: item ? item.id : '' };
  });
  const report = {
    ok: result.every(function (x) { return x.found; }),
    channelId: YOUTUBE_CHANNEL_ID,
    playlists: result
  };
  log(report.ok ? 'INFO' : 'WARN', 'YouTube owned-playlist lookup: ' + JSON.stringify(report), 'youtube-playlist');
  return report;
}

/**
 * Pick one topical playlist from the idea/title/caption metadata. New This
 * Week is always added separately by ensureYouTubePlaylistAssignment_().
 * When no strong topic signal exists, the video goes only to New This Week
 * rather than being placed into an unrelated topic playlist.
 */
function selectYouTubeTopicPlaylist_(idea) {
  idea = idea || {};
  const text = [
    idea.concept, idea.contentAngle, idea.visualHook, idea.youtubeTitle,
    idea.primaryKeyword, idea.topicCategory, idea.instagramReelCaption,
    Array.isArray(idea.secondaryKeywords) ? idea.secondaryKeywords.join(' ') : String(idea.secondaryKeywords || ''),
    Array.isArray(idea.longTailKeywords) ? idea.longTailKeywords.join(' ') : String(idea.longTailKeywords || '')
  ].join(' ').toLowerCase();

  const groups = [
    {
      key: 'heroes', title: YOUTUBE_AUTO_PLAYLIST_NAMES.heroes,
      terms: ['superhero', 'hero', 'villain', 'supervillain', 'guardian', 'origin', 'power reveal', 'ai_superhero_universe']
    },
    {
      key: 'multiverse', title: YOUTUBE_AUTO_PLAYLIST_NAMES.multiverse,
      terms: ['multiverse', 'portal', 'dimension', 'alternate', 'battle', 'clash', 'force field', 'multiverse_battles']
    },
    {
      key: 'worlds', title: YOUTUBE_AUTO_PLAYLIST_NAMES.worlds,
      terms: ['futuristic city', 'future city', 'city', 'skyline', 'world', 'base', 'underwater', 'space', 'future_worlds']
    },
    {
      key: 'effects', title: YOUTUBE_AUTO_PLAYLIST_NAMES.effects,
      terms: ['transformation', 'armor', 'suit up', 'assembly', 'energy loop', 'orb', 'mech', 'morph', 'satisfying_ai_effects']
    }
  ];

  // Whole-word matching (optional plural s/es) so short terms such as "dj"
  // do not match inside other words.
  const hasTerm = function (term) {
    const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(^|[^a-z0-9])' + esc + '(s|es)?([^a-z0-9]|$)').test(text);
  };

  let best = null;
  groups.forEach(function (group) {
    let score = 0;
    group.terms.forEach(function (term) {
      if (hasTerm(term)) score += (term.length >= 8 ? 2 : 1);
    });
    if (score > 0 && (!best || score > best.score)) {
      best = { key: group.key, title: group.title, score: score };
    }
  });
  return best ? best.title : '';
}

/**
 * Add a successfully uploaded video to New This Week and its best-fit topic
 * playlist. Existing membership is checked first, so retries cannot create
 * duplicate playlist entries. Playlist failures never undo a video upload.
 */
function ensureYouTubePlaylistAssignment_(videoId, idea, state) {
  if (!videoId) return { assigned: [], failed: [] };
  state = state || {};
  const cfg = loadConfig();
  state.youtubePlaylistLastAttemptAt = new Date().toISOString();
  let yt;
  let playlistMap;
  try {
    yt = getYouTubeService_();
    playlistMap = getOwnedYouTubePlaylistMap_();
  } catch (e) {
    log('WARN', 'Could not list owned YouTube playlists: ' + e.message, 'youtube-playlist');
    state.youtubePlaylistRoutingStatus = 'PLAYLIST_LOOKUP_FAILED';
    state.youtubePlaylistRoutingError = String(e.message || e).slice(0, 500);
    saveSlotState(state);
    return { assigned: [], failed: ['playlist_lookup'] };
  }

  const targetNames = [YOUTUBE_AUTO_PLAYLIST_NAMES.new];
  const topicName = selectYouTubeTopicPlaylist_(idea);
  if (topicName && targetNames.indexOf(topicName) < 0) targetNames.push(topicName);

  const targets = [];
  const seenIds = {};
  const missingNames = [];

  // Preserve the legacy explicit playlist ID as an additional target.
  if (cfg.youtubePlaylistId && !seenIds[cfg.youtubePlaylistId]) {
    seenIds[cfg.youtubePlaylistId] = true;
    targets.push({ id: cfg.youtubePlaylistId, title: 'Configured playlist' });
  }

  targetNames.forEach(function (name) {
    const found = playlistMap[normalizeYouTubePlaylistName_(name)];
    if (!found) {
      missingNames.push(name);
      log('WARN', 'YouTube playlist not found on channel: ' + name, 'youtube-playlist');
      return;
    }
    if (seenIds[found.id]) return;
    seenIds[found.id] = true;
    targets.push(found);
  });

  const completed = Array.isArray(state.youtubePlaylistAssignments)
    ? state.youtubePlaylistAssignments.slice() : [];
  const completedIds = {};
  completed.forEach(function (x) { if (x && x.id) completedIds[String(x.id)] = true; });
  const assigned = [];
  const failed = missingNames.slice();

  targets.forEach(function (target) {
    if (completedIds[target.id]) return;
    try {
      const existing = yt.PlaylistItems.list('snippet', {
        playlistId: target.id,
        videoId: String(videoId),
        maxResults: 1
      });
      const alreadyPresent = !!(existing && existing.items && existing.items.length);
      if (!alreadyPresent) {
        yt.PlaylistItems.insert({
          snippet: {
            playlistId: target.id,
            resourceId: { kind: 'youtube#video', videoId: String(videoId) }
          }
        }, 'snippet');
      }
      const record = {
        id: target.id,
        title: target.title,
        status: alreadyPresent ? 'ALREADY_PRESENT' : 'ADDED',
        at: new Date().toISOString()
      };
      completed.push(record);
      completedIds[target.id] = true;
      assigned.push(record);
      state.youtubePlaylistAssignments = completed;
      state.youtubePlaylistRoutingStatus = 'OK';
      state.youtubePlaylistTargets = targetNames;
      saveSlotState(state);
      log('INFO', 'YouTube playlist ' + (alreadyPresent ? 'already contains' : 'added') + ' video: ' + target.title, 'youtube-playlist');
    } catch (e) {
      failed.push(target.title);
      log('WARN', 'YouTube playlist assignment failed for "' + target.title + '": ' + e.message, 'youtube-playlist');
    }
  });

  state.youtubePlaylistAssignments = completed;
  state.youtubePlaylistTargets = targetNames;
  state.youtubePlaylistRoutingStatus = failed.length ? 'PARTIAL' : (targets.length ? 'OK' : 'NO_MATCHING_PLAYLISTS');
  state.youtubePlaylistRoutingError = failed.join('; ');
  saveSlotState(state);
  return { assigned: assigned, failed: failed, targetNames: targetNames };
}

/**
 * Make an explicit NO declaration through videos.update and read it back.
 * YouTube Studio's UI remains the final source of truth if the API reports a
 * platform-side discrepancy; the pipeline records the verification result.
 */
function setAndVerifyYouTubePaidPromotionNo_(videoId, accessToken) {
  const result = { requested: 'NO', verified: false, readback: null, error: '' };
  if (!videoId) { result.error = 'Missing YouTube video ID.'; return result; }
  if (YOUTUBE_HAS_PAID_PROMOTION) {
    result.requested = 'YES';
  }

  try {
    const updateResponse = UrlFetchApp.fetch(
      'https://www.googleapis.com/youtube/v3/videos?part=paidProductPlacementDetails',
      {
        method: 'put',
        contentType: 'application/json; charset=UTF-8',
        headers: { Authorization: 'Bearer ' + accessToken },
        payload: JSON.stringify({
          id: String(videoId),
          paidProductPlacementDetails: {
            hasPaidProductPlacement: !!YOUTUBE_HAS_PAID_PROMOTION
          }
        }),
        muteHttpExceptions: true
      }
    );
    const updateCode = updateResponse.getResponseCode();
    if (updateCode < 200 || updateCode >= 300) {
      throw new Error('videos.update HTTP ' + updateCode + ': ' + updateResponse.getContentText().slice(0, 1000));
    }

    const verify = apiFetch(
      'https://www.googleapis.com/youtube/v3/videos?part=paidProductPlacementDetails&id=' + encodeURIComponent(videoId),
      { method: 'get', headers: { Authorization: 'Bearer ' + accessToken } },
      'YouTubePaidPromotionVerify'
    );
    const item = verify.json && verify.json.items && verify.json.items[0];
    const paid = item && item.paidProductPlacementDetails;
    result.readback = paid || null;
    result.verified = !!paid && paid.hasPaidProductPlacement === !!YOUTUBE_HAS_PAID_PROMOTION;
    if (!result.verified) result.error = 'YouTube API readback did not confirm the requested paid-promotion value.';
  } catch (e) {
    result.error = String(e.message || e).slice(0, 1200);
  }

  return result;
}


/* =========================================================
 * YOUTUBE UPLOAD
 * ========================================================= */

function parseHHMM_(hhmm) {
  const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/*
 * Publish-time resolution:
 *   1. window still ahead            -> use it
 *   2. within PUBLISH_GRACE_MINUTES  -> publish now + minimum lead
 *   3. past grace                    -> next configured window today
 *   4. none left today               -> tomorrow's own window
 */
function getBestPublishTime_(platform, slot, date) {
  const props = PropertiesService.getScriptProperties();
  let learned = {};
  try { learned = JSON.parse(props.getProperty(TIME_PERFORMANCE_KEY) || '{}'); } catch (e) {}

  const day = new Date(date + 'T00:00:00+05:30').getDay();
  const learnedEntry = learned[platform + '_D' + day];
  // Instagram AND Facebook are pinned to 18:10 / 19:10 / 20:10 IST.
  // Learned analytics times must not override these explicitly configured
  // slots. Other platforms (YouTube / Threads, both off) may still learn.
  const learnedTime = (platform === 'instagram' || platform === 'facebook') ? null : (learnedEntry && learnedEntry.time);

  const own = learnedTime ||
    (FALLBACK_PUBLISH_TIMES[slot] || FALLBACK_PUBLISH_TIMES[1])[platform] ||
    '20:30';

  const now = Date.now();
  const minAt = now + PUBLISH_MIN_LEAD_MINUTES * 60000;

  const at = function (hhmm, dayOffset) {
    const d = new Date(date + 'T' + hhmm + ':00+05:30');
    if (!isFinite(d.getTime())) return NaN;
    if (dayOffset) d.setDate(d.getDate() + dayOffset);
    return d.getTime();
  };

  const target = at(own, 0);
  if (!isFinite(target)) return new Date(minAt).toISOString();

  // Instagram Reels and their derived Stories must stay strictly inside
  // INSTAGRAM_WINDOW_START-INSTAGRAM_WINDOW_END (18:10-20:10 IST), even if a
  // video becomes READY late. If today's window has ended, use the same slot
  // time tomorrow rather than publishing after 20:10.
  if (platform === 'instagram') {
    const windowStart = at(INSTAGRAM_WINDOW_START, 0);
    const windowEnd = at(INSTAGRAM_WINDOW_END, 0);
    const tomorrowOwn = at(own, 1);

    if (now >= windowEnd) {
      return new Date(tomorrowOwn).toISOString();
    }

    if (now < windowStart) {
      // Preserve the slot's configured evening time when it is still ahead.
      if (target >= windowStart && target <= windowEnd && target >= minAt) {
        return new Date(target).toISOString();
      }
      return new Date(Math.max(windowStart, minAt)).toISOString();
    }

    // We are inside the 18:10-20:10 window. Use the configured target if
    // it is still ahead; otherwise publish with the minimum lead only if
    // that lead still fits before 20:10.
    if (target >= minAt && target <= windowEnd) {
      return new Date(target).toISOString();
    }
    if (minAt < windowEnd) {
      return new Date(minAt).toISOString();
    }
    return new Date(tomorrowOwn).toISOString();
  }

  // Non-Instagram platforms retain the existing publish-time behavior.
  // 1. the window has not opened yet
  if (target >= minAt) return new Date(target).toISOString();

  // 2. we are inside the grace tail
  if (now <= target + PUBLISH_GRACE_MINUTES * 60000) {
    return new Date(minAt).toISOString();
  }

  // 3. genuinely late — take the next configured window still ahead today
  const later = [];
  [1, 2, 3].forEach(function (s) {
    const t = (FALLBACK_PUBLISH_TIMES[s] || {})[platform];
    if (!t) return;
    const v = at(t, 0);
    if (isFinite(v) && v >= minAt) later.push(v);
  });
  if (later.length) return new Date(Math.min.apply(null, later)).toISOString();

  // 4. nothing left today
  return new Date(at(own, 1)).toISOString();
}

function TEST_INSTAGRAM_EVENING_SCHEDULE() {
  const date = getISTDate();
  const result = {
    timezone: TIMEZONE,
    checkedAtIST: Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss'),
    allowedWindowIST: INSTAGRAM_WINDOW_START + '-' + INSTAGRAM_WINDOW_END,
    slotFallbacksIST: {
      slot1: FALLBACK_PUBLISH_TIMES[1].instagram,
      slot2: FALLBACK_PUBLISH_TIMES[2].instagram,
      slot3: FALLBACK_PUBLISH_TIMES[3].instagram
    },
    scheduledTimes: [
      getBestPublishTime_('instagram', 1, date),
      getBestPublishTime_('instagram', 2, date),
      getBestPublishTime_('instagram', 3, date)
    ]
  };
  log('INFO', 'Instagram evening schedule diagnostic: ' + JSON.stringify(result), 'scheduler');
  return result;
}

function recordTimePerformance_(platform, date, hourMinute, metrics) {
  if (!ENABLE_ANALYTICS_LEARNING) return;
  const props = PropertiesService.getScriptProperties();
  let data = {};
  try { data = JSON.parse(props.getProperty(TIME_PERFORMANCE_KEY) || '{}'); } catch (e) {}
  const d = new Date(date + 'T00:00:00+05:30').getDay();
  const key = platform + '_D' + d;
  data[key] = { time: hourMinute, score: Number(metrics && metrics.score || 0), updatedAt: new Date().toISOString() };
  props.setProperty(TIME_PERFORMANCE_KEY, JSON.stringify(data));
}

function uploadYouTubeVideo_(blob, idea, slot, state) {

  // Idempotency: an existing real YouTube ID means the upload is complete.
  if (state && state.youtubeId) {
    state.youtubeId = String(state.youtubeId);
    state.youtubeUrl = state.youtubeUrl ||
      ('https://www.youtube.com/watch?v=' + state.youtubeId);
    state.youtubeStatus = state.youtubeStatus || (loadConfig().youtubeScheduleEnabled ? 'SCHEDULED' : 'PUBLISHED');

    // Retry optional post-upload settings on subsequent watchdog passes.
    const existingToken = ScriptApp.getOAuthToken();
    const paidCheck = setAndVerifyYouTubePaidPromotionNo_(state.youtubeId, existingToken);
    state.youtubePaidPromotionDeclaration = paidCheck.requested;
    state.youtubePaidPromotionVerified = paidCheck.verified;
    state.youtubePaidPromotionReadback = paidCheck.readback;
    state.youtubePaidPromotionCheckedAt = new Date().toISOString();
    if (paidCheck.error) state.youtubePaidPromotionError = paidCheck.error;
    ensureYouTubePlaylistAssignment_(state.youtubeId, idea, state);
    saveSlotState(state);

    log('INFO', 'YouTube upload skipped: existing video ID=' + state.youtubeId, 'youtube');

    return { id: state.youtubeId, skipped: true, playlistRouting: state.youtubePlaylistRoutingStatus || '' };
  }

  if (!blob || typeof blob.getBytes !== 'function') {
    throw new Error('YouTube upload: source must be an Apps Script Blob.');
  }

  const scheduledAt = loadConfig().youtubeScheduleEnabled ? (state.youtubePublishAt || getBestPublishTime_('youtube', slot, state.date)) : null;
  const m = buildYouTubeMetadata_(idea, slot, scheduledAt);
  const bytes = blob.getBytes();

  if (!bytes || !bytes.length) {
    throw new Error('YouTube upload: source video contains no bytes.');
  }

  const fileName = String(blob.getName() || ('slot' + slot + '-youtube.mp4'));

  const mediaBlob = Utilities.newBlob(bytes, 'video/mp4', fileName);

  const resource = {
    snippet: {
      title: m.title,
      description: m.description,
      tags: m.tags,
      categoryId: m.categoryId,
      defaultLanguage: m.defaultLanguage,
      defaultAudioLanguage: m.defaultAudioLanguage
    },
    status: {
      privacyStatus: m.privacyStatus,
      ...(m.publishAt ? { publishAt: m.publishAt } : {}),
      license: m.license,
      embeddable: m.embeddable,
      publicStatsViewable: m.publicStatsViewable,
      selfDeclaredMadeForKids: m.selfDeclaredMadeForKids,
      containsSyntheticMedia: m.containsSyntheticMedia
    },
    paidProductPlacementDetails: {
      hasPaidProductPlacement: !!YOUTUBE_HAS_PAID_PROMOTION
    }
  };

  log('INFO', 'YouTube REST resumable upload: name=' + fileName + ' mime=video/mp4 bytes=' + bytes.length, 'youtube');

  // The Advanced YouTube service was intermittently rejecting a valid Blob.
  // Use the official YouTube resumable REST upload via UrlFetchApp instead.
  const accessToken = ScriptApp.getOAuthToken();
  if (!accessToken) {
    throw new Error('YouTube upload: Script OAuth token unavailable.');
  }

  let initResponse;

  try {
    initResponse = UrlFetchApp.fetch(
      'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status,paidProductPlacementDetails',
      {
        method: 'post',
        contentType: 'application/json; charset=UTF-8',
        headers: {
          Authorization: 'Bearer ' + accessToken,
          'X-Upload-Content-Type': 'video/mp4',
          'X-Upload-Content-Length': String(bytes.length)
        },
        payload: JSON.stringify(resource),
        muteHttpExceptions: true
      }
    );
  } catch (e) {
    throw new Error('YouTube upload initialization failed: ' + e.message);
  }

  const initCode = initResponse.getResponseCode();
  const initBody = initResponse.getContentText();
  const initHeaders = initResponse.getHeaders();
  const location = initHeaders.Location || initHeaders.location || '';

  if (initCode < 200 || initCode >= 300 || !location) {
    const e = new Error('YouTube upload initialization HTTP ' + initCode + ': ' + initBody.slice(0, 2000));
    e.status = initCode;
    e.retryable = [408, 429, 500, 502, 503, 504].indexOf(initCode) >= 0;
    throw e;
  }

  let uploadResponse;

  try {
    uploadResponse = UrlFetchApp.fetch(location, {
      method: 'put',
      contentType: 'video/mp4',
      headers: { Authorization: 'Bearer ' + accessToken },
      payload: mediaBlob,
      muteHttpExceptions: true
    });
  } catch (e) {
    throw new Error('YouTube media upload failed: ' + e.message);
  }

  const uploadCode = uploadResponse.getResponseCode();
  const uploadBody = uploadResponse.getContentText();

  if (uploadCode < 200 || uploadCode >= 300) {
    const e = new Error('YouTube media upload HTTP ' + uploadCode + ': ' + uploadBody.slice(0, 2500));
    e.status = uploadCode;
    e.retryable = [408, 429, 500, 502, 503, 504].indexOf(uploadCode) >= 0;
    throw e;
  }

  let r;
  try {
    r = JSON.parse(uploadBody);
  } catch (e) {
    throw new Error('YouTube upload returned non-JSON: ' + uploadBody.slice(0, 1000));
  }

  if (!r || !r.id) {
    throw new Error('YouTube upload returned no video ID: ' + uploadBody.slice(0, 1500));
  }

  state.youtubeId = String(r.id);
  state.youtubeUrl = 'https://www.youtube.com/watch?v=' + state.youtubeId;
  state.youtubeMetadata = m;
  state.youtubeStatus = m.privacyStatus === 'private' ? 'SCHEDULED' : 'PUBLISHED';
  state.youtubePublishAt = m.publishAt || null;
  state.youtubePaidPromotionDeclaration = YOUTUBE_HAS_PAID_PROMOTION ? 'YES' : 'NO';
  state.status = 'RUNNING';

  saveSlotState(state);

  log(
    'INFO',
    'YouTube upload SUCCESS: ' + state.youtubeUrl +
      ' status=' + state.youtubeStatus +
      ' publishAt=' + (state.youtubePublishAt || 'immediate'),
    'youtube'
  );

  /*
   * A 200 from videos.insert only proves a video was created. publishAt is
   * silently ignored unless privacyStatus is 'private', so read the video
   * back and confirm rather than assume.
   */
  if (m.publishAt) {
    try {
      const check = apiFetch(
        'https://www.googleapis.com/youtube/v3/videos?part=status&id=' + encodeURIComponent(state.youtubeId),
        { method: 'get', headers: { Authorization: 'Bearer ' + accessToken } },
        'YouTubeVerify'
      );
      const st = check.json && check.json.items && check.json.items[0] && check.json.items[0].status;
      const got = st && st.publishAt ? Date.parse(st.publishAt) : NaN;
      const want = Date.parse(m.publishAt);
      const ok = st && st.privacyStatus === 'private' && isFinite(got) && Math.abs(got - want) < 180000;

      state.youtubeScheduleVerified = !!ok;
      state.youtubeScheduleReadback = st || null;

      if (!ok) {
        state.youtubeStatus = 'UPLOADED_SCHEDULE_UNVERIFIED';
        log('ERROR', 'YouTube schedule NOT verified: ' + JSON.stringify(st || {}), 'youtube');
      } else {
        log('INFO', 'YouTube schedule verified for ' + m.publishAt, 'youtube');
      }
      saveSlotState(state);
    } catch (e) {
      log('WARN', 'YouTube schedule verification failed: ' + e.message, 'youtube');
    }
  }

  // Explicitly enforce and verify the requested paid-promotion declaration.
  const paidCheck = setAndVerifyYouTubePaidPromotionNo_(state.youtubeId, accessToken);
  state.youtubePaidPromotionDeclaration = paidCheck.requested;
  state.youtubePaidPromotionVerified = paidCheck.verified;
  state.youtubePaidPromotionReadback = paidCheck.readback;
  state.youtubePaidPromotionCheckedAt = new Date().toISOString();
  if (paidCheck.error) {
    state.youtubePaidPromotionError = paidCheck.error;
    log('WARN', 'Paid-promotion declaration could not be verified: ' + paidCheck.error, 'youtube');
  } else {
    delete state.youtubePaidPromotionError;
    log('INFO', 'Paid-promotion declaration verified as ' + paidCheck.requested + '.', 'youtube');
  }
  saveSlotState(state);

  // Auto-add New This Week plus one content-matched playlist. Any playlist
  // issue is non-fatal and can be retried on the next watchdog pass.
  const playlistResult = ensureYouTubePlaylistAssignment_(state.youtubeId, idea, state);
  log('INFO', 'YouTube playlist routing: ' + JSON.stringify(playlistResult), 'youtube-playlist');

  return r;
}


/* =========================================================
 * YOUTUBE THUMBNAIL
 * ========================================================= */

function setYouTubeThumbnail_(videoId, blob) {
  if (!blob) return null;
  return getYouTubeService_().Thumbnails.set(videoId, blob);
}


/* =========================================================
 * DRIVE
 * ========================================================= */

function isUsableFolder_(folder) {
  try {
    if (!folder || typeof folder.getId !== 'function') return false;
    folder.getName();
    // A trashed folder is not a usable content root / year folder.
    if (typeof folder.isTrashed === 'function' && folder.isTrashed()) return false;
    return true;
  } catch (e) {
    return false;
  }
}

function getFolderByIdSafe_(id, silent) {
  id = String(id || '').trim();
  if (!id) return null;

  try {
    const f = DriveApp.getFolderById(id);
    if (!isUsableFolder_(f)) return null;
    // Force an actual Drive operation before accepting the ID.
    f.getName();
    f.getFolders();
    return f;
  } catch (e) {
    if (!silent) {
      log('WARN', 'Drive folder ID is invalid/inaccessible: ' + id + ' | ' + e.message, 'drive');
    }
    return null;
  }
}

function findFolderByNameSafe_(name) {
  name = String(name || '').trim();
  if (!name) return null;
  const it = DriveApp.getFoldersByName(name);
  while (it.hasNext()) {
    const f = it.next();
    if (isUsableFolder_(f)) return f;
  }
  return null;
}


/* =========================================================
 * CONTENT ROOT
 * ========================================================= */

function getContentRootFolder_() {
  const props = PropertiesService.getScriptProperties();

  // Do not repeatedly log broken IDs during watchdog ticks.
  const savedId = props.getProperty(P.CONTENT_ROOT_FOLDER_ID);
  let folder = getFolderByIdSafe_(savedId, true);
  if (folder) return folder;

  folder = getFolderByIdSafe_(CONTENT_ROOT_FOLDER_ID, true);
  if (folder) {
    props.setProperty(P.CONTENT_ROOT_FOLDER_ID, folder.getId());
    log('INFO', 'Recovered valid content root folder: ' + folder.getId() + ' (' + folder.getName() + ')', 'drive');
    return folder;
  }

  folder = findFolderByNameSafe_(CONTENT_ROOT_FOLDER_NAME);
  if (folder && isUsableFolder_(folder)) {
    props.setProperty(P.CONTENT_ROOT_FOLDER_ID, folder.getId());
    log('INFO', 'Found content root by name and saved ID: ' + folder.getId(), 'drive');
    return folder;
  }

  folder = DriveApp.createFolder(CONTENT_ROOT_FOLDER_NAME);
  // Verify the created folder before persisting it.
  const verified = getFolderByIdSafe_(folder.getId(), true);
  if (!verified) throw new Error('Created content root folder could not be verified.');
  props.setProperty(P.CONTENT_ROOT_FOLDER_ID, verified.getId());
  log('WARN', 'Created missing content root folder: ' + verified.getId(), 'drive');
  return verified;
}


/* =========================================================
 * YEAR FOLDER
 * ========================================================= */

function getDriveYearFolder_() {
  const props = PropertiesService.getScriptProperties();

  let yearFolder = getFolderByIdSafe_(props.getProperty(P.YEAR_2026_FOLDER_ID), true);
  if (yearFolder && String(yearFolder.getName()).trim() !== YEAR_FOLDER_NAME) yearFolder = null;

  // Only accept the configured hint if it is really the 2026 folder.
  if (!yearFolder) {
    yearFolder = getFolderByIdSafe_(YEAR_2026_FOLDER_ID, true);
    if (yearFolder && String(yearFolder.getName()).trim() !== YEAR_FOLDER_NAME) yearFolder = null;
  }

  const root = getContentRootFolder_();

  // Prefer a 2026 folder actually contained by the configured content root.
  // Empty ID hints are fine: getFolderByIdSafe_('') returns null and the
  // folder is found by name under the root, or created.
  const it = root.getFoldersByName(YEAR_FOLDER_NAME);
  let childFound = false;
  while (it.hasNext() && !childFound) {
    const child = it.next();
    if (isUsableFolder_(child)) {
      yearFolder = child;
      childFound = true;
    }
  }
  if (!childFound && !yearFolder) {
    yearFolder = root.createFolder(YEAR_FOLDER_NAME);
  }

  if (!yearFolder) {
    yearFolder = root.createFolder(YEAR_FOLDER_NAME);
  }

  const verified = getFolderByIdSafe_(yearFolder.getId(), true);
  if (!verified || String(verified.getName()).trim() !== YEAR_FOLDER_NAME) {
    throw new Error(YEAR_FOLDER_NAME + ' Drive folder could not be verified under the content root.');
  }

  props.setProperty(P.YEAR_2026_FOLDER_ID, verified.getId());
  return verified;
}


/* =========================================================
 * DRIVE REPAIR
 * ========================================================= */

function repairDriveConfiguration() {
  const props = PropertiesService.getScriptProperties();
  const root = getContentRootFolder_();
  const year = getDriveYearFolder_();

  props.setProperty(P.CONTENT_ROOT_FOLDER_ID, root.getId());
  props.setProperty(P.YEAR_2026_FOLDER_ID, year.getId());

  const result = {
    contentRootId: root.getId(),
    contentRootName: root.getName(),
    year2026Id: year.getId(),
    year2026Name: year.getName()
  };

  log('INFO', 'Drive configuration repaired: ' + JSON.stringify(result), 'drive');
  return result;
}


/* =========================================================
 * DAILY DRIVE FOLDER
 * ========================================================= */

function getDriveDayFolder_() {

  const y = getDriveYearFolder_();

  const month = String(Number(Utilities.formatDate(new Date(), TIMEZONE, 'M')));

  const mi = y.getFoldersByName(month);
  const mf = mi.hasNext() ? mi.next() : y.createFolder(month);

  const day = String(Number(Utilities.formatDate(new Date(), TIMEZONE, 'd')));

  const di = mf.getFoldersByName(day);

  return di.hasNext() ? di.next() : mf.createFolder(day);
}

function saveBlob_(folder, name, blob) {

  const it = folder.getFilesByName(name);

  if (it.hasNext()) {

    const f = it.next();

    // Drive File objects do not provide setBlob(). Replace the existing
    // file instead. Keeps reruns deterministic for the same filename.
    f.setTrashed(true);

    const replacement = folder.createFile(blob);
    replacement.setName(name);
    return replacement;
  }

  return folder.createFile(blob).setName(name);
}


/* =========================================================
 * ASSET PREPARATION (legacy helper)
 * ========================================================= */

function ensureAssets_(state, idea, cfg) {

  if (state.stage === 'NEW' || state.stage === 'PREPARED') {

    const aspectYT = '9:16';

    if (!state.youtubeVideoId) {

      const job = startAgnesGeneration(idea.videoPrompt, aspectYT, cfg);

      state.youtubeVideoId = job.videoId;
      state.agnesKeyId = job.keyId || '';
      state.youtubeTaskId = job.taskId;
      state.youtubeAspect = aspectYT;
      state.stage = 'YT_AGNES_POLL';

      saveSlotState(state);

      return;
    }
  }
}


/* =========================================================
 * MAIN SLOT STATE MACHINE
 * ========================================================= */

function stepSlot_(state, idea, cfg) {
  if (terminal_(state)) return;

  if (state.stage === 'NEW' || state.stage === 'PREPARED') {
    const job = startAgnesGeneration(idea.videoPrompt, '9:16', cfg);
    state.youtubeVideoId = job.videoId;
    state.agnesKeyId = job.keyId || '';
    state.youtubeTaskId = job.taskId || '';
    state.youtubeAspect = '9:16';
    state.stage = 'AGNES_POLL';
    state.status = 'RUNNING';
    saveSlotState(state);
    return;
  }

  if (state.stage === 'AGNES_POLL') {
    const result = pollAgnes_({ videoId: state.youtubeVideoId, keyId: state.agnesKeyId }, cfg);
    if (!result.done) {
      state.status = 'WAITING_AGNES';
      state.nextRetryAt = new Date(Date.now() + AGNES_POLL_SECONDS * 1000).toISOString();
      saveSlotState(state);
      return;
    }
    if (!result.url) throw new Error('Agnes completed without a public video URL.');
    state.youtubeSourceUrl = result.url;
    state.stage = 'VIDEO_DOWNLOAD';
    state.status = 'RUNNING';
    saveSlotState(state);
    return;
  }

  if (state.stage === 'VIDEO_DOWNLOAD') {
    const blob = downloadVideo_(state.youtubeSourceUrl);
    state.youtubeBlobName = 'slot' + state.slot + '-master-9x16-' + state.date + '.mp4';
    const file = saveBlob_(getDriveDayFolder_(), state.youtubeBlobName, blob);
    state.youtubeDriveFileId = file.getId();
    state.igDriveFileId = file.getId();
    state.stage = 'VIDEO_GITHUB';
    state.status = 'RUNNING';
    saveSlotState(state);
    return;
  }

  if (state.stage === 'VIDEO_GITHUB') {
    const blob = DriveApp.getFileById(state.youtubeDriveFileId).getBlob();
    const publicUrl = uploadToGitHub(state.youtubeBlobName, blob, cfg);
    state.youtubePublicUrl = publicUrl;
    state.igPublicUrl = publicUrl;
    state.stage = 'YT_UPLOAD';
    state.status = 'RUNNING';
    saveSlotState(state);
    return;
  }

  if (state.stage === 'READY') {
    // Hand-off from production to publishing. If the saved YouTube time is
    // already in the past, drop it so getBestPublishTime_ recomputes one.
    const yt = scheduleTimeMs_(state.youtubePublishAt);
    if (isFinite(yt) && yt < Date.now() + PUBLISH_MIN_LEAD_MINUTES * 60000) {
      delete state.youtubePublishAt;
    }
    state.stage = 'YT_UPLOAD';
    state.status = 'RUNNING';
    delete state.nextRetryAt;
    saveSlotState(state);
    return;
  }

  if (state.stage === 'YT_UPLOAD') {
    if (YOUTUBE_UPLOAD_FROM_EXISTING_SLOTS) {
      if (!state.youtubeId) {
        const blob = DriveApp.getFileById(state.youtubeDriveFileId).getBlob();
        uploadYouTubeVideo_(blob, idea, state.slot, state);
      }
    } else {
      state.youtubeStatus = state.youtubeId ? state.youtubeStatus : 'SKIPPED_STANDALONE_ONLY';
      state.youtubeSkippedForStandaloneOnly = true;
      log('INFO', 'Slot ' + state.slot + ' YouTube upload skipped; the separate daily YouTube-only pipeline owns YouTube publishing.', 'youtube');
    }
    state.stage = cfg.instagramEnabled ? 'IG_REEL' : (cfg.facebookEnabled ? 'META_WAIT' : 'DONE');
    state.status = 'RUNNING';
    saveSlotState(state);
    return;
  }

  if (state.stage === 'IG_REEL') {
    if (!cfg.instagramEnabled) {
      state.instagramReelStatus = 'SKIPPED_DISABLED';
      state.stage = 'IG_TRIAL_REEL'; saveSlotState(state); return;
    }
    const cap = seoBuildInstagramCaption_(idea);
    state.instagramCaptionLength = cap.length;
    if (!state.instagramReelId) {
      if (!state.instagramReelContainerId) {
        state.instagramReelContainerId = createInstagramReelContainer(state.igPublicUrl, cap, cfg, { trial: false });
        saveSlotState(state);
      }
      const ready = waitIG_(state.instagramReelContainerId, cfg);
      if (!ready) { state.status = 'WAITING_IG_PROCESSING'; state.nextRetryAt = new Date(Date.now() + 5 * 60000).toISOString(); saveSlotState(state); return; }
      state.instagramReelId = publishIG_(state.instagramReelContainerId, cfg);
    }
    state.instagramReelStatus = 'PUBLISHED';
    state.stage = 'IG_TRIAL_REEL'; state.status = 'RUNNING'; saveSlotState(state); return;
  }

  if (state.stage === 'IG_TRIAL_REEL') {
    if (!cfg.instagramEnabled || !INSTAGRAM_TRIAL_ENABLED) {
      state.instagramTrialReelStatus = 'SKIPPED_DISABLED';
      state.stage = 'IG_STORY'; state.status = 'RUNNING'; saveSlotState(state); return;
    }
    try {
      const cap = validateInstagramCaption_(idea.instagramTrialCaption || seoBuildInstagramCaption_(idea));
      if (!state.instagramTrialReelId) {
        if (!state.instagramTrialReelContainerId) {
          state.instagramTrialReelContainerId = createInstagramReelContainer(state.igPublicUrl, cap.correctedText, cfg, { trial: true });
          saveSlotState(state);
        }
        const ready = waitIG_(state.instagramTrialReelContainerId, cfg);
        if (!ready) { state.status = 'WAITING_IG_PROCESSING'; state.nextRetryAt = new Date(Date.now() + 5 * 60000).toISOString(); saveSlotState(state); return; }
        state.instagramTrialReelId = publishIG_(state.instagramTrialReelContainerId, cfg);
      }
      state.instagramTrialReelStatus = 'PUBLISHED';
    } catch (e) {
      state.instagramTrialReelStatus = 'FAILED'; addError(state, 'instagram_trial_reel', e);
      log('WARN', 'Instagram Trial Reel failed without blocking normal Reel or Story: ' + e.message, 'instagram-trial');
    }
    state.stage = 'IG_STORY'; state.status = 'RUNNING'; saveSlotState(state); return;
  }

  if (state.stage === 'IG_STORY') {
    if (!cfg.instagramEnabled) {
      state.instagramStoryStatus = 'SKIPPED_DISABLED';
      state.stage = 'META_WAIT';
      saveSlotState(state);
      return;
    }
    try {
      if (!POST_STORY_FROM_REEL) {
        state.instagramStoryStatus = 'SKIPPED_DISABLED';
      } else if (!state.instagramStoryId) {
        if (!state.instagramStoryContainerId) {
          state.instagramStoryContainerId = createInstagramStoryContainer(state.igPublicUrl, cfg, idea.instagramStoryText);
          saveSlotState(state);
        }
        const ready = waitIG_(state.instagramStoryContainerId, cfg);
        if (!ready) {
          state.status = 'WAITING_IG_PROCESSING';
          state.nextRetryAt = new Date(Date.now() + 5 * 60000).toISOString();
          saveSlotState(state);
          return;
        }
        state.instagramStoryId = publishIG_(state.instagramStoryContainerId, cfg);
      }
      state.instagramStoryStatus = 'PUBLISHED';
    } catch (e) {
      state.instagramStoryStatus = 'FAILED';
      addError(state, 'instagram_story', e);
      log('WARN', 'Instagram Story failed without blocking other destinations: ' + e.message, 'instagram-story');
    }
    state.stage = 'META_WAIT';
    state.status = 'RUNNING';
    saveSlotState(state);
    return;
  }

  if (state.stage === 'META_WAIT') {
    if (!state.igPublicUrl) throw new Error('Master public video URL is missing.');
    const metaDone = publishOptionalMetaPlatforms_(state, idea, cfg);
    if (metaDone) {
      state.stage = 'DONE';
      state.status = 'PUBLISHED';
      delete state.nextRetryAt;
      saveContentHistory_(idea, state.date, state.slot, state);
    } else {
      state.status = 'WAITING_META_SCHEDULE';
      const times = [];
      if (cfg.facebookEnabled && state.facebookPublishAt) times.push(Date.parse(state.facebookPublishAt));
      if (cfg.facebookEnabled && cfg.facebookStoryEnabled && state.facebookStoryPublishAt) times.push(Date.parse(state.facebookStoryPublishAt));
      if (cfg.threadsEnabled && state.threadsPublishAt) times.push(Date.parse(state.threadsPublishAt));
      const valid = times.filter(function(x) { return isFinite(x) && x > Date.now(); });
      if (valid.length) state.nextRetryAt = new Date(Math.min.apply(null, valid)).toISOString();
    }
    saveSlotState(state);
    return;
  }

  if (state.stage === 'DONE') { markReadyBufferConsumed_(state, 'DONE'); state.status = 'PUBLISHED'; saveSlotState(state); return; }
  throw new Error('Unknown slot stage: ' + state.stage);
}


/* =========================================================
 * SLOT EXECUTION
 * ========================================================= */

function runSlotUnlocked_(slot, manual, cfg, ideas) {

  const date = getISTDate();
  const state = loadSlotState(date, slot);

  // Recover partial/failed work instead of treating FAILED as permanent.
  prepareStateForExecution_(state);

  if (terminal_(state)) {
    log('INFO', 'Slot ' + slot + ' already terminal: ' + state.status, 'scheduler');
    return;
  }

  // Respect a scheduled retry. Manual execution deliberately bypasses it.
  if (!manual && !retryDue_(state)) {
    log('INFO', 'Slot ' + slot + ' waiting until ' + state.nextRetryAt, 'scheduler');
    return;
  }

  ideas = ideas || getDailyIdeas_(cfg);

  const idea = normalizeIdea(ideas[slot - 1] || fallbackIdea(slot), slot);

  state.status = 'RUNNING';
  delete state.nextRetryAt;
  state.updatedAt = new Date().toISOString();
  saveSlotState(state);

  try {
    stepSlot_(state, idea, cfg);
  } catch (e) {
    const agnesQueueFull = isAgnesVideoQueueFullError_(e);
    const rateLimited = isRateLimitError_(e);
    const instagramAuthBlocked = isInstagramAuthBlockedError_(e);

    // Agnes video_queue_full (all keys exhausted) is not a bad request and
    // must not consume the daily retry budget. Save the stage and let the
    // 5-minute watchdog retry it later. Do not sleep here.
    if (agnesQueueFull) {
      state.status = 'WAITING_AGNES_QUEUE';
      state.agnesQueueStatus = 'FULL';
      state.agnesQueueLastError = e.message;
      state.nextRetryAt = new Date(Date.now() + AGNES_QUEUE_RETRY_MINUTES * 60000).toISOString();
      addError(state, 'agnes_video_queue_full', e);
      saveSlotState(state);

      log(
        'WARN',
        'Agnes queue is full; generation remains queued and will retry automatically every ' +
          AGNES_QUEUE_RETRY_MINUTES + ' minutes. No retry budget consumed. slot=' + slot +
          ' nextRetry=' + state.nextRetryAt,
        'agnes'
      );

      return;
    }

    if (instagramAuthBlocked) {
      state.status = 'WAITING_INSTAGRAM_AUTH';
      state.instagramAuthStatus = 'BLOCKED';
      addError(state, state.stage || 'instagram', e);
      saveSlotState(state);
      log(
        'ERROR',
        'Slot ' + slot + ' paused: Instagram API access is blocked. ' +
          'Repair Instagram authentication/permissions/API mode, then run the slot manually. ' +
          'No retry budget consumed.',
        'scheduler'
      );
      if (manual) throw e;
      return;
    }

    const permanentYouTubeMetadataError = isPermanentYouTubeMetadataError_(e);

    if (permanentYouTubeMetadataError) {
      state.status = 'FAILED_METADATA';
      state.stage = 'YT_METADATA_FAILED';
      state.nextRetryAt = null;
      addError(state, 'youtube_metadata_permanent', e);
      saveSlotState(state);
      log('ERROR', 'Permanent YouTube metadata error. Automatic retry suppressed: ' + e.message, 'youtube');
      if (manual) throw e;
      return;
    }

    if (rateLimited) {
      // Do not burn the normal retry budget on a provider rate limit.
      state.status = 'WAITING_RETRY';
      state.nextRetryAt = new Date(Date.now() + AGNES_RATE_LIMIT_RETRY_MINUTES * 60000).toISOString();
      addError(state, state.stage || 'slot', e);

      saveSlotState(state);

      log('WARN', 'Slot ' + slot + ' rate-limited. Retry scheduled for ' + state.nextRetryAt, 'scheduler');

      if (manual) throw e;
      return;
    }

    state.retryCount = (state.retryCount || 0) + 1;
    addError(state, state.stage || 'slot', e);

    if (state.retryCount >= MAX_SLOT_RETRIES_PER_DAY) {
      // The watchdog can still resume a partial pipeline because FAILED is
      // not a terminal state; FAILED_TERMINAL is.
      state.status = 'FAILED_TERMINAL';
      state.stage = 'TERMINAL';
      state.nextRetryAt = '';
    } else {
      state.status = 'WAITING_RETRY';
      state.nextRetryAt = new Date(Date.now() + WATCHDOG_MINUTES * 60000).toISOString();
    }

    saveSlotState(state);

    log('ERROR', 'Slot ' + slot + ' failed attempt ' + state.retryCount + ': ' + e.message, 'scheduler');

    if (manual) throw e;
  }
}


/* =========================================================
 * MANUAL SLOT RUNNER
 * ========================================================= */

function runSlot_(slot, manual) {

  const lock = LockService.getScriptLock();

  if (!lock.tryLock(5000)) {
    log('WARN', 'Another factory execution is active.', 'scheduler');
    return;
  }

  try {
    const cfg = validateConfiguration(loadConfig());
    runSlotUnlocked_(Number(slot), manual, cfg, null);
  } finally {
    lock.releaseLock();
  }
}

/* =========================================================
 * v10+ DECOUPLED PRODUCTION / PUBLISH ARCHITECTURE
 *
 *   NEW -> AGNES_POLL -> VIDEO_DOWNLOAD -> VIDEO_GITHUB -> READY
 *   READY -> YT_UPLOAD -> IG_REEL -> IG_STORY -> META_WAIT -> DONE
 *
 * The publish clock NEVER waits for a new Agnes request. A queue-full
 * response pauses only production, not publishing.
 *
 * MULTI-KEY: the "global cooldown" helpers below now mean "no Agnes key is
 * currently usable". Per-key cooldowns live in the key pool (see
 * AGNES MULTI-KEY POOL section).
 * ========================================================= */

const FACTORY_ARCHITECTURE_VERSION = 'avm-13-opt-ig-fb';

// Upper bound only. The watchdog actually uses
// agnesMaxNewSubmissionsPerTick_(cfg) = number of currently usable keys (1..3).
const AGNES_MAX_NEW_SUBMISSIONS_PER_TICK = 1;

// Fixed queue-saturation cooldown: probe again after five minutes.
// This is intentionally not exponential; existing accepted jobs keep polling.
const AGNES_ADMISSION_PROBE_MINUTES = 1;

// Legacy single-cooldown property names (no longer used; kept so old
// properties are recognisable in DIAGNOSE_PROPERTIES).
const AGNES_QUEUE_COOLDOWN_KEY = 'AVM_AGNES_QUEUE_COOLDOWN_UNTIL';
const AGNES_QUEUE_COOLDOWN_REASON_KEY = 'AVM_AGNES_QUEUE_COOLDOWN_REASON';

const AGNES_QUEUE_COOLDOWN_MINUTES = AGNES_ADMISSION_PROBE_MINUTES;
const AGNES_RATE_LIMIT_COOLDOWN_MINUTES = 15;

const GENERATION_RETRY_MINUTES = 5;
const READY_STATUS = 'READY';

/**
 * Earliest time any Agnes key becomes usable again, or 0 if at least one
 * key is usable right now.
 */
function getAgnesQueueCooldownUntil_() {
  const keys = loadAgnesKeys_();
  if (!keys.length) return 0;

  const s = loadAgnesPoolState_();
  const times = keys.map(function (k) { return agnesKeyAvailableAt_(s, k.id); });
  const earliest = Math.min.apply(null, times);
  return earliest > Date.now() ? earliest : 0;
}

function agnesQueueCooldownActive_() {
  return getAgnesQueueCooldownUntil_() > Date.now();
}

/**
 * Called after EVERY key has already failed. Extends all keys to at least
 * the requested backoff (never shortens) and returns when the first key
 * becomes usable again.
 */
function setAgnesQueueCooldown_(minutes, reason) {
  const mins = Math.max(1, Number(minutes) || AGNES_QUEUE_COOLDOWN_MINUTES);
  const proposed = Date.now() + mins * 60000;

  const keys = loadAgnesKeys_();
  const s = loadAgnesPoolState_();

  keys.forEach(function (k) {
    const e = s.keys[k.id] || {};
    const current = Date.parse(e.until || '') || 0;
    e.until = new Date(Math.max(proposed, current)).toISOString();
    e.reason = String(reason || 'Agnes admission temporarily paused').slice(0, 200);
    s.keys[k.id] = e;
  });
  saveAgnesPoolState_(s);

  const until = new Date(getAgnesQueueCooldownUntil_() || proposed).toISOString();

  log(
    'WARN',
    'All Agnes keys cooling down until ' + until + ' (' + mins +
      ' min). Existing jobs keep polling; new /videos submissions are paused.',
    'agnes'
  );
  return until;
}

function clearAgnesQueueCooldown_() {
  PropertiesService.getScriptProperties().deleteProperty(AGNES_KEY_POOL_STATE_KEY);
  log('INFO', 'Agnes key cooldowns cleared.', 'agnes');
}

/**
 * One-time repair after the old 120-minute queue backoff:
 * - removes only queue-related per-key cooldowns (preserves auth/rate cooldowns)
 * - resets today's queue retry counters for slots still waiting for Agnes
 * - makes those waiting slots eligible for the next watchdog probe
 *
 * Run manually once after deploying this patch. It does not create or publish jobs.
 */
function REPAIR_AGNES_QUEUE_BACKPRESSURE_V12_MK() {
  const props = PropertiesService.getScriptProperties();
  const pool = loadAgnesPoolState_();
  let keysCleared = 0;

  Object.keys(pool.keys || {}).forEach(function (id) {
    const entry = pool.keys[id] || {};
    const reason = String(entry.reason || '').toLowerCase();
    if (reason.indexOf('queue') >= 0 || reason.indexOf('video_queue_full') >= 0) {
      delete entry.until;
      delete entry.reason;
      pool.keys[id] = entry;
      keysCleared++;
    }
  });
  saveAgnesPoolState_(pool);

  const date = getISTDate();
  const repairedSlots = [];
  for (let slot = 1; slot <= 3; slot++) {
    const state = loadSlotState(date, slot);
    if (state.status === 'WAITING_AGNES_QUEUE' ||
        state.agnesQueueStatus === 'FULL' ||
        state.agnesQueueStatus === 'COOLDOWN') {
      state.agnesQueueRetryCount = 0;
      state.agnesQueueStatus = 'RETRY_READY';
      state.nextRetryAt = new Date().toISOString();
      saveSlotState(state);
      repairedSlots.push(slot);
    }
  }

  const result = {
    ok: true,
    keysQueueCooldownsCleared: keysCleared,
    slotsMadeRetryEligible: repairedSlots,
    note: 'Existing Agnes jobs were not deleted; publishing settings were not changed.'
  };
  log('WARN', 'Agnes queue backpressure repair applied: ' + JSON.stringify(result), 'maintenance');
  return result;
}

/**
 * Manual diagnostic / monitoring helper. Does not touch Agnes.
 */
function FACTORY_AGNES_QUEUE_STATUS() {
  const until = getAgnesQueueCooldownUntil_();
  const active = until > Date.now();

  const result = {
    architecture: FACTORY_ARCHITECTURE_VERSION,
    active: active,
    cooldownUntil: until ? new Date(until).toISOString() : '',
    remainingSeconds: active ? Math.max(0, Math.ceil((until - Date.now()) / 1000)) : 0,
    keys: agnesPoolSummary_(),
    admissionMode: active ? 'CLOSED' : 'PROBE_ON_NEXT_TICK',
    maxNewSubmissionsPerWatchdog: AGNES_MAX_NEW_SUBMISSIONS_PER_TICK
  };

  log('INFO', 'Agnes admission status: ' + JSON.stringify(result), 'agnes');

  return result;
}

function publishScheduleForState_(state) {
  if (!state) return;

  if (!state.youtubePublishAt) {
    state.youtubePublishAt = getBestPublishTime_('youtube', state.slot, state.date);
  }

  if (!state.instagramPublishAt) {
    state.instagramPublishAt = getBestPublishTime_('instagram', state.slot, state.date);
  }

  if (!state.instagramStoryPublishAt) {
    state.instagramStoryPublishAt = getBestPublishTime_('instagram', state.slot, state.date);
  }

  saveSlotState(state);
}

function scheduleTimeMs_(value) {
  if (!value) return NaN;
  const t = Date.parse(String(value));
  return isFinite(t) ? t : NaN;
}

function generationStage_(state) {
  return state &&
    ['NEW', 'PREPARED', 'AGNES_POLL', 'VIDEO_DOWNLOAD', 'VIDEO_GITHUB'].indexOf(
      String(state.stage || '')
    ) >= 0;
}

function generationComplete_(state) {
  return !!(
    state &&
    (
      state.stage === 'READY' ||
      state.status === READY_STATUS ||
      state.youtubeDriveFileId &&
      state.youtubePublicUrl
    )
  );
}

function runGenerationOnly_(state, idea, cfg) {
  if (!state || !generationStage_(state)) return { action: 'SKIP' };

  /*
   * Safety repair: if a provider job ID exists, this slot is already
   * admitted to Agnes. Never turn it back into a NEW /videos submission.
   */
  if (
    state.youtubeVideoId &&
    (state.stage === 'NEW' ||
     state.stage === 'PREPARED' ||
     state.status === 'WAITING_AGNES_QUEUE')
  ) {
    state.stage = 'AGNES_POLL';
    state.status = 'WAITING_AGNES';
    state.nextRetryAt = new Date(Date.now() + AGNES_POLL_SECONDS * 1000).toISOString();

    saveSlotState(state);

    log(
      'WARN',
      'Recovered existing Agnes videoId without creating a duplicate /videos job. ' +
        'slot=' + state.slot + ' videoId=' + state.youtubeVideoId,
      'production'
    );
  }

  /*
   * ADMISSION GATE. Polling existing jobs is allowed during cooldown, but a
   * NEW/PREPARED state may not call Agnes /videos while NO key is usable.
   */
  if (
    (state.stage === 'NEW' || state.stage === 'PREPARED') &&
    agnesQueueCooldownActive_()
  ) {
    const until = new Date(getAgnesQueueCooldownUntil_()).toISOString();

    state.status = 'WAITING_AGNES_QUEUE';
    state.agnesQueueStatus = 'COOLDOWN';
    state.nextRetryAt = until;
    saveSlotState(state);

    return { action: 'AGNES_COOLDOWN', nextRetryAt: until };
  }

  if (!retryDue_(state)) {
    return { action: 'WAIT', nextRetryAt: state.nextRetryAt };
  }

  try {
    if (state.stage === 'NEW' || state.stage === 'PREPARED') {
      // Final gate at the API boundary (duplicated intentionally).
      if (agnesQueueCooldownActive_()) {
        const until = new Date(getAgnesQueueCooldownUntil_()).toISOString();
        state.status = 'WAITING_AGNES_QUEUE';
        state.agnesQueueStatus = 'COOLDOWN';
        state.nextRetryAt = until;
        saveSlotState(state);
        return { action: 'AGNES_COOLDOWN', nextRetryAt: until };
      }

      const job = startAgnesGeneration(idea.videoPrompt, '9:16', cfg);

      state.youtubeVideoId = job.videoId;
      state.agnesKeyId = job.keyId || '';
      state.youtubeTaskId = job.taskId || '';
      // A successful admission proves queue recovery; restart backoff history.
      state.agnesQueueRetryCount = 0;
      state.agnesQueueStatus = 'ADMITTED';
      state.agnesQueueLastError = '';
      state.youtubeAspect = '9:16';
      state.status = 'WAITING_AGNES';
      state.stage = 'AGNES_POLL';
      state.nextRetryAt = new Date(Date.now() + AGNES_POLL_SECONDS * 1000).toISOString();
      state.generationStartedAt = state.generationStartedAt || new Date().toISOString();

      saveSlotState(state);

      log(
        'INFO',
        'Generation submitted independently of publish clock. videoId=' +
          state.youtubeVideoId + ' keyId=' + (state.agnesKeyId || '(none)') +
          ' nextPoll=' + state.nextRetryAt,
        'production'
      );

      return { action: 'SUBMITTED' };
    }

    if (state.stage === 'AGNES_POLL') {
      const result = pollAgnes_(
        { videoId: state.youtubeVideoId, keyId: state.agnesKeyId },
        cfg
      );

      if (!result.done) {
        state.status = 'WAITING_AGNES';
        state.nextRetryAt = new Date(Date.now() + AGNES_POLL_SECONDS * 1000).toISOString();
        saveSlotState(state);
        return { action: 'POLL_WAIT' };
      }

      if (!result.url) {
        throw new Error('Agnes completed without a public video URL.');
      }

      state.youtubeSourceUrl = result.url;
      state.stage = 'VIDEO_DOWNLOAD';
      state.status = 'RUNNING';
      delete state.nextRetryAt;
      saveSlotState(state);

      log('INFO', 'Agnes generation READY for download. videoId=' + state.youtubeVideoId, 'production');

      return { action: 'GENERATED' };
    }

    if (state.stage === 'VIDEO_DOWNLOAD') {
      if (!state.youtubeSourceUrl) {
        throw new Error('VIDEO_DOWNLOAD stage has no Agnes source URL.');
      }

      const blob = downloadVideo_(state.youtubeSourceUrl);
      state.youtubeBlobName = 'slot' + state.slot + '-master-9x16-' + state.date + '.mp4';

      const file = saveBlob_(getDriveDayFolder_(), state.youtubeBlobName, blob);

      state.youtubeDriveFileId = file.getId();
      state.igDriveFileId = file.getId();
      state.stage = 'VIDEO_GITHUB';
      state.status = 'RUNNING';
      saveSlotState(state);

      return { action: 'DOWNLOADED' };
    }

    if (state.stage === 'VIDEO_GITHUB') {
      if (!state.youtubeDriveFileId) {
        throw new Error('VIDEO_GITHUB stage has no Drive file.');
      }

      const blob = DriveApp.getFileById(state.youtubeDriveFileId).getBlob();

      const publicUrl = uploadToGitHub(state.youtubeBlobName, blob, cfg);

      state.youtubePublicUrl = publicUrl;
      state.igPublicUrl = publicUrl;
      state.stage = 'READY';
      state.status = READY_STATUS;
      state.bufferStatus = 'READY_BUFFER';
      state.bufferedAt = new Date().toISOString();
      state.generationCompletedAt = new Date().toISOString();
      state.readyAt = new Date().toISOString();
      state.generationError = '';
      delete state.nextRetryAt;

      if (state.youtubeOnlyPipeline) {
        state.youtubePublishAt = state.youtubePublishAt || getStandaloneYouTubePublishAt_(state.date);
        saveSlotState(state);
      } else {
        publishScheduleForState_(state);
        saveSlotState(state);
      }

      log(
        'INFO',
        'CONTENT READY. Agnes is now completely off the critical publish path. ' +
          'slot=' + state.slot +
          ' youtubeAt=' + state.youtubePublishAt +
          ' instagramAt=' + state.instagramPublishAt,
        'production'
      );

      return { action: 'READY' };
    }

    return { action: 'SKIP' };

  } catch (e) {
    const agnesQueueFull = isAgnesVideoQueueFullError_(e);
    const rateLimited = isRateLimitError_(e);

    /*
     * A terminal Agnes task (failed/cancelled/expired) cannot recover by
     * polling the same videoId again. Preserve the slot's idea and publishing
     * metadata, detach only the dead Agnes job, and retry with a NEW job ID.
     * This branch must run before the generic retry handler below.
     */
    const agnesTerminalTask =
      String(state.stage || '') === 'AGNES_POLL' &&
      /Agnes failed:\s*\{[\s\S]*?"status"\s*:\s*"(failed|cancelled|canceled|expired)"|\bjob cancelled\b|\btask cancelled\b|\bstatus["']?\s*[:=]\s*["']?(failed|cancelled|canceled|expired)\b/i
        .test(String(e && e.message || e));

    if (agnesTerminalTask) {
      const deadVideoId = String(state.youtubeVideoId || '');
      const deadTaskId = String(state.youtubeTaskId || '');
      state.lastFailedAgnesVideoId = deadVideoId;
      state.lastFailedAgnesTaskId = deadTaskId;
      state.lastAgnesTerminalError = String(e && e.message || e).slice(0, 1200);
      state.agnesTerminalFailureCount = Number(state.agnesTerminalFailureCount || 0) + 1;

      // Detach the terminal provider job so PREPARED can submit a fresh one.
      delete state.youtubeVideoId;
      delete state.youtubeTaskId;
      delete state.agnesKeyId;
      delete state.generationStartedAt;
      delete state.youtubeSourceUrl;

      state.stage = 'PREPARED';
      state.status = 'WAITING_RETRY';
      state.nextRetryAt = new Date(Date.now() + GENERATION_RETRY_MINUTES * 60000).toISOString();
      addError(state, 'agnes_terminal_task', e);
      saveSlotState(state);

      log(
        'ERROR',
        'Agnes task is terminal; detached failed task and scheduled a fresh generation job. ' +
          'slot=' + state.slot +
          ' failedVideoId=' + (deadVideoId || '(none)') +
          ' failedTaskId=' + (deadTaskId || '(none)') +
          ' terminalFailures=' + state.agnesTerminalFailureCount +
          ' nextRetry=' + state.nextRetryAt,
        'production'
      );

      return { action: 'AGNES_TERMINAL_RETRY_NEW_JOB', nextRetryAt: state.nextRetryAt };
    }

    if (agnesQueueFull) {
      state.status = 'WAITING_AGNES_QUEUE';
      state.agnesQueueStatus = 'FULL';
      state.agnesQueueLastError = String(e.message || e);
      state.agnesQueueRetryCount = Number(state.agnesQueueRetryCount || 0) + 1;

      /*
       * Queue-full is provider/shared-capacity backpressure.
       * Use a fixed five-minute cooldown on every queue-full response.
       * Do not increase the delay with the retry count.
       */
      const queueBackoffMinutes = AGNES_ADMISSION_PROBE_MINUTES;

      const cooldownUntil = setAgnesQueueCooldown_(
        queueBackoffMinutes,
        'video_queue_full: retry=' + state.agnesQueueRetryCount +
          '; backoffMinutes=' + queueBackoffMinutes +
          '; ' + String(e.message || e)
      );

      state.nextRetryAt = cooldownUntil;

      addError(state, 'agnes_video_queue_full', e);

      saveSlotState(state);

      log(
        'WARN',
        'Production generation remains queued after Agnes queue saturation; automatic retry is scheduled. ' +
          'slot=' + state.slot +
          ' retry=' + state.agnesQueueRetryCount +
          ' nextRetry=' + state.nextRetryAt +
          '. Publish clock is unaffected.',
        'production'
      );

      return { action: 'QUEUE_FULL', nextRetryAt: state.nextRetryAt };
    }

    if (rateLimited) {
      state.status = 'WAITING_RETRY';

      const rateCooldownUntil = setAgnesQueueCooldown_(
        AGNES_RATE_LIMIT_COOLDOWN_MINUTES,
        'rate_limit: ' + String(e.message || e)
      );

      state.nextRetryAt = rateCooldownUntil;

      addError(state, 'production_rate_limit', e);

      saveSlotState(state);

      log(
        'WARN',
        'Production provider rate limit (all keys); generation will resume independently. ' +
          'slot=' + state.slot + ' nextRetry=' + state.nextRetryAt,
        'production'
      );

      return { action: 'RATE_LIMIT', nextRetryAt: state.nextRetryAt };
    }

    state.retryCount = Number(state.retryCount || 0) + 1;
    addError(state, state.stage || 'production', e);

    state.status = 'WAITING_RETRY';
    state.nextRetryAt = new Date(Date.now() + GENERATION_RETRY_MINUTES * 60000).toISOString();

    saveSlotState(state);

    log(
      'ERROR',
      'Generation worker error; publish worker remains independent. ' +
        'slot=' + state.slot +
        ' retry=' + state.retryCount +
        ' nextRetry=' + state.nextRetryAt +
        ' error=' + e.message,
      'production'
    );

    return { action: 'ERROR', nextRetryAt: state.nextRetryAt };
  }
}

function publishStageDue_(state) {
  if (!state) return false;

  publishScheduleForState_(state);

  const now = Date.now();

  if (state.stage === 'READY') {
    if (!state.youtubeOnlyPipeline && !YOUTUBE_UPLOAD_FROM_EXISTING_SLOTS && Number(state.slot) >= 1 && Number(state.slot) <= 3) {
      const slotCfg = loadConfig();
      if (!slotCfg.instagramEnabled) return true;
      const ig = scheduleTimeMs_(state.instagramPublishAt);
      if (!isFinite(ig)) return true;
      return now >= (ig - PUBLISH_MIN_LEAD_MINUTES * 60000);
    }

    const yt = scheduleTimeMs_(state.youtubePublishAt);
    if (!isFinite(yt)) return true;
    const prepareAt = yt - PUBLISH_MIN_LEAD_MINUTES * 60000;
    return now >= prepareAt;
  }

  if (state.stage === 'YT_UPLOAD') {
    return true;
  }

  if (state.stage === 'IG_REEL') {
    const at = scheduleTimeMs_(state.instagramPublishAt);
    return !isFinite(at) || now >= at;
  }

  if (state.stage === 'IG_TRIAL_REEL') {
    return true;
  }

  if (state.stage === 'IG_STORY') {
    const at = scheduleTimeMs_(state.instagramStoryPublishAt);
    return !isFinite(at) || now >= at;
  }

  if (state.stage === 'META_WAIT') {
    if (!retryDue_(state)) return false;

    const times = [
      state.facebookPublishAt,
      state.facebookStoryPublishAt,
      state.threadsPublishAt
    ]
      .map(scheduleTimeMs_)
      .filter(function(x) { return isFinite(x); });

    return !times.length ||
      times.some(function(x) { return Date.now() >= x; });
  }

  return false;
}

function markReadyBufferConsumed_(state, stage) {
  if (!state) return;
  state.bufferStatus = stage === 'DONE' ? 'CONSUMED' : (state.bufferStatus || 'READY_BUFFER');
  if (stage === 'DONE') state.bufferConsumedAt = new Date().toISOString();
}

function runPublishWorker_(slot, cfg, ideas) {
  const date = getISTDate();
  let state = loadSlotState(date, slot);

  if (terminal_(state)) {
    return { action: 'TERMINAL' };
  }

  if (
    state.status === 'WAITING_AGNES' ||
    state.status === 'WAITING_AGNES_QUEUE' ||
    generationStage_(state)
  ) {
    return { action: 'NOT_READY' };
  }

  if (!state.youtubePublicUrl && state.stage !== 'YT_UPLOAD') {
    return { action: 'NOT_READY' };
  }

  if (!publishStageDue_(state)) {
    return {
      action: 'WAIT_PUBLISH',
      stage: state.stage,
      youtubePublishAt: state.youtubePublishAt,
      instagramPublishAt: state.instagramPublishAt
    };
  }

  log(
    'INFO',
    'Publish worker executing slot=' + slot +
      ' stage=' + state.stage +
      ' status=' + state.status +
      ' scheduledYT=' + (state.youtubePublishAt || '') +
      ' scheduledIG=' + (state.instagramPublishAt || ''),
    'publisher'
  );

  runSlotUnlocked_(slot, false, cfg, ideas);

  state = loadSlotState(date, slot);

  return { action: 'EXECUTED', stage: state.stage, status: state.status };
}

function FACTORY_PRODUCTION_STATUS() {
  const date = getISTDate();
  const out = [];

  for (let slot = 1; slot <= 3; slot++) {
    const s = loadSlotState(date, slot);
    out.push({
      slot: slot,
      status: s.status || '',
      stage: s.stage || '',
      readyAt: s.readyAt || '',
      generationStartedAt: s.generationStartedAt || '',
      agnesKeyId: s.agnesKeyId || '',
      youtubePublishAt: s.youtubePublishAt || '',
      instagramPublishAt: s.instagramPublishAt || '',
      instagramStoryPublishAt: s.instagramStoryPublishAt || '',
      agnesQueueStatus: s.agnesQueueStatus || '',
      agnesQueueRetryCount: Number(s.agnesQueueRetryCount || 0),
      retryCount: Number(s.retryCount || 0),
      nextRetryAt: s.nextRetryAt || '',
      youtubeId: s.youtubeId || '',
      instagramReelId: s.instagramReelId || ''
    });
  }

  log('INFO', 'DECOUPLED FACTORY STATUS: ' + JSON.stringify(out, null, 2), 'scheduler');

  return out;
}


/* =========================================================
 * STANDALONE DAILY YOUTUBE SHORT — SLOT 4 (YOUTUBE ONLY)
 * ========================================================= */

function getStandaloneYouTubePublishAt_(date) {
  const day = String(date || getISTDate());
  const hh = String(STANDALONE_YOUTUBE_POST_HOUR).padStart(2, '0');
  const mm = String(STANDALONE_YOUTUBE_POST_MINUTE).padStart(2, '0');
  let target = new Date(day + 'T' + hh + ':' + mm + ':00+05:30').getTime();
  if (!isFinite(target)) throw new Error('Invalid standalone YouTube publish date/time.');

  const earliest = Date.now() + PUBLISH_MIN_LEAD_MINUTES * 60000;
  while (target < earliest) target += 24 * 60 * 60000;
  return new Date(target).toISOString();
}

function pickStandaloneYouTubeTopicPlan_(dailyIdeas) {
  const used = {};
  (Array.isArray(dailyIdeas) ? dailyIdeas : []).forEach(function (idea) {
    const key = String(idea && idea.topicCategory || '').trim();
    if (key) used[key] = true;
  });

  let keys = Object.keys(TOPIC_CATEGORIES).filter(function (key) { return !used[key]; });
  if (!keys.length) keys = Object.keys(TOPIC_CATEGORIES);
  if (!keys.length) throw new Error('No topic categories are configured for standalone YouTube.');

  // Prefer a topic category not assigned to any of today's three slots.
  const key = keys[Math.floor(Math.random() * keys.length)];
  return Object.assign({ key: key }, TOPIC_CATEGORIES[key]);
}

function saveStandaloneYouTubeIdea_(state, idea) {
  const folder = getDriveDayFolder_();
  const name = 'youtube-standalone-idea-' + state.date + '.json';
  const json = JSON.stringify(idea, null, 2);
  const it = folder.getFilesByName(name);
  let file;
  if (it.hasNext()) {
    file = it.next();
    file.setContent(json);
  } else {
    file = folder.createFile(name, json, MimeType.PLAIN_TEXT);
  }
  state.standaloneIdeaDriveFileId = file.getId();
  state.standaloneIdeaConcept = String(idea.concept || '');
  state.standaloneIdeaCategory = String(idea.topicCategory || '');
  state.standaloneIdeaSavedAt = new Date().toISOString();
  delete state.standaloneIdeaRetryAt;
  saveSlotState(state);
  return idea;
}

function loadStandaloneYouTubeIdea_(state) {
  if (!state || !state.standaloneIdeaDriveFileId) return null;
  try {
    const file = DriveApp.getFileById(state.standaloneIdeaDriveFileId);
    const obj = JSON.parse(file.getBlob().getDataAsString());
    if (!obj || typeof obj !== 'object' || !obj.concept) return null;
    return normalizeIdea(obj, STANDALONE_YOUTUBE_SLOT);
  } catch (e) {
    log('WARN', 'Could not load standalone YouTube idea from Drive: ' + e.message, 'youtube-only');
    return null;
  }
}

function createStandaloneYouTubeIdea_(cfg, dailyIdeas) {
  const plan = pickStandaloneYouTubeTopicPlan_(dailyIdeas);
  const avoid = getRecentConcepts().concat(
    (Array.isArray(dailyIdeas) ? dailyIdeas : []).map(function (x) { return String(x && x.concept || ''); }).filter(Boolean)
  );
  const startedAt = Date.now();
  let feedback = '';

  for (let attempt = 1; attempt <= IDEA_GEN_MAX_ATTEMPTS; attempt++) {
    if (Date.now() - startedAt > STANDALONE_YOUTUBE_IDEA_BUDGET_MS) break;
    try {
      const idea = generateIdeaForSlot_(STANDALONE_YOUTUBE_SLOT, plan, cfg, avoid, feedback);
      const reason = contentQualityGateReason_(idea, avoid);
      if (!reason) {
        idea.source = 'AI_STANDALONE_YOUTUBE';
        idea.youtubeOnlyStandalone = true;
        log('INFO', 'Standalone YouTube idea accepted. category=' + plan.key + ' concept=' + idea.concept, 'youtube-only');
        return idea;
      }
      feedback = reason;
      log('WARN', 'Standalone YouTube idea rejected, attempt=' + attempt + ' reason=' + reason, 'youtube-only');
    } catch (e) {
      feedback = String(e && e.message || e).slice(0, 240);
      log('WARN', 'Standalone YouTube idea generation attempt=' + attempt + ' failed: ' + feedback, 'youtube-only');
    }
  }

  throw new Error('Could not create a sufficiently unique standalone YouTube idea. ' + (feedback || 'Retry will occur automatically.'));
}

function runStandaloneYouTubeWorker_(cfg, dailyIdeas, allowNewSubmission) {
  if (!STANDALONE_YOUTUBE_ENABLED) return { action: 'DISABLED' };

  const date = getISTDate();
  let state = loadSlotState(date, STANDALONE_YOUTUBE_SLOT);
  state.youtubeOnlyPipeline = true;
  state.pipelineMode = 'YOUTUBE_ONLY_STANDALONE';

  if (state.youtubeId) {
    if (state.stage !== 'YT_ONLY_SCHEDULED') {
      state.stage = 'YT_ONLY_SCHEDULED';
      state.status = state.youtubeStatus === 'SCHEDULED' ? 'SCHEDULED' : 'PUBLISHED';
      state.youtubeOnlyUploadCompletedAt = state.youtubeOnlyUploadCompletedAt || new Date().toISOString();
    }

    // Retry unresolved YouTube declarations/settings without touching the
    // already-uploaded video file or regenerating the standalone Short.
    const paidCheckedAt = Date.parse(state.youtubePaidPromotionCheckedAt || '') || 0;
    const paidRetryDue = !state.youtubePaidPromotionVerified &&
      (!paidCheckedAt || Date.now() - paidCheckedAt >= 30 * 60000);
    if (paidRetryDue) {
      const paidCheck = setAndVerifyYouTubePaidPromotionNo_(state.youtubeId, ScriptApp.getOAuthToken());
      state.youtubePaidPromotionDeclaration = paidCheck.requested;
      state.youtubePaidPromotionVerified = paidCheck.verified;
      state.youtubePaidPromotionReadback = paidCheck.readback;
      state.youtubePaidPromotionCheckedAt = new Date().toISOString();
      if (paidCheck.error) state.youtubePaidPromotionError = paidCheck.error;
      else delete state.youtubePaidPromotionError;
    }

    const playlistCheckedAt = Date.parse(state.youtubePlaylistLastAttemptAt || '') || 0;
    const playlistRetryDue = !playlistCheckedAt || Date.now() - playlistCheckedAt >= 6 * 60 * 60000;
    if (playlistRetryDue) {
      const existingIdea = loadStandaloneYouTubeIdea_(state);
      ensureYouTubePlaylistAssignment_(state.youtubeId, existingIdea, state);
    }

    saveSlotState(state);
    return {
      action: 'ALREADY_UPLOADED',
      youtubeId: state.youtubeId,
      playlistRoutingStatus: state.youtubePlaylistRoutingStatus || '',
      paidPromotionVerified: !!state.youtubePaidPromotionVerified
    };
  }
  if (state.stage === 'YT_ONLY_SCHEDULED' || state.stage === 'DONE') {
    return { action: 'ALREADY_UPLOADED', youtubeId: '' };
  }
  if (terminal_(state)) return { action: 'TERMINAL', status: state.status };

  let idea = loadStandaloneYouTubeIdea_(state);
  if (!idea) {
    const retryAt = Date.parse(state.standaloneIdeaRetryAt || '') || 0;
    if (retryAt > Date.now()) return { action: 'WAIT_IDEA_RETRY', retryAt: state.standaloneIdeaRetryAt };
    try {
      idea = createStandaloneYouTubeIdea_(cfg, dailyIdeas);
      saveStandaloneYouTubeIdea_(state, idea);
      state = loadSlotState(date, STANDALONE_YOUTUBE_SLOT);
    } catch (e) {
      state.standaloneIdeaRetryAt = new Date(Date.now() + STANDALONE_YOUTUBE_IDEA_RETRY_MINUTES * 60000).toISOString();
      state.status = 'WAITING_IDEA';
      addError(state, 'standalone_youtube_idea', e);
      saveSlotState(state);
      log('ERROR', 'Standalone YouTube idea postponed until ' + state.standaloneIdeaRetryAt + ': ' + e.message, 'youtube-only');
      return { action: 'IDEA_RETRY_SCHEDULED', retryAt: state.standaloneIdeaRetryAt };
    }
  }

  // Keep Agnes admission within the same per-tick submission cap as slots 1-3.
  const needsNewJob = state.stage === 'NEW' || state.stage === 'PREPARED';
  if (needsNewJob && !allowNewSubmission) {
    return { action: 'WAIT_ADMISSION_CAP' };
  }

  if (generationStage_(state)) {
    const result = runGenerationOnly_(state, idea, cfg);
    state = loadSlotState(date, STANDALONE_YOUTUBE_SLOT);
    if (result && result.action === 'SUBMITTED') {
      log('INFO', 'Standalone YouTube video generation submitted as independent slot 4.', 'youtube-only');
      return { action: 'SUBMITTED' };
    }
    if (state.stage !== 'READY') return result || { action: 'GENERATING', stage: state.stage };
  }

  state = loadSlotState(date, STANDALONE_YOUTUBE_SLOT);
  if (state.stage === 'READY' && !state.youtubeId) {
    const scheduledAt = Date.parse(state.youtubePublishAt || '') || 0;
    const minimumSafeAt = Date.now() + PUBLISH_MIN_LEAD_MINUTES * 60000;
    if (!scheduledAt || scheduledAt < minimumSafeAt) {
      state.youtubePublishAt = getStandaloneYouTubePublishAt_(state.date);
      saveSlotState(state);
    }

    // Upload as soon as the standalone MP4 is READY. YouTube keeps it private
    // until youtubePublishAt; do not wait until the last 12 minutes.
    const retryAt = Date.parse(state.youtubeUploadRetryAt || '') || 0;
    if (retryAt > Date.now()) {
      return { action: 'WAIT_UPLOAD_RETRY', retryAt: state.youtubeUploadRetryAt,
        lastError: state.youtubeUploadError || '' };
    }

    try {
      if (!state.youtubeDriveFileId) {
        throw new Error('Slot 4 is READY but youtubeDriveFileId is empty.');
      }
      const driveFile = DriveApp.getFileById(state.youtubeDriveFileId);
      const blob = driveFile.getBlob();
      const bytes = blob.getBytes();
      if (!bytes || !bytes.length) throw new Error('Slot 4 Drive MP4 is empty: ' + driveFile.getName());

      state.youtubeDriveFileName = driveFile.getName();
      state.youtubeDriveFileSizeBytes = bytes.length;
      state.youtubeUploadAttemptCount = Number(state.youtubeUploadAttemptCount || 0) + 1;
      state.youtubeUploadLastAttemptAt = new Date().toISOString();
      state.youtubeUploadError = '';
      state.youtubeUploadRetryAt = '';
      saveSlotState(state);

      log('INFO', 'Slot 4 uploading READY Drive MP4 immediately. file=' + driveFile.getName() +
        ' bytes=' + bytes.length + ' scheduledPublishAt=' + state.youtubePublishAt, 'youtube-only');

      uploadYouTubeVideo_(blob, idea, STANDALONE_YOUTUBE_SLOT, state);
      state = loadSlotState(date, STANDALONE_YOUTUBE_SLOT);
      state.stage = 'YT_ONLY_SCHEDULED';
      state.status = state.youtubeStatus === 'SCHEDULED' ? 'SCHEDULED' : 'PUBLISHED';
      state.youtubeOnlyUploadCompletedAt = new Date().toISOString();
      state.youtubeUploadError = '';
      state.youtubeUploadRetryAt = '';
      saveSlotState(state);
      log('INFO', 'Standalone YouTube-only Short uploaded and scheduled. publishAt=' +
        (state.youtubePublishAt || 'immediate') + ' url=' + (state.youtubeUrl || ''), 'youtube-only');
      return { action: 'UPLOADED', youtubeId: state.youtubeId, publishAt: state.youtubePublishAt || '' };
    } catch (uploadError) {
      state = loadSlotState(date, STANDALONE_YOUTUBE_SLOT);
      const attempts = Number(state.youtubeUploadAttemptCount || 1);
      const retryMinutes = Math.min(30, 5 * Math.pow(2, Math.min(3, Math.max(0, attempts - 1))));
      state.youtubeUploadError = String(uploadError && uploadError.message || uploadError).slice(0, 1800);
      state.youtubeUploadRetryAt = new Date(Date.now() + retryMinutes * 60000).toISOString();
      state.stage = 'READY';
      state.status = 'READY';
      saveSlotState(state);
      log('ERROR', 'Slot 4 YouTube upload failed; preserving the existing Drive MP4. Retry in ' +
        retryMinutes + ' min at ' + state.youtubeUploadRetryAt + '. Error: ' + state.youtubeUploadError,
        'youtube-only');
      return { action: 'UPLOAD_RETRY_SCHEDULED', retryAt: state.youtubeUploadRetryAt,
        error: state.youtubeUploadError };
    }
  }

  return { action: 'WAIT', stage: state.stage, status: state.status };
}

function STANDALONE_YOUTUBE_STATUS() {
  const state = loadSlotState(getISTDate(), STANDALONE_YOUTUBE_SLOT);
  const result = {
    date: state.date,
    status: state.status || '',
    stage: state.stage || '',
    concept: state.standaloneIdeaConcept || '',
    category: state.standaloneIdeaCategory || '',
    generationStartedAt: state.generationStartedAt || '',
    readyAt: state.readyAt || '',
    driveFileId: state.youtubeDriveFileId || '',
    driveFileName: state.youtubeDriveFileName || '',
    driveFileSizeBytes: Number(state.youtubeDriveFileSizeBytes || 0),
    uploadAttemptCount: Number(state.youtubeUploadAttemptCount || 0),
    uploadLastAttemptAt: state.youtubeUploadLastAttemptAt || '',
    uploadRetryAt: state.youtubeUploadRetryAt || '',
    uploadError: state.youtubeUploadError || '',
    publishAtIST: state.youtubePublishAt ? Utilities.formatDate(new Date(state.youtubePublishAt), TIMEZONE, 'yyyy-MM-dd HH:mm:ss') : '',
    youtubeId: state.youtubeId || '',
    youtubeUrl: state.youtubeUrl || '',
    playlistRoutingStatus: state.youtubePlaylistRoutingStatus || '',
    playlistTargets: state.youtubePlaylistTargets || [],
    playlistAssignments: state.youtubePlaylistAssignments || [],
    paidPromotionDeclaration: state.youtubePaidPromotionDeclaration || 'NO',
    paidPromotionVerified: !!state.youtubePaidPromotionVerified,
    paidPromotionError: state.youtubePaidPromotionError || ''
  };
  log('INFO', 'Standalone YouTube state: ' + JSON.stringify(result), 'youtube-only');
  return result;
}

function TEST_YOUTUBE_PLAYLIST_ROUTING_OFFLINE() {
  const cases = [
    { label: 'heroes', idea: { concept: 'Original AI superhero guardian awakens' }, expected: YOUTUBE_AUTO_PLAYLIST_NAMES.heroes },
    { label: 'multiverse', idea: { concept: 'Multiverse portal battle across dimensions' }, expected: YOUTUBE_AUTO_PLAYLIST_NAMES.multiverse },
    { label: 'worlds', idea: { concept: 'Futuristic city skyline at dawn' }, expected: YOUTUBE_AUTO_PLAYLIST_NAMES.worlds },
    { label: 'effects', idea: { concept: 'Armor transformation suit up assembly' }, expected: YOUTUBE_AUTO_PLAYLIST_NAMES.effects },
    { label: 'no-false-dj', idea: { concept: 'Adjusting abstract chrome rings in a loop' }, expected: '' }
  ];
  const results = cases.map(function (x) {
    const actual = selectYouTubeTopicPlaylist_(x.idea);
    return { label: x.label, expected: x.expected, actual: actual, ok: actual === x.expected };
  });
  const result = {
    ok: results.every(function (x) { return x.ok; }),
    defaultNewThisWeek: YOUTUBE_AUTO_PLAYLIST_NAMES.new,
    paidPromotionDeclaration: YOUTUBE_HAS_PAID_PROMOTION ? 'YES' : 'NO',
    results: results
  };
  log(result.ok ? 'INFO' : 'ERROR', 'YouTube playlist routing offline test: ' + JSON.stringify(result), 'test');
  return result;
}


function TEST_STANDALONE_YOUTUBE_SCHEDULE() {
  const result = {
    enabled: STANDALONE_YOUTUBE_ENABLED,
    slot: STANDALONE_YOUTUBE_SLOT,
    timezone: TIMEZONE,
    dailyPublishTimeIST: String(STANDALONE_YOUTUBE_POST_HOUR).padStart(2, '0') + ':' + String(STANDALONE_YOUTUBE_POST_MINUTE).padStart(2, '0'),
    nextPublishAt: getStandaloneYouTubePublishAt_(getISTDate()),
    existingSlotsUploadToYouTube: YOUTUBE_UPLOAD_FROM_EXISTING_SLOTS
  };
  log('INFO', 'Standalone YouTube schedule diagnostic: ' + JSON.stringify(result), 'youtube-only');
  return result;
}


/* =========================================================
 * WATCHDOG
 * ========================================================= */

function RESET_FACTORY_TEST_FLAGS() {
  const p = PropertiesService.getScriptProperties();
  p.deleteProperty('AVM_TEST_AGNES_IMAGE_URL');
  p.deleteProperty('AVM_TEST_AGNES_IMAGE_CREATED_AT');
  p.deleteProperty('AVM_TEST_IG_IMAGE_CONTAINER_ID');
  p.deleteProperty('AVM_TEST_IG_IMAGE_MEDIA_ID');
  log('INFO', 'Test artifacts cleared from Script Properties.', 'maintenance');
  return { ok: true };
}

function FACTORY_WATCHDOG() {

  const lock = LockService.getScriptLock();

  if (!lock.tryLock(5000)) {
    log('WARN', 'Watchdog skipped because another execution is active.', 'scheduler');
    return;
  }

  try {
    __LOG_DEFER = true;
    const date = getISTDate();
    const now = nowISTMinutes();

    log(
      'INFO',
      'Decoupled watchdog tick ' + date + ' ' +
        Utilities.formatDate(new Date(), TIMEZONE, 'HH:mm:ss') +
        ' IST, minute=' + now +
        ', architecture=' + FACTORY_ARCHITECTURE_VERSION,
      'scheduler'
    );

    let cfg;

    try {
      cfg = validateConfiguration(loadConfig());
    } catch (e) {
      log('ERROR', 'Watchdog configuration failure: ' + e.message, 'scheduler');
      return;
    }

    if (cfg.threadsEnabled) {
      try {
        cfg = ensureThreadsAccessTokenFresh_(cfg);
      } catch (e) {
        log(
          'WARN',
          'Threads token maintenance failed; publishing will continue with current token: ' + e.message,
          'threads-auth'
        );
      }
    }

    let ideas;

    try {
      ideas = getDailyIdeas_(cfg);
    } catch (e) {
      log('ERROR', 'Watchdog could not prepare daily ideas: ' + e.message, 'scheduler');
      return;
    }

    /*
     * =======================================================
     * WORKER 1: PRODUCTION
     *
     * Runs from the beginning of the day, independent from posting windows.
     * New Agnes submissions per tick = number of usable keys (1..3).
     * Existing jobs may be polled/completed in the same tick.
     * =======================================================
     */

    let newAgnesSubmissions = 0;

    for (let slot = 1; slot <= 3; slot++) {
      try {
        let state = loadSlotState(date, slot);

        if (terminal_(state)) {
          continue;
        }

        // Do not start a new provider job after the content has reached READY.
        if (state.stage === 'READY' || state.youtubePublicUrl) {
          continue;
        }

        if (!generationStage_(state)) {
          continue;
        }

        const isNew = state.stage === 'NEW' || state.stage === 'PREPARED';

        if (isNew && agnesQueueCooldownActive_()) {
          log(
            'INFO',
            'All Agnes keys are cooling down; slot=' + slot +
              ' remains queued. Existing Agnes jobs continue polling.',
            'production'
          );
          continue;
        }

        if (isNew && newAgnesSubmissions >= agnesMaxNewSubmissionsPerTick_(cfg)) {
          log(
            'INFO',
            'Generation submission quota reached for this tick; slot=' + slot + ' remains queued.',
            'production'
          );
          continue;
        }

        if (!retryDue_(state)) {
          continue;
        }

        const idea = normalizeIdea(ideas[slot - 1] || fallbackIdea(slot), slot);

        const result = runGenerationOnly_(state, idea, cfg);

        if (result.action === 'SUBMITTED') {
          newAgnesSubmissions++;
        }

        // A queue-full/rate-limit result here means every key failed.
        // Stop the NEW-admission scan immediately.
        if (result.action === 'QUEUE_FULL' || result.action === 'RATE_LIMIT') {
          log(
            'WARN',
            'One Agnes queue probe failed; stopping additional submissions in this tick to avoid hammering the provider. ' +
              'The queued generation will retry automatically in ' + AGNES_ADMISSION_PROBE_MINUTES +
              ' minutes. slot=' + slot + ' action=' + result.action,
            'production'
          );
          break;
        }

      } catch (e) {
        log('ERROR', 'Production worker slot ' + slot + ' error: ' + e.message, 'production');
      }
    }

    /*
     * =======================================================
     * WORKER 2: PUBLISHING
     *
     * Never submits an Agnes request. Once a slot is READY, the provider
     * is irrelevant to the publication path.
     * =======================================================
     */

    const instagramPaused = instagramIsPaused_();

    for (let slot = 1; slot <= 3; slot++) {
      try {
        const state = loadSlotState(date, slot);

        // If Instagram is globally paused, do not run a stage that would
        // make an Instagram API call. YouTube can still proceed.
        if (
          instagramPaused &&
          /^(IG_|META_WAIT|WAITING_IG)/.test(String(state.stage || ''))
        ) {
          log('WARN', 'Publisher skipped slot=' + slot + ' because Instagram API is paused.', 'publisher');
          continue;
        }

        runPublishWorker_(slot, cfg, ideas);

      } catch (e) {
        log('ERROR', 'Publisher worker slot ' + slot + ' error: ' + e.message, 'publisher');
      }
    }

    // A separate, unique fourth video is produced and published only to YouTube.
    // It does not reuse any of the three slot ideas or master MP4 files.
    if (STANDALONE_YOUTUBE_ENABLED) {
      try {
        const standaloneState = loadSlotState(date, STANDALONE_YOUTUBE_SLOT);
        const needsAdmission = standaloneState.stage === 'NEW' || standaloneState.stage === 'PREPARED';
        const admissionAvailable = newAgnesSubmissions < agnesMaxNewSubmissionsPerTick_(cfg);
        const result = runStandaloneYouTubeWorker_(cfg, ideas, !needsAdmission || admissionAvailable);
        if (result && result.action === 'SUBMITTED') newAgnesSubmissions++;
      } catch (e) {
        log('ERROR', 'Standalone YouTube-only worker failed: ' + e.message, 'youtube-only');
      }
    }

  } finally {
    __LOG_DEFER = false;
    flushLogs_();
    lock.releaseLock();
  }
}
/* =========================================================
 * DAILY MAINTENANCE
 * ========================================================= */

function SCHEDULE_FOREVER() {

  try {
    repairDriveConfiguration();
  } catch (e) {
    log('ERROR', 'Daily Drive repair failed: ' + e.message, 'drive');
  }

  try {
    CLEANUP_OLD_PROPERTIES();
  } catch (e) {
    log('ERROR', 'Property cleanup failed: ' + e.message, 'gc');
  }

  try { COLLECT_IG_PERFORMANCE(); } catch (e) { log('WARN', 'IG performance collection failed: ' + e.message, 'perf'); }

  ensureFactoryScheduler_();
}


/* =========================================================
 * TRIGGER MANAGEMENT
 * ========================================================= */

function removeFactoryTriggers_() {

  ScriptApp.getProjectTriggers().forEach(function(t) {

    const fn = t.getHandlerFunction();

    if (
      [
        'RUN_SLOT_1_SCHEDULED',
        'RUN_SLOT_2_SCHEDULED',
        'RUN_SLOT_3_SCHEDULED',
        'RETRY_SLOT_1',
        'RETRY_SLOT_2',
        'RETRY_SLOT_3',
        'FACTORY_WATCHDOG',
        'SCHEDULE_FOREVER'
      ].indexOf(fn) >= 0
    ) {
      ScriptApp.deleteTrigger(t);
    }
  });
}

function ensureFactoryScheduler_() {

  const triggers = ScriptApp.getProjectTriggers();

  let watchdog = false;
  let daily = false;

  triggers.forEach(function(t) {
    const fn = t.getHandlerFunction();
    if (fn === 'FACTORY_WATCHDOG') watchdog = true;
    if (fn === 'SCHEDULE_FOREVER') daily = true;
  });

  if (!watchdog) {
    ScriptApp.newTrigger('FACTORY_WATCHDOG').timeBased().everyMinutes(WATCHDOG_MINUTES).create();
    log('INFO', 'Created watchdog trigger every ' + WATCHDOG_MINUTES + ' minutes.', 'scheduler');
  }

  if (!daily) {
    ScriptApp.newTrigger('SCHEDULE_FOREVER')
      .timeBased()
      .atHour(0)
      .nearMinute(5)
      .everyDays(1)
      .inTimezone(TIMEZONE)
      .create();

    log('INFO', 'Created daily maintenance trigger near 00:05 IST.', 'scheduler');
  }

  PropertiesService.getScriptProperties().setProperty(P.SCHEDULER_VERSION, FACTORY_ARCHITECTURE_VERSION);
  PropertiesService.getScriptProperties().setProperty(P.SCHEDULER_INSTALLED_AT, new Date().toISOString());
}


/* =========================================================
 * INSTALL SCHEDULER
 * ========================================================= */

function installFactoryScheduler() {

  removeFactoryTriggers_();

  ensureFactoryScheduler_();

  log('INFO', 'Factory scheduler installed successfully. Old slot triggers removed.', 'scheduler');

  listFactoryTriggers();

  return true;
}


/* =========================================================
 * LEGACY TRIGGER ENTRY POINTS
 * ========================================================= */

function RUN_SLOT_1_SCHEDULED() { runSlot_(1, false); }
function RUN_SLOT_2_SCHEDULED() { runSlot_(2, false); }
function RUN_SLOT_3_SCHEDULED() { runSlot_(3, false); }
function RETRY_SLOT_1() { runSlot_(1, false); }
function RETRY_SLOT_2() { runSlot_(2, false); }
function RETRY_SLOT_3() { runSlot_(3, false); }


/* =========================================================
 * RUN ALL DUE SLOTS
 * ========================================================= */

function RUN_DUE_SLOTS_NOW() {

  const date = getISTDate();

  const cfg = validateConfiguration(loadConfig());

  const results = [];

  for (let slot = 1; slot <= 3; slot++) {

    try {
      runSlotUnlocked_(slot, true, cfg, null);

      results.push({ slot: slot, ok: true, status: loadSlotState(date, slot).status });

    } catch (e) {
      results.push({ slot: slot, ok: false, error: e.message });
    }
  }

  return results;
}

function runSlotNow(slot) {
  runSlot_(Number(slot), true);
}

function RUN_TODAY_ALL() {
  for (let s = 1; s <= 3; s++) {
    try {
      runSlot_(s, true);
    } catch (e) {
      // Continue with next slot.
    }
  }
}


/* =========================================================
 * RESET TODAY
 * ========================================================= */

function resetToday() {

  const props = PropertiesService.getScriptProperties();

  const date = getISTDate();

  for (let s = 1; s <= 3; s++) {
    props.deleteProperty(stateKey(date, s));
  }

  props.deleteProperty(IDEAS_PREFIX + date);

  log('WARN', 'Reset ' + date, 'maintenance');
}


/* =========================================================
 * TRIGGER LIST
 * ========================================================= */

function listFactoryTriggers() {
  ScriptApp.getProjectTriggers().forEach(
    t => log('INFO', t.getHandlerFunction() + ' / ' + t.getTriggerSource() + ' / ' + t.getEventType(), 'triggers')
  );
}


/* =========================================================
 * YOUTUBE TESTS
 * ========================================================= */

function testYouTubeMetadata() {

  const m = buildYouTubeMetadata_(fallbackIdea(1), 1);

  if (!m.containsSyntheticMedia) throw new Error('AI synthetic-media disclosure must be enabled.');
  if (/#shorts\b/i.test(m.title)) throw new Error('Do not append #Shorts to the title.');
  if (m.hashtags.length > 3) throw new Error('YouTube description must use no more than three hashtags.');
  if (utf8Bytes_(m.tags.join(',')) > 500) throw new Error('YouTube tags exceed the 500-byte API limit.');

  log(
    'INFO',
    'YouTube SEO metadata OK: title=' + m.title +
      ' tags=' + m.tags.length +
      ' hashtags=' + m.hashtags.length +
      ' AI=' + m.containsSyntheticMedia +
      ' language=' + m.defaultLanguage,
    'youtube'
  );

  return m;
}

function testYouTubeAuth() {

  const yt = getYouTubeService_();

  const r = yt.Channels.list('id,snippet,contentDetails', { mine: true, maxResults: 1 });

  if (!r.items || !r.items.length) {
    throw new Error('No authorized YouTube channel.');
  }

  const c = r.items[0];

  log('INFO', 'YouTube AUTH SUCCESS: ' + c.snippet.title + ' (' + c.id + ')', 'youtube');

  if (YOUTUBE_CHANNEL_ID && String(c.id) !== String(YOUTUBE_CHANNEL_ID)) {
    throw new Error('YouTube channel mismatch.');
  }

  return c;
}


/* =========================================================
 * GEMINI TEST
 * ========================================================= */

function testGeminiText() {

  const cfg = validateConfiguration(loadConfig());

  const x = geminiText('Return JSON {"ok":true,"service":"Gemini"}', cfg);

  log('INFO', 'Gemini test: ' + x, 'gemini');

  return x;
}


/* =========================================================
 * DRIVE TEST
 * ========================================================= */

function testDrive() {

  const result = repairDriveConfiguration();

  const day = getDriveDayFolder_();

  result.todayFolderId = day.getId();
  result.todayFolderName = day.getName();

  log('INFO', 'Drive test OK: ' + JSON.stringify(result), 'drive');

  return result;
}

function TEST_DRIVE_CONFIGURATION() { return testDrive(); }
function REPAIR_DRIVE_CONFIGURATION() { return repairDriveConfiguration(); }


/* =========================================================
 * AGNES TESTS
 * ========================================================= */

function checkAgnesKey() {
  const cfg = loadConfig();
  if (!cfg.agnesKeys.length) {
    throw new Error('No Agnes API key configured (AGNES_API_KEY / AGNES_API_KEYS).');
  }
  log(
    'INFO',
    'Agnes keys configured: ' + cfg.agnesKeys.length + ' [' +
      cfg.agnesKeys.map(function (k) { return k.mask; }).join(', ') + ']',
    'agnes'
  );
  return true;
}

/*
 * Validates that the exact JSON payload contains seconds as a STRING.
 * Does not consume Agnes credits.
 */
function TEST_AGNES_SECONDS_PAYLOAD() {

  const seconds = String(AGNES_SECONDS);

  const testPayload = {
    model: String(loadConfig().agnesModel),
    prompt: 'TEST ONLY',
    seconds: seconds,
    mode: 'text',
    size: '720P',
    aspect_ratio: '16:9',
    n: 1
  };

  const serialized = JSON.stringify(testPayload);
  const parsed = JSON.parse(serialized);

  const result = {
    seconds: parsed.seconds,
    type: typeof parsed.seconds,
    isString: typeof parsed.seconds === 'string',
    payload: serialized
  };

  log('INFO', 'Agnes seconds payload test: ' + JSON.stringify(result), 'agnes');

  if (typeof parsed.seconds !== 'string') {
    throw new Error('Agnes seconds test FAILED: seconds is not a string.');
  }

  return result;
}


/* =========================================================
 * AGNES IMAGE GENERATION TEST
 *
 * POST /v1/images/generations. Isolated test; does NOT run Slot 3 or the
 * scheduler. Uses key #1 of the pool.
 * ========================================================= */

function TEST_AGNES_IMAGE_GENERATION() {
  if (!ALLOW_LIVE_TEST_POSTS) throw new Error('Live test posts are disabled. Set ALLOW_LIVE_TEST_POSTS = true before running this test.');
  const cfg = validateConfiguration(loadConfig());

  if (!cfg.agnesKey) {
    throw new Error('No Agnes API key found in Script Properties.');
  }

  const url = String(cfg.agnesBaseUrl || AGNES_BASE_URL).replace(/\/+$/, '') + '/images/generations';
  const prompt =
    'Cinematic vertical still of an original AI superhero in emblem-free silver and teal armor, ' +
    'standing on a rooftop above a futuristic city at dusk, glowing energy in both hands, ' +
    'volumetric light, shallow depth of field, original character design, ' +
    'no existing characters, no real people, no text, no logos, no watermark.';

  const payload = {
    model: 'agnes-image-2.5-flash',
    prompt: prompt,
    n: 1,
    size: '1K',
    ratio: '1:1',
    extra_body: { response_format: 'url' }
  };

  log('INFO', 'Starting Agnes Image 2.5 Flash test.', 'agnes-image');
  log('INFO', 'Endpoint=' + url + ' model=' + payload.model + ' size=' + payload.size + ' ratio=' + payload.ratio, 'agnes-image');

  const response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + cfg.agnesKey,
      Accept: 'application/json'
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  const http = response.getResponseCode();
  const text = response.getContentText();
  log('INFO', 'Agnes image HTTP=' + http, 'agnes-image');

  if (http < 200 || http >= 300) {
    throw new Error('Agnes image generation failed HTTP ' + http + ': ' + text.slice(0, 2000));
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error('Agnes image response was not valid JSON: ' + text.slice(0, 2000));
  }

  const image = data && Array.isArray(data.data) ? data.data[0] : null;
  const imageUrl = image && image.url ? String(image.url) : '';

  if (!imageUrl) {
    throw new Error('Agnes image generation succeeded but response.data[0].url is missing. Response: ' + text.slice(0, 2000));
  }

  const imageCheck = UrlFetchApp.fetch(imageUrl, { method: 'get', muteHttpExceptions: true, followRedirects: true });
  const imageHttp = imageCheck.getResponseCode();
  const imageType = String(imageCheck.getHeaders()['Content-Type'] || imageCheck.getHeaders()['content-type'] || '');

  if (imageHttp < 200 || imageHttp >= 300) {
    throw new Error('Agnes returned an image URL, but the image URL is not reachable. HTTP ' + imageHttp + ': ' + imageUrl);
  }

  PropertiesService.getScriptProperties().setProperty('AVM_TEST_AGNES_IMAGE_URL', imageUrl);
  PropertiesService.getScriptProperties().setProperty('AVM_TEST_AGNES_IMAGE_CREATED_AT', new Date().toISOString());

  const result = {
    ok: true,
    model: payload.model,
    size: payload.size,
    ratio: payload.ratio,
    imageUrl: imageUrl,
    imageHttp: imageHttp,
    contentType: imageType,
    created: data.created || null
  };

  log('INFO', 'Agnes IMAGE GENERATION SUCCESS: ' + JSON.stringify(result), 'agnes-image');
  return result;
}


/* =========================================================
 * INSTAGRAM FEED IMAGE POST TEST
 * ========================================================= */

function TEST_INSTAGRAM_IMAGE_POST() {
  if (!ALLOW_LIVE_TEST_POSTS) throw new Error('Live test posts are disabled. Set ALLOW_LIVE_TEST_POSTS = true before running this test.');
  const cfg = loadConfig();
  const imageUrl = PropertiesService.getScriptProperties().getProperty('AVM_TEST_AGNES_IMAGE_URL');

  if (!imageUrl) {
    throw new Error('AVM_TEST_AGNES_IMAGE_URL is missing. Run TEST_AGNES_IMAGE_GENERATION() first.');
  }

  if (!cfg.metaToken) {
    throw new Error('META_ACCESS_TOKEN is missing from Script Properties.');
  }

  if (!cfg.igUserId) {
    throw new Error('IG_USER_ID is missing from Script Properties.');
  }

  log('INFO', 'Starting Instagram Feed IMAGE publish test.', 'instagram-image');
  log('INFO', 'Image URL=' + imageUrl, 'instagram-image');

  const caption =
    'A new original hero is coming. ⚡\n\n' + AVM_DISCLAIMER + '\n\n' +
    '#AISuperhero #OriginalSuperhero #AIUniverse #CinematicAI #SciFiArt';

  const containerId = createInstagramImageContainer(imageUrl, caption, cfg);
  PropertiesService.getScriptProperties().setProperty('AVM_TEST_IG_IMAGE_CONTAINER_ID', String(containerId));

  log('INFO', 'Instagram image container created: ' + containerId, 'instagram-image');

  const ready = waitIG_(containerId, cfg);
  if (!ready) {
    throw new Error('Instagram image container did not become ready. Container=' + containerId);
  }

  const mediaId = publishIG_(containerId, cfg);
  if (!mediaId) {
    throw new Error('Instagram image publish returned no media ID.');
  }

  PropertiesService.getScriptProperties().setProperty('AVM_TEST_IG_IMAGE_MEDIA_ID', String(mediaId));

  let details = {};
  try {
    const detailResponse = instagramFetchOnce_(
      igBase(cfg) + '/' + encodeURIComponent(String(mediaId)) +
        '?fields=id,permalink&access_token=' + encodeURIComponent(cfg.metaToken),
      { method: 'get' },
      'InstagramImageDetails'
    );
    details = detailResponse.json || {};
  } catch (e) {
    log('WARN', 'Instagram image published, but media details lookup failed: ' + e.message, 'instagram-image');
  }

  const result = {
    ok: true,
    containerId: String(containerId),
    mediaId: String(mediaId),
    permalink: details.permalink || '',
    imageUrl: imageUrl
  };

  log('INFO', 'Instagram FEED IMAGE PUBLISH SUCCESS: ' + JSON.stringify(result), 'instagram-image');
  return result;
}

function TEST_AGNES_IMAGE_AND_INSTAGRAM_POST() {
  const generated = TEST_AGNES_IMAGE_GENERATION();
  const published = TEST_INSTAGRAM_IMAGE_POST();

  const result = {
    generation: generated,
    instagram: published,
    success: !!(generated.ok && published.ok)
  };

  log('INFO', 'END-TO-END IMAGE TEST SUCCESS: ' + JSON.stringify(result), 'image-e2e');
  return result;
}


/* =========================================================
 * INSTAGRAM TEST
 * ========================================================= */

function testInstagramAuth() {

  const cfg = loadConfig();

  const r = apiFetch(
    igBase(cfg) + '/' + cfg.igUserId + '?fields=id,username,name&access_token=' + encodeURIComponent(cfg.metaToken),
    { method: 'get' },
    'InstagramAuth'
  );

  if (!r.json || String(r.json.id) !== String(cfg.igUserId)) {
    throw new Error('Instagram auth failed.');
  }

  log(
    'INFO',
    'Instagram AUTH SUCCESS: mode=' + cfg.instagramApiMode +
      ' host=' + igBase(cfg) +
      ' id=' + (r.json.id || '') +
      ' username=' + (r.json.username || ''),
    'instagram'
  );

  return r.json;
}

function TEST_INSTAGRAM_CONNECTION() {

  const cfg = loadConfig();

  const result = {
    mode: cfg.instagramApiMode,
    graphVersion: cfg.graphVersion,
    host: igBase(cfg),
    igUserId: cfg.igUserId,
    tokenPresent: !!cfg.metaToken
  };

  const r = apiFetch(
    igBase(cfg) + '/' + encodeURIComponent(cfg.igUserId) +
      '?fields=id,username,name&access_token=' + encodeURIComponent(cfg.metaToken),
    { method: 'get' },
    'InstagramConnection'
  );

  result.response = r.json || {};

  log('INFO', 'Instagram connection OK: ' + JSON.stringify(result), 'instagram');

  return result;
}


/* =========================================================
 * GITHUB TEST
 * ========================================================= */

function testGitHubAuth() {

  const cfg = loadConfig();

  const r = apiFetch(githubApiBase(cfg), { method: 'get', headers: githubHeaders(cfg) }, 'GitHubAuth');

  log('INFO', 'GitHub AUTH SUCCESS: ' + (r.json && r.json.full_name || ''), 'github');

  return r.json;
}


/* =========================================================
 * NON-SECRET PROPERTIES / INSTAGRAM SAFE MODE
 * ========================================================= */

function REPAIR_INSTAGRAM_SAFE_MODE() {
  const p = PropertiesService.getScriptProperties();
  p.setProperty(P.INSTAGRAM_API_MODE, INSTAGRAM_API_MODE);
  p.deleteProperty(P.INSTAGRAM_PAUSED_UNTIL);
  p.deleteProperty(P.INSTAGRAM_LAST_CALL_AT);
  log('INFO', 'Instagram safe mode repaired; automatic retries remain classified by error type.', 'instagram');
  return {mode:INSTAGRAM_API_MODE, base:igBase({graphVersion:GRAPH_API_VERSION})};
}


/* =========================================================
 * PROPERTY STORE DIAGNOSTICS + CLEANUP
 *
 * The Properties EDITOR only shows the first 50 properties; the real limit
 * is 500 / ~500KB. Manage properties through code with the functions below.
 * ========================================================= */

const PROPERTY_RETENTION_DAYS = 7;

/**
 * Read-only. Shows what is filling up your property store and flags
 * anything already over the per-property size limit.
 */
function DIAGNOSE_PROPERTIES() {
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();
  const keys = Object.keys(all);

  const groups = {};
  let totalBytes = 0;
  const oversized = [];

  keys.forEach(function (k) {
    const bytes = Utilities.newBlob(k + all[k]).getBytes().length;
    totalBytes += bytes;
    if (bytes > 8000) oversized.push(k + ' = ' + bytes + ' bytes');

    let group;
    if (k.indexOf(STATE_PREFIX) === 0) group = 'AVM_STATE_* (slot state)';
    else if (k.indexOf(IDEAS_PREFIX) === 0) group = 'AVM_IDEAS_* (daily ideas cache)';
    else if (k.indexOf('LOG_') === 0) group = 'LOG_* (obsolete — logging now goes to Drive)';
    else group = 'OTHER (config / secrets — never auto-deleted)';
    groups[group] = (groups[group] || 0) + 1;
  });

  const lines = [];
  lines.push('TOTAL PROPERTIES: ' + keys.length +
    '  (editor UI goes read-only past 50; real limit is 500)');
  lines.push('TOTAL SIZE: ' + totalBytes + ' bytes of ~512000 script-wide limit');
  lines.push('');
  Object.keys(groups).forEach(function (g) {
    lines.push('  ' + g + ': ' + groups[g]);
  });
  if (oversized.length) {
    lines.push('');
    lines.push('OVER THE ~9KB PER-PROPERTY LIMIT (these throw on write):');
    oversized.forEach(function (o) { lines.push('  ' + o); });
  }

  const report = lines.join('\n');
  console.log(report);
  return report;
}

/**
 * Deletes stale AVM_STATE_* / AVM_IDEAS_* (older than
 * PROPERTY_RETENTION_DAYS) and ALL LOG_* keys. Never touches configuration
 * or secret properties (including the Agnes key pool and its state).
 */
function CLEANUP_OLD_PROPERTIES() {
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();

  const cutoff = new Date(Date.now() - PROPERTY_RETENTION_DAYS * 86400000);
  const cutoffStr = Utilities.formatDate(cutoff, TIMEZONE, 'yyyy-MM-dd');

  let removed = 0;
  const removedKeys = [];

  Object.keys(all).forEach(function (k) {

    if (k.indexOf('LOG_') === 0) {
      props.deleteProperty(k);
      removed++; removedKeys.push(k);
      return;
    }

    let dateStr = '';
    if (k.indexOf(STATE_PREFIX) === 0) {
      dateStr = k.slice(STATE_PREFIX.length, STATE_PREFIX.length + 10);
    } else if (k.indexOf(IDEAS_PREFIX) === 0) {
      dateStr = k.slice(IDEAS_PREFIX.length, IDEAS_PREFIX.length + 10);
    } else {
      return; // config/secret property — never touched
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr) && dateStr < cutoffStr) {
      props.deleteProperty(k);
      removed++; removedKeys.push(k);
    }
  });

  const report = 'Removed ' + removed + ' stale properties (kept last ' +
    PROPERTY_RETENTION_DAYS + ' days of state/ideas; removed all LOG_*).' +
    (removedKeys.length ? '\n' + removedKeys.join('\n') : '');

  console.log(report);
  try { log('INFO', 'Property cleanup removed ' + removed + ' stale keys.', 'gc'); } catch (e) {}
  return report;
}

function setupNonSecretProperties() {

  const p = PropertiesService.getScriptProperties();

  if (!p.getProperty(P.OPERATING_MODE)) p.setProperty(P.OPERATING_MODE, OPERATING_MODE);
  if (!p.getProperty(P.AGNES_BASE_URL)) p.setProperty(P.AGNES_BASE_URL, AGNES_BASE_URL);
  if (!p.getProperty(P.AGNES_MODEL)) p.setProperty(P.AGNES_MODEL, AGNES_MODEL);
  if (!p.getProperty(P.GRAPH_API_VERSION)) p.setProperty(P.GRAPH_API_VERSION, GRAPH_API_VERSION);

  p.setProperty(P.INSTAGRAM_API_MODE, INSTAGRAM_API_MODE);
  if (!p.getProperty(P.INSTAGRAM_ENABLED)) p.setProperty(P.INSTAGRAM_ENABLED, String(INSTAGRAM_ENABLED_DEFAULT));
  p.setProperty(P.FACEBOOK_ENABLED, FORCE_FACEBOOK_DISABLED ? 'false' : String(FACEBOOK_ENABLED_DEFAULT));
  p.setProperty(P.FACEBOOK_STORY_ENABLED, FORCE_FACEBOOK_DISABLED ? 'false' : String(FACEBOOK_STORY_ENABLED_DEFAULT));
  if (!p.getProperty(P.THREADS_ENABLED)) p.setProperty(P.THREADS_ENABLED, String(THREADS_ENABLED_DEFAULT));
  // Do not overwrite token/expiry metadata on every setup run.
  if (p.getProperty(P.THREADS_ACCESS_TOKEN) && !p.getProperty(P.THREADS_TOKEN_NEXT_CHECK_AT)) {
    scheduleThreadsTokenCheck_(p, Date.now());
    p.setProperty(P.THREADS_TOKEN_REFRESH_STATUS, 'READY');
  }
  p.setProperty(P.YOUTUBE_SCHEDULE_ENABLED, 'false'); // YouTube is OFF for this factory
  if (!p.getProperty(P.ENABLE_ANALYTICS_LEARNING)) p.setProperty(P.ENABLE_ANALYTICS_LEARNING, String(ENABLE_ANALYTICS_LEARNING));

  if (!p.getProperty(P.GITHUB_OWNER)) p.setProperty(P.GITHUB_OWNER, DEFAULT_GITHUB_OWNER);
  if (!p.getProperty(P.GITHUB_REPO)) p.setProperty(P.GITHUB_REPO, DEFAULT_GITHUB_REPO);
  if (!p.getProperty(P.GITHUB_BRANCH)) p.setProperty(P.GITHUB_BRANCH, DEFAULT_GITHUB_BRANCH);

  if (!p.getProperty(P.PUBLIC_VIDEO_URL_BASE)) {
    const base = defaultPublicVideoBase_(
      p.getProperty(P.GITHUB_OWNER), p.getProperty(P.GITHUB_REPO), p.getProperty(P.GITHUB_BRANCH)
    );
    if (base) p.setProperty(P.PUBLIC_VIDEO_URL_BASE, base);
  }

  // Do NOT blindly write the year folder ID. The repair function validates it.
  repairDriveConfiguration();
}


/* =========================================================
 * SCHEDULER DIAGNOSTIC
 * ========================================================= */

function TEST_SCHEDULER() {

  setupNonSecretProperties();

  validateConfiguration(loadConfig());

  log(
    'INFO',
    'Scheduler diagnostic started at ' +
      Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss') + ' IST',
    'scheduler'
  );

  listFactoryTriggers();

  const props = PropertiesService.getScriptProperties();

  log('INFO', 'Scheduler version=' + (props.getProperty(P.SCHEDULER_VERSION) || 'not installed'), 'scheduler');
  log('INFO', 'Scheduler installed at=' + (props.getProperty(P.SCHEDULER_INSTALLED_AT) || 'never'), 'scheduler');

  for (let slot = 1; slot <= 3; slot++) {

    const st = loadSlotState(getISTDate(), slot);

    log(
      'INFO',
      'SLOT ' + slot +
        ' target=' + slotTargetMinutes(slot) +
        ' due=' + slotDue_(slot) +
        ' stage=' + st.stage +
        ' status=' + st.status +
        ' retry=' + (st.retryCount || 0),
      'scheduler'
    );
  }

  return true;
}


/* =========================================================
 * SEO / PAYLOAD TESTS
 * ========================================================= */

function TEST_MULTILINGUAL_SEO_CONFIG() {
  const expectedTextLanguages = 37;
  const expectedAudioLanguages = 14;
  const fallback = normalizeIdea(fallbackIdea(1), 1);
  const status = multilingualSEOStatus_(fallback);
  const result = {
    textLanguageCount: MULTILINGUAL_SEO_LANGUAGES.length,
    audioLanguageCount: META_REELS_AUDIO_LANGUAGE_CODES.length,
    textLanguageCodes: MULTILINGUAL_SEO_LANGUAGES.map(x => x.code),
    audioLanguageCodes: META_REELS_AUDIO_LANGUAGE_CODES.slice(),
    targetMarkets: SEO_GEO_TARGET_MARKETS.slice(),
    configValid: MULTILINGUAL_SEO_LANGUAGES.length === expectedTextLanguages &&
      META_REELS_AUDIO_LANGUAGE_CODES.length === expectedAudioLanguages,
    fallbackIsSafe: status.generatedLanguagePacks === 0
  };
  log('INFO', 'Multilingual SEO configuration test: ' + JSON.stringify(result), 'seo-i18n');
  if (!result.configValid) throw new Error('Multilingual SEO language configuration count mismatch.');
  return result;
}

function TEST_METADATA_VALIDATION() {
  const idea = normalizeIdea(fallbackIdea(1), 1);
  const yt = buildYouTubeMetadata_(idea, 1, getBestPublishTime_('youtube', 1, getISTDate()));
  const ig = validateInstagramCaption_(idea.instagramReelCaption + '\n\n' + normalizeHashtags_(idea.instagramHashtags, idea.primaryKeyword).join(' '));
  const fb = validateFacebookCaption_(idea.facebookCaption);
  const th = validateThreadsText_(idea.threadsCaption);
  const result = {
    youtube: yt.validation,
    instagram: ig,
    facebook: fb,
    threads: th,
    multilingualSEO: multilingualSEOStatus_(idea),
    languageConfigValid: MULTILINGUAL_SEO_LANGUAGES.length === 37 && META_REELS_AUDIO_LANGUAGE_CODES.length === 14
  };
  log('INFO', 'Metadata validation: ' + JSON.stringify(result), 'seo');
  return result;
}

/*
 * Run this BEFORE flipping FACEBOOK_ENABLED to true. Checks:
 *   1. The Page access token authenticates and can see the Page.
 *   2. Meta's fetcher can reach your public video host.
 */
function TEST_FACEBOOK_SETUP() {
  const cfg = loadConfig();
  const lines = [];

  lines.push('facebookEnabled:  ' + cfg.facebookEnabled);
  lines.push('facebookPageId:   ' + (cfg.facebookPageId || '(not set)'));
  lines.push('token present:    ' + (cfg.facebookPageAccessToken ? 'yes' : 'no'));
  lines.push('');

  if (!cfg.facebookPageId || !cfg.facebookPageAccessToken) {
    lines.push('Set FACEBOOK_PAGE_ID and FACEBOOK_PAGE_ACCESS_TOKEN in');
    lines.push('Project Settings > Script Properties, then run this again.');
    const report = lines.join('\n');
    console.log(report);
    return report;
  }

  lines.push('--- AUTH CHECK ---');
  try {
    const r = apiFetch(
      facebookGraphBase_(cfg) + '/' + encodeURIComponent(cfg.facebookPageId) +
        '?fields=id,name&access_token=' + encodeURIComponent(cfg.facebookPageAccessToken),
      { method: 'get' },
      'FacebookAuthTest'
    );
    lines.push('OK: ' + JSON.stringify(r.json));

    if (r.json && String(r.json.id) !== String(cfg.facebookPageId)) {
      lines.push('WARNING: the ID returned (' + r.json.id + ') does not match');
      lines.push('FACEBOOK_PAGE_ID (' + cfg.facebookPageId + '). Double-check you');
      lines.push('copied the Page ID, not an App ID or a User ID.');
    }
  } catch (e) {
    lines.push('FAILED: ' + e.message);
    lines.push('Likely cause: this is a USER token, not a PAGE token, the token');
    lines.push('has expired, or it lacks pages_show_list / pages_manage_posts.');
  }

  lines.push('');
  lines.push('--- VIDEO HOST FETCHABILITY CHECK ---');
  try {
    const robots = UrlFetchApp.fetch('https://raw.githubusercontent.com/robots.txt', { muteHttpExceptions: true });
    const code = robots.getResponseCode();
    lines.push('raw.githubusercontent.com/robots.txt -> HTTP ' + code);

    if (code === 404) {
      lines.push('No robots.txt file exists at this host. That is a GOOD sign —');
      lines.push('no file means no crawl restrictions are declared, so Meta\'s');
      lines.push('fetcher (facebookexternalhit) is not blocked by robots.txt here.');
    } else if (code === 200) {
      const body = robots.getContentText();
      lines.push(body.slice(0, 400));
      if (/facebookexternalhit/i.test(body)) {
        lines.push('');
        lines.push('WARNING: this robots.txt explicitly mentions facebookexternalhit.');
        lines.push('Check whether it is disallowed — if so, Meta will refuse to fetch');
        lines.push('videos from this host and Facebook publishing will fail with');
        lines.push('"Video Upload Is Missing".');
      } else {
        lines.push('');
        lines.push('No facebookexternalhit-specific rule found. Generic Disallow');
        lines.push('rules can still apply — if Facebook publishing fails with');
        lines.push('"Video Upload Is Missing", this host is the first thing to check.');
      }
    } else {
      lines.push('Unexpected response. This does not by itself indicate a problem.');
    }
  } catch (e) {
    lines.push('Could not check robots.txt: ' + e.message);
  }

  lines.push('');
  lines.push('--- SAMPLE CAPTION (what would actually be posted) ---');
  try {
    const idea = normalizeIdea(fallbackIdea(1), 1);
    const cap = seoBuildFacebookCaption_(idea);
    lines.push(cap);
    lines.push('');
    lines.push('length: ' + cap.length + ' / ' + FACEBOOK_CAPTION_MAX);
  } catch (e) {
    lines.push('Caption build failed: ' + e.message);
  }

  const report = lines.join('\n');
  console.log(report);
  log('INFO', 'TEST_FACEBOOK_SETUP:\n' + report, 'test');
  return report;
}

function TEST_BEST_PUBLISH_TIMES() {
  const d = getISTDate();
  const nowMs = Date.now();

  const lines = [];
  lines.push('IST date: ' + d + '   now (IST): ' +
    Utilities.formatDate(new Date(), TIMEZONE, 'HH:mm:ss'));
  lines.push('');

  [1, 2, 3].forEach(function (slot) {
    lines.push('SLOT ' + slot + ':');
    ['youtube', 'instagram', 'facebook', 'threads'].forEach(function (platform) {
      const iso = getBestPublishTime_(platform, slot, d);
      const hoursFromNow = ((Date.parse(iso) - nowMs) / 3600000).toFixed(2);
      const localIst = Utilities.formatDate(new Date(iso), TIMEZONE, 'yyyy-MM-dd HH:mm');
      lines.push(
        '  ' + platform.padEnd(10) + iso +
        '   (' + localIst + ' IST, in ' + hoursFromNow + 'h)'
      );
    });
  });

  lines.push('');
  lines.push('Every "in Xh" value above should be POSITIVE and less than ~30h.');
  lines.push('A negative value, or anything past tomorrow, means something is wrong.');

  const report = lines.join('\n');

  console.log(report);
  log('INFO', 'TEST_BEST_PUBLISH_TIMES:\n' + report, 'test');

  return report;
}


/* =========================================================
 * FIRST-TIME SETUP
 * ========================================================= */

function firstTimeSetup() {

  setupNonSecretProperties();

  validateConfiguration(loadConfig());

  testGeminiText();
  testDrive();
  if (YOUTUBE_UPLOAD_FROM_EXISTING_SLOTS || STANDALONE_YOUTUBE_ENABLED) testYouTubeAuth();
  testInstagramAuth();
  testGitHubAuth();
  checkAgnesKey();
  TEST_AGNES_SECONDS_PAYLOAD();
  installFactoryScheduler();

  log('INFO', 'First-time setup complete. Scheduler + Drive configuration are installed.', 'setup');

  return true;
}

function testConfiguration() {
  const cfg = validateConfiguration(loadConfig());

  const result = {
    ok: true,
    mode: cfg.mode,
    instagramEnabled: cfg.instagramEnabled,
    instagramStoryEnabled: INSTAGRAM_STORY_ENABLED_DEFAULT,
    facebookEnabled: cfg.facebookEnabled,
    threadsEnabled: cfg.threadsEnabled,
    brand: BRAND_NAME,
    instagramHandle: BRAND_INSTAGRAM_HANDLE,
    facebookPage: BRAND_FACEBOOK_URL,
    youtubeEnabled: YOUTUBE_UPLOAD_FROM_EXISTING_SLOTS || STANDALONE_YOUTUBE_ENABLED,
    driveRootFolder: CONTENT_ROOT_FOLDER_NAME + '/' + YEAR_FOLDER_NAME,
    githubRepo: cfg.githubOwner + '/' + cfg.githubRepo + '@' + cfg.githubBranch,
    publicVideoBase: cfg.publicVideoBase,
    instagramWindowIST: INSTAGRAM_WINDOW_START + '-' + INSTAGRAM_WINDOW_END,
    instagramSlotsIST: [1, 2, 3].map(function (s) { return FALLBACK_PUBLISH_TIMES[s].instagram; }),
    facebookSlotsIST: [1, 2, 3].map(function (s) { return FALLBACK_PUBLISH_TIMES[s].facebook; }),
    watchdogMinutes: WATCHDOG_MINUTES,
    agnesModel: cfg.agnesModel,
    agnesKeysConfigured: cfg.agnesKeys.length,
    agnesSeconds: AGNES_SECONDS,
    videoAspect: '9:16',
    instagramPostMode: INSTAGRAM_POST_MODE
  };

  log('INFO', 'Configuration OK: ' + JSON.stringify(result), 'test');
  return result;
}

function TEST_CONFIGURATION() { return testConfiguration(); }

function TEST_9X16_CONFIGURATION() {
  const cfg = validateConfiguration(loadConfig());
  const result = {
    ok: true,
    agnesModel: cfg.agnesModel,
    agnesSeconds: String(AGNES_SECONDS),
    requiredAspect: '9:16',
    instagramStoryEnabled: INSTAGRAM_STORY_ENABLED_DEFAULT,
    facebookEnabled: cfg.facebookEnabled
  };
  if (String(AGNES_SECONDS) !== '12') throw new Error('Agnes duration must be 12 seconds.');
  log('INFO', '9:16 CONFIGURATION OK: ' + JSON.stringify(result), 'test');
  return result;
}

function TEST_YOUTUBE_AUTH() { return testYouTubeAuth(); }

function TEST_SLOT_1_FULL_WORKFLOW() {
  runSlot_(1, true);
  return loadSlotState(getISTDate(), 1);
}

function DIAGNOSE_AGNES_CREATE_9X16() {
  return TEST_AGNES_CREATE_9X16_ONLY();
}

function TEST_AGNES_CREATE_9X16_ONLY() {
  const cfg = validateConfiguration(loadConfig());
  const idea = normalizeIdea(fallbackIdea(1), 1);
  log('INFO', 'Starting Agnes CREATE-ONLY diagnostic: 8s / 9:16', 'test');
  const started = Date.now();
  let job;
  try {
    job = startAgnesGeneration(idea.videoPrompt, '9:16', cfg);
  } catch (e) {
    if (isAgnesVideoQueueFullError_(e)) {
      const result = {
        ok: false,
        queued: true,
        status: 'WAITING_AGNES_QUEUE',
        retryAfterMinutes: AGNES_QUEUE_RETRY_MINUTES,
        httpStatus: Number(e.status) || 503,
        message: e.message,
        elapsedSeconds: Number(((Date.now() - started) / 1000).toFixed(1))
      };
      log('WARN', 'AGNES CREATE 9:16 QUEUE FULL: ' + JSON.stringify(result), 'test');
      return result;
    }
    throw e;
  }
  const taskId = job.taskId || job.videoId || '';
  if (taskId) {
    PropertiesService.getScriptProperties().setProperty('AVM_TEST_AGNES_VIDEO_ID', String(job.videoId || ''));
    PropertiesService.getScriptProperties().setProperty('AVM_TEST_AGNES_TASK_ID', String(taskId));
    PropertiesService.getScriptProperties().setProperty('AVM_TEST_AGNES_KEY_ID', String(job.keyId || ''));
  }
  const result = {
    ok: true,
    videoId: job.videoId,
    taskId: taskId,
    keyId: job.keyId || '',
    seconds: String(AGNES_SECONDS),
    aspect: '9:16',
    elapsedSeconds: Number(((Date.now() - started) / 1000).toFixed(1))
  };
  log('INFO', 'AGNES CREATE 9:16 SUCCESS: ' + JSON.stringify(result), 'test');
  return result;
}

/**
 * Performs ONE Agnes status request for the task created by
 * TEST_AGNES_CREATE_9X16_ONLY(), using the same key that created it.
 * Run it repeatedly until done=true.
 */
function TEST_AGNES_STATUS_ONLY() {
  const cfg = validateConfiguration(loadConfig());
  const props = PropertiesService.getScriptProperties();
  const videoId = String(props.getProperty('AVM_TEST_AGNES_VIDEO_ID') || '').trim();
  const taskId = String(props.getProperty('AVM_TEST_AGNES_TASK_ID') || videoId).trim();
  const testKey = agnesKeyForJob_(cfg, String(props.getProperty('AVM_TEST_AGNES_KEY_ID') || '').trim());

  if (!videoId) {
    throw new Error('AVM_TEST_AGNES_VIDEO_ID is missing. Run TEST_AGNES_CREATE_9X16_ONLY() first.');
  }

  const url =
    cfg.agnesBaseUrl.replace(/\/v1$/, '') +
    '/agnesapi?video_id=' + encodeURIComponent(videoId) +
    '&model_name=' + encodeURIComponent(cfg.agnesModel);

  log('INFO', 'Agnes STATUS single request: videoId=' + videoId + ' taskId=' + taskId, 'agnes');
  const started = Date.now();
  const r = apiFetch(
    url,
    {
      method: 'get',
      headers: {
        Authorization: 'Bearer ' + testKey,
        Accept: 'application/json'
      }
    },
    'AgnesStatusOnly'
  );

  const raw = r.json || {};
  const status = agnesStatusText(raw);
  const videoUrl = extractAgnesVideoUrl(raw);
  const failed = ['failed','error','cancelled','canceled','expired'].indexOf(status) >= 0;
  const done = !!videoUrl;

  if (videoUrl) {
    props.setProperty('AVM_TEST_AGNES_VIDEO_URL', String(videoUrl));
  }

  const result = {
    ok: !failed,
    done: done,
    failed: failed,
    httpStatus: r.code,
    videoId: videoId,
    taskId: taskId,
    status: status,
    videoUrl: videoUrl || '',
    elapsedSeconds: Number(((Date.now() - started) / 1000).toFixed(1)),
    raw: raw
  };

  log('INFO', 'AGNES STATUS RESULT: ' + JSON.stringify(result), 'test');
  if (failed) {
    throw new Error('Agnes task failed: ' + JSON.stringify(raw).slice(0, 2000));
  }
  return result;
}

/**
 * Uses the ALREADY COMPLETED Agnes task saved by TEST_AGNES_STATUS_ONLY().
 * NEVER calls Agnes /videos.
 *
 * Route: completed Agnes MP4 -> Drive -> GitHub -> YouTube Short ->
 * Instagram Reel -> Instagram Trial Reel -> Instagram Story ->
 * Facebook Reel -> Facebook Story
 *
 * Resumable: one state-machine stage per invocation.
 */
function TEST_COMPLETED_AGNES_TO_ALL_PLATFORMS() {
  const cfg = validateConfiguration(loadConfig());
  const props = PropertiesService.getScriptProperties();
  const videoUrl = String(props.getProperty('AVM_TEST_AGNES_VIDEO_URL') || '').trim();

  if (!videoUrl) {
    throw new Error('AVM_TEST_AGNES_VIDEO_URL is missing. Run TEST_AGNES_STATUS_ONLY() after Agnes reports done=true.');
  }

  const sourceVideoId = String(
    props.getProperty('AVM_TEST_AGNES_VIDEO_ID') ||
    props.getProperty('AVM_TEST_AGNES_TASK_ID') ||
    ''
  ).trim();

  const date = getISTDate();
  const slot = 1;
  const key = stateKey(date, slot);

  log('INFO', 'Starting COMPLETED-AGNES -> ALL PLATFORMS test', 'test');
  log('INFO', 'Using existing Agnes video URL; Agnes CREATE will NOT be called.', 'test');
  log('INFO', 'Agnes videoId=' + sourceVideoId + ' URL=' + videoUrl, 'test');
  log('INFO', 'Required route: completed Agnes 8s/9:16 MP4 -> Drive -> GitHub -> YouTube Short -> Instagram Reel -> Instagram Trial Reel -> Instagram Story -> Facebook Reel -> Facebook Story', 'test');

  // Preserve any existing production slot state; restore with
  // TEST_COMPLETED_AGNES_TO_ALL_PLATFORMS_RESTORE().
  const oldStateRaw = props.getProperty(key);
  props.setProperty('AVM_TEST_COMPLETED_AGNES_SLOT_BACKUP', oldStateRaw || '');

  let state = defaultState(date, slot);
  state.testOnly = true;
  state.testSource = 'COMPLETED_AGNES';
  state.youtubeVideoId = sourceVideoId;
  state.youtubeTaskId = sourceVideoId;
  state.youtubeSourceUrl = videoUrl;
  state.youtubeAspect = '9:16';
  state.stage = 'VIDEO_DOWNLOAD';
  state.status = 'RUNNING';
  state.testStartedAt = new Date().toISOString();
  saveSlotState(state);

  // Do not let Threads participate in this route.
  cfg.threadsEnabled = false;

  const idea = normalizeIdea(fallbackIdea(slot), slot);
  idea.youtubeTitle = 'Avengers Metaverse Test | Original AI Hero';
  idea.instagramReelCaption = 'Testing an original AI hero clip. ⚡\n\n' + AVM_DISCLAIMER + '\n\n#AISuperhero #AIUniverse';
  idea.instagramStoryText = 'Original AI hero test ⚡';
  idea.facebookCaption = 'Original AI hero test clip. ⚡\n\n' + AVM_DISCLAIMER;

  const beforeStage = state.stage;
  stepSlot_(state, idea, cfg);
  state = loadSlotState(date, slot);

  const summary = {
    ok: true,
    source: 'existing_completed_agnes_task',
    sourceVideoId: sourceVideoId,
    sourceVideoUrl: videoUrl,
    stageBefore: beforeStage,
    stageAfter: state.stage || '',
    status: state.status || '',
    youtubeId: state.youtubeId || '',
    instagramReelId: state.instagramReelId || '',
    instagramStoryId: state.instagramStoryId || '',
    facebookVideoId: state.facebookVideoId || '',
    facebookStoryId: state.facebookStoryId || '',
    instagramTrialReelId: state.instagramTrialReelId || '',
    publicUrl: state.igPublicUrl || state.youtubePublicUrl || '',
    aspect: state.youtubeAspect || '',
    errors: state.errors || []
  };

  log('INFO', 'COMPLETED AGNES PLATFORM TEST STEP: ' + JSON.stringify(summary, null, 2), 'test');
  return summary;
}

/**
 * Restore the production slot-1 state backed up by
 * TEST_COMPLETED_AGNES_TO_ALL_PLATFORMS().
 */
function TEST_COMPLETED_AGNES_TO_ALL_PLATFORMS_RESTORE() {
  const props = PropertiesService.getScriptProperties();
  const date = getISTDate();
  const slot = 1;
  const key = stateKey(date, slot);
  const backup = props.getProperty('AVM_TEST_COMPLETED_AGNES_SLOT_BACKUP');

  if (backup === null) {
    throw new Error('No test backup exists. Nothing to restore.');
  }

  if (backup) props.setProperty(key, backup);
  else props.deleteProperty(key);

  props.deleteProperty('AVM_TEST_COMPLETED_AGNES_SLOT_BACKUP');
  log('INFO', 'Production slot 1 state restored after completed-Agnes diagnostic.', 'test');
  return { ok: true, restored: true, date: date, slot: slot };
}

function TEST_FULL_REEL_WORKFLOW() {
  if (!ALLOW_LIVE_TEST_POSTS) throw new Error('Live test posts are disabled. Set ALLOW_LIVE_TEST_POSTS = true before running this test.');
  const slot = 1;
  const cfg = validateConfiguration(loadConfig());
  const date = getISTDate();
  const key = stateKey(date, slot);

  // Clean end-to-end test: do not reuse today's old slot state.
  PropertiesService.getScriptProperties().deleteProperty(key);

  let state = defaultState(date, slot);
  state.youtubeAspect = '9:16';
  saveSlotState(state);

  log('INFO', 'Starting CLEAN FULL 9:16 VIDEO WORKFLOW test for slot ' + slot, 'test');
  log('INFO', 'Required route: Agnes 8s/9:16 -> Drive -> GitHub -> YouTube Short -> Instagram Reel -> Instagram Trial Reel -> Instagram Story -> Facebook Reel -> Facebook Story', 'test');

  const maxSteps = 40;
  // Resolve the idea once; re-calling Gemini on every step wastes the
  // execution window.
  const testIdeas = getDailyIdeas_(cfg);
  const testIdea = normalizeIdea(testIdeas[slot - 1] || fallbackIdea(slot), slot);

  for (let i = 0; i < maxSteps; i++) {
    state = loadSlotState(date, slot);

    if (terminal_(state)) break;

    if (state.status === 'WAITING_INSTAGRAM_AUTH') {
      throw new Error('Instagram authentication is blocked. Repair the Instagram token/API mode before running this test.');
    }

    // Manual test: never let the scheduler retry timestamp stop the test.
    prepareStateForExecution_(state);
    state.status = 'RUNNING';
    if (state.stage === 'META_WAIT' && cfg.facebookEnabled && !state.facebookVideoId) {
      state.facebookPublishAt = new Date(Date.now() - 1000).toISOString();
      state.facebookStatus = 'TEST_DUE_NOW';
    }
    saveSlotState(state);

    const idea = testIdea;

    // Hard safety guard: this test must never start a non-vertical video.
    state.youtubeAspect = '9:16';
    stepSlot_(state, idea, cfg);

    state = loadSlotState(date, slot);
    if (terminal_(state)) break;

    if (state.status === 'WAITING_AGNES_QUEUE') {
      log('WARN', 'Agnes video queue is full. Full workflow test saved resumable state and will not sleep/retry inside this execution.', 'test');
      break;
    } else if (state.status === 'WAITING_IG_PROCESSING' ||
        state.status === 'WAITING_AGNES') {
      Utilities.sleep(AGNES_POLL_SECONDS * 1000);
    } else if (state.status === 'WAITING_META_SCHEDULE') {
      // Convert any Meta schedule into an immediate test retry.
      if (cfg.facebookEnabled && !state.facebookVideoId) {
        state.facebookPublishAt = new Date(Date.now() - 1000).toISOString();
        state.facebookStatus = 'TEST_DUE_NOW';
        state.status = 'RUNNING';
        saveSlotState(state);
        continue;
      }
      break;
    } else {
      Utilities.sleep(1000);
    }
  }

  const result = loadSlotState(date, slot);
  const summary = {
    youtubeId: result.youtubeId || '',
    instagramReelId: result.instagramReelId || '',
    instagramStoryId: result.instagramStoryId || '',
    facebookVideoId: result.facebookVideoId || '',
    publicUrl: result.igPublicUrl || result.youtubePublicUrl || '',
    aspect: '9:16',
    storedAspect: result.youtubeAspect || '',
    status: result.status || '',
    stage: result.stage || '',
    errors: result.errors || []
  };

  if (String(result.youtubeAspect || '') !== '9:16') {
    throw new Error('WORKFLOW TEST FAILED: state aspect is not 9:16. Stored=' + result.youtubeAspect);
  }

  log('INFO', 'FULL 9:16 VIDEO WORKFLOW: ' + JSON.stringify(summary, null, 2), 'test');
  return result;
}

function TEST_ALL_3_VIDEO_SLOTS() {
  const out = {};
  for (let slot = 1; slot <= 3; slot++) {
    const cfg = validateConfiguration(loadConfig());
    const date = getISTDate();
    let state = loadSlotState(date, slot);
    const maxSteps = 80;

    for (let i = 0; i < maxSteps; i++) {
      state = loadSlotState(date, slot);
      if (terminal_(state)) break;
      prepareStateForExecution_(state);
      state.status = 'RUNNING';
      saveSlotState(state);
      const ideas = getDailyIdeas_(cfg);
      const idea = normalizeIdea(ideas[slot - 1] || fallbackIdea(slot), slot);
      stepSlot_(state, idea, cfg);
      state = loadSlotState(date, slot);
      if (terminal_(state)) break;
      if (state.status === 'WAITING_IG_PROCESSING' || state.status === 'WAITING_AGNES') {
        Utilities.sleep(AGNES_POLL_SECONDS * 1000);
      } else if (state.status === 'WAITING_META_SCHEDULE') {
        break;
      } else {
        Utilities.sleep(1000);
      }
    }
    out['slot' + slot] = loadSlotState(date, slot);
  }
  log('INFO', 'ALL 3 VIDEO SLOTS TEST: ' + JSON.stringify(out, null, 2), 'test');
  return out;
}

function TEST_SLOT_1_STATUS() {
  const date = getISTDate();
  const state = loadSlotState(date, 1);

  log('INFO', 'SLOT 1 STATUS: ' + JSON.stringify(state, null, 2), 'test');

  return state;
}

function TEST_SLOT_1_YOUTUBE_UPLOAD_ONLY() {
  if (!YOUTUBE_UPLOAD_FROM_EXISTING_SLOTS) {
    throw new Error('Blocked: YouTube uploads from slots 1-3 are disabled. Use the standalone YouTube-only pipeline.');
  }
  const cfg = validateConfiguration(loadConfig());
  const date = getISTDate();
  const state = loadSlotState(date, 1);

  // Safe re-run: if YouTube already succeeded, never create a duplicate.
  if (state.youtubeId) {
    log('INFO', 'Slot 1 YouTube upload test skipped because video already exists: ' + state.youtubeId, 'youtube');
    return state;
  }

  if (!state.youtubeDriveFileId) {
    throw new Error('Slot 1 has no youtubeDriveFileId.');
  }

  const file = DriveApp.getFileById(state.youtubeDriveFileId);

  let blob = file.getBlob();

  log(
    'INFO',
    'YouTube source: name=' + blob.getName() +
    ' mime=' + blob.getContentType() +
    ' bytes=' + blob.getBytes().length +
    ' fileId=' + file.getId(),
    'youtube'
  );

  blob = blob.copyBlob();
  blob.setContentType('video/mp4');

  const ideas = getDailyIdeas_(cfg);
  const idea = normalizeIdea(ideas[0] || fallbackIdea(1), 1);

  uploadYouTubeVideo_(blob, idea, 1, state);

  return loadSlotState(date, 1);
}

function TEST_YOUTUBE_BLOB_TYPE() {
  const date = getISTDate();
  const state = loadSlotState(date, 1);

  if (!state.youtubeDriveFileId) {
    throw new Error('No Slot 1 YouTube Drive file.');
  }

  const file = DriveApp.getFileById(state.youtubeDriveFileId);

  const original = file.getBlob();

  const rebuilt = Utilities.newBlob(original.getBytes(), 'video/mp4', 'youtube-test.mp4');

  const result = {
    fileName: file.getName(),
    originalType: Object.prototype.toString.call(original),
    originalMime: original.getContentType(),
    originalBytes: original.getBytes().length,

    rebuiltType: Object.prototype.toString.call(rebuilt),
    rebuiltMime: rebuilt.getContentType(),
    rebuiltBytes: rebuilt.getBytes().length,

    hasGetBytes: typeof rebuilt.getBytes === 'function',
    hasGetContentType: typeof rebuilt.getContentType === 'function',
    hasGetName: typeof rebuilt.getName === 'function'
  };

  log('INFO', 'YouTube Blob diagnostic: ' + JSON.stringify(result), 'youtube');

  return result;
}

function TEST_YOUTUBE_BLOB_INSERT() {
  if (!YOUTUBE_UPLOAD_FROM_EXISTING_SLOTS) {
    throw new Error('Blocked: test uploads from slots 1-3 are disabled so the account keeps one separate daily YouTube Short.');
  }
  const cfg = validateConfiguration(loadConfig());
  const date = getISTDate();
  const state = loadSlotState(date, 1);

  if (!state.youtubeDriveFileId) {
    throw new Error('Slot 1 has no youtubeDriveFileId.');
  }

  const file = DriveApp.getFileById(state.youtubeDriveFileId);
  const originalBlob = file.getBlob();

  log('INFO',
    'YouTube test source: name=' + originalBlob.getName() +
    ' mime=' + originalBlob.getContentType() +
    ' bytes=' + originalBlob.getBytes().length +
    ' hasGetBytes=' + (typeof originalBlob.getBytes === 'function') +
    ' hasGetContentType=' + (typeof originalBlob.getContentType === 'function') +
    ' hasGetName=' + (typeof originalBlob.getName === 'function'),
    'youtube'
  );

  const mediaBlob = Utilities.newBlob(
    originalBlob.getBytes(),
    'video/mp4',
    originalBlob.getName() || 'slot1-youtube-test.mp4'
  );

  if (!mediaBlob || typeof mediaBlob.getBytes !== 'function') {
    throw new Error('YouTube test: Utilities.newBlob did not return a valid Blob.');
  }

  log('INFO',
    'YouTube test media Blob: name=' + mediaBlob.getName() +
    ' mime=' + mediaBlob.getContentType() +
    ' bytes=' + mediaBlob.getBytes().length +
    ' hasGetBytes=' + (typeof mediaBlob.getBytes === 'function') +
    ' hasGetContentType=' + (typeof mediaBlob.getContentType === 'function') +
    ' hasGetName=' + (typeof mediaBlob.getName === 'function'),
    'youtube'
  );

  const yt = getYouTubeService_();

  const resource = {
    snippet: {
      title: 'TEST - ' + youtubeText_('Slot 1 Upload Test', 95),
      description: 'Temporary YouTube upload test.',
      tags: ['test', 'ai superhero', 'original superhero'],
      categoryId: '1'
    },
    status: {
      privacyStatus: 'private',
      selfDeclaredMadeForKids: false
    }
  };

  log('INFO', 'Calling YouTube.Videos.insert test...', 'youtube');

  try {
    const result = yt.Videos.insert(resource, 'snippet,status', mediaBlob);

    log('INFO', 'YOUTUBE TEST SUCCESS: ' + JSON.stringify(result), 'youtube');

    return result;

  } catch (e) {
    log('ERROR', 'YOUTUBE TEST FAILED: ' + e.message, 'youtube');

    throw e;
  }
}

function TEST_FACEBOOK_REEL_PUBLISH() {
  const cfg = loadConfig();

  Logger.log('=== FACEBOOK REEL DIRECT TEST ===');
  Logger.log('facebookEnabled: ' + cfg.facebookEnabled);
  Logger.log('facebookPageId: ' + cfg.facebookPageId);
  Logger.log('token present: ' + (cfg.facebookPageAccessToken ? 'yes' : 'no'));

  if (!cfg.facebookEnabled) {
    throw new Error('FACEBOOK_ENABLED is not true.');
  }

  if (!cfg.facebookPageId) {
    throw new Error('FACEBOOK_PAGE_ID is missing.');
  }

  if (!cfg.facebookPageAccessToken) {
    throw new Error('FACEBOOK_PAGE_ACCESS_TOKEN is missing.');
  }

  /*
   * IMPORTANT: this must be a publicly accessible MP4. Replace this URL with
   * an actual working MP4 from your GitHub videos repository if this test
   * file no longer exists.
   */
  // Set Script Property TEST_FACEBOOK_VIDEO_URL to a public MP4 in your
  // GitHub videos repo (for example <PUBLIC_VIDEO_URL_BASE>some-file.mp4).
  const videoUrl = String(
    PropertiesService.getScriptProperties().getProperty('TEST_FACEBOOK_VIDEO_URL') || ''
  ).trim();
  if (!videoUrl) {
    throw new Error('Set Script Property TEST_FACEBOOK_VIDEO_URL to a public MP4 (e.g. ' +
      cfg.publicVideoBase + '<file>.mp4) before running this test.');
  }

  const caption =
    'One original hero. One power moment. ⚡\n\n' +
    'Follow Avengers Metaverse for a new original AI hero every day.\n\n' +
    'Made with AI.\n\n' + AVM_DISCLAIMER + '\n\n' +
    '#AISuperhero';

  const state = {
    slotKey: 'TEST_FACEBOOK_REEL_' + new Date().getTime()
  };

  const idea = {
    title: 'Facebook Reel Test',
    hook: 'One original power moment'
  };

  Logger.log('Video URL: ' + videoUrl);
  Logger.log('Caption length: ' + caption.length);
  Logger.log('Starting Facebook Reel publisher...');

  try {
    const result = publishFacebookReel_(videoUrl, caption, idea, state, cfg);

    Logger.log('=== FACEBOOK REEL TEST SUCCESS ===');
    Logger.log('Result: ' + JSON.stringify(result));
    Logger.log('Facebook Video ID: ' + (state.facebookVideoId || '(not returned)'));
    Logger.log('Facebook Status: ' + (state.facebookStatus || '(not set)'));

    return result;

  } catch (e) {

    Logger.log('=== FACEBOOK REEL TEST FAILED ===');
    Logger.log('ERROR: ' + (e && e.message ? e.message : e));
    Logger.log('STACK: ' + (e && e.stack ? e.stack : '(no stack)'));

    throw e;
  }
}

function TEST_FACEBOOK_PAGE_ACCESS() {
  const cfg = loadConfig();

  Logger.log('=== FACEBOOK PAGE ACCESS DIAGNOSTIC ===');
  Logger.log('Page ID: ' + cfg.facebookPageId);
  Logger.log('Token present: ' + (cfg.facebookPageAccessToken ? 'YES' : 'NO'));

  if (!cfg.facebookPageId) {
    throw new Error('facebookPageId is missing.');
  }

  if (!cfg.facebookPageAccessToken) {
    throw new Error('facebookPageAccessToken is missing.');
  }

  const token = cfg.facebookPageAccessToken;
  const pageId = String(cfg.facebookPageId).trim();

  // 1. Ask Graph API for the Page itself.
  // NOTE: the Page lookup deliberately does NOT request the access_token
  // field, so no token is ever written to the logs.
  const pageUrl =
    'https://graph.facebook.com/v26.0/' +
    encodeURIComponent(pageId) +
    '?fields=id,name&access_token=' +
    encodeURIComponent(token);

  const pageResponse = UrlFetchApp.fetch(pageUrl, { method: 'get', muteHttpExceptions: true });

  Logger.log('Page lookup HTTP: ' + pageResponse.getResponseCode());
  Logger.log('Page lookup response: ' + pageResponse.getContentText());

  // 2. Ask Graph API which user is represented by this token.
  const meUrl =
    'https://graph.facebook.com/v26.0/me?fields=id,name&access_token=' +
    encodeURIComponent(token);

  const meResponse = UrlFetchApp.fetch(meUrl, { method: 'get', muteHttpExceptions: true });

  Logger.log('Token /me HTTP: ' + meResponse.getResponseCode());
  Logger.log('Token /me response: ' + meResponse.getContentText());

  Logger.log('=== END FACEBOOK PAGE ACCESS DIAGNOSTIC ===');
}

function TEST_FACEBOOK_USER_PAGES() {
  const cfg = loadConfig();

  Logger.log('=== FACEBOOK USER -> PAGE DIAGNOSTIC ===');

  if (!cfg.facebookPageAccessToken) {
    throw new Error('facebookPageAccessToken is missing.');
  }

  const token = cfg.facebookPageAccessToken;

  const url =
    'https://graph.facebook.com/v26.0/me/accounts' +
    '?fields=id,name,access_token,tasks' +
    '&access_token=' + encodeURIComponent(token);

  const response = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true });

  Logger.log('HTTP: ' + response.getResponseCode());

  let text = response.getContentText();

  // Never print Page access tokens into Apps Script logs.
  try {
    const json = JSON.parse(text);

    if (json.data && Array.isArray(json.data)) {
      json.data.forEach(function(page) {
        Logger.log('--- PAGE ---');
        Logger.log('Page name: ' + (page.name || '(no name)'));
        Logger.log('Page ID: ' + (page.id || '(no id)'));
        Logger.log('Page access token present: ' + (page.access_token ? 'YES' : 'NO'));
        Logger.log('Tasks: ' + (page.tasks ? JSON.stringify(page.tasks) : '(not returned)'));
      });

      if (json.data.length === 0) {
        Logger.log('NO PAGES WERE RETURNED.');
      }
    } else {
      Logger.log('Response: ' + JSON.stringify(json));
    }
  } catch (e) {
    Logger.log('Raw response: ' + text);
  }

  Logger.log('=== END FACEBOOK USER -> PAGE DIAGNOSTIC ===');
}

function TEST_FACEBOOK_PAGE_DIRECT() {
  const cfg = loadConfig();

  Logger.log('=== FACEBOOK PAGE DIRECT TEST ===');
  Logger.log('Page ID: ' + cfg.facebookPageId);
  Logger.log('Token present: ' + (cfg.facebookPageAccessToken ? 'YES' : 'NO'));

  if (!cfg.facebookPageId) {
    throw new Error('facebookPageId is missing.');
  }

  if (!cfg.facebookPageAccessToken) {
    throw new Error('facebookPageAccessToken is missing.');
  }

  const url =
    'https://graph.facebook.com/v26.0/' +
    encodeURIComponent(String(cfg.facebookPageId).trim()) +
    '?fields=id,name&access_token=' +
    encodeURIComponent(cfg.facebookPageAccessToken);

  const response = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true });

  Logger.log('HTTP: ' + response.getResponseCode());
  Logger.log('Response: ' + response.getContentText());

  if (response.getResponseCode() >= 400) {
    throw new Error('Facebook Page direct access failed: ' + response.getContentText());
  }

  Logger.log('=== FACEBOOK PAGE DIRECT TEST PASSED ===');
}

function RUN_SLOT_1_NOW() {
  runSlot_(1, true);
}


/* ===================== V13 OPTIMIZATION PATCH ===================== */

// India first (English + Hindi + major Indian languages), then global.
const PRIORITY_SEO_LANGUAGE_CODES = ['en', 'hi', 'bn', 'ta', 'te', 'mr', 'ur', 'ar', 'es', 'pt', 'id', 'fil'];

// Localized keyword line shown in public captions (kept short).
const LOCALIZED_LINE_CODES = ['hi', 'es', 'pt', 'id', 'ar'];

const GENERIC_LOCALIZED_KEYWORDS = {
  hi: 'एआई सुपरहीरो',
  bn: 'এআই সুপারহিরো',
  ta: 'ஏஐ சூப்பர் ஹீரோ',
  te: 'ఏఐ సూపర్ హీరో',
  mr: 'एआय सुपरहिरो',
  ar: 'أبطال خارقون بالذكاء الاصطناعي',
  es: 'superhéroes con IA',
  fr: 'super-héros IA',
  pt: 'super-heróis com IA',
  id: 'superhero AI',
  fil: 'AI superhero',
  tr: 'yapay zeka süper kahraman',
  vi: 'siêu anh hùng AI'
};

const IDEA_GEN_MAX_ATTEMPTS = 2;

const IDEA_GEN_TIME_BUDGET_MS = 170000;

const IDEA_RETRY_MINUTES = 15;

const IDEAS_CACHE_TTL_SECONDS = 1800;

const TOPIC_WEIGHTS_KEY = 'AVM_TOPIC_WEIGHTS';

const TOPIC_STATS_KEY = 'AVM_TOPIC_STATS';

/*
 * Four categories, near-equal weights. Three of the four are picked each
 * day (without replacement), so the weights only decide which category
 * sits out. COLLECT_IG_PERFORMANCE re-learns weights from real Reel data.
 */
const TOPIC_CATEGORIES = {
  ai_superhero_universe: {
    w: 3, label: 'Original AI superheroes and villains (brand-new characters: origin moments, power reveals, hero vs villain stand-offs)',
    examples: ['a crystal-armored guardian awakening on a floating island', 'a shadow-tech villain stepping out of a storm of glowing code', 'a young hero discovering a glowing power core for the first time', 'two original heroes landing back to back on a neon rooftop']
  },
  multiverse_battles: {
    w: 3, label: 'Multiverse battles (portals, alternate dimensions, energy clashes; stylised and non-graphic)',
    examples: ['two versions of the same original hero clash through a cracked portal', 'a portal ring opens over a desert and a rival dimension pours through', 'energy shields colliding between two floating worlds', 'a hero holds a portal shut while alternate realities flicker behind them']
  },
  future_worlds: {
    w: 2.5, label: 'Future worlds (cinematic futuristic cities and environments in an original universe)',
    examples: ['a vertical mega-city at dawn with sky trains threading between towers', 'an underwater dome city lighting up section by section', 'a hidden hero base rising out of a mountain', 'a space elevator launching into an aurora']
  },
  satisfying_ai_effects: {
    w: 2.5, label: 'Satisfying AI effects (armor assembly, transformations, energy loops)',
    examples: ['armor plates snapping onto a hero piece by piece', 'a liquid-metal helmet forming over a masked hero', 'an energy orb looping endlessly between two hands', 'a motorcycle folding into a battle mech suit']
  }
};

const IDEA_REQUIRED_RAW_FIELDS = [
  'concept', 'primaryKeyword', 'youtubeTitle', 'instagramReelCaption',
  'facebookCaption', 'seoSentence', 'visualHook', 'visualPayoff'
];

const FALLBACK_BANK = [
  {
    cat: 'ai_superhero_universe',
    concept: 'Original AI Superhero Awakens on a Floating Island',
    kw: 'ai superhero',
    query: 'ai superhero video',
    secondary: ['original superhero', 'superhero animation', 'ai hero'],
    longTail: ['original ai superhero origin', 'ai generated superhero video'],
    hook: 'A sleeping guardian in crystal armor opens glowing eyes as the island starts to rise.',
    angle: 'origin moment of a brand-new hero',
    payoff: 'The guardian rises and the whole island lights up in crystal blue.',
    scenes: ['A crystal-armored guardian kneels, still, on a floating island above the clouds', 'The visor ignites blue and cracks of light run through the rock', 'The island lifts higher as crystal shards orbit the guardian', 'The guardian stands and a wave of blue light rolls across the sky', 'The light settles back to the quiet kneeling pose of the first frame'],
    caption: 'AI superhero origin: a crystal guardian wakes up above the clouds.',
    sentence: 'This AI superhero origin shows a brand-new crystal-armored guardian waking on a floating island, an original superhero animation from our own universe.',
    send: 'Send this to the friend who would want this power.',
    ytTitle: 'AI Superhero Origin: The Crystal Guardian Wakes Up',
    tags: ['#AISuperhero', '#OriginalSuperhero', '#SuperheroAnimation', '#CrystalGuardian', '#AIUniverse']
  },
  {
    cat: 'ai_superhero_universe',
    concept: 'Shadow-Tech AI Villain Steps Out of a Storm of Code',
    kw: 'ai villain',
    query: 'ai villain character',
    secondary: ['supervillain', 'villain reveal', 'sci fi villain'],
    longTail: ['original ai villain reveal', 'ai supervillain animation'],
    hook: 'Lightning freezes mid-air as a masked villain walks out of a storm of glowing code.',
    angle: 'villain reveal',
    payoff: 'The villain\'s visor ignites red and the storm folds into a flowing cape.',
    scenes: ['A dark street under a swirling storm of green glowing code', 'Lightning freezes mid-air and a masked silhouette appears inside the storm', 'The villain walks forward as the code bends around the armor', 'The visor ignites red and the storm wraps into a flowing cape', 'The storm swirls back to the empty street of the first frame'],
    caption: 'AI villain reveal: he walks straight out of a storm of code.',
    sentence: 'An original AI villain steps out of a glowing data storm in this cinematic supervillain reveal, built for our own superhero universe.',
    send: 'Send this to the friend who always roots for the villain.',
    ytTitle: 'AI Villain Reveal: Out of the Storm of Code',
    tags: ['#AIVillain', '#Supervillain', '#VillainReveal', '#SciFiCharacter', '#AIUniverse']
  },
  {
    cat: 'ai_superhero_universe',
    concept: 'Two Original Heroes Land Back to Back on a Neon Rooftop',
    kw: 'superhero landing',
    query: 'superhero landing scene',
    secondary: ['hero landing', 'superhero team', 'original heroes'],
    longTail: ['superhero team landing scene', 'original ai superhero team'],
    hook: 'Two heroes drop from the sky and hit the rooftop at the exact same instant.',
    angle: 'team entrance',
    payoff: 'The impact ring lights up the whole skyline as both heroes rise together.',
    scenes: ['A rain-soaked neon rooftop at night, empty', 'Two streaks of light fall from the clouds toward the roof', 'Both heroes land back to back and an energy ring spreads out', 'They rise together as the skyline lights up behind them', 'The rain settles and the rooftop returns to the opening frame'],
    caption: 'Superhero landing: two new heroes, one perfect impact.',
    sentence: 'This superhero landing introduces two original AI heroes who hit a neon rooftop back to back, a new superhero team from our own universe.',
    send: 'Send this to the friend who would be your hero partner.',
    ytTitle: 'Superhero Landing: Two New Heroes, One Impact',
    tags: ['#SuperheroLanding', '#HeroLanding', '#SuperheroTeam', '#OriginalHeroes', '#CinematicAI']
  },
  {
    cat: 'multiverse_battles',
    concept: 'Hero Fights Their Alternate Self Through a Cracked Portal',
    kw: 'multiverse battle',
    query: 'multiverse battle animation',
    secondary: ['portal fight', 'alternate dimension', 'alternate self'],
    longTail: ['hero vs alternate self', 'multiverse portal battle'],
    hook: 'A portal cracks open and the hero comes face to face with their own alternate self.',
    angle: 'hero versus alternate self',
    payoff: 'Their energy blasts meet in the portal and both dimensions freeze in light.',
    scenes: ['A hero in silver armor stands before a thin crack of light in the air', 'The crack opens into a portal showing a dark mirror version of the hero', 'Both versions charge energy in their hands on either side of the portal', 'The blasts meet in the portal and both worlds freeze in white light', 'The portal narrows back to the thin crack of the first frame'],
    caption: 'Multiverse battle: the hero meets their own alternate self.',
    sentence: 'In this multiverse battle an original hero faces their alternate self through a cracked portal, two dimensions colliding in twelve seconds.',
    send: 'Send this to the friend who would fight their own clone.',
    ytTitle: 'Multiverse Battle: Hero vs Their Alternate Self',
    tags: ['#MultiverseBattle', '#PortalFight', '#AlternateDimension', '#Multiverse', '#AIUniverse']
  },
  {
    cat: 'multiverse_battles',
    concept: 'A Giant Portal Ring Opens Over the Desert',
    kw: 'portal opening',
    query: 'portal opening animation',
    secondary: ['dimension portal', 'sci fi portal', 'multiverse'],
    longTail: ['giant portal opening in the sky', 'sci fi dimension portal'],
    hook: 'The sky splits into a ring of blue fire over an empty desert.',
    angle: 'a rival dimension arriving',
    payoff: 'A fleet of alien ships glides through the ring as sand lifts into the air.',
    scenes: ['An empty desert at dusk under a calm sky', 'A thin ring of blue fire draws itself across the sky', 'The ring spins open and a different world shows inside it', 'Alien ships glide through the ring as sand lifts toward it', 'The ring closes back into the calm sky of the first frame'],
    caption: 'Portal opening over the desert: something is coming through.',
    sentence: 'A giant portal opening tears the sky over a desert and a rival dimension starts to arrive, a cinematic sci fi portal from our original multiverse.',
    send: 'Send this to the friend who would walk straight through.',
    ytTitle: 'Portal Opening Over the Desert: Something Comes Through',
    tags: ['#PortalOpening', '#DimensionPortal', '#SciFiPortal', '#Multiverse', '#AIUniverse']
  },
  {
    cat: 'multiverse_battles',
    concept: 'Energy Shields Clash Between Two Floating Worlds',
    kw: 'energy shield',
    query: 'energy shield clash',
    secondary: ['force field', 'power clash', 'multiverse battle'],
    longTail: ['energy shield clash animation', 'force field battle scene'],
    hook: 'Two walls of light collide in the gap between two upside-down worlds.',
    angle: 'force-field stand-off',
    payoff: 'The shields lock and send a shock ring across both worlds at once.',
    scenes: ['Two floating worlds hang upside down facing each other', 'A defender on each world raises a glowing shield', 'The shields stretch toward each other across the gap', 'They collide and a shock ring ripples across both worlds', 'The shields fade and the worlds hang still as in the first frame'],
    caption: 'Energy shield clash: two worlds, one wall of light between them.',
    sentence: 'This energy shield clash shows two force fields colliding between floating worlds, a non-stop power clash from our original multiverse battles.',
    send: 'Send this to the friend who never backs down.',
    ytTitle: 'Energy Shield Clash Between Two Floating Worlds',
    tags: ['#EnergyShield', '#ForceField', '#PowerClash', '#MultiverseBattle', '#CinematicAI']
  },
  {
    cat: 'future_worlds',
    concept: 'Futuristic Mega-City at Dawn With Sky Trains',
    kw: 'futuristic city',
    query: 'futuristic city animation',
    secondary: ['sci fi city', 'future city', 'mega city'],
    longTail: ['futuristic city at sunrise', 'sci fi mega city flythrough'],
    hook: 'The sun rises and a thousand sky trains start moving between the towers at once.',
    angle: 'a city waking up',
    payoff: 'The camera rises above the clouds and the whole skyline glows gold.',
    scenes: ['A quiet vertical mega-city in blue pre-dawn light', 'The first sun ray hits the tallest tower and sky trains start moving', 'The camera glides between towers as traffic lanes light up', 'It rises above the clouds and the whole skyline glows gold', 'The light dims back to the blue pre-dawn frame'],
    caption: 'Futuristic city at dawn: sky trains thread between the towers.',
    sentence: 'This futuristic city wakes up at dawn as sky trains thread between glowing towers, an original sci fi city from our own future world.',
    send: 'Send this to the friend you would move here with.',
    ytTitle: 'Futuristic City at Dawn: Sky Trains Between the Towers',
    tags: ['#FuturisticCity', '#SciFiCity', '#FutureCity', '#MegaCity', '#AIUniverse']
  },
  {
    cat: 'future_worlds',
    concept: 'Underwater City of the Future Lights Up Dome by Dome',
    kw: 'underwater city',
    query: 'underwater city future',
    secondary: ['future world', 'ocean city', 'sci fi city'],
    longTail: ['futuristic underwater city', 'underwater dome city animation'],
    hook: 'Deep in a dark ocean, the first glass dome switches on.',
    angle: 'a hidden city revealed',
    payoff: 'Every dome lights up in sequence and a whale glides over the glowing city.',
    scenes: ['Dark deep ocean with faint shapes on the sea floor', 'The first glass dome switches on with warm light', 'More domes light up one after another across the sea floor', 'The whole city glows as a whale glides overhead', 'The lights fade back to the dark ocean of the first frame'],
    caption: 'Underwater city of the future: every dome lights up in sequence.',
    sentence: 'An underwater city of the future lights up dome by dome on the sea floor, an original future world built for our own universe.',
    send: 'Send this to the friend who would live under the sea.',
    ytTitle: 'Underwater City of the Future Lights Up',
    tags: ['#UnderwaterCity', '#FutureWorld', '#OceanCity', '#SciFiCity', '#AIUniverse']
  },
  {
    cat: 'future_worlds',
    concept: 'Secret Hero Base Rises Out of a Mountain',
    kw: 'secret base',
    query: 'secret base reveal',
    secondary: ['hero base', 'sci fi base', 'hidden base'],
    longTail: ['secret base reveal animation', 'hidden mountain base'],
    hook: 'A snowy mountain splits down the middle and starts to open.',
    angle: 'headquarters reveal',
    payoff: 'A glowing tower rises from inside and a launch ring lights up at the top.',
    scenes: ['A quiet snowy mountain under a night sky', 'A line of light splits the mountain from top to bottom', 'The rock halves slide apart and a glowing tower rises', 'A launch ring lights up at the top of the tower', 'The mountain closes back to the quiet first frame'],
    caption: 'Secret base reveal: a mountain opens and the hero HQ rises.',
    sentence: 'This secret base reveal opens a snowy mountain to show a glowing hero headquarters, an original sci fi base from our own universe.',
    send: 'Send this to the friend you would share a secret base with.',
    ytTitle: 'Secret Base Reveal: The Mountain Opens',
    tags: ['#SecretBase', '#HeroBase', '#SciFiBase', '#FutureWorld', '#CinematicAI']
  },
  {
    cat: 'satisfying_ai_effects',
    concept: 'Armor Plates Snap Onto a Hero Piece by Piece',
    kw: 'armor transformation',
    query: 'armor suit up animation',
    secondary: ['suit up', 'armor assembly', 'transformation'],
    longTail: ['armor suit up animation', 'satisfying armor assembly'],
    hook: 'One plate clicks onto a bare wrist and the rest of the armor starts flying in.',
    angle: 'full suit-up in one shot',
    payoff: 'The helmet seals last and the visor lights up in perfect sync.',
    scenes: ['A figure in a plain dark undersuit stands in a hangar', 'One silver plate clicks onto the wrist with a spark', 'Plates fly in and lock onto arms, chest and legs in sequence', 'The helmet seals and the visor lights up teal', 'The armor flows back to the plain undersuit of the first frame'],
    caption: 'Armor transformation: every plate snaps in on its own.',
    sentence: 'This armor transformation is a satisfying suit up where every plate locks into place on its own, an original armor assembly from our universe.',
    send: 'Send this to the friend who takes forever to get ready.',
    ytTitle: 'Armor Transformation: Every Plate Snaps Into Place',
    tags: ['#ArmorTransformation', '#SuitUp', '#ArmorAssembly', '#SatisfyingAI', '#AIUniverse']
  },
  {
    cat: 'satisfying_ai_effects',
    concept: 'Energy Orb Loops Endlessly Between Two Hands',
    kw: 'energy loop',
    query: 'energy ball animation',
    secondary: ['energy orb', 'power loop', 'satisfying loop'],
    longTail: ['energy ball loop animation', 'satisfying energy orb'],
    hook: 'A tiny spark jumps between two gloved hands and starts to grow.',
    angle: 'a perfect power loop',
    payoff: 'The orb reaches full size, spins once and shrinks back to the first spark.',
    scenes: ['Two gloved hands face each other in a dark room', 'A tiny spark jumps from one palm to the other', 'The spark grows into a spinning orb of violet energy', 'The orb peaks in size and throws rings of light around the room', 'It shrinks back to the tiny spark of the first frame'],
    caption: 'Energy loop: the orb passes hand to hand and never stops.',
    sentence: 'This energy loop passes a growing orb of light between two hands, a satisfying power loop that restarts perfectly every time.',
    send: 'Send this to the friend who replays everything.',
    ytTitle: 'Energy Loop: The Orb That Never Stops',
    tags: ['#EnergyLoop', '#EnergyOrb', '#PowerLoop', '#SatisfyingLoop', '#AIUniverse']
  },
  {
    cat: 'satisfying_ai_effects',
    concept: 'Motorcycle Folds Into a Battle Mech Suit',
    kw: 'mech transformation',
    query: 'bike to robot transformation',
    secondary: ['robot transformation', 'mech suit', 'transformation'],
    longTail: ['motorcycle to robot transformation', 'mech suit transformation animation'],
    hook: 'A rider brakes hard and the motorcycle starts unfolding around them.',
    angle: 'vehicle to armor in one move',
    payoff: 'The bike locks into a full mech suit and the rider lands in a hero pose.',
    scenes: ['A rider speeds through a tunnel on an unbranded futuristic motorcycle', 'The rider brakes and the bike panels start unfolding', 'Wheels become shoulder plates as the frame wraps around the rider', 'The full mech suit locks and lands in a hero pose', 'The suit folds back into the speeding bike of the first frame'],
    caption: 'Mech transformation: a motorcycle folds into a battle suit.',
    sentence: 'This mech transformation folds a futuristic motorcycle into a full battle suit around its rider, a satisfying robot transformation from our own universe.',
    send: 'Send this to the friend who needs this commute.',
    ytTitle: 'Mech Transformation: Motorcycle to Battle Suit',
    tags: ['#MechTransformation', '#MechSuit', '#RobotTransformation', '#SatisfyingAI', '#CinematicAI']
  }
];

function flushLogs_() {
  if (__LOG_FLUSHING || !__LOG_BUF.length) return;
  __LOG_FLUSHING = true;
  const chunk = __LOG_BUF.join('\n') + '\n';
  __LOG_BUF = [];
  try {
    const f = logFile_();
    const existing = f.getBlob().getDataAsString();
    f.setContent((existing + chunk).slice(-300000));
  } catch (e) {
    // Logging must never break the factory.
  } finally {
    __LOG_FLUSHING = false;
  }
}



function getTopicWeights_() {
  try {
    return JSON.parse(PropertiesService.getScriptProperties().getProperty(TOPIC_WEIGHTS_KEY) || '{}');
  } catch (e) {
    return {};
  }
}


function pickTopicPlans_() {
  const learned = getTopicWeights_();
  const recent = getRecentConceptHistory_().slice(0, 9)
    .map(x => (x && typeof x === 'object') ? x.topicCategory : '')
    .filter(Boolean);

  let pool = Object.keys(TOPIC_CATEGORIES).map(function (k) {
    const base = learned[k] != null ? Number(learned[k]) : TOPIC_CATEGORIES[k].w;
    const seen = recent.filter(r => r === k).length;
    return { key: k, weight: Math.max(0.2, base * Math.pow(0.6, seen)) };
  });

  const picked = [];
  for (let i = 0; i < 3 && pool.length; i++) {
    const total = pool.reduce((s, x) => s + x.weight, 0);
    let r = Math.random() * total;
    let idx = 0;
    for (let j = 0; j < pool.length; j++) {
      r -= pool[j].weight;
      if (r <= 0) { idx = j; break; }
      idx = j;
    }
    picked.push(pool[idx]);
    pool.splice(idx, 1);
  }

  picked.sort((a, b) => b.weight - a.weight);
  const ordered = [picked[1] || picked[0], picked[0], picked[2] || picked[0]];
  return ordered.map(p => Object.assign({ key: p.key }, TOPIC_CATEGORIES[p.key]));
}


function buildIdeaPrompt_(slot, plan, avoid, feedback) {
  return [
    'Create exactly ONE fresh English content record for the Instagram / Facebook page ' + BRAND_INSTAGRAM_HANDLE + ': "' + BRAND_TAGLINE + '". It is an ORIGINAL, fan-made AI universe: every hero, villain, suit, creature and world is newly invented. Each post is an original AI-generated 12-second 9:16 cinematic clip.',
    'Return ONE JSON object only (no array, no markdown).',
    '',
    'ASSIGNED CATEGORY: ' + plan.label + '. Example directions (do not copy verbatim): ' + plan.examples.join('; ') + '.',
    'What works: a visible hook in the very first second; one clear escalation; one big peak moment around 4-8s (power release, portal fully open, clash, full transformation); epic scale and glowing energy that read well on a phone; a final frame that loops back into the first.',
    'What to avoid: slow ambient scenes with nothing happening, talking heads, dialogue, text on screen, anything graphic or gory, and anything that looks like an existing franchise.',
    '',
    'Audience: India first (English- and Hindi-speaking fans of superheroes, sci-fi, anime-style action and cinematic AI art) plus a global audience (US, UK, UAE, Indonesia, Philippines, Brazil, Mexico). Public captions stay in simple, natural English.',
    '',
    'HARD IP RULES (a record that breaks any of these is rejected):',
    '- Never use or reference Marvel, DC, Disney, MCU, Avengers, Star Wars, Transformers or any other franchise, studio or comic publisher, and never any existing character name (for example Iron Man, Captain America, Thor, Spider-Man, Hulk, Black Widow, Thanos, Loki, Black Panther, Batman, Superman, Wonder Woman, Wolverine, Deadpool) in ANY field: concept, captions, keywords, hashtags, tags, scenes or prompts.',
    '- Never describe their signature looks: no red-and-gold armor with a chest reactor, no star shield, no magic hammer, no web-pattern suit, no giant green brute, no bat or S emblem, no infinity gems or gauntlet, no lightsabers. Invent original names, silhouettes, colour schemes and powers.',
    '- No real actors, celebrities or identifiable real people. No copyrighted music. No logos or brand names. No text overlays.',
    '- Never claim or imply the clip is official, licensed or from any studio. Do not write "fan-made", "not affiliated" or the page name in captions: the script adds the disclaimer and handle itself.',
    '- Keep action stylised and non-graphic: no blood, gore, injury close-ups, real-world guns or civilians in danger.',
    '',
    'RULES',
    '- primaryKeyword: 2-4 words a real person would type into Instagram or YouTube search (for example "ai superhero", "multiverse battle", "futuristic city", "armor transformation"). Generic genre words only, never a franchise or character name. It is only a hint: the script snaps it to a demand-validated search phrase, so return a plain common phrase.',
    '- youtubeTitle: 40-85 characters, starts with the primaryKeyword naturally, then a clear curiosity/payoff phrase; no ALL-CAPS words and no #Shorts suffix.',
    '- instagramReelCaption: ONE line under 120 characters that contains the primaryKeyword in its first 60 characters and works as a standalone hook.',
    '- seoSentence: ONE natural sentence (20-40 words) that uses the primaryKeyword and one secondary keyword. Not a keyword list.',
    '- sendPrompt: ONE short line that drives a share, comment or save (for example "Send this to the friend who would want this power." or "Hero or villain? Tell us in the comments."). Sends are Instagram\'s strongest signal for reaching non-followers.',
    '- instagramHashtags: EXACTLY 5 specific tags (character type, power, setting, visual style or effect). Never #fyp #viral #trending #explore #foryou #reels #superhero #marvel #avengers #dc #mcu or any franchise/character tag.',
    '- threadsCaption: conversational, different wording from the Reel caption, ends in a genuine question.',
    '- facebookCaption: one line with the primaryKeyword; facebookDescription: 1-2 plain sentences.',
    '- youtubeDescription: 2-3 concise natural sentences (about 250-500 characters); first sentence contains the primaryKeyword. Clearly describe it as an original AI-generated clip with original audio.',
    '- youtubeTags: 6-10 tightly relevant generic terms for this exact subject. youtubeHashtags: exactly 3 relevant short hashtags.',
    '- multilingualSEO: object keyed by these locale codes ONLY: ' + PRIORITY_SEO_LANGUAGE_CODES.join(', ') + '. Each value = {"keyword": short native-sounding search phrase for the same topic, "query": one natural search a native speaker might type}. Use native script where natural (Hindi, Bengali, Tamil, Telugu, Marathi, Urdu, Arabic). No franchise or character names in any language.',
    '- geoKeywords: up to 4 truthful regional search variants; never imply it was filmed anywhere real. aeoQuestions: 2-3 short English questions the video genuinely answers.',
    '- scenes: exactly 5 short beats following 0-1s hook, 1-4s build, 4-8s peak moment, 8-11s payoff, 11-12s loop (final frame matches the first frame).',
    '- Scores (1-10) must be honest: hookScore, curiosityScore, visualPayoffScore, noveltyScore, searchIntentScore, retentionScore, monetizationSafetyScore, creativeVariationScore. repetitionRisk and copyrightRisk are 0-10 (lower is better); any resemblance to an existing character means copyrightRisk above 2.',
    '',
    'Required keys: concept, contentAngle, topicCategory ("' + plan.key + '"), primaryKeyword, secondaryKeywords, longTailKeywords, semanticKeywords, multilingualSEO, geoKeywords, aeoQuestions, searchIntent, visualHook, curiosityGap, visualPayoff, loopPotential, retentionMechanism, noveltyReason, audienceReason, hookScore, curiosityScore, visualPayoffScore, noveltyScore, searchIntentScore, retentionScore, monetizationSafetyScore, creativeVariationScore, repetitionRisk, copyrightRisk, scenes, imagePrompt, youtubeTitle, youtubeDescription, youtubeTags, youtubeHashtags, instagramReelCaption, instagramStoryText, instagramHashtags, facebookCaption, facebookDescription, threadsCaption, seoSentence, sendPrompt, instagramAltText, threadsAltText, aiGenerated, aiDisclosureRequired.',
    '',
    (Number(slot) === STANDALONE_YOUTUBE_SLOT
      ? 'This is an EXTRA, STANDALONE YouTube-only Short, separate from slots 1-3. It must be a genuinely different concept and visual; do not reuse, remix, or duplicate any of those videos.'
      : 'Slot ' + slot + ' of 3 today.') + ' Avoid these recent or same-day concepts and anything similar: ' + JSON.stringify(avoid.slice(0, 40)),
    feedback ? ('Your previous attempt was rejected because: ' + feedback + '. Fix exactly that.') : ''
  ].join('\n');
}


function generateIdeaForSlot_(slot, plan, cfg, avoid, feedback) {
  const raw = parseJSON_(geminiText(buildIdeaPrompt_(slot, plan, avoid, feedback), cfg, { maxOutputTokens: 8192 }));
  const obj = (raw && raw.idea) ? raw.idea
    : (raw && Array.isArray(raw.ideas) ? raw.ideas[0] : raw);

  if (!obj || typeof obj !== 'object') throw new Error('Gemini idea was not an object.');

  const missing = IDEA_REQUIRED_RAW_FIELDS.filter(k => !String(obj[k] || '').trim());
  if (missing.length) throw new Error('missing fields: ' + missing.join(', '));

  obj.topicCategory = plan.key;
  const idea = normalizeIdea(obj, slot);
  idea.source = 'AI';
  return idea;
}


function tryGenerateSlotIdea_(slot, plan, cfg, avoid, startedAt) {
  let feedback = '';
  for (let a = 1; a <= IDEA_GEN_MAX_ATTEMPTS; a++) {
    if (Date.now() - startedAt > IDEA_GEN_TIME_BUDGET_MS) {
      log('WARN', 'Idea generation time budget reached before slot ' + slot + ' attempt ' + a, 'ideas');
      return null;
    }
    try {
      const idea = generateIdeaForSlot_(slot, plan, cfg, avoid, feedback);
      const why = contentQualityGateReason_(idea, avoid);
      if (!why) {
        log('INFO', 'Idea OK slot=' + slot + ' category=' + plan.key + ' concept=' + idea.concept, 'ideas');
        return idea;
      }
      feedback = why;
      log('WARN', 'Idea rejected slot=' + slot + ' attempt=' + a + ' reason=' + why, 'ideas');
    } catch (e) {
      feedback = String(e && e.message || e).slice(0, 200);
      log('WARN', 'Idea generation error slot=' + slot + ' attempt=' + a + ': ' + feedback, 'ideas');
    }
  }
  try {
    PropertiesService.getScriptProperties().setProperty(
      'AVM_IDEA_LAST_FAILURE',
      JSON.stringify({ at: new Date().toISOString(), slot: slot, reason: feedback })
    );
  } catch (e2) {}
  return null;
}


function contentQualityGateReason_(idea, sameDayConcepts) {
  if (!idea || !idea.concept) return 'no concept';
  if (!idea.visualHook) return 'no visualHook';
  if (!validateHookPackage_(idea)) return 'hook package invalid (hookText length 12-140 / pattern / curiosityGap / payoff)';
  if (Number(idea.hookScore) < 7) return 'hookScore < 7';
  if (Number(idea.curiosityScore) < 7) return 'curiosityScore < 7';
  if (Number(idea.visualPayoffScore) < 7) return 'visualPayoffScore < 7';
  if (Number(idea.noveltyScore) < 7) return 'noveltyScore < 7';
  if (Number(idea.retentionScore) < 7) return 'retentionScore < 7';
  if (Number(idea.monetizationSafetyScore) < 8) return 'monetizationSafetyScore < 8';
  if (Number(idea.repetitionRisk) > 3) return 'repetitionRisk > 3';
  if (Number(idea.copyrightRisk) > 2) return 'copyrightRisk > 2';
  const ipProblem = avmIdeaIpProblem_(idea);
  if (ipProblem) return 'IP rule broken: ' + ipProblem + ' (use only original names and generic genre words)';
  if (!Array.isArray(idea.instagramHashtags) || idea.instagramHashtags.length < 3) return 'fewer than 3 instagramHashtags';
  if (String(idea.youtubeTitle || '').length > YOUTUBE_TITLE_MAX) return 'youtubeTitle over ' + YOUTUBE_TITLE_MAX + ' characters';
  if (!containsKeyword_(idea.concept + ' ' + idea.youtubeTitle + ' ' + idea.instagramReelCaption, idea.primaryKeyword)) {
    return 'primaryKeyword "' + idea.primaryKeyword + '" does not appear in concept/title/caption';
  }
  const sim = maxRecentSimilarity_(idea);
  if (sim >= 0.62) return 'too similar to a recent post (similarity ' + sim.toFixed(2) + ')';
  const mine = idea.concept + ' ' + idea.contentAngle + ' ' + idea.visualHook;
  for (let i = 0; i < (sameDayConcepts || []).length && i < 6; i++) {
    if (textSimilarity_(mine, sameDayConcepts[i]) >= 0.55) return 'too similar to another idea from today';
  }
  return '';
}


function refreshFallbackIdeas_(ideas, cfg, date) {
  const props = PropertiesService.getScriptProperties();
  const startedAt = Date.now();
  let changed = false;
  let plans = null;

  for (let i = 0; i < 3; i++) {
    const slot = i + 1;
    const cur = ideas[i];
    if (!cur || cur.source !== 'FALLBACK') continue;

    // Only replace an idea whose video has not been submitted yet.
    const st = loadSlotState(date, slot);
    const stage = String(st.stage || 'NEW');
    if (st.youtubeVideoId || (stage !== 'NEW' && stage !== 'PREPARED')) continue;

    const rk = IDEAS_PREFIX + date + '_RETRY_' + slot;
    const last = Number(props.getProperty(rk) || 0);
    if (Date.now() - last < IDEA_RETRY_MINUTES * 60000) continue;
    props.setProperty(rk, String(Date.now()));

    plans = plans || pickTopicPlans_();
    const avoid = getRecentConcepts().concat(
      ideas.filter((x, j) => j !== i && x && x.source !== 'FALLBACK').map(x => x.concept)
    );
    const fresh = tryGenerateSlotIdea_(slot, plans[i], cfg, avoid, startedAt);
    if (fresh) {
      ideas[i] = fresh;
      changed = true;
      log('INFO', 'Replaced fallback idea for slot ' + slot + ' with AI idea: ' + fresh.concept, 'ideas');
    }
  }

  if (changed) saveDailyIdeasToDrive_(date, ideas);
  return ideas;
}


function localizedKeywordLine_(idea, maxItems) {
  const packs = normalizeMultilingualSEO_(idea && idea.multilingualSEO);
  const out = [];
  const seen = {};
  LOCALIZED_LINE_CODES.forEach(function (code) {
    if (out.length >= (maxItems || 6)) return;
    const kw = (packs[code] && packs[code].keyword) || GENERIC_LOCALIZED_KEYWORDS[code] || '';
    const k = String(kw).trim();
    if (!k || seen[k.toLowerCase()]) return;
    seen[k.toLowerCase()] = 1;
    out.push(k);
  });
  return out.join(' · ');
}


function ensureKeywordEarly_(text, kw, maxLen) {
  text = String(text || '').trim();
  kw = String(kw || '').trim();
  if (!kw || containsKeyword_(text, kw)) return text;
  const prefixed = titleCaseKeyword_(kw) + ': ' + text;
  if (prefixed.length <= (maxLen || 125)) return prefixed;
  return text.replace(/[.!?\s]+$/, '') + ' — ' + kw + '.';
}


function usableSentence_(s, first) {
  s = String(s || '').trim();
  return s.length >= 25 && s.toLowerCase() !== String(first || '').trim().toLowerCase() ? s : '';
}


function writeHistory_(history) {
  let compact = history.slice(0, 35);
  while (JSON.stringify(compact).length > 8500 && compact.length > 12) compact.pop();
  const props = PropertiesService.getScriptProperties();
  props.setProperty(RECENT_CONTENT_HISTORY_KEY, JSON.stringify(compact));
  props.setProperty(RECENT_CONCEPTS_KEY, JSON.stringify(compact.slice(0, 30).map(x => x.concept)));
}


function fetchIgReelInsights_(mediaId, cfg) {
  const metricSets = [
    'reach,views,likes,shares,saved,comments,total_interactions',
    'reach,likes,shares,saved,comments'
  ];
  for (let i = 0; i < metricSets.length; i++) {
    try {
      const r = instagramFetchOnce_(
        igBase(cfg) + '/' + encodeURIComponent(mediaId) + '/insights?metric=' + metricSets[i] +
          '&access_token=' + encodeURIComponent(cfg.metaToken),
        { method: 'get' },
        'IGInsights'
      );
      const out = {};
      ((r.json && r.json.data) || []).forEach(function (m) {
        const v = m.values && m.values[0] ? m.values[0].value
          : (m.total_value ? m.total_value.value : 0);
        out[m.name] = Number(v) || 0;
      });
      return out;
    } catch (e) {
      if (instagramIsPaused_()) return null;
      log('WARN', 'IG insights metric set ' + (i + 1) + ' failed for ' + mediaId + ': ' + String(e.message).slice(0, 200), 'perf');
    }
  }
  return null;
}


function loadTopicStats_() {
  try {
    return JSON.parse(PropertiesService.getScriptProperties().getProperty(TOPIC_STATS_KEY) || '{}');
  } catch (e) {
    return {};
  }
}


function recomputeTopicWeights_(stats) {
  const all = stats._all;
  if (!all || all.n < 10) return {};
  const mean = all.sum / all.n;
  const w = {};
  Object.keys(TOPIC_CATEGORIES).forEach(function (k) {
    const s = stats[k];
    if (!s || s.n < 4) return;
    const base = TOPIC_CATEGORIES[k].w;
    w[k] = Math.max(0.5, Math.min(8, base * Math.exp(0.5 * (s.sum / s.n - mean))));
  });
  PropertiesService.getScriptProperties().setProperty(TOPIC_WEIGHTS_KEY, JSON.stringify(w));
  return w;
}


function COLLECT_IG_PERFORMANCE() {
  const cfg = loadConfig();
  if (!cfg.analyticsLearningEnabled) return { skipped: true, reason: 'analytics learning disabled' };
  if (!cfg.metaToken || !cfg.igUserId) return { skipped: true, reason: 'no Instagram credentials' };
  if (instagramIsPaused_()) return { skipped: true, reason: 'Instagram API paused' };

  const history = getRecentConceptHistory_().filter(x => x && typeof x === 'object');
  const stats = loadTopicStats_();
  let calls = 0, scored = 0;

  for (let i = 0; i < history.length && calls < 12; i++) {
    const h = history[i];
    if (!h.instagramReelId || h.perf || !h.topicCategory) continue;
    if ((Date.now() - Date.parse(h.savedAt || '')) < 3 * 86400000) continue;

    const ins = fetchIgReelInsights_(h.instagramReelId, cfg);
    calls++;
    if (!ins) continue;

    const views = ins.views || ins.reach || 0;
    h.perf = {
      views: views, reach: ins.reach || 0, shares: ins.shares || 0,
      saved: ins.saved || 0, likes: ins.likes || 0, at: new Date().toISOString()
    };

    const lv = Math.log(1 + views);
    [h.topicCategory, '_all'].forEach(function (k) {
      const s = stats[k] || { n: 0, sum: 0 };
      s.n += 1; s.sum += lv;
      stats[k] = s;
    });
    scored++;
  }

  if (scored) {
    PropertiesService.getScriptProperties().setProperty(TOPIC_STATS_KEY, JSON.stringify(stats));
    writeHistory_(history);
  }
  const weights = recomputeTopicWeights_(stats);
  const result = { insightCalls: calls, scored: scored, stats: stats, weights: weights };
  log('INFO', 'IG performance collection: ' + JSON.stringify(result), 'perf');
  return result;
}


function TEST_COLLECT_IG_PERFORMANCE() {
  return COLLECT_IG_PERFORMANCE();
}



function TEST_V13_OFFLINE() {
  const problems = [];

  // 1) fallback bank: every slot builds a valid idea and unique captions
  const seen = {};
  for (let s = 1; s <= 3; s++) {
    const idea = fallbackIdea(s);
    const ig = seoBuildInstagramCaption_(idea);
    const fb = seoBuildFacebookCaption_(idea);
    const tagCount = (ig.match(/#[A-Za-z0-9_]+/g) || []).length;
    if (tagCount > 5) problems.push('slot ' + s + ': ' + tagCount + ' hashtags (max 5)');
    if (/One cinematic power moment at full scale, then a seamless loop/i.test(ig + fb)) problems.push('slot ' + s + ': placeholder text leaked');
    if (ig.indexOf(AVM_DISCLAIMER) < 0 || fb.indexOf(AVM_DISCLAIMER) < 0) problems.push('slot ' + s + ': disclaimer missing');
    const igTags = ig.match(/#[A-Za-z0-9_]+/g) || [];
    if (!avmIpSafe_(igTags.join(' '))) problems.push('slot ' + s + ': franchise hashtag leaked');
    if (avmIdeaIpProblem_(idea)) problems.push('slot ' + s + ': ' + avmIdeaIpProblem_(idea));
    if (!containsKeyword_(ig.split('\n')[0], idea.primaryKeyword)) problems.push('slot ' + s + ': keyword missing from first IG line');
    if (seen[ig.split('\n')[0]]) problems.push('duplicate first line across slots');
    seen[ig.split('\n')[0]] = 1;
    try { buildYouTubeMetadata_(idea, s, null); } catch (e) { problems.push('slot ' + s + ' YouTube metadata: ' + e.message); }
    log('INFO', 'V13 sample slot ' + s + ' IG caption:\n' + ig + '\n--- FB:\n' + fb, 'test');
  }

  // 2) hashtag cap and keyword tag first
  const tags = normalizeHashtags_(['#a1b', '#IronManSuit', '#Second', '#Third', '#Fourth', '#Fifth', '#Sixth', '#Seventh'], 'multiverse battle', []);
  if (tags.length > 5) problems.push('normalizeHashtags_ returned ' + tags.length);
  if (tags[0] !== '#MultiverseBattle') problems.push('keyword tag is not first: ' + tags[0]);
  if (tags.indexOf('#IronManSuit') >= 0) problems.push('franchise hashtag was not filtered');

  // 2b) IP guard sanity
  if (avmIpSafe_('Spider-Man style web suit')) problems.push('IP guard missed Spider-Man');
  if (avmIpSafe_('#marvel')) problems.push('IP guard missed #marvel');
  if (!avmIpSafe_('A giant mantis guards an iron mantle. Follow @avengers_metaverse. ' + AVM_DISCLAIMER)) problems.push('IP guard false positive');

  // 3) topic plans
  const plans = pickTopicPlans_();
  if (plans.length !== 3 || new Set(plans.map(p => p.key)).size !== 3) problems.push('topic plans not 3 distinct categories');

  const result = { ok: problems.length === 0, problems: problems, plans: plans.map(p => p.key) };
  log(problems.length ? 'ERROR' : 'INFO', 'TEST_V13_OFFLINE: ' + JSON.stringify(result), 'test');
  return result;
}


function TEST_V13_IDEA_GENERATION() {
  const cfg = validateConfiguration(loadConfig());
  const plan = pickTopicPlans_()[1];
  const idea = generateIdeaForSlot_(2, plan, cfg, getRecentConcepts(), '');
  const why = contentQualityGateReason_(idea, []);
  const result = {
    category: plan.key,
    concept: idea.concept,
    primaryKeyword: idea.primaryKeyword,
    gate: why || 'PASS',
    languagePacks: multilingualSEOStatus_(idea).generatedLanguagePacks,
    instagramCaption: seoBuildInstagramCaption_(idea),
    facebookCaption: seoBuildFacebookCaption_(idea)
  };
  log('INFO', 'TEST_V13_IDEA_GENERATION: ' + JSON.stringify(result, null, 2), 'test');
  return result;
}


/* ===================== AVM IP GUARD ===================== */
/*
 * Avengers Metaverse is an ORIGINAL fan-made universe. These helpers keep
 * franchise, studio and character names out of keywords, hashtags, tags
 * and generated copy. The page handle / brand name and AVM_DISCLAIMER are
 * stripped before checking, so they never trip the guard themselves.
 */
const AVM_IP_BLOCK_TERMS = [
  'marvel', 'mcu', 'disney', 'dc comics', 'dceu', 'dc universe', 'dc extended',
  'avenger', 'avengers', 'justice league', 'x-men', 'xmen', 'x men',
  'iron man', 'ironman', 'tony stark', 'captain america', 'cap america',
  'thor', 'mjolnir', 'spider-man', 'spiderman', 'spider man', 'spidey', 'peter parker',
  'hulk', 'black widow', 'hawkeye', 'thanos', 'loki', 'black panther', 'wakanda',
  'vibranium', 'doctor strange', 'dr strange', 'scarlet witch', 'captain marvel',
  'ant-man', 'antman', 'ant man', 'groot', 'star-lord', 'starlord', 'star lord',
  'ultron', 'deadpool', 'wolverine', 'infinity stone', 'infinity stones',
  'infinity gauntlet', 'shield agent', 'batman', 'superman', 'wonder woman',
  'aquaman', 'joker', 'green lantern', 'harley quinn', 'gotham', 'kryptonian',
  'star wars', 'jedi', 'sith', 'lightsaber', 'darth vader', 'transformers',
  'optimus prime', 'power rangers', 'dragon ball', 'goku', 'naruto'
];

// Non-ASCII spellings (Hindi) checked as plain substrings.
const AVM_IP_BLOCK_TERMS_NATIVE = ['मार्वल', 'एवेंजर', 'अवेंजर', 'आयरन मैन', 'स्पाइडर मैन', 'स्पाइडरमैन', 'थॉर', 'हल्क', 'कैप्टन अमेरिका', 'थानोस'];

function avmEscapeRe_(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const AVM_IP_RE_ = new RegExp('(^|[^a-z0-9])(' + AVM_IP_BLOCK_TERMS.map(avmEscapeRe_).join('|') + ')(s|es)?(?=[^a-z0-9]|$)', 'i');

// Compact forms (no spaces / hyphens) for lowercase hashtags like #ironmansuit.
// Only terms of 6+ letters are matched inside a token, to avoid "author" -> "thor".
const AVM_IP_COMPACT_ = AVM_IP_BLOCK_TERMS
  .map(function (t) { return t.replace(/[^a-z]/g, ''); })
  .filter(function (t) { return t.length >= 6; });

function avmStripBrand_(text) {
  let t = String(text || '');
  [AVM_DISCLAIMER, BRAND_INSTAGRAM_HANDLE, BRAND_NAME, 'avengers_metaverse', 'avengermetaverse', 'Avengers Metaverse']
    .forEach(function (b) {
      if (!b) return;
      t = t.replace(new RegExp(avmEscapeRe_(b), 'gi'), ' ');
    });
  return t;
}

/* true when the text carries no franchise / character reference. */
function avmIpSafe_(text) {
  let t = avmStripBrand_(text);
  // Split CamelCase hashtags (#IronManSuit -> Iron Man Suit) before matching.
  t = t.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/#/g, ' ');
  const lower = t.toLowerCase();
  if (AVM_IP_RE_.test(lower)) return false;
  // Inside-word match only within single tokens (hashtags such as
  // #ironmansuit), never across word boundaries ("giant mantis").
  const tokens = avmStripBrand_(text).toLowerCase().match(/[a-z0-9_]+/g) || [];
  for (let k = 0; k < tokens.length; k++) {
    const tok = tokens[k].replace(/[^a-z]/g, '');
    if (tok.length < 6 || /^marvel(ous|ously|led|ling)$/.test(tok)) continue;
    for (let i = 0; i < AVM_IP_COMPACT_.length; i++) {
      if (tok.indexOf(AVM_IP_COMPACT_[i]) >= 0) return false;
    }
  }
  for (let j = 0; j < AVM_IP_BLOCK_TERMS_NATIVE.length; j++) {
    if (t.indexOf(AVM_IP_BLOCK_TERMS_NATIVE[j]) >= 0) return false;
  }
  return true;
}

/* First IP problem found in an idea, or '' when clean. */
function avmIdeaIpProblem_(idea) {
  if (!idea) return '';
  const ml = normalizeMultilingualSEO_(idea.multilingualSEO);
  const fields = {
    concept: idea.concept, contentAngle: idea.contentAngle,
    visualHook: idea.visualHook, visualPayoff: idea.visualPayoff,
    primaryKeyword: idea.primaryKeyword,
    secondaryKeywords: [].concat(idea.secondaryKeywords || []).join(' | '),
    longTailKeywords: [].concat(idea.longTailKeywords || []).join(' | '),
    semanticKeywords: [].concat(idea.semanticKeywords || []).join(' | '),
    instagramHashtags: [].concat(idea.instagramHashtags || []).join(' '),
    youtubeTags: [].concat(idea.youtubeTags || []).join(' | '),
    youtubeHashtags: [].concat(idea.youtubeHashtags || []).join(' '),
    youtubeTitle: idea.youtubeTitle,
    instagramReelCaption: idea.instagramReelCaption,
    instagramStoryText: idea.instagramStoryText,
    facebookCaption: idea.facebookCaption,
    facebookDescription: idea.facebookDescription,
    seoSentence: idea.seoSentence, sendPrompt: idea.sendPrompt,
    scenes: [].concat(idea.scenes || []).join(' | '),
    imagePrompt: idea.imagePrompt,
    multilingualSEO: Object.keys(ml).map(function (k) { return ml[k].keyword + ' ' + ml[k].query; }).join(' | ')
  };
  const keys = Object.keys(fields);
  for (let i = 0; i < keys.length; i++) {
    if (!avmIpSafe_(fields[keys[i]])) return keys[i] + ' mentions a franchise, studio or existing character';
  }
  return '';
}

/* Removes unsafe entries from a keyword / hashtag list. */
function avmFilterIpSafe_(list) {
  return (Array.isArray(list) ? list : []).filter(function (x) { return avmIpSafe_(x); });
}
