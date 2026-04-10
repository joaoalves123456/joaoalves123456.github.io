import { ExternalLink, Rss } from 'lucide-react';

const SOURCES = [
  {
    category: 'AI Safety & Alignment',
    items: [
      {
        name: 'Anthropic Research',
        url: 'https://www.anthropic.com/research',
        rss: null,
        desc: 'Papers and safety research from Anthropic.',
        focus: 'AI Safety',
      },
      {
        name: 'METR (Model Evaluation & Threat Research)',
        url: 'https://metr.org',
        rss: null,
        desc: 'Evaluates frontier AI models for dangerous capabilities.',
        focus: 'AI Safety',
      },
      {
        name: 'Alignment Forum',
        url: 'https://www.alignmentforum.org',
        rss: 'https://www.alignmentforum.org/feed.xml',
        desc: 'Technical alignment research and discussion.',
        focus: 'AI Safety',
      },
      {
        name: 'AI Safety Institute (AISI)',
        url: 'https://www.aisi.gov.uk',
        rss: null,
        desc: 'UK government body for frontier AI safety evaluation.',
        focus: 'AI Safety',
      },
      {
        name: 'Import AI (Jack Clark)',
        url: 'https://importai.substack.com',
        rss: 'https://importai.substack.com/feed',
        desc: 'Weekly newsletter on AI developments from an ex-OpenAI policy lead.',
        focus: 'AI Safety',
      },
      {
        name: 'DeepMind Safety Research',
        url: 'https://deepmind.google/discover/blog/?tag=safety',
        rss: null,
        desc: 'Safety-tagged posts from DeepMind research blog.',
        focus: 'AI Safety',
      },
    ],
  },
  {
    category: 'AI Policy & Governance',
    items: [
      {
        name: 'CSET (Center for Security & Emerging Technology)',
        url: 'https://cset.georgetown.edu',
        rss: 'https://cset.georgetown.edu/feed/',
        desc: 'Policy research on AI and national security at Georgetown.',
        focus: 'Policy',
      },
      {
        name: 'Platformer',
        url: 'https://www.platformer.news',
        rss: 'https://www.platformer.news/feed',
        desc: 'Casey Newton on tech policy and AI industry.',
        focus: 'Policy',
      },
      {
        name: 'AI Now Institute',
        url: 'https://ainowinstitute.org',
        rss: null,
        desc: 'Research on AI social impacts and policy.',
        focus: 'Policy',
      },
      {
        name: 'Future of Life Institute',
        url: 'https://futureoflife.org',
        rss: 'https://futureoflife.org/feed/',
        desc: 'Risk research on transformative technologies.',
        focus: 'Policy',
      },
      {
        name: 'Politico AI & Tech',
        url: 'https://www.politico.com/technology',
        rss: null,
        desc: 'U.S. and EU tech policy reporting.',
        focus: 'Policy',
      },
    ],
  },
  {
    category: 'Cybersecurity',
    items: [
      {
        name: 'CISA Advisories',
        url: 'https://www.cisa.gov/news-events/cybersecurity-advisories',
        rss: 'https://www.cisa.gov/cybersecurity-advisories/all.xml',
        desc: 'U.S. government threat advisories and vulnerability alerts.',
        focus: 'Cybersecurity',
      },
      {
        name: 'Krebs on Security',
        url: 'https://krebsonsecurity.com',
        rss: 'https://krebsonsecurity.com/feed/',
        desc: 'Brian Krebs on cybercrime and security news.',
        focus: 'Cybersecurity',
      },
      {
        name: 'Schneier on Security',
        url: 'https://www.schneier.com',
        rss: 'https://www.schneier.com/feed/atom/',
        desc: 'Bruce Schneier on security policy and cryptography.',
        focus: 'Cybersecurity',
      },
      {
        name: 'Dark Reading',
        url: 'https://www.darkreading.com',
        rss: 'https://www.darkreading.com/rss.xml',
        desc: 'Enterprise security news and analysis.',
        focus: 'Cybersecurity',
      },
      {
        name: 'The Hacker News',
        url: 'https://thehackernews.com',
        rss: 'https://feeds.feedburner.com/TheHackersNews',
        desc: 'Breaking cybersecurity news.',
        focus: 'Cybersecurity',
      },
    ],
  },
  {
    category: 'AI Capability & Research',
    items: [
      {
        name: 'The Gradient',
        url: 'https://thegradient.pub',
        rss: 'https://thegradient.pub/rss/',
        desc: 'In-depth AI research commentary.',
        focus: 'AI Capability',
      },
      {
        name: 'MIT Technology Review — AI',
        url: 'https://www.technologyreview.com/topic/artificial-intelligence/',
        rss: 'https://www.technologyreview.com/topic/artificial-intelligence/feed',
        desc: 'AI coverage from MIT Tech Review.',
        focus: 'AI Capability',
      },
      {
        name: 'OpenAI Blog',
        url: 'https://openai.com/blog',
        rss: null,
        desc: 'Research and product announcements from OpenAI.',
        focus: 'AI Capability',
      },
      {
        name: 'LessWrong — AI',
        url: 'https://www.lesswrong.com/tag/ai',
        rss: 'https://www.lesswrong.com/feed.xml?view=tagProgressFeed&tagId=K9ZaZXDnL85jdtLg4',
        desc: 'Rationalist community posts on AI risk and alignment.',
        focus: 'AI Safety',
      },
    ],
  },
];

const focusColors: Record<string, string> = {
  'AI Safety':      'text-purple-400 bg-purple-900/30 border-purple-800/50',
  'AI Capability':  'text-blue-400 bg-blue-900/30 border-blue-800/50',
  'Cybersecurity':  'text-red-400 bg-red-900/30 border-red-800/50',
  'Policy':         'text-amber-400 bg-amber-900/30 border-amber-800/50',
};

export default function SourcesPage() {
  return (
    <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
      <div>
        <h1 className="text-lg font-semibold text-zinc-100">Sources</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Trusted feeds for AI safety, cybersecurity, and policy intelligence. Copy text from these into Inbox for analysis.
        </p>
      </div>

      {SOURCES.map((section) => (
        <div key={section.category} className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-500 pb-1 border-b border-zinc-800">
            {section.category}
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {section.items.map((source) => (
              <div
                key={source.name}
                className="rounded-lg border border-zinc-800 bg-zinc-900/30 p-3 space-y-1.5 hover:border-zinc-700 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-zinc-200 hover:text-blue-300 flex items-center gap-1.5 transition-colors"
                  >
                    {source.name}
                    <ExternalLink className="h-3 w-3 text-zinc-600 shrink-0" />
                  </a>
                  <span
                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded border shrink-0 ${
                      focusColors[source.focus] ?? 'text-zinc-400 bg-zinc-800 border-zinc-700'
                    }`}
                  >
                    {source.focus}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 leading-relaxed">{source.desc}</p>
                {source.rss && (
                  <div className="flex items-center gap-1 text-xs text-zinc-600">
                    <Rss className="h-3 w-3 text-orange-500/70" />
                    <code className="text-[10px] text-zinc-600 font-mono truncate">{source.rss}</code>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      <p className="text-xs text-zinc-700 pt-2 border-t border-zinc-800/50">
        RSS fetching is out of scope for this version. Copy article text or paste summaries manually into the Inbox.
      </p>
    </div>
  );
}
