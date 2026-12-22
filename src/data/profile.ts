import { papers } from './papers'

// The current job. The whole site reads it from here, search engine data included.
const role = 'Imaging Scientist'
const employer = 'Children’s Hospital of Philadelphia'

export const profile = {
  name: 'Siddhesh Thakur',
  role,
  employer,
  org: `D3b, ${employer}`,
  place: 'Philadelphia, Pennsylvania',
  email: 'siddhesh0011@gmail.com',
  description:
    `Siddhesh Thakur builds AI for medical images, from whole-head MRI to single cells on a pathology slide. ${role} at ${employer}.`,
  links: [
    { label: 'Google Scholar', url: 'https://scholar.google.com/citations?user=N-MzecYAAAAJ' },
    { label: 'GitHub', url: 'https://github.com/Geeks-Sid' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/siddheshthakur04/' },
    { label: 'ORCID', url: 'https://orcid.org/0000-0003-4807-2495' },
  ],
}

export const interests =
  'Multi-modal medical image analysis, large language models, whole-slide images, radiology, and deep learning on limited hardware.'

export const tools =
  'Python, PyTorch, Lightning, OpenVINO, TensorRT, Docker, scikit-learn, LangChain, DICOM, Git'

/** Counts read from GitHub and pypistats.org on 21 December 2026. */
export const software = [
  {
    name: 'GaNDLF',
    url: 'https://github.com/mlcommons/GaNDLF',
    text: 'Trains segmentation, regression and classification models on radiology and pathology images from a config file, with no code to write. Hosted by MLCommons.',
    part: 'Second-largest contributor of 50, 772 commits',
    facts: '191 stars, 3,733 PyPI downloads in a month (December 2026)',
  },
  {
    name: 'BrainMaGe',
    url: 'https://github.com/CBICA/BrainMaGe',
    text: 'Removes the skull from brain MRI when a tumor is present, using whichever scan sequences you have.',
    part: 'Lead author of the method',
    facts: `39 stars, ${papers.find((p) => p.id === 'brain-extraction-glioma-neuroimage-2020')!.citations} citations`,
  },
  {
    name: 'TRACE',
    url: 'https://huggingface.co/datasets/IUCompPath/TRACE',
    text: 'Ready-made embeddings of the TCGA and CPTAC pathology slides at 5×, 10× and 20×, with their clinical reports.',
    part: 'Lead author of the dataset',
    facts: 'Open on Hugging Face',
  },
  {
    name: 'PermRanker',
    url: 'https://github.com/IUCompPath/PermRanker',
    text: 'Ranks competing AI models with permutation tests, so a win has to be statistically real. The official ranking for more than 33 challenges, including BraTS, FeTS and ISLES.',
    part: 'Second author and contributor',
    facts: 'In use since 2017',
  },
]

/** Newest first, by end date. Dates are YYYY-MM; leave `end` out for a current job. */
export const experience = [
  {
    id: 'chop',
    start: '2026-11',
    role: 'Imaging Scientist',
    org: 'Center for Data-Driven Discovery in Biomedicine (D3b), Children’s Hospital of Philadelphia',
    place: '',
    points: [
      'Run HIPAA-compliant Docker pipelines that ingest and analyze data across on-premises servers and the cloud.',
      'Turn research prototypes into distributed, parallel systems for open science on the Children’s Brain Tumor Network (CBTN) platform.',
    ],
  },
  {
    id: 'iu',
    start: '2023-09',
    end: '2026-11',
    role: 'Data Engineer',
    org: 'Computational Pathology, Indiana University School of Medicine & IU Health',
    place: 'Indianapolis',
    points: [
      'Managed a team of four that digitized, structured and quality-checked pathology data.',
      'Built the whole-slide pipeline end to end: tagging, ingestion, conversion, anonymization and quality control.',
      'Built an LLM pipeline that turns unstructured clinical records into structured data at scale.',
      'Optimized medical imaging models for ordinary hardware, with inference up to 32× faster and up to 93% less memory.',
      'Co-developed an automatic quality check for brain extraction, run before segmentation or classification.',
      'Led the rollout and upkeep of the visualization tools clinicians use.',
    ],
  },
  {
    id: 'penn',
    start: '2019-09',
    end: '2023-09',
    role: 'Data Analyst',
    org: 'CBICA, Perelman School of Medicine, University of Pennsylvania',
    place: 'Philadelphia',
    points: [
      'Co-developed GaNDLF, a deep learning framework for medical imaging that needs no programming.',
      'Built the brain extraction step for the global Federated Tumor Segmentation (FeTS) effort, validated on more than 10,000 cases.',
      'Led deployment of a clinical multiple sclerosis pipeline that cut runtime by 90% and reduced gadolinium use.',
      'Found ways to run deep learning on limited hardware, for clinics in underserved communities.',
    ],
  },
  {
    id: 'penn-intern',
    start: '2019-01',
    end: '2019-08',
    role: 'Research Intern',
    org: 'CBICA, Perelman School of Medicine, University of Pennsylvania',
    place: 'Philadelphia',
    points: [
      'Compared brain extraction methods on scans with diffuse glioma.',
      'Built a deep learning method for the job and released it as BrainMaGe.',
    ],
  },
  {
    id: 'brats',
    start: '2018-08',
    end: '2018-09',
    role: 'Research Intern',
    org: 'COESIP, SGGS Institute of Engineering and Technology',
    place: 'Nanded, India',
    points: [
      'Took 3rd place (tied) in survival prediction at the BraTS 2018 challenge, MICCAI.',
      'Segmented brain tumors with a 3D U-Net, then predicted survival from radiomic features.',
    ],
  },
  {
    id: 'lung',
    start: '2018-04',
    end: '2018-07',
    role: 'Research Intern',
    org: 'COESIP, SGGS Institute of Engineering and Technology',
    place: 'Nanded, India',
    points: [
      'Developed deep learning to find lung nodules early on CT.',
      'Created a lung extraction method that narrowed the search area and made the models more accurate.',
    ],
  },
  {
    id: 'hpc',
    start: '2017-05',
    end: '2017-07',
    role: 'Research Intern',
    org: 'HPC Lab, SGGS Institute of Engineering and Technology',
    place: 'Nanded, India',
    points: ['Built an entertainment recommender with collaborative filtering in PySpark.'],
  },
]

export const education = [
  { id: 'georgia-tech', start: '2024-01', end: '2025-12', what: 'M.S. in Computer Science', where: 'Georgia Institute of Technology', place: 'Atlanta' },
  { id: 'sggs', start: '2015-07', end: '2019-08', what: 'B.Tech. in Computer Science', where: 'SGGS Institute of Engineering and Technology', place: 'Nanded, India' },
]

const day = (d: string, month: 'long' | 'short') => new Date(d + '-15').toLocaleDateString('en-US', { month, year: 'numeric', timeZone: 'UTC' })
/** "Sep 2023 – Nov 2026", or with an open end, "Nov 2026 – now". */
export const span = (e: { start: string; end?: string }, month: 'long' | 'short' = 'short') => `${day(e.start, month)} – ${e.end ? day(e.end, month) : 'now'}`

export const grants = [
  { text: 'Google Cloud TPU Research Grant, $60,000', note: 'Lead proposer. Vision-language copilots for digital pathology.' },
  { text: 'NIH U24 supplement, $188,000', note: 'Key personnel, co-investigator. Small language models that write clinical reports, with the Ontario Brain Institute and MLCommons.' },
]

export const awards = [
  { text: 'First prize, best project presentation', note: 'NCI Informatics Technology for Cancer Research annual meeting, 2022, for the FeTS platform' },
  { text: 'Magna cum laude abstract', note: 'Pendergrass Day Symposium, University of Pennsylvania, 2021, for GaNDLF' },
  { text: '3rd place (tied), survival prediction', note: 'BraTS 2018 challenge, MICCAI', url: 'https://www.med.upenn.edu/cbica/brats2018/rankings.html' },
  { text: 'Editor’s Choice', note: 'Nature Communications, for the FeTS challenge paper, and Communications Engineering, for GaNDLF' },
]

export const talks = [
  { text: 'AI triage for testicular cancer, and structured reports from unstructured data', note: 'ECDP 2025, Barcelona' },
  { text: 'Assessing the heterogeneous landscape of glioblastoma with AI', note: 'SNO 2024, Texas' },
  { text: 'An open federated ecosystem for healthcare in low-resource settings, and a computational pathology tutorial', note: 'ISBI 2024, Athens' },
  { text: 'Optimizing deep learning for whole-slide images', note: 'ECDP 2022, Berlin' },
  { text: 'Skull-stripping glioblastoma MRI with 3D deep learning', note: 'BrainLes, MICCAI 2019, Shenzhen' },
  { text: 'Pose estimation for distracted driver detection', note: 'WCVA 2018, Hyderabad' },
]

export const reviewing = [
  'Communications Medicine', 'npj Digital Medicine', 'Scientific Reports', 'Medical Image Analysis', 'CVPR',
  'BrainLes workshop, MICCAI', 'Frontiers in Computational Neuroscience', 'Frontiers in Neuroscience',
  'Frontiers in Medicine', 'IET Image Processing',
]

/** The order of papers on the CV. */
export const groups = [
  { title: 'Journal papers', type: 'journal' }, { title: 'Conference papers', type: 'conference' }, { title: 'Preprints', type: 'preprint' },
  { title: 'Abstracts', type: 'abstract' }, { title: 'Datasets', type: 'dataset' }, { title: 'Other', type: 'other' },
]

export const cvFile = '/Siddhesh-Thakur-CV.pdf'

export const chapter = 'S. Malec, S. You, S. Kachole, S. Adap, A. Toth, S. Innani, S. Thakur, S. Bakas. Overview of Digital and Computational Pathology. Handbook of Medical Computer Vision, Springer, expected 2027.'
