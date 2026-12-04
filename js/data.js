/*
 * Mock data for the prototype. Shapes follow the app models so the prototype can later be fed
 * real JSON (cdn/ShimejiData/v2/catalog.json, tabs_config.json) without touching the screens.
 * Real thumbnails live on the private CDN; the sprites below (from website/assets) stand in.
 */
(function () {
  const SK = "assets/sprites/skins/";
  // Skins with a full frame set (walk / sit / climb / air / dizzy / tumble).
  const FULL = ["mooshi", "cat", "corgi", "fold", "fox", "husky", "pom", "raccoon", "tabby"];
  const STAND_ONLY = ["ball", "bee", "berry", "bunny", "dino", "noel", "sailor", "tet", "wizard"];

  const frames = (skin) => FULL.includes(skin)
    ? { stand: SK + skin + "/stand.webp", walk: [SK + skin + "/w1.webp", SK + skin + "/w2.webp"], sit: SK + skin + "/sit.webp",
        climb: SK + skin + "/climb.webp", air: SK + skin + "/air.webp", dizzy: SK + skin + "/dizzy.webp",
        tumble: [SK + skin + "/t1.webp", SK + skin + "/t2.webp", SK + skin + "/t3.webp"] }
    : { stand: SK + skin + "/stand.webp", walk: [SK + skin + "/stand.webp"], sit: SK + skin + "/stand.webp",
        climb: SK + skin + "/stand.webp", air: SK + skin + "/stand.webp", dizzy: SK + skin + "/stand.webp",
        tumble: [SK + skin + "/stand.webp"] };

  // tabs_config.json → enabled tabs (order kept). "created"/"downloaded"/"not_downloaded" are local filters.
  const TABS = [
    { id: "all", title: "All" }, { id: "trending", title: "Trending" }, { id: "anime", title: "Anime" },
    { id: "cartoon", title: "Cartoon" }, { id: "game", title: "Game" }, { id: "animal", title: "Animal" },
    { id: "k-pop", title: "K-Pop" }, { id: "movie", title: "Movie" }, { id: "vtuber", title: "VTuber" },
    { id: "meme", title: "Meme" }, { id: "created", title: "Created" },
    { id: "not_downloaded", title: "Not Downloaded" }, { id: "downloaded", title: "Downloaded" },
  ];
  const HOME_SECTIONS = ["trending", "anime", "cartoon", "game", "animal", "k-pop", "movie", "vtuber", "meme"];

  const NAMES = {
    mooshi: "Mooshi", cat: "Neko", corgi: "Corgi", fold: "Foldy", fox: "Kitsune", husky: "Husky", pom: "Pom",
    raccoon: "Rocky", tabby: "Tabby", ball: "Bouncy", bee: "Buzz", berry: "Berry", bunny: "Bun", dino: "Dino",
    noel: "Noel", sailor: "Sailor", tet: "Tet", wizard: "Wizzy",
  };
  const ALL_SKINS = FULL.concat(STAND_ONLY);
  const CHARACTERS = [];
  let id = 1;
  HOME_SECTIONS.forEach((cat, ci) => {
    for (let k = 0; k < 8; k++) {
      const skin = ALL_SKINS[(ci * 5 + k * 3) % ALL_SKINS.length];
      const variant = ["", " Jr", " Pro", " Chan", " Kun", " X", " Mini", " Max"][k];
      CHARACTERS.push({
        id: id++, name: NAMES[skin] + variant, skin, cat,
        thumb: frames(skin).stand, frames: frames(skin),
        premium: k === 2 || k === 5,
        tags: [cat],
      });
    }
  });

  // LanguageActivity.buildLanguageList(): level 1, then the variants opened by Done (level 2).
  // The device language (English here) is moved to row 2 (DEFAULT_LANGUAGE_POSITION) and the hand points at it.
  const LANGUAGES = [
    { name: "English", iso: "en", flag: "ic_english", variants: [["British", "ic_english"], ["American", "ic_usa"], ["Indian", "ic_hindi"], ["South African", "ic_africa"]] },
    { name: "Portuguese", iso: "pt", flag: "ic_portugal", variants: [["Brazilian", "ic_brazil"], ["European", "ic_european"], ["African", "ic_portugal"]] },
    { name: "Spanish", iso: "es", flag: "ic_spanish", variants: [["Castilian", "ic_spanish"], ["Mexican", "ic_mexico_flag"], ["Rioplatense", "img:ic_rioplatense.webp"]] },
    { name: "Arabic", iso: "ar", flag: "ic_arabic", variants: [["الفصحى", "ic_arabic"], ["المصرية", "ic_arabic"], ["الشامية", "ic_arabic"]] },
    { name: "Russian", iso: "ru", flag: "ic_russian", variants: [["Standar", "ic_russian"], ["Northern Dialects", "ic_russian"], ["Southern Dialects", "ic_russian"]] },
    { name: "Hindi", iso: "hi", flag: "ic_hindi" },
    { name: "French", iso: "fr", flag: "ic_france" },
    { name: "Korean", iso: "ko", flag: "ic_korean" },
    { name: "German", iso: "de", flag: "ic_german" },
    { name: "Italian", iso: "it", flag: "ic_italian" },
  ];
  LANGUAGES.splice(2, 0, LANGUAGES.splice(0, 1)[0]);

  // FavoriteCharacterActivity.createDefaultCategories()
  const FAVORITE_CATS = ["animal", "anime", "chibi", "gaming", "idol", "meme"].map((id) => ({
    id, title: id[0].toUpperCase() + id.slice(1), img: `assets/img/ic_favorite_${id}.webp`,
  }));

  // OnBoardingActivity.getData(): 5 ViewPager pages; 1 and 3 are full-screen native ads (isFullNativePage).
  const OB = [
    { img: "assets/img/ic_onboarding_1.webp", title: "Lively Screens with Mooshi", text: "Add fun to your screen with cute pets and characters." },
    { img: "assets/img/ic_onboarding_2.webp", title: "Fun at Your Fingertips", text: "Tap to watch Mooshi scurry, flutter, or snooze on your screen." },
    { img: "assets/img/ic_onboarding_3.webp", title: "Create Your Collection", text: "Unlock pets, anime, and endless Mooshi friends anytime." },
  ];
  const ONBOARDING = [OB[0], { ad: true }, OB[1], { ad: true }, OB[2]];

  // IAPActivity: Play Billing products. Prices are samples in the format of the layout's tools:text (VND).
  const PLANS = [
    { id: "yearly", name: "Yearly", micros: 99000, label: "₫99,000", period: "/year" },
    { id: "weekly", name: "Weekly", micros: 29000, label: "₫29,000", period: "/week" },
    { id: "lifetime", name: "Lifetime", micros: 249000, label: "₫249,000", period: "one-time" },
  ];

  // Animation list shown on Character Details (strings.xml *_animation).
  const ANIMATIONS = [
    ["Walk", "walk"], ["Dragging", "air"], ["Jump", "air"], ["Falling", "air"], ["Climb Wall", "climb"],
    ["Climb Ceiling", "climb"], ["Bounce", "tumble"], ["Wink", "stand"], ["Sit", "sit"],
    ["Sit Dangle Legs", "sit"], ["Sprawl", "dizzy"], ["Creep", "walk"], ["Sit Look Up", "sit"], ["Trip", "dizzy"],
  ];

  // Editor action slots (EditorActionsAdapter) — one per Shimeji pose group.
  const EDITOR_ACTIONS = ["Stand", "Walk", "Sit", "Climb Wall", "Climb Ceiling", "Fall", "Drag", "Jump", "Trip", "Sprawl", "Creep", "Bounce"];

  // Emoji Battery catalog (remote content in the app). Emoji + bar colour stand in for the artwork.
  const EMOJI_CATS = [{ id: "all", title: "All" }, { id: "hot", title: "Hot" }, { id: "cute", title: "Cute" }, { id: "anime", title: "Anime" }, { id: "food", title: "Food" }, { id: "animal", title: "Animal" }];
  const EMOJI_DESIGNS = [
    ["🐱", "#F472B6", "cute"], ["🐶", "#38BDF8", "animal"], ["🍓", "#F0576B", "food"], ["🌸", "#F9A8D4", "cute"],
    ["⚡", "#F5B740", "hot"], ["🦊", "#FB923C", "animal"], ["🍙", "#A3E635", "food"], ["👾", "#8B34D6", "anime"],
    ["🐰", "#C4B5FD", "cute"], ["🔥", "#EF4444", "hot"], ["🍩", "#F472B6", "food"], ["🐼", "#64748B", "animal"],
    ["⭐", "#FACC15", "anime"], ["🌈", "#22D3EE", "hot"], ["🐸", "#4ADE80", "animal"], ["🍰", "#FDA4AF", "food"],
    ["🦄", "#E879F9", "cute"], ["💎", "#60A5FA", "hot"],
  ].map(([emoji, color, cat], i) => ({ id: "e" + i, emoji, color, cat, premium: i % 4 === 3, name: "Design " + (i + 1) }));

  const HIDDEN_APPS = ["YouTube", "Netflix", "TikTok", "Chrome", "Camera", "Maps", "Spotify", "Instagram"];

  window.DATA = { TABS, HOME_SECTIONS, CHARACTERS, LANGUAGES, FAVORITE_CATS, ONBOARDING, PLANS, ANIMATIONS,
    EDITOR_ACTIONS, EMOJI_CATS, EMOJI_DESIGNS, HIDDEN_APPS, frames };
})();
