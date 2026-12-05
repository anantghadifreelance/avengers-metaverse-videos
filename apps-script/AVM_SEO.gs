/* ============================================================
 * AVM_SEO.gs: SEO optimisation for Avengers Metaverse
 * (adapted from the DailyBeatClips V14_SEO.gs module)
 * Additive. Paste as a second script file next to Code.gs.
 * Needs Code.gs (avmIpSafe_, AVM_DISCLAIMER, BRAND_* and helpers).
 *
 * What it does:
 *  1. Validates keywords against real YouTube search demand
 *     (Google autocomplete), India-first then global.
 *  2. Forces the generator's primaryKeyword to come from the
 *     validated list.
 *  3. Rebuilds YouTube / Instagram / Facebook metadata so the
 *     keyword lands in the first characters of every field.
 *  4. Tiered, de-duplicated hashtags (no mega-tags, no repeats).
 *  5. Never uses a franchise / studio / character name as a keyword,
 *     tag or hashtag (avmIpSafe_ in Code.gs), even if autocomplete
 *     suggests one.
 * ============================================================ */

const SEO_ENABLED = true;

/* ---- Demand sources (India first, then global audience) ---- */
const SEO_MARKETS = [
  { hl: 'en', gl: 'in' }, { hl: 'hi', gl: 'in' },
  { hl: 'en', gl: 'us' }, { hl: 'en', gl: 'gb' }
];

/* Generic, franchise-free seeds for the four categories. Autocomplete
 * completions that mention any franchise or character are dropped.
 * Edit freely (never add a franchise or character name). */
const SEO_KEYWORD_SEEDS = [
  'ai superhero', 'original superhero', 'superhero animation', 'ai villain',
  'superhero transformation', 'multiverse battle', 'portal opening',
  'alternate dimension', 'futuristic city', 'sci fi city', 'future world',
  'armor transformation', 'suit up animation', 'mech transformation',
  'energy ball animation', 'satisfying animation'
];

/* Tags we never want to rank on — too broad to convert. */
const SEO_TAG_BLOCK = {
  'viral': 1, 'trending': 1, 'fyp': 1, 'shorts': 1, 'reels': 1,
  'foryou': 1, 'video': 1, 'superhero': 1, 'animation': 1, 'ai': 1,
  'aivideo': 1, 'aiart': 1, 'scifi': 1
};

const SEO_NICHE_HASHTAGS = [
  '#AISuperhero', '#AIUniverse', '#Multiverse', '#CinematicAI',
  '#OriginalSuperhero', '#FuturisticCity', '#SatisfyingAI', '#SciFiArt'
];

const SEO_KW_CACHE_PREFIX = 'AVM_SEO_KW_';
const SEO_KW_LIST_KEY      = 'AVM_SEO_VALIDATED_KEYWORDS';
const SEO_KW_LIST_TTL_MS   = 24 * 3600 * 1000;

const YT_TITLE_MAX   = 85;   // under the 100 hard cap, leaves room
const YT_DESC_TARGET = 480;  // ~250-500 chars, no keyword walls
const YT_TAGS_BYTES  = 480;  // under the 500-byte cap

/* =========================================================
 * 1. KEYWORD DEMAND VALIDATION
 * ========================================================= */

/* One autocomplete call; returns up to 10 real completions. */
function seoSuggest_(seed, hl, gl) {
  const ck = SEO_KW_CACHE_PREFIX +
    Utilities.base64EncodeWebSafe(seed + '|' + hl + '|' + gl).slice(0, 90);
  const cache = CacheService.getScriptCache();
  const hit = cache.get(ck);
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }

  const url = 'https://suggestqueries.google.com/complete/search' +
    '?client=firefox&ds=yt&hl=' + encodeURIComponent(hl) +
    '&gl=' + encodeURIComponent(gl) +
    '&q=' + encodeURIComponent(seed);

  let out = [];
  try {
    const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (res.getResponseCode() === 200) {
      const p = JSON.parse(res.getContentText());
      if (p && p[1] && p[1].length) out = p[1].slice(0, 10);
    }
  } catch (e) {
    log('WARN', 'SEO suggest failed "' + seed + '": ' + e.message, 'seo-kw');
  }
  cache.put(ck, JSON.stringify(out), 21600);
  return out;
}

/* Scores every completion by how high and how often it appears
 * across seeds and markets. Higher = more search demand. */
function seoBuildValidatedKeywords_() {
  const score = {};
  SEO_KEYWORD_SEEDS.forEach(function (seed) {
    SEO_MARKETS.forEach(function (m) {
      seoSuggest_(seed, m.hl, m.gl).forEach(function (q, idx) {
        const k = String(q).toLowerCase().trim();
        if (k.length < 6 || k.length > 55) return;
        if (/[<>|]/.test(k)) return;
        if (!avmIpSafe_(k)) return; // no franchise / character phrases
        score[k] = (score[k] || 0) + (10 - idx);
      });
    });
  });
  return Object.keys(score)
    .sort(function (a, b) { return score[b] - score[a]; })
    .slice(0, 40);
}

/* Cached daily list the whole factory reads. */
function seoValidatedKeywords_() {
  const props = PropertiesService.getScriptProperties();
  try {
    const raw = JSON.parse(props.getProperty(SEO_KW_LIST_KEY) || 'null');
    if (raw && (Date.now() - raw.at) < SEO_KW_LIST_TTL_MS &&
        Array.isArray(raw.list) && raw.list.length) {
      return raw.list;
    }
  } catch (e) {}
  const list = seoBuildValidatedKeywords_();
  if (list.length) {
    props.setProperty(SEO_KW_LIST_KEY,
      JSON.stringify({ at: Date.now(), list: list }));
  }
  return list.length ? list.filter(avmIpSafe_) : SEO_KEYWORD_SEEDS.slice();
}

/* Diagnostic. Run once to see what real searchers type. */
function SEO_KEYWORD_REPORT() {
  const list = seoValidatedKeywords_();
  log('INFO', 'SEO validated keywords (' + list.length + '): ' +
    JSON.stringify(list), 'seo-kw');
  console.log(JSON.stringify(list, null, 2));
  return list;
}

/* =========================================================
 * 2. PICK A KEYWORD FOR THIS IDEA
 *  Keep the model's keyword only if it already matches demand;
 *  otherwise snap to the closest validated phrase for the topic.
 * ========================================================= */

function seoPickKeyword_(idea) {
  const list = seoValidatedKeywords_();
  let modelKw = String(idea && idea.primaryKeyword || '').toLowerCase().trim();
  if (modelKw && !avmIpSafe_(modelKw)) modelKw = '';

  // a) model keyword is itself a validated phrase -> keep it.
  if (modelKw && list.indexOf(modelKw) >= 0) return modelKw;

  // b) overlap scoring: pick the validated phrase sharing the most
  //    words with the concept + topic + model keyword.
  const ctx = (String(idea.concept || '') + ' ' +
    String(idea.topicCategory || '') + ' ' + modelKw).toLowerCase();
  const ctxWords = {};
  (ctx.match(/[a-z]{3,}/g) || []).forEach(function (w) { ctxWords[w] = 1; });

  let best = '', bestScore = -1;
  list.forEach(function (kw, idx) {
    const words = kw.match(/[a-z]{3,}/g) || [];
    let overlap = 0;
    words.forEach(function (w) { if (ctxWords[w]) overlap++; });
    // demand tiebreak: earlier in list = higher demand.
    const s = overlap * 100 + (list.length - idx);
    if (s > bestScore) { bestScore = s; best = kw; }
  });

  // c) rotate through the top of the list so the account does not
  //    publish the same keyword every day.
  // Never snap to an unrelated phrase (e.g. "futuristic city" on an
  // armor clip). With no word overlap, keep the model's own keyword.
  // AVM: a single shared word ("city", "hero") is not enough; require at
  // least two shared words before replacing the model's own keyword.
  if ((!best || bestScore < 200) && modelKw) return modelKw;
  if (!best || bestScore < 100) {
    const day = new Date().getDate();
    const slot = Math.max(1, Number(idea.slot || 1));
    best = list[((day - 1) * 3 + (slot - 1)) % list.length];
  }
  return best;
}

/* Attach the chosen keyword + a couple of secondaries to the idea. */
function seoApplyKeyword_(idea) {
  if (!SEO_ENABLED || !idea) return idea;
  const primary = seoPickKeyword_(idea);
  if (!primary) return idea;

  const list = seoValidatedKeywords_();
  const secondaries = list.filter(function (k) {
    return k !== primary && avmIpSafe_(k) &&
      (k.split(' ')[0] === primary.split(' ')[0] ||
       k.indexOf(primary.split(' ')[0]) >= 0);
  }).slice(0, 3);

  idea.primaryKeyword = titleCaseKeyword_ ?
    titleCaseKeyword_(primary) : primary;
  idea._seoPrimaryLower = primary;
  const seenKw = {};
  idea.secondaryKeywords = avmFilterIpSafe_((idea.secondaryKeywords || [])
    .concat(secondaries)).filter(function (k) {
      const key = String(k).toLowerCase().trim();
      if (!key || key === primary || seenKw[key]) return false;
      seenKw[key] = 1;
      return true;
    });
  return idea;
}

/* =========================================================
 * 3. LOCAL HELPERS (self-contained fallbacks)
 * ========================================================= */

function seoContainsKw_(text, kw) {
  return String(text || '').toLowerCase()
    .indexOf(String(kw || '').toLowerCase()) >= 0;
}

/* Guarantees the keyword appears within maxLen chars, naturally. */
function seoKwEarly_(text, kw, maxLen) {
  text = String(text || '').trim();
  kw = String(kw || '').trim();
  if (!kw || seoContainsKw_(text, kw)) return text;
  const prefixed = (titleCaseKeyword_ ? titleCaseKeyword_(kw) : kw) +
    ': ' + text;
  if (prefixed.length <= (maxLen || 125)) return prefixed;
  return text.replace(/[.!?\s]+$/, '') + ': ' + kw + '.';
}

/* Trims a tag list to a UTF-8 byte budget (YouTube's real limit). */
function seoTagsWithinBytes_(tags, maxBytes) {
  const out = [];
  let bytes = 0;
  for (let i = 0; i < tags.length; i++) {
    const t = String(tags[i]).trim();
    if (!t) continue;
    const b = Utilities.newBlob(t).getBytes().length + 1; // +comma
    if (bytes + b > maxBytes) break;
    out.push(t);
    bytes += b;
  }
  return out;
}

function seoTitleCap_(s) {
  s = String(s || '');
  return s.length <= YT_TITLE_MAX ? s :
    s.slice(0, YT_TITLE_MAX - 1).replace(/\s+\S*$/, '') + '…';
}

/* =========================================================
 * 4. YOUTUBE METADATA (title / description / tags / hashtags)
 * ========================================================= */

function seoBuildYouTubeMetadata_(idea) {
  const kw = idea._seoPrimaryLower ||
    String(idea.primaryKeyword || '').toLowerCase();
  const kwTitle = titleCaseKeyword_ ?
    titleCaseKeyword_(kw) : idea.primaryKeyword;

  /* TITLE: starts with the keyword, then a curiosity payoff. */
  let payoff = String(idea.youtubeTitle || idea.visualHook || '')
    .replace(/#\w+/g, '').trim();
  // strip a leading duplicate of the keyword if the model added one.
  payoff = payoff.replace(new RegExp('^' + String(kwTitle).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s:\u2013\u2014|-]*', 'i'), '').trim();
  payoff = payoff.replace(/^[\s:\u2013\u2014|-]+/, '').trim();
  if (!payoff) payoff = 'watch the power peak';
  let title = kwTitle + ': ' + payoff;
  title = seoTitleCap_(title.replace(/\s+/g, ' '));

  /* DESCRIPTION: keyword in sentence 1, honest AI disclosure, no walls. */
  const d1 = seoKwEarly_(
    String(idea.youtubeDescription || idea.seoSentence || '').split('\n')[0]
      .trim() || (kwTitle + ' as an original AI-generated cinematic clip.'),
    kw, YT_DESC_TARGET);
  const d2 = 'Original AI-generated 9:16 clip with original characters and original audio. ' +
    'No real actors, no copyrighted characters or music. ' + AVM_DISCLAIMER;
  const d3 = 'A new original hero every day on ' + BRAND_INSTAGRAM_HANDLE + '.';
  let desc = [d1, d2, d3].join('\n\n');
  if (desc.length > YT_DESC_TARGET + 120) desc = desc.slice(0, YT_DESC_TARGET + 120);

  /* TAGS: validated keyword family + the model's tightest terms. */
  const seedTags = [kw].concat(idea.secondaryKeywords || [])
    .concat(Array.isArray(idea.youtubeTags) ? idea.youtubeTags : []);
  const seen = {}, cleanTags = [];
  seedTags.forEach(function (t) {
    t = String(t || '').toLowerCase().trim();
    if (!t || t.length < 3 || t.length > 40) return;
    if (SEO_TAG_BLOCK[t.replace(/\s+/g, '')]) return;
    if (!avmIpSafe_(t)) return;
    if (seen[t]) return;
    seen[t] = 1; cleanTags.push(t);
  });
  const tags = seoTagsWithinBytes_(cleanTags.slice(0, 12), YT_TAGS_BYTES);

  /* HASHTAGS: 3 tight, keyword-derived. */
  const htags = [];
  [kw].concat(idea.secondaryKeywords || []).forEach(function (k) {
    if (htags.length >= 3) return;
    const parts = String(k).match(/[A-Za-z0-9]+/g) || [];
    if (!parts.length || parts.length > 3) return;
    const h = '#' + parts.map(function (w) {
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    }).join('');
    if (htags.indexOf(h) < 0 && avmIpSafe_(h)) htags.push(h);
  });
  while (htags.length < 3 && SEO_NICHE_HASHTAGS[htags.length]) {
    const h = SEO_NICHE_HASHTAGS[htags.length];
    if (htags.indexOf(h) < 0) htags.push(h);
  }

  if (htags.length) desc += '\n\n' + htags.join(' ');

  return {
    title: youtubeText_ ? youtubeText_(title, YT_TITLE_MAX) : title,
    description: desc,
    tags: tags,
    hashtags: htags
  };
}

/* =========================================================
 * 5. INSTAGRAM CAPTION (keyword in first 60 chars, hook, CTA, tags)
 * ========================================================= */

function seoBuildInstagramCaption_SEO(idea, captionOverride) {
  const kw = idea._seoPrimaryLower ||
    String(idea.primaryKeyword || '').toLowerCase();

  let first = String(captionOverride || idea.instagramReelCaption ||
    idea.visualHook || '').trim().split('\n')[0].trim();
  first = seoKwEarly_(first, kw, 120);          // keyword inside first 60-120
  if (first.length > 125) first = first.slice(0, 124).replace(/\s+\S*$/, '');

  const parts = [first];

  // one CTA that drives a distribution signal (send > save > comment).
  const cta = String(idea.sendPrompt || '').trim() ||
    'Send this to the friend who would want this power.';
  parts.push(cta);
  // Follow CTA for the page (rotates; the handle is fine, hashtags are not).
  const follow = (typeof pickCTA_ === 'function' && typeof INSTAGRAM_CTA_VARIANTS !== 'undefined')
    ? pickCTA_(INSTAGRAM_CTA_VARIANTS, idea, idea.slot)
    : 'Follow ' + BRAND_INSTAGRAM_HANDLE + ' for a new hero every day.';
  if (follow && follow !== cta) parts.push(follow);

  if (idea.aiDisclosureRequired !== false) parts.push('Made with AI.');
  parts.push(AVM_DISCLAIMER);

  // 5 specific tags, keyword-led, no mega-tags, no daily repeats.
  const tags = normalizeHashtags_(
    idea.instagramHashtags, kw,
    [].concat(idea.secondaryKeywords || [], idea.longTailKeywords || [])
  ).slice(0, 5);

  const caption = parts.join('\n\n') +
    (tags.length ? '\n\n' + tags.join(' ') : '');

  const v = validateInstagramCaption_(caption);
  return v.correctedText || caption;
}

/* =========================================================
 * 6. FACEBOOK CAPTION (one keyword line, two plain sentences, one tag)
 * ========================================================= */

function seoBuildFacebookCaption_SEO(idea) {
  const kw = idea._seoPrimaryLower ||
    String(idea.primaryKeyword || '').toLowerCase();

  let line = seoKwEarly_(
    String(idea.facebookCaption || idea.visualHook || '').split('\n')[0].trim(),
    kw, 140);
  const body = String(idea.facebookDescription || idea.seoSentence ||
    'An original AI-generated hero clip with original audio.').trim();
  const cta = (typeof pickCTA_ === 'function' && typeof FACEBOOK_CTA_VARIANTS !== 'undefined')
    ? pickCTA_(FACEBOOK_CTA_VARIANTS, idea, idea.slot)
    : 'Follow Avengers Metaverse for a new original AI hero every day.';

  const oneTag = (function () {
    const parts = String(kw).match(/[A-Za-z0-9]+/g) || [];
    if (!parts.length || parts.length > 3) return '#AISuperhero';
    const t = '#' + parts.map(function (w) {
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    }).join('');
    return avmIpSafe_(t) ? t : '#AISuperhero';
  })();

  const caption = [line, body, cta, 'Made with AI.', AVM_DISCLAIMER, oneTag].join('\n\n');
  const v = validateFacebookCaption_(caption);
  return (v && v.correctedText) || caption;
}

/* =========================================================
 * 7. ONE CALL TO SEO-OPTIMISE A WHOLE IDEA
 *  Call this at the end of normalizeIdea().
 * ========================================================= */

function seoOptimizeIdea_(idea) {
  if (!SEO_ENABLED || !idea) return idea;
  seoApplyKeyword_(idea);

  const yt = seoBuildYouTubeMetadata_(idea);
  idea.youtubeTitle       = yt.title;
  idea.youtubeDescription = yt.description;
  idea.youtubeTags        = yt.tags;
  idea.youtubeHashtags    = yt.hashtags;

  idea.instagramReelCaption = seoBuildInstagramCaption_SEO(idea);
  idea.facebookCaption      = seoBuildFacebookCaption_SEO(idea);

  idea._seoApplied = true;
  return idea;
}

/* =========================================================
 * 8. PREVIEW / TEST
 * ========================================================= */

function SEO_PREVIEW() {
  const idea = (typeof normalizeIdea === 'function' &&
    typeof fallbackIdea === 'function')
      ? normalizeIdea(fallbackIdea(1), 1)
      : { slot: 1, concept: 'original AI superhero awakens',
          primaryKeyword: 'ai superhero',
          visualHook: 'A crystal guardian opens glowing eyes above the clouds',
          sendPrompt: 'Send this to the friend who would want this power.' };

  seoOptimizeIdea_(idea);

  const out = {
    chosenKeyword: idea.primaryKeyword,
    secondaryKeywords: idea.secondaryKeywords,
    youtubeTitle: idea.youtubeTitle,
    youtubeTitleLen: idea.youtubeTitle.length,
    youtubeDescription: idea.youtubeDescription,
    youtubeTags: idea.youtubeTags,
    youtubeTagBytes: Utilities.newBlob(idea.youtubeTags.join(','))
      .getBytes().length,
    youtubeHashtags: idea.youtubeHashtags,
    instagramCaption: idea.instagramReelCaption,
    facebookCaption: idea.facebookCaption,
    ipCheck: (typeof avmIdeaIpProblem_ === 'function' ? (avmIdeaIpProblem_(idea) || 'PASS') : 'n/a'),
    disclaimerInCaptions: idea.instagramReelCaption.indexOf(AVM_DISCLAIMER) >= 0 &&
      idea.facebookCaption.indexOf(AVM_DISCLAIMER) >= 0
  };
  console.log(JSON.stringify(out, null, 2));
  log('INFO', 'SEO_PREVIEW: ' + JSON.stringify(out), 'seo');
  return out;
}
