export type GifItem = {
  id: string;
  label: string;
  tags: string[];
  url: string;
};

export const GIF_CATALOG: GifItem[] = [
  {
    id: "alkis",
    label: "Alkis",
    tags: ["alkis", "bravo", "tebrik", "kutlama"],
    url: "https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif",
  },
  {
    id: "heyecan",
    label: "Heyecan",
    tags: ["heyecan", "sevinc", "mutlu", "eglence"],
    url: "https://media.giphy.com/media/ICOgUNjpvO0PC/giphy.gif",
  },
  {
    id: "dans",
    label: "Dans",
    tags: ["dans", "parti", "eglence", "hareket"],
    url: "https://media.giphy.com/media/GeimqsH0TLDt4tScGw/giphy.gif",
  },
  {
    id: "onay",
    label: "Onay",
    tags: ["onay", "tamam", "evet", "guzel"],
    url: "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif",
  },
  {
    id: "sasirma",
    label: "Sasirma",
    tags: ["sasirma", "vay", "wow", "tepki"],
    url: "https://media.giphy.com/media/3o7527pa7qs9kCG78A/giphy.gif",
  },
  {
    id: "kahkaha",
    label: "Kahkaha",
    tags: ["kahkaha", "gulmek", "komik", "tepki"],
    url: "https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif",
  },
  {
    id: "ates",
    label: "Ates",
    tags: ["ates", "fire", "efsane", "sicak"],
    url: "https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/giphy.gif",
  },
  {
    id: "kalp",
    label: "Kalp",
    tags: ["kalp", "sevgi", "ask", "destek"],
    url: "https://media.giphy.com/media/26FLdmIp6wJr91JAI/giphy.gif",
  },
  {
    id: "kutlama",
    label: "Kutlama",
    tags: ["kutlama", "konfeti", "parti", "basari"],
    url: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif",
  },
  {
    id: "efsane",
    label: "Efsane",
    tags: ["efsane", "super", "harika", "mukemmel"],
    url: "https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif",
  },
  {
    id: "bekle",
    label: "Bekle",
    tags: ["bekle", "dur", "sabir", "tepki"],
    url: "https://media.giphy.com/media/tXL4FHPSnVJ0A/giphy.gif",
  },
  {
    id: "cay",
    label: "Cay",
    tags: ["cay", "keyif", "sohbet", "rahat"],
    url: "https://media.giphy.com/media/l0HlBO7eyXzSZkJri/giphy.gif",
  },
  {
    id: "selam",
    label: "Selam",
    tags: ["selam", "merhaba", "hey", "giris"],
    url: "https://media.giphy.com/media/ASd0Ukj0y3qMM/giphy.gif",
  },
  {
    id: "dusunuyorum",
    label: "Dusunuyorum",
    tags: ["dusun", "karar", "acaba", "hmm"],
    url: "https://media.giphy.com/media/a5viI92PAF89q/giphy.gif",
  },
  {
    id: "tamamdir",
    label: "Tamamdir",
    tags: ["tamam", "ok", "olur", "anlasti"],
    url: "https://media.giphy.com/media/GCvktC0KFy9l6/giphy.gif",
  },
  {
    id: "uzgun",
    label: "Uzgun",
    tags: ["uzgun", "moral", "gecmis", "olsun"],
    url: "https://media.giphy.com/media/OPU6wzx8JrHna/giphy.gif",
  },
  {
    id: "sok",
    label: "Sok",
    tags: ["sok", "inanamiyorum", "vay", "tepki"],
    url: "https://media.giphy.com/media/6nWhy3ulBL7GSCvKw6/giphy.gif",
  },
  {
    id: "goz-kirp",
    label: "Goz Kirp",
    tags: ["goz", "kirp", "saka", "flort"],
    url: "https://media.giphy.com/media/BI3bNv1NJMC7YzatXd/giphy.gif",
  },
  {
    id: "basarili",
    label: "Basarili",
    tags: ["basari", "kazandi", "zafer", "helal"],
    url: "https://media.giphy.com/media/ely3apij36BJhoZ234/giphy.gif",
  },
  {
    id: "muzik",
    label: "Muzik",
    tags: ["muzik", "dans", "ritim", "eglence"],
    url: "https://media.giphy.com/media/blSTtZehjAZ8I/giphy.gif",
  },
];

export function filterGifCatalog(query: string) {
  const needle = query.trim().toLocaleLowerCase("tr-TR");
  if (!needle) return GIF_CATALOG;
  return GIF_CATALOG.filter((gif) =>
    [gif.label, ...gif.tags].some((item) =>
      item.toLocaleLowerCase("tr-TR").includes(needle),
    ),
  );
}

export function getSafeGifUrl(value: string) {
  const rawValue = value.trim();
  if (!rawValue) return "";
  try {
    const url = new URL(rawValue);
    const host = url.hostname.toLocaleLowerCase("en-US");
    const allowedHosts = [
      "tenor.com",
      "media.tenor.com",
      "c.tenor.com",
      "giphy.com",
      "media.giphy.com",
      "i.giphy.com",
      "media0.giphy.com",
      "media1.giphy.com",
      "media2.giphy.com",
      "media3.giphy.com",
      "media4.giphy.com",
    ];
    const trustedHost = allowedHosts.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
    const pathname = url.pathname.toLocaleLowerCase("en-US");
    const looksLikeGif =
      pathname.endsWith(".gif") ||
      (host.includes("media.tenor.com") && pathname.includes("/images/")) ||
      (host.includes("media.giphy.com") && pathname.includes("/media/"));
    return url.protocol === "https:" && trustedHost && looksLikeGif
      ? url.toString().slice(0, 700)
      : "";
  } catch {
    return "";
  }
}
