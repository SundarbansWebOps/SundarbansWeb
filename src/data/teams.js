// The teams below the council. Community copy is from the live Community page; team copy is
// a draft. People are { name, role, img, lead? }: leads show as portraits in the team's panel,
// everyone else as a tile. A team with no people shows the 2026–27 seats instead.
import { events } from '../lib/events.js';

// Team photos on Cloudinary (sundarbans/teams/), at the same delivery size as the council's.
const pic = (version, file) =>
  `https://res.cloudinary.com/l59gy0g2/image/upload/f_auto,q_auto:good,w_1000,c_limit/${version}/sundarbans/teams/${file}`;

const eventsIn = (wing) => events.filter((e) => e.wing === wing).length;

export const COMMUNITIES = [
  {
    id: 'cultural',
    name: 'Cultural',
    tag: ['Art.', 'Music.', 'Culture.'],
    desc: 'Arts, music, literature and cultural exchange — bridging regions into one Sundarbans identity.',
    wing: 'cultural',
    events: eventsIn('cultural'),
    people: [
      {
        name: 'Dev Bhardwaj',
        role: 'Head',
        img: pic('v1792082527', 'Dev_bhardwaj.png'),
        lead: true,
      },
      {
        name: 'Snehal Sharma',
        role: 'Co-Head',
        img: pic('v1792082665', 'Snehal_sharma.png'),
        lead: true,
      },
      {
        name: 'Dhanashree Kulkarni',
        role: 'Member',
        img: pic('v1791954025', 'Dhanashree_kulkarni.png'),
      },
      {
        name: 'Abhisekh Chowdhury',
        role: 'Member',
        img: pic('v1791954000', 'Abhisekh_Chowdhury.png'),
      },
      {
        name: 'Hirdyansh Aggrwal',
        role: 'Member',
        img: pic('v1792082539', 'Hirdyansh_aggrwal.png'),
      },
      { name: 'Hasini Cheppali', role: 'Member', img: pic('v1798823331', 'Hasini_Cheppali.jpg') },
      { name: 'Umar Mukhtar', role: 'Member', img: pic('v1798876394', 'Umar_Mukhtar.png') },
    ],
  },
  {
    id: 'technical',
    name: 'Technical',
    tag: ['Build.', 'Code.', 'Innovate.'],
    desc: 'Builders, analysts and innovators — frontend, AI/ML, blockchain and more. There is a space for you.',
    wing: 'tech',
    events: eventsIn('tech'),
    people: [
      {
        name: 'Nakshathra Nambiar',
        role: 'Co-Head',
        img: pic('v1792082575', 'Naku.png'),
        lead: true,
      },
      {
        name: 'Dhairy',
        role: 'Co-Head',
        img: pic('v1792082533', 'dhairy.png'),
        lead: true,
      },
      {
        name: 'Dhanashree Kulkarni',
        role: 'Member',
        img: pic('v1791954025', 'Dhanashree_kulkarni.png'),
      },
      {
        name: 'Prashansa Uniyal',
        role: 'Member',
        img: pic('v1791954073', 'Prashansha_Uniyal.png'),
      },
      { name: 'Bhavana S', role: 'Member', img: pic('v1792082518', 'Bhavana.png') },
      { name: 'Prateek Kumar', role: 'Member', img: pic('v1792082603', 'Prateek_kumar.png') },
      {
        name: 'Aditya Kr Chaubey',
        role: 'Member',
        img: pic('v1792082493', 'Aditya_kr_chaubey.png'),
      },
      { name: 'Augastya', role: 'Member', img: pic('v1792082511', 'Augastya.png') },
      { name: 'Shubham Singh', role: 'Member', img: pic('v1792082651', 'Shubham_singh.png') },
      { name: 'Sumit Khuswah', role: 'Member', img: pic('v1798876392', 'Sumit_khuswah.png') },
      { name: 'Umar Mukhtar', role: 'Member', img: pic('v1798876394', 'Umar_Mukhtar.png') },
      {
        name: 'Tejashvi',
        role: 'Member',
        img: 'https://res.cloudinary.com/l59gy0g2/image/upload/f_auto,q_auto:good,w_1000,c_limit/v1785911403/sundarbans/src/assets/teams/tejashvi.jpg',
      },
    ],
  },
  {
    id: 'esports',
    name: 'E-Sports',
    tag: ['Play.', 'Compete.', 'Win.'],
    desc: 'From casual games to tournaments. Every game has a team — find yours.',
    wing: 'games',
    events: eventsIn('games'),
    people: [
      {
        name: 'Vyenkatesh Panchariya',
        role: 'Head',
        img: pic('v1792217621', 'Vyenkatesh_Panchariya.jpg'),
        lead: true,
      },
      {
        name: 'Maharshi Barman',
        role: 'Co-Head',
        img: pic('v1792082557', 'Maharshi.png'),
        lead: true,
      },
      { name: 'Kaustubh More', role: 'Member', img: pic('v1792082544', 'Kaustubh.png') },
      {
        name: 'Nageswaran Sairam',
        role: 'Member',
        img: pic('v1798876388', 'Nageswaran_Sairam.png'),
      },
      { name: 'Akarsh Patil', role: 'Member', img: pic('v1792082500', 'Akarsh.png') },
      {
        name: 'Chris James Macwan',
        role: 'Member',
        img: pic('v1798876381', 'Chris_James_Macwan.png'),
      },
      { name: 'Sambhavi Verma', role: 'Member', img: pic('v1792082630', 'Sambhavi_Verma.png') },
      { name: 'Sameer Yadav', role: 'Member', img: '' },
      { name: 'Khadijah Khalid', role: 'Member', img: pic('v1798876385', 'Khadijah_Khalid.png') },
      { name: 'Krishna Aditya Chauhan', role: 'Member', img: '' },
      { name: 'Aditi Gupta', role: 'Member', img: pic('v1798876375', 'Aditi_gupta.png') },
      { name: 'Abantika Biswas', role: 'Member', img: pic('v1798876372', 'Abantika_Biswas.png') },
    ],
  },
  {
    id: 'girls',
    name: 'Girls',
    tag: ['Connect.', 'Support.', 'Lead.'],
    desc: 'A safe, welcoming space for women in Sundarbans — conversations, learning and leadership together.',
    wing: 'girls',
    events: eventsIn('girls'),
    people: [
      { name: 'Vedavalli S', role: 'Head', img: '', lead: true },
      {
        name: 'Namita Tamboli',
        role: 'Co-Head',
        img: pic('v1792082585', 'Namita.png'),
        lead: true,
      },
      { name: 'Niva Murabia', role: 'Member', img: pic('v1791954067', 'Niva_Murabia.png') },
      { name: 'Sambhavi Verma', role: 'Member', img: pic('v1792082630', 'Sambhavi_Verma.png') },
      { name: 'Lavanya', role: 'Member', img: pic('v1791954051', 'Lavanya.png') },
      { name: 'Navya R', role: 'Member', img: pic('v1798876712', 'Navya_R.jpg') },
      { name: 'Dhanya R', role: 'Member', img: pic('v1791954035', 'Dhanya_R..png') },
      { name: 'Bhavana S', role: 'Member', img: pic('v1792082518', 'Bhavana.png') },
      {
        name: 'R Sai Sahanaa',
        role: 'Member',
        img: 'https://res.cloudinary.com/l59gy0g2/image/upload/f_auto,q_auto:good,w_1000,c_limit/v1785911394/sundarbans/src/assets/teams/R_SAI_SAHANAA.jpg',
      },
      { name: 'Sneha Mohanta', role: 'Member', img: '' },
      { name: 'Aditi', role: 'Member', img: pic('v1792082487', 'Aditi.png') },
      { name: 'Immadi Lahari Kumari', role: 'Member', img: '' },
      { name: 'Priyanka Jangid', role: 'Member', img: '' },
      { name: 'Suvee Sarkar', role: 'Member', img: '' },
      { name: 'Megha Sharma', role: 'Member', img: pic('v1792082564', 'Megha.png') },
    ],
  },
];

export const TEAMS = [
  {
    id: 'pr',
    name: 'PR & Outreach',
    tag: ['Tell', 'the', 'story.'],
    desc: 'Instagram, announcements and partner houses — how the rest of the degree hears about us.',
    people: [],
  },
  {
    id: 'design',
    name: 'Graphic Design',
    tag: ['Make', 'it', 'ours.'],
    desc: 'Posters, certificates and the way the house looks everywhere it shows up.',
    people: [
      {
        name: 'Megha Sharma',
        role: 'Graphic Head',
        img: pic('v1792082564', 'Megha.png'),
        lead: true,
      },
      {
        name: 'Arpit Verma',
        role: 'Graphic Co-Head',
        img: pic('v1792082505', 'Arpit.png'),
        lead: true,
      },
      {
        name: 'Niva Murabia',
        role: 'Member',
        img: pic('v1791954067', 'Niva_Murabia.png'),
      },
      { name: 'Lavanya', role: 'Member', img: pic('v1791954051', 'Lavanya.png') },
      { name: 'Radhika Sarkar', role: 'Member', img: pic('v1792082612', 'Radhika_sarkar.png') },
      { name: 'Namita Tamboli', role: 'Member', img: pic('v1792082585', 'Namita.png') },
      { name: 'Senona Persis Madanu', role: 'Member', img: pic('v1792082640', 'senona.png') },
    ],
  },
  {
    id: 'webops',
    name: 'WebOps',
    tag: ['Ship', 'and', 'run.'],
    desc: 'Builds and runs this website and the members’ lounge.',
    people: [
      {
        name: 'Anuraj Jit Saikia',
        role: 'WebOps Head',
        img: pic('v1791954015', 'anuraj.png'),
        lead: true,
      },
      { name: 'Kumar Vaibhav', role: 'Member', img: pic('v1798817579', 'Kumar_Vaibhav.jpg') },
      { name: 'Arpit Verma', role: 'Member', img: pic('v1792082505', 'Arpit.png') },
      { name: 'Subhadeep Das', role: 'Member', img: pic('v1792084870', 'Subhadeep_das.png') },
      { name: 'Garibul Singh', role: 'Member', img: pic('v1792084858', 'Garibul_singh.png') },
      { name: 'Utkarsh', role: 'Member', img: pic('v1792084876', 'Utkarsh.png') },
    ],
  },
];
