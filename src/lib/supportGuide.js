// "Start here" guide: programs and groups to ask about at each stage. US-wide; names vary by state.
// Every claim was checked on 2026-09-28 against the linked source (or the source noted beside it).
// Keep it to what the sources say; this is a map to real help, not legal or medical advice.

export const GUIDE_NOTE =
  'US programs. Rules vary by state. Not legal, financial or medical advice.';

export const GUIDE = [
  {
    id: 'diagnosed',
    title: 'Just diagnosed',
    items: [
      {
        id: 'early_intervention',
        name: 'Early intervention (under age 3)',
        text: 'Help for babies and toddlers who have a developmental delay or a condition likely to cause one.',
        url: 'https://ectacenter.org/contact/ptccoord.asp', // 20 U.S.C. § 1432; ECTA list of state contacts
        category: 'services',
      },
      {
        id: 'waiver',
        name: 'Medicaid waiver programs',
        text: 'Can pay for care at home, such as personal care and respite. Most states have waiting lists, so apply early.',
        url: 'https://www.medicaid.gov/', // medicaid.gov 1915(c) page; KFF waiting lists 2016–2023
        category: 'services',
      },
      {
        id: 'dd_agency',
        name: 'Your state’s developmental disabilities agency',
        text: 'The state office for developmental disability services.',
        url: 'https://www.nasddds.org/state-agencies/',
        category: 'services',
      },
      {
        id: 'parent_center',
        name: 'Parent Training and Information Center',
        text: 'Helps families with school, from birth to 26.',
        url: 'https://www.parentcenterhub.org/find-your-center/',
        category: 'parent',
      },
      {
        id: 'easterseals',
        name: 'Easterseals',
        text: 'Local services for people with disabilities and their caregivers.',
        url: 'https://www.easterseals.com/',
        category: 'services',
      },
      {
        id: 'call_211',
        name: 'Call or text 211',
        text: 'Connects you with local services.',
        url: 'https://www.211.org/',
        category: 'services',
      },
    ],
  },
  {
    id: 'school',
    title: 'School years',
    items: [
      {
        id: 'iep',
        name: 'Special-education evaluation and IEP',
        text: 'You can ask the school for an evaluation. If they qualify, an IEP sets their goals and services.',
        url: 'https://www.parentcenterhub.org/find-your-center/', // 34 CFR 300.301(b): a parent may request an initial evaluation
        category: 'school',
      },
      {
        id: 'transition_plan',
        name: 'Transition plan by age 16',
        text: 'By 16, the IEP must include goals for life after school.',
        url: 'https://www.law.cornell.edu/cfr/text/34/300.320',
        category: 'school',
      },
    ],
  },
  {
    id: 'adult',
    title: 'Turning 18 and adult life',
    items: [
      {
        id: 'vr',
        name: 'Vocational rehabilitation',
        text: 'State agencies that help people with disabilities prepare for and get a job.',
        url: 'https://rsa.ed.gov/about/states',
        category: 'jobs',
      },
      {
        id: 'ssi_18',
        name: 'SSI at 18',
        text: 'If they get SSI as a child, it’s reviewed at 18 under the adult rules.',
        url: 'https://www.ssa.gov/', // 20 CFR 416.987
        category: 'legal',
      },
      {
        id: 'decisions',
        name: 'Decision-making after 18',
        text: 'At 18 in most states, they make their own legal decisions. Options for help range from supported decision-making to guardianship.',
        url: 'https://supporteddecisions.org/about-supported-decision-making/',
        category: 'legal',
      },
      {
        id: 'able',
        name: 'ABLE savings account',
        text: 'Saves up to $100,000 without affecting SSI, if the disability began before age 46.',
        url: 'https://www.ablenrc.org/',
        category: 'legal',
      },
      {
        id: 'protection_advocacy',
        name: 'Protection and Advocacy agency',
        text: 'Legal help with school, work and community living.',
        url: 'https://www.ndrn.org/about/ndrn-member-agencies/',
        category: 'legal',
      },
    ],
  },
  {
    id: 'support',
    title: 'Friends and support',
    items: [
      {
        id: 'parent_to_parent',
        name: 'Parent to Parent',
        text: 'Connects you with parent support near you.',
        url: 'https://www.p2pusa.org/',
        category: 'parent',
      },
      {
        id: 'autism_society',
        name: 'Autism Society local affiliates',
        text: 'Local support groups, education and events in many states.',
        url: 'https://autismsociety.org/local-support/',
        category: 'community',
      },
      {
        id: 'the_arc',
        name: 'The Arc',
        text: 'Local chapters for people with intellectual and developmental disabilities.',
        url: 'https://thearc.org/',
        category: 'community',
      },
      {
        id: 'epilepsy_foundation',
        name: 'Epilepsy Foundation',
        text: 'Information and support for people with epilepsy and their families.',
        url: 'https://www.epilepsy.com/',
        category: 'medical',
      },
      {
        id: 'special_olympics',
        name: 'Special Olympics',
        text: 'Sports for people with intellectual disabilities.',
        url: 'https://www.specialolympics.org/',
        category: 'community',
      },
      {
        id: 'social_groups',
        name: 'Social groups near you',
        text: 'Ask your parent center, school or local Autism Society.',
        category: 'community',
      },
    ],
  },
];
