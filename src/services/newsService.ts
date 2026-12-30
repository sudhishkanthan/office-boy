export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  category: 'GST' | 'Income Tax' | 'MCA' | 'RBI' | 'ICAI';
  urgency: 'Critical Circular' | 'Compliance Alert' | 'Notice' | 'Deadline';
  date: string;
  source: string;
  url: string;
  image?: string;
  readTime?: string;
}

const DIVERSE_THUMBNAILS: string[] = [
  'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=400&q=80', // Tax & GST Ledger
  'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=400&q=80', // Audit Desk & Laptop
  'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=400&q=80', // Corporate Headquarters
  'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=400&q=80', // Banking & Central Reserve
  'https://images.unsplash.com/photo-1450133064473-71024230f91b?w=400&q=80', // ICAI Law & Audit scales
  'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=400&q=80', // Stock Market & Economy Chart
  'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=400&q=80', // Business Boardroom
  'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=400&q=80', // Money & Coin stacks
  'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&q=80', // Growth Analytics Dashboard
  'https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=400&q=80', // Meeting & Compliance Review
  'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=400&q=80', // Digital Filing & Cloud Security
  'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=400&q=80'  // Official Signature & Documents
];

const ensureImage = (art: Partial<NewsArticle>, index: number = 0): string => {
  if (art.image && art.image.trim().startsWith('http') && !art.image.includes('placeholder')) {
    return art.image;
  }
  return DIVERSE_THUMBNAILS[index % DIVERSE_THUMBNAILS.length];
};

const INITIAL_DAILY_NEWS: NewsArticle[] = [
  {
    id: 'news-1',
    title: 'CBDT Issues Guidelines for Section 43B(h) MSME Payment Disallowances',
    summary: 'Central Board of Direct Taxes clarifies that payments to micro & small enterprises beyond 45 days (or 15 days without contract) will be disallowed as deductions under Section 43B(h) for AY 2025-26.',
    category: 'Income Tax',
    urgency: 'Critical Circular',
    date: new Date().toISOString().split('T')[0],
    source: 'CBDT / Income Tax India',
    url: 'https://www.incometax.gov.in/iec/foportal/',
    image: DIVERSE_THUMBNAILS[0],
    readTime: '3 min read'
  },
  {
    id: 'news-2',
    title: 'GSTN Portal Mandates Auto-Population of GSTR-3B from GSTR-1 & GSTR-2B',
    summary: 'GST System has enabled strict validation and auto-drafting of GSTR-3B tax liability and Input Tax Credit (ITC) to prevent mismatches between returns.',
    category: 'GST',
    urgency: 'Compliance Alert',
    date: new Date().toISOString().split('T')[0],
    source: 'GST Council / GSTN',
    url: 'https://www.gst.gov.in/newsandupdates',
    image: DIVERSE_THUMBNAILS[1],
    readTime: '2 min read'
  },
  {
    id: 'news-3',
    title: 'MCA V3 Portal Update: Annual Filing Form MGT-7 & AOC-4 Extensions',
    summary: 'Ministry of Corporate Affairs releases revised V3 e-forms with enhanced validation rules for company annual filings and director e-KYC submissions.',
    category: 'MCA',
    urgency: 'Notice',
    date: new Date().toISOString().split('T')[0],
    source: 'Ministry of Corporate Affairs',
    url: 'https://www.mca.gov.in/',
    image: DIVERSE_THUMBNAILS[2],
    readTime: '4 min read'
  },
  {
    id: 'news-4',
    title: 'ICAI Mandatory UDIN Verification Enforcement for All Audit Reports',
    summary: 'Institute of Chartered Accountants of India reminds members that non-generation of UDIN within 60 days of signing audit reports will attract disciplinary proceedings.',
    category: 'ICAI',
    urgency: 'Critical Circular',
    date: new Date().toISOString().split('T')[0],
    source: 'ICAI Official Portal',
    url: 'https://udin.icai.org/',
    image: DIVERSE_THUMBNAILS[4],
    readTime: '2 min read'
  },
  {
    id: 'news-5',
    title: 'RBI Guidelines on NBFC Credit Risk & Loan Account Classification',
    summary: 'Reserve Bank of India updates Prudential norms on Income Recognition, Asset Classification (IRACP) for Non-Banking Financial Companies.',
    category: 'RBI',
    urgency: 'Notice',
    date: new Date().toISOString().split('T')[0],
    source: 'RBI Notifications',
    url: 'https://www.rbi.org.in/',
    image: DIVERSE_THUMBNAILS[3],
    readTime: '5 min read'
  }
];

export const fetchLatestIndustryNews = async (): Promise<NewsArticle[]> => {
  try {
    const cached = localStorage.getItem('obss_industry_news_feed_v4');
    const lastFetch = localStorage.getItem('obss_industry_news_last_fetch_v4');
    const today = new Date().toISOString().split('T')[0];

    if (cached && lastFetch === today) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((art: any, idx: number) => ({
            ...art,
            image: DIVERSE_THUMBNAILS[idx % DIVERSE_THUMBNAILS.length]
          }));
        }
      } catch (e) {}
    }

    // Try fetching from public financial RSS feed
    try {
      const res = await fetch('https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Feconomictimes.indiatimes.com%2Fnews%2Feconomy%2Fpolicy%2Frssfeeds%2F13352306.cms');
      if (res.ok) {
        const data = await res.json();
        if (data && data.items && Array.isArray(data.items) && data.items.length > 0) {
          const fetchedNews: NewsArticle[] = data.items.slice(0, 6).map((item: any, idx: number) => {
            const category: 'GST' | 'Income Tax' | 'MCA' | 'RBI' | 'ICAI' = 
              item.title.toLowerCase().includes('gst') ? 'GST' :
              item.title.toLowerCase().includes('tax') ? 'Income Tax' :
              item.title.toLowerCase().includes('rbi') || item.title.toLowerCase().includes('bank') ? 'RBI' : 'MCA';
            return {
              id: `fetched-${idx}-${Date.now()}`,
              title: item.title,
              summary: item.description ? item.description.replace(/<[^>]*>?/gm, '').slice(0, 180) + '...' : 'Latest statutory tax & economy notification.',
              category,
              urgency: idx % 3 === 0 ? 'Critical Circular' : 'Compliance Alert',
              date: item.pubDate ? item.pubDate.split(' ')[0] : today,
              source: 'Economic Times Policy Feed',
              url: item.link || 'https://economictimes.indiatimes.com',
              image: (item.thumbnail && item.thumbnail.startsWith('http')) ? item.thumbnail : DIVERSE_THUMBNAILS[(idx + 5) % DIVERSE_THUMBNAILS.length],
              readTime: '3 min read'
            };
          });

          const combined = [...fetchedNews, ...INITIAL_DAILY_NEWS].map((art, idx) => ({
            ...art,
            image: DIVERSE_THUMBNAILS[idx % DIVERSE_THUMBNAILS.length]
          }));
          localStorage.setItem('obss_industry_news_feed_v4', JSON.stringify(combined));
          localStorage.setItem('obss_industry_news_last_fetch_v4', today);
          return combined;
        }
      }
    } catch (e) {
      console.log("[News Feed] Operating with pre-loaded statutory updates.");
    }

    const fallbackList = INITIAL_DAILY_NEWS.map((art, idx) => ({
      ...art,
      image: DIVERSE_THUMBNAILS[idx % DIVERSE_THUMBNAILS.length]
    }));
    localStorage.setItem('obss_industry_news_feed_v4', JSON.stringify(fallbackList));
    localStorage.setItem('obss_industry_news_last_fetch_v4', today);
    return fallbackList;
  } catch (err) {
    console.error("Error fetching news:", err);
    return INITIAL_DAILY_NEWS.map((art, idx) => ({
      ...art,
      image: DIVERSE_THUMBNAILS[idx % DIVERSE_THUMBNAILS.length]
    }));
  }
};
