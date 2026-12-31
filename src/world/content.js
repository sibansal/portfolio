// Everything the wanderer can discover, built from the same data as the classic site.
import { projects } from '@/data/projects'
import { experiences } from '@/data/experience'
import { skillGroups } from '@/data/skills'
import { explorationAreas } from '@/data/areasOfExploration'
import { companies } from '@/data/companies'
import { metrics, buildSteps, aboutParagraphs, facts, contact } from '@/data/profile'

export const ISLAND_RADIUS = 100
export const SPAWN = { x: 0, z: 10 }

// section = the classic page section this zone mirrors (awards the same XP)
export const zones = [
  { id: 'home', name: 'Central Plaza', x: 0, z: 0, color: '#ffb648', section: 'home' },
  { id: 'projects', name: 'Project District', x: 0, z: -43, color: '#79aab2', section: 'projects' },
  { id: 'skills', name: 'Skill Grove', x: 36, z: -27, color: '#7ddc9a', section: 'skills' },
  { id: 'experience', name: 'Career Avenue', x: 45, z: 9, color: '#ff8a65', section: 'experience' },
  { id: 'about', name: 'The Studio', x: 27, z: 39, color: '#f2c879', section: 'about' },
  { id: 'contact', name: 'Signal Tower', x: -3, z: 50, color: '#a9ebd8', section: 'contact' },
  { id: 'companies', name: 'Banner Square', x: -33, z: 35, color: '#b7a6ff' },
  { id: 'exploration', name: 'Exploration Circle', x: -44, z: 3, color: '#66d9e8', section: 'exploration' },
  { id: 'process', name: 'The Builder’s Steps', x: -33, z: -30, color: '#e8d35f' },
]

const zone = (id) => zones.find((z) => z.id === id)
const at = (id, dx, dz) => ({ x: zone(id).x + dx, z: zone(id).z + dz })
const link = (label, href) => (href ? { label, href } : null)

const projectSpots = [[-18, 4], [-10, -3], [0, -7], [10, -3], [18, 4], [-8, 9], [8, 9], [0, -15]]

export const stops = [
  {
    id: 'intro', zone: 'home', kind: 'sign', ...at('home', 0, 0),
    title: 'Simran Bansal',
    kicker: 'R&D-Focused Full-Stack Engineer',
    body: [
      'Building AI products, automation infrastructure, and scalable systems through rapid prototyping, technical exploration, and engineering experimentation.',
      'Working at Neutrinos on PoC development, rapid prototyping, scalable product solutions, and technical exploration.',
      'Walk or drive the avenues to explore. Each glowing marker is something to learn.',
    ],
  },
  {
    id: 'metrics', zone: 'home', kind: 'crystals', ...at('home', -10, -3),
    title: 'Impact Crystals', kicker: 'Measured outcomes',
    bullets: metrics.map((m) => `${m.value} · ${m.label}`),
  },
  {
    id: 'blog', zone: 'home', kind: 'portal', color: '#66d9e8', ...at('home', 10, -3),
    title: 'Blog Portal', kicker: 'blog.sibansal.dev',
    body: ['Architecture decisions, benchmarks and lessons learned, written up.'],
    links: [link('Read the blog', 'https://blog.sibansal.dev')],
  },
  {
    id: 'playground', zone: 'home', kind: 'portal', color: '#b7a6ff', ...at('home', 11, 7),
    title: 'Playground Portal', kicker: 'playground.sibansal.dev',
    body: ['A place for experiments.'],
    links: [link('Open the playground', 'https://playground.sibansal.dev')],
  },

  ...projects.map((p, i) => ({
    id: `project-${i}`, zone: 'projects', kind: 'project', variant: i,
    ...at('projects', ...(projectSpots[i] || [(i - 9) * 8, 14])),
    title: p.title.split(' — ')[0],
    heading: p.title,
    kicker: p.source,
    body: [p.desc],
    sections: [{ label: 'Problem', text: p.problem }, { label: 'Approach', text: p.approach }],
    bullets: p.achievements,
    tags: p.tech,
    links: [
      link('Live', p.live_link),
      link('Code', p.code_link),
      link('Releases', p.releases_link),
      link('Case study', p.case_study_link),
    ].filter(Boolean),
  })),

  ...skillGroups.map((g, i) => ({
    id: `skill-${i}`, zone: 'skills', kind: 'tree',
    ...at('skills', ...[[-7, -5], [3, -8], [9, 0], [3, 8], [-7, 5]][i % 5]),
    title: g.title, kicker: g.category,
    tags: g.skills.split(',').map((s) => s.trim()),
  })),

  ...experiences.map((e, i) => ({
    id: `exp-${i}`, zone: 'experience', kind: 'tower', variant: experiences.length - i,
    ...at('experience', i % 2 ? 4 : -2, -10 + i * 10),
    title: e.company, heading: `${e.role} · ${e.company}`, kicker: `${e.period} · ${e.focus}`,
    body: [e.details],
  })),

  {
    id: 'about', zone: 'about', kind: 'studio', ...at('about', 0, 0),
    title: 'About Me', kicker: 'Inside the studio',
    body: aboutParagraphs,
    bullets: facts.map((f) => `${f.label}: ${f.detail}`),
  },

  {
    id: 'contact', zone: 'contact', kind: 'antenna', ...at('contact', 0, 0),
    title: 'Send a Signal', kicker: "Let's build something",
    body: [
      'Have an interesting product, technical problem, or idea worth exploring? Let’s talk. I typically respond within 24 hours.',
      'Open to full-time engineering & R&D roles, technical advisory and product prototyping.',
    ],
    links: [
      link(contact.email, `mailto:${contact.email}`),
      link('GitHub', contact.github),
      link('LinkedIn', contact.linkedin),
      link('X (Twitter)', contact.twitter),
    ],
  },

  {
    id: 'companies', zone: 'companies', kind: 'banners', ...at('companies', 0, 0),
    title: 'Banner Square', kicker: 'Teams and clients',
    tags: companies,
  },

  ...explorationAreas.map((a, i) => {
    const t = (i / explorationAreas.length) * Math.PI * 2
    return {
      id: `area-${i}`, zone: 'exploration', kind: 'obelisk', variant: i,
      ...at('exploration', +(Math.cos(t) * 10).toFixed(2), +(Math.sin(t) * 10).toFixed(2)),
      title: a.title, kicker: 'Area of exploration', body: [a.desc],
    }
  }),

  ...buildSteps.map((s, i) => ({
    id: `step-${i}`, zone: 'process', kind: 'step', variant: i,
    ...at('process', (i - 1.5) * 3.4, (i - 1.5) * -3.8),
    title: s.name, heading: `${s.number} · ${s.name}`, kicker: 'How I build', body: [s.summary],
  })),
]
